import "server-only";
import { randomUUID } from "node:crypto";
import { and, desc, eq, inArray, or } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import type { ReadingCounts, ReadingItem } from "@/db/schema";
import { mergeRecords } from "@/lib/discovery/merge";
import { SOURCE_LABELS, SourceUnavailableError, type DiscoveredRecord } from "@/lib/discovery/types";
import { buildItems, candidateId, DEPTHS, shortlist, type Depth } from "@/lib/reading/order";
import { ALL_SOURCES, searchers } from "./discovery";
import { LibraryError, paperForFound, workspaceFor } from "./library";
import { enqueueIngest } from "./queue";
import { claudeFor, describeApiError, ReviewAiError, structured, type ClaudeContext } from "./review-ai";

type ReadingList = typeof schema.readingList.$inferSelect;

const RESULTS_PER_QUERY = 12;

/* ───────────── Reads ───────────── */

async function ownedList(userId: string, id: string): Promise<ReadingList> {
  const row = await db().query.readingList.findFirst({ where: and(eq(schema.readingList.id, id), eq(schema.readingList.userId, userId)) });
  if (!row) throw new LibraryError("Reading list not found.", 404);
  return row;
}

export async function listReadingLists(userId: string) {
  const rows = await db().query.readingList.findMany({
    where: eq(schema.readingList.userId, userId),
    orderBy: [desc(schema.readingList.updatedAt)],
    limit: 100,
  });
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    question: r.question,
    status: r.status as "gathering" | "ready" | "failed",
    statusDetail: r.statusDetail,
    depth: r.depth as Depth,
    papers: r.items.length,
    read: r.items.filter((i) => i.read).length,
    updatedAt: r.updatedAt.toISOString(),
  }));
}
export type ReadingListSummary = Awaited<ReturnType<typeof listReadingLists>>[number];

export async function getReadingList(userId: string, id: string) {
  const r = await ownedList(userId, id);
  // Library state for each paper: the one added from this list, or one already there with the same DOI.
  const ids = r.items.flatMap((i) => (i.paperId ? [i.paperId] : []));
  const dois = r.items.flatMap((i) => (i.doi ? [i.doi] : []));
  const match = [ids.length ? inArray(schema.paper.id, ids) : null, dois.length ? inArray(schema.paper.doi, dois) : null].filter((m) => m !== null);
  const all = match.length
    ? await db()
        .select({ id: schema.paper.id, doi: schema.paper.doi, status: schema.paper.status })
        .from(schema.paper)
        .where(and(eq(schema.paper.workspaceId, r.workspaceId), or(...match)))
    : [];
  const byId = new Map(all.map((p) => [p.id, p]));
  const byDoi = new Map(all.flatMap((p) => (p.doi ? [[p.doi.toLowerCase(), p] as const] : [])));
  return {
    id: r.id,
    title: r.title,
    question: r.question,
    status: r.status as "gathering" | "ready" | "failed",
    statusDetail: r.statusDetail,
    depth: r.depth as Depth,
    queries: r.queries,
    overview: r.overview,
    stages: r.stages,
    counts: r.counts,
    updatedAt: r.updatedAt.toISOString(),
    items: r.items.map((i) => {
      const p = (i.paperId && byId.get(i.paperId)) || (i.doi && byDoi.get(i.doi.toLowerCase())) || null;
      return { ...i, library: p ? { id: p.id, status: p.status } : null };
    }),
  };
}
export type ReadingListDetail = Awaited<ReturnType<typeof getReadingList>>;
export type ReadingListItem = ReadingListDetail["items"][number];

/* ───────────── Create, edit, delete ───────────── */

export async function createReadingList(userId: string, input: { question: string; depth: Depth }) {
  const ws = await workspaceFor(userId);
  const id = randomUUID();
  const title = input.question.replace(/\s+/g, " ").slice(0, 100);
  await db()
    .insert(schema.readingList)
    .values({ id, workspaceId: ws.id, userId, title, question: input.question, depth: input.depth, statusDetail: "Planning the search" });
  return { id };
}

