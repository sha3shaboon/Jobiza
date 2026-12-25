import "server-only";
import { randomUUID } from "node:crypto";
import { and, asc, count, desc, eq, inArray, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { deleteFile, looksLikePdf, paperFileKey, saveFile } from "@/lib/ingest/storage";
import { normalizeDoi } from "@/lib/ingest/text";
import { assertPublicUrl, UnsafeUrlError } from "@/lib/net/safe-fetch";
import { enqueueIngest } from "./queue";
import { getPersonalWorkspace } from "./workspaces";

export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

export class LibraryError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

/** Workspace the user acts in. Phase 2: their personal workspace. */
export async function workspaceFor(userId: string) {
  const ws = await getPersonalWorkspace(userId);
  if (!ws) throw new LibraryError("Workspace not found.", 404);
  return ws;
}

export type PaperSummary = {
  id: string;
  title: string;
  authors: string[];
  year: number | null;
  venue: string | null;
  doi: string | null;
  url: string | null;
  source: "upload" | "doi" | "url" | "reference";
  status: "queued" | "processing" | "ready" | "failed";
  statusDetail: string | null;
  pageCount: number | null;
  hasFile: boolean;
  metadataOnly: boolean;
  createdAt: string;
};

type PaperRow = typeof schema.paper.$inferSelect;

export function toSummary(p: PaperRow): PaperSummary {
  return {
    id: p.id,
    title: p.title,
    authors: p.authors.map((a) => a.name),
    year: p.year,
    venue: p.venue,
    doi: p.doi,
    url: p.url,
    source: p.source,
    status: p.status,
    statusDetail: p.statusDetail,
    pageCount: p.pageCount,
    hasFile: Boolean(p.fileKey),
    metadataOnly: p.metadataOnly,
    createdAt: p.createdAt.toISOString(),
  };
}

export async function listPapers(userId: string): Promise<PaperSummary[]> {
  const ws = await workspaceFor(userId);
  const rows = await db().query.paper.findMany({
    where: eq(schema.paper.workspaceId, ws.id),
    orderBy: [desc(schema.paper.createdAt)],
  });
  return rows.map(toSummary);
}

/** Loads a paper only if it belongs to the user's workspace. */
export async function getOwnedPaper(userId: string, paperId: string): Promise<PaperRow> {
  const ws = await workspaceFor(userId);
  const row = await db().query.paper.findFirst({
    where: and(eq(schema.paper.id, paperId), eq(schema.paper.workspaceId, ws.id)),
  });
  if (!row) throw new LibraryError("Paper not found.", 404);
  return row;
}

export async function getPaperPage(userId: string, paperId: string, pageNumber: number) {
  await getOwnedPaper(userId, paperId);
  return db().query.paperPage.findFirst({
    where: and(eq(schema.paperPage.paperId, paperId), eq(schema.paperPage.pageNumber, pageNumber)),
  });
}

export async function addUpload(userId: string, file: { name: string; data: Buffer }) {
  if (file.data.byteLength > MAX_UPLOAD_BYTES) throw new LibraryError("That file is larger than 50 MB.", 413);
  if (!looksLikePdf(file.data)) throw new LibraryError("Only PDF files can be uploaded.");
  const ws = await workspaceFor(userId);
  const id = randomUUID();
  const fileKey = paperFileKey(ws.id, id);
  await saveFile(fileKey, file.data);
  const name = file.name.replace(/\.pdf$/i, "").slice(0, 300) || "Untitled paper";
  const [row] = await db()
    .insert(schema.paper)
    .values({ id, workspaceId: ws.id, addedBy: userId, source: "upload", title: name, fileName: name, fileKey })
    .returning();
  await enqueueIngest(id);
  return toSummary(row);
}

/** Import by DOI ("10.x/y", "doi:…", doi.org link) or by web link. */
export async function addImport(userId: string, input: string) {
  const ws = await workspaceFor(userId);
  const trimmed = input.trim();
  const doi = normalizeDoi(trimmed);
  const id = randomUUID();

  if (doi) {
    const existing = await db().query.paper.findFirst({
      where: and(eq(schema.paper.workspaceId, ws.id), eq(schema.paper.doi, doi)),
    });
    if (existing) throw new LibraryError("That paper is already in your library.", 409);
    const [row] = await db()
      .insert(schema.paper)
      .values({ id, workspaceId: ws.id, addedBy: userId, source: "doi", title: doi, doi })
      .returning();
    await enqueueIngest(id);
    return toSummary(row);
  }

  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
  } catch {
    throw new LibraryError("Enter a DOI (like 10.1038/nature14539) or a link to a paper or article.");
  }
  if (!url.hostname.includes(".") && !/^\[?[\d:.]+\]?$/.test(url.hostname)) {
    throw new LibraryError("Enter a DOI (like 10.1038/nature14539) or a link to a paper or article.");
  }
  try {
    await assertPublicUrl(url.toString());
  } catch (err) {
    if (err instanceof UnsafeUrlError) throw new LibraryError(err.message);
    throw new LibraryError("Couldn't reach that address. Check the link and try again.");
  }
  const [row] = await db()
    .insert(schema.paper)
    .values({ id, workspaceId: ws.id, addedBy: userId, source: "url", title: url.toString(), url: url.toString() })
    .returning();
  await enqueueIngest(id);
  return toSummary(row);
}

