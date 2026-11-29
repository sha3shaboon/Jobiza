"use client";

import { FileText, Link2, MessageCircleQuestion, RotateCcw, Trash2, Upload } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/client-api";
import { paperByline } from "@/lib/paper-format";
import type { PaperSummary } from "@/server/library";
import { ImportReferences } from "./import-references";

const POLL_MS = 3000;

export function LibraryView({ initialPapers }: { initialPapers: PaperSummary[] }) {
  const [papers, setPapers] = useState(initialPapers);
  // Papers added while you watch slide in; the ones already here don't animate.
  const [initialIds] = useState(() => new Set(initialPapers.map((p) => p.id)));
  const busy = papers.some((p) => p.status === "queued" || p.status === "processing");

  const refresh = useCallback(async () => {
    const { papers } = await api<{ papers: PaperSummary[] }>("/api/v1/papers");
    setPapers(papers);
  }, []);

  // Poll while anything is being processed.
  useEffect(() => {
    if (!busy) return;
    const t = setInterval(() => void refresh().catch(() => undefined), POLL_MS);
    return () => clearInterval(t);
  }, [busy, refresh]);

  const added = (p: PaperSummary) => setPapers((list) => [p, ...list.filter((x) => x.id !== p.id)]);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="page-title">Library</h1>
          <p className="page-lede">
            {papers.length > 0 ? `${papers.length.toLocaleString()} ${papers.length === 1 ? "paper" : "papers"} that Jobiza answers from.` : "The papers Jobiza answers from."} Add PDFs, DOIs or links.
          </p>
        </div>
        {papers.some((p) => p.status === "ready") && (
          <Link href="/app/ask" className="btn-primary">
            <MessageCircleQuestion aria-hidden className="size-[18px]" strokeWidth={1.75} />
            Ask your library
          </Link>
        )}
      </div>

      <AddSources onAdded={added} />
      <ImportReferences onImported={() => void refresh()} />

      <section aria-labelledby="papers-title" className="mt-12">
        <h2 id="papers-title" className={papers.length ? "section-title" : "sr-only"}>
          Your papers
        </h2>
        {papers.length === 0 ? (
          <div className="panel flex flex-col items-start gap-5 border-dashed p-8 sm:flex-row sm:items-center">
            {/* eslint-disable-next-line @next/next/no-img-element -- static SVG illustration */}
            <img src="/illustrations/sprout-pot.svg" alt="" width={220} height={280} className="h-auto w-28" />
            <div>
              <p className="text-xl font-bold tracking-[-0.02em]">Nothing planted yet</p>
              <p className="mt-1 max-w-md text-muted">
                Add your first paper above. Once it&apos;s processed you can ask questions about it and get answers that cite the page.
              </p>
            </div>
          </div>
        ) : (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
            {papers.map((p) => (
              <PaperRow key={p.id} paper={p} fresh={!initialIds.has(p.id)} onChange={refresh} onDeleted={() => setPapers((l) => l.filter((x) => x.id !== p.id))} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function AddSources({ onAdded }: { onAdded: (p: PaperSummary) => void }) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(0);
  const [link, setLink] = useState("");
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(files: FileList | File[]) {
    setError(null);
    const pdfs = [...files].filter((f) => f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf"));
    if (!pdfs.length) {
      setError("Only PDF files can be uploaded.");
      return;
    }
    setUploading((n) => n + pdfs.length);
    await Promise.all(
      pdfs.map(async (file) => {
        try {
          const form = new FormData();
          form.append("file", file);
          const { paper } = await api<{ paper: PaperSummary }>("/api/v1/papers", { method: "POST", body: form });
          onAdded(paper);
        } catch (e) {
          setError(`${file.name}: ${(e as Error).message}`);
        } finally {
          setUploading((n) => n - 1);
        }
      }),
    );
  }

  async function importLink(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setImporting(true);
    try {
      const { paper } = await api<{ paper: PaperSummary }>("/api/v1/papers/import", {
        method: "POST",
        body: JSON.stringify({ input: link }),
      });
      onAdded(paper);
      setLink("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setImporting(false);
    }
  }

  return (
    <section aria-label="Add papers" className="mt-8 grid gap-3 sm:gap-4 lg:grid-cols-2">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void upload(e.dataTransfer.files);
        }}
        className={`tile flex min-h-52 flex-col items-start gap-3 border-2 border-dashed bg-tile-pink transition-colors duration-150 ${
          dragging ? "border-[#183021]" : "border-transparent"
        }`}
      >
        <Upload aria-hidden className="absolute top-6 right-6 size-7" strokeWidth={1.8} />
        <p className="pr-10 text-2xl font-bold tracking-[-0.03em]">{uploading ? `Uploading ${uploading} ${uploading === 1 ? "file" : "files"}…` : "Drop PDFs here"}</p>
        <p className="text-sm text-[#3f4f45]">Up to 50 MB each. Scanned pages are read with Claude.</p>
        <button type="button" className="btn mt-auto bg-field text-[var(--field-text)] hover:bg-field-2" onClick={() => fileInput.current?.click()} disabled={uploading > 0}>
          <Upload aria-hidden className="size-[18px]" strokeWidth={1.75} />
          Choose files
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="application/pdf,.pdf"
          multiple
          className="sr-only"
          onChange={(e) => {
            if (e.target.files) void upload(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      <form onSubmit={importLink} className="tile flex min-h-52 flex-col gap-3 bg-tile-sage">
        <Link2 aria-hidden className="absolute top-6 right-6 size-7" strokeWidth={1.8} />
        <label htmlFor="import" className="pr-10 text-2xl font-bold tracking-[-0.03em]">
          Import by DOI or link
        </label>
        <p className="-mt-2 text-sm text-[#3f4f45]">Open-access PDFs are fetched automatically.</p>
        <input
          id="import"
          name="import"
          className="input mt-auto border-transparent bg-white text-[#183021] placeholder:text-[#56645b] focus:border-[#183021]"
          placeholder="10.1038/nature14539 or https://…"
          value={link}
          onChange={(e) => setLink(e.target.value)}
          autoComplete="off"
          spellCheck={false}
          required
        />
        <button className="btn self-start bg-field text-[var(--field-text)] hover:bg-field-2" disabled={importing || !link.trim()}>
          {importing ? "Importing…" : "Import"}
        </button>
      </form>

      {error && (
        <p role="alert" className="rounded-[var(--r-control)] bg-danger-soft px-3.5 py-2.5 text-sm text-danger lg:col-span-2">
          {error}
        </p>
      )}
    </section>
  );
}

const STATUS_LABEL = { queued: "Waiting", processing: "Processing", ready: "Ready", failed: "Couldn't process" } as const;

function StatusPill({ paper }: { paper: PaperSummary }) {
  const styles = {
    queued: "bg-surface-2 text-muted",
    processing: "bg-surface-2 text-text",
    ready: "bg-tile-sage text-tile-ink",
    failed: "bg-danger-soft text-danger",
  }[paper.status];
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${styles}`}>
      {paper.status === "processing" && (
        <span aria-hidden className="h-1.5 w-1.5 animate-pulse rounded-full bg-current motion-reduce:animate-none" />
      )}
      {STATUS_LABEL[paper.status]}
    </span>
  );
}

function PaperRow({ paper, fresh, onChange, onDeleted }: { paper: PaperSummary; fresh: boolean; onChange: () => Promise<void>; onDeleted: () => void }) {
  const [working, setWorking] = useState(false);
  const byline = paperByline(paper);
  const ready = paper.status === "ready";

  async function retry() {
    setWorking(true);
    try {
      await api(`/api/v1/papers/${paper.id}/retry`, { method: "POST" });
      await onChange();
    } finally {
      setWorking(false);
    }
  }

  async function remove() {
    if (!confirm(`Delete “${paper.title}” from your library? Answers that cited it keep their text.`)) return;
    setWorking(true);
    try {
      await api(`/api/v1/papers/${paper.id}`, { method: "DELETE" });
      onDeleted();
    } finally {
      setWorking(false);
    }
  }

  return (
    <li className={`panel flex flex-col p-5 transition-[border-color] duration-200 hover:border-[color-mix(in_oklab,var(--border),var(--text)_20%)] ${fresh ? "row-enter" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <span className="icon-tile">
          <FileText aria-hidden className="size-5" strokeWidth={1.8} />
        </span>
        <StatusPill paper={paper} />
      </div>
      {ready ? (
        <Link href={`/app/library/${paper.id}`} className="mt-4 line-clamp-3 text-[17px] leading-snug font-semibold break-words hover:underline hover:underline-offset-4">
          {paper.title}
        </Link>
      ) : (
        <span className="mt-4 line-clamp-3 text-[17px] leading-snug font-semibold break-words">{paper.title}</span>
      )}
      {byline && <p className="mt-1.5 line-clamp-2 text-sm text-muted">{byline}</p>}
      {paper.statusDetail && (
        <p className={`mt-1.5 text-sm ${paper.status === "failed" ? "text-danger" : "text-muted"}`} aria-live="polite">
          {paper.statusDetail}
        </p>
      )}
      <div className="mt-auto flex items-center gap-2 pt-5">
        {ready && (
          <Link href={`/app/ask?paper=${paper.id}`} className="btn-secondary min-h-10 px-3.5 text-sm">
            <MessageCircleQuestion aria-hidden className="size-4" strokeWidth={1.9} />
            Ask this paper
          </Link>
        )}
        {paper.status === "failed" && (
          <button className="btn-secondary min-h-10 px-3.5 text-sm" onClick={retry} disabled={working}>
            <RotateCcw aria-hidden className="size-4" strokeWidth={1.9} />
            Try again
          </button>
        )}
        <button
          className="btn-ghost ml-auto size-10 min-h-10 p-0 hover:text-danger"
          onClick={remove}
          disabled={working}
          aria-label={`Delete ${paper.title}`}
          title="Delete"
        >
          <Trash2 aria-hidden className="size-[18px]" strokeWidth={1.8} />
        </button>
      </div>
    </li>
  );
}