/** Gather again with the same question (after a failure, or for a fresh pick). */
export async function restartReadingList(userId: string, id: string) {
  const r = await ownedList(userId, id);
  if (r.status === "gathering") throw new LibraryError("This list is still being gathered.", 409);
  await db().update(schema.readingList).set({ status: "gathering", statusDetail: "Planning the search" }).where(eq(schema.readingList.id, id));
}

export async function deleteReadingList(userId: string, id: string) {
  await ownedList(userId, id);
  await db().delete(schema.readingList).where(eq(schema.readingList.id, id));
}

export async function setItemRead(userId: string, id: string, key: string, read: boolean) {
  const r = await ownedList(userId, id);
  if (!r.items.some((i) => i.key === key)) throw new LibraryError("That paper isn't in this list.", 404);
  const items = r.items.map((i) => (i.key === key ? { ...i, read } : i));
  await db().update(schema.readingList).set({ items }).where(eq(schema.readingList.id, id));
}

/**
 * Add papers from the list to the library (all of them when `keys` is
 * omitted). Papers already there are linked rather than added twice.
 */
export async function addItemsToLibrary(userId: string, id: string, keys?: string[]) {
  const r = await ownedList(userId, id);
  const wanted = new Set(keys ?? r.items.map((i) => i.key));
  const linkedIds = r.items.flatMap((i) => (i.paperId ? [i.paperId] : []));
  const existing = new Set(
    linkedIds.length
      ? (
          await db()
            .select({ id: schema.paper.id })
            .from(schema.paper)
            .where(and(eq(schema.paper.workspaceId, r.workspaceId), inArray(schema.paper.id, linkedIds)))
        ).map((p) => p.id)
      : [],
  );
  let added = 0;
  let linked = 0;
  let unavailable = 0;
  const items: ReadingItem[] = [];
  for (const item of r.items) {
    if (!wanted.has(item.key) || (item.paperId && existing.has(item.paperId))) {
      items.push(item);
      continue;
    }
    const found = await paperForFound(r.workspaceId, userId, item);
    if (!found) {
      unavailable++;
      items.push(item);
      continue;
    }
    if (found.created) {
      await enqueueIngest(found.id);
      added++;
    } else linked++;
    items.push({ ...item, paperId: found.id });
  }
  await db().update(schema.readingList).set({ items }).where(eq(schema.readingList.id, id));
  return { added, linked, unavailable };
}

/* ───────────── Claude ───────────── */

const QuerySchema = z.object({
  title: z.string().describe("Short title for the reading list, under 70 characters"),
  queries: z.array(z.string()).describe("3 to 5 keyword search queries for academic databases"),
});

async function planQueries(ctx: ClaudeContext, question: string) {
  const system = `You plan searches of academic databases (OpenAlex, Semantic Scholar, arXiv, PubMed) to gather papers worth reading on a question or a research idea.
Queries are 3 to 8 keywords each, with no boolean operators or quotes. Cover the core topic, the main methods or theories behind it, and closely related prior work. If it's an idea, add a query for the work closest to it, so the reader can see what's already been done. Include one query that finds reviews or surveys of the area.`;
  const out = await structured(ctx, QuerySchema, system, `Question or idea: ${question}`, 2000);
  return {
    title: out.title.trim().slice(0, 120),
    queries: [...new Set(out.queries.map((q) => q.trim()).filter(Boolean))].slice(0, 5),
  };
}

const OrderSchema = z.object({
  overview: z.string().describe("2 or 3 sentences on how to approach this reading and what the reader will understand by the end"),
  stages: z
    .array(z.object({ title: z.string().describe("2 to 4 words, e.g. 'Foundations'"), purpose: z.string().describe("One sentence: what this stage gives the reader") }))
    .describe("2 to 4 stages, in reading order"),
  picks: z
    .array(
      z.object({
        id: z.string().describe("The candidate id, e.g. P7"),
        stage: z.number().describe("Index of the stage, starting at 0"),
        reason: z.string().describe("One or two sentences: why read this, and why at this point in the order"),
        focus: z.string().describe("What to look for while reading, in under 20 words"),
      }),
    )
    .describe("The chosen papers, in the order to read them"),
});