export async function retryPaper(userId: string, paperId: string) {
  const paper = await getOwnedPaper(userId, paperId);
  if (paper.status === "processing" || paper.status === "queued") return toSummary(paper);
  const [row] = await db()
    .update(schema.paper)
    .set({ status: "queued", statusDetail: null })
    .where(eq(schema.paper.id, paperId))
    .returning();
  await enqueueIngest(paperId);
  return toSummary(row);
}

export async function deletePaper(userId: string, paperId: string) {
  const paper = await getOwnedPaper(userId, paperId);
  await db().delete(schema.paper).where(eq(schema.paper.id, paperId));
  if (paper.fileKey) await deleteFile(paper.fileKey).catch(() => undefined);
}

export async function readyPaperIds(workspaceId: string, onlyIds?: string[]) {
  const rows = await db()
    .select({ id: schema.paper.id })
    .from(schema.paper)
    .where(
      and(
        eq(schema.paper.workspaceId, workspaceId),
        eq(schema.paper.status, "ready"),
        onlyIds?.length ? inArray(schema.paper.id, onlyIds) : undefined,
      ),
    )
    .orderBy(asc(schema.paper.createdAt));
  return rows.map((r) => r.id);
}

export async function libraryCounts(userId: string) {
  const ws = await workspaceFor(userId);
  const [row] = await db()
    .select({ total: count(), thisWeek: sql<number>`count(*) filter (where ${schema.paper.createdAt} > now() - interval '7 days')::int` })
    .from(schema.paper)
    .where(eq(schema.paper.workspaceId, ws.id));
  return { total: row?.total ?? 0, thisWeek: Number(row?.thisWeek ?? 0) };
}

/** Add references from BibTeX/RIS/CSL-JSON or Zotero. Skips DOIs already in the library. */
export async function addReferences(
  userId: string,
  refs: { title: string; authors: { name: string }[]; year?: number; venue?: string; doi?: string; url?: string; abstract?: string }[],
) {
  const ws = await workspaceFor(userId);
  // Dedupe by DOI, or by title + year for references without one.
  const titleKey = (title: string, year?: number | null) => `${title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()}|${year ?? ""}`;
  const rows = await db()
    .select({ doi: schema.paper.doi, title: schema.paper.title, year: schema.paper.year })
    .from(schema.paper)
    .where(eq(schema.paper.workspaceId, ws.id));
  const existing = new Set(rows.flatMap((r) => (r.doi ? [r.doi.toLowerCase()] : [])));
  const titles = new Set(rows.map((r) => titleKey(r.title, r.year)));
  let added = 0;
  let skipped = 0;
  for (const ref of refs.slice(0, 500)) {
    const doi = ref.doi?.toLowerCase();
    const tk = titleKey(ref.title, ref.year);
    if (doi ? existing.has(doi) : titles.has(tk)) {
      skipped++;
      continue;
    }
    const id = randomUUID();
    await db().insert(schema.paper).values({
      id,
      workspaceId: ws.id,
      addedBy: userId,
      source: ref.doi ? "doi" : "reference",
      title: ref.title,
      authors: ref.authors,
      year: ref.year,
      venue: ref.venue,
      doi: ref.doi,
      url: ref.url,
      abstract: ref.abstract,
    });
    if (doi) existing.add(doi);
    titles.add(tk);
    await enqueueIngest(id);
    added++;
  }
  return { added, skipped, truncated: refs.length > 500 };
}

/** A paper found by a database search, as reviews and reading lists hold it. */
export type FoundPaper = {
  title: string;
  authors: string[];
  year?: number | null;
  venue?: string | null;
  doi?: string | null;
  abstract?: string | null;
  url?: string | null;
  openAccessPdfUrl?: string | null;
};

/**
 * The library paper for a search hit: the one already there with the same DOI,
 * or a new one pre-filled from the hit. A new paper is fetched from its open
 * access PDF when there is one; otherwise the DOI route falls back to the abstract.
 * Returns null when the hit has nothing to fetch it by.
 */
export async function paperForFound(workspaceId: string, userId: string, r: FoundPaper): Promise<{ id: string; created: boolean } | null> {
  if (r.doi) {
    const existing = await db().query.paper.findFirst({
      where: and(eq(schema.paper.workspaceId, workspaceId), eq(schema.paper.doi, r.doi)),
      columns: { id: true },
    });
    if (existing) return { id: existing.id, created: false };
  }
  const id = randomUUID();
  const base = {
    id,
    workspaceId,
    addedBy: userId,
    title: r.title,
    authors: r.authors.map((name) => ({ name })),
    year: r.year ?? undefined,
    venue: r.venue ?? undefined,
    doi: r.doi ?? undefined,
    abstract: r.abstract ?? undefined,
  };
  if (r.openAccessPdfUrl) await db().insert(schema.paper).values({ ...base, source: "url", url: r.openAccessPdfUrl });
  else if (r.doi) await db().insert(schema.paper).values({ ...base, source: "doi" });
  else if (r.url) await db().insert(schema.paper).values({ ...base, source: "url", url: r.url });
  else return null;
  return { id, created: true };
}