async function orderReading(ctx: ClaudeContext, question: string, candidates: ReturnType<typeof shortlist>, depth: Depth) {
  const { min, max } = DEPTHS[depth];
  const system = `You are a research librarian building a reading list for a student or researcher.
From the candidate papers, choose between ${min} and ${max} that best help someone understand the question or develop the idea, and put them in the order to read them. Choose fewer if few candidates are on topic; never pick an off-topic paper to reach a number.
Group the order into 2 to 4 stages. A good order usually starts with a review, survey or seminal paper that lays out the area and its vocabulary, moves to the key studies and methods, and ends with recent work, open debates and gaps. For a research idea, include the work closest to it so the reader can judge what's new.
Within a stage, put papers that later ones build on first. Use citation counts and years as hints, not rules.
Only choose papers from the list, by their ids. Write reasons that are specific to the paper and the question, not generic.`;
  const list = candidates
    .map((c, i) => {
      const meta = [c.year, c.venue, c.citationCount !== undefined ? `${c.citationCount} citations` : null].filter(Boolean).join(" · ");
      return `[${candidateId(i)}] ${c.title}${meta ? ` (${meta})` : ""}\n${(c.abstract ?? "No abstract.").slice(0, 700)}`;
    })
    .join("\n\n");
  return structured(ctx, OrderSchema, system, `Question or idea: ${question}\n\nCandidates:\n${list}`, 8000);
}

/* ───────────── Gathering (runs in the worker) ───────────── */

async function setDetail(id: string, statusDetail: string) {
  await db().update(schema.readingList).set({ statusDetail }).where(eq(schema.readingList.id, id));
}

export async function gatherReadingList(id: string) {
  const list = await db().query.readingList.findFirst({ where: eq(schema.readingList.id, id) });
  if (!list) return;
  try {
    const ctx = await claudeFor(list.userId);
    const depth = (list.depth in DEPTHS ? list.depth : "starter") as Depth;

    await setDetail(id, "Planning the search");
    const plan = await planQueries(ctx, list.question);
    if (!plan.queries.length) throw new ReviewAiError("Claude couldn't turn that into a search. Try describing it in more detail.");
    await db().update(schema.readingList).set({ title: plan.title || list.title, queries: plan.queries }).where(eq(schema.readingList.id, id));

    const run = searchers();
    const lists: { records: DiscoveredRecord[] }[] = [];
    const unavailable: ReadingCounts["unavailable"] = [];
    for (const source of ALL_SOURCES) {
      await setDetail(id, `Searching ${SOURCE_LABELS[source]}`);
      for (const query of plan.queries) {
        try {
          lists.push({ records: await run[source]({ query, limit: RESULTS_PER_QUERY }) });
        } catch (err) {
          unavailable.push({ source, reason: err instanceof SourceUnavailableError ? err.message : `${SOURCE_LABELS[source]} search failed.` });
          break;
        }
      }
    }
    const { records } = mergeRecords(lists);
    const candidates = shortlist(records);
    if (!candidates.length) {
      throw new ReviewAiError(
        unavailable.length === ALL_SOURCES.length
          ? "None of the databases could be searched right now. Try again later."
          : "The searches found nothing to read. Try describing the question differently.",
      );
    }

    await setDetail(id, `Choosing a reading order from ${candidates.length} papers`);
    const order = await orderReading(ctx, list.question, candidates, depth);
    const { stages, items } = buildItems(candidates, order, DEPTHS[depth].max);
    if (!items.length) throw new ReviewAiError("None of the papers found were on topic. Try describing the question differently.");

    // Keep what the reader already did when a list is gathered again.
    const before = new Map(list.items.map((i) => [i.key, i]));
    const merged = items.map((i) => ({ ...i, paperId: before.get(i.key)?.paperId, read: before.get(i.key)?.read }));

    await db()
      .update(schema.readingList)
      .set({
        status: "ready",
        statusDetail: null,
        overview: order.overview.trim().slice(0, 1200),
        stages,
        items: merged,
        counts: { found: records.length, considered: candidates.length, unavailable },
      })
      .where(eq(schema.readingList.id, id));
  } catch (err) {
    if (!(err instanceof ReviewAiError)) console.error(`[reading] ${id} failed:`, err);
    await db().update(schema.readingList).set({ status: "failed", statusDetail: describeApiError(err) }).where(eq(schema.readingList.id, id));
  }
}
