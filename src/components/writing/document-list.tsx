"use client";

import { FileText, Plus, ScrollText, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client-api";

type Doc = { id: string; title: string; kind: string; citationStyle: string; updatedAt: string };
const date = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

export function DocumentList({ documents }: { documents: Doc[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [docs, setDocs] = useState(documents);

  async function create() {
    setBusy(true);
    const { document } = await api<{ document: { id: string } }>("/api/v1/documents", { method: "POST", body: "{}" });
    router.push(`/app/writing/${document.id}`);
  }

  async function remove(d: Doc) {
    if (!confirm(`Delete “${d.title}”? This can't be undone.`)) return;
    await api(`/api/v1/documents/${d.id}`, { method: "DELETE" });
    setDocs((list) => list.filter((x) => x.id !== d.id));
  }

  return (
    <div className="mx-auto max-w-5xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-[-0.02em]">Writing</h1>
          <p className="mt-2 text-lg text-muted">Draft with citations from your library, check every claim, and export to Word, PDF or LaTeX.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/app/writing/proposal/new" className="btn-secondary">
            <ScrollText aria-hidden className="size-[18px]" strokeWidth={1.75} />
            New research proposal
          </Link>
          <button className="btn-primary" onClick={create} disabled={busy}>
            <Plus aria-hidden className="size-[18px]" strokeWidth={1.75} />
            {busy ? "Creating…" : "New document"}
          </button>
        </div>
      </div>
      {docs.length === 0 ? (
        <div className="mt-10 flex flex-col items-start gap-4 border-t border-border py-10 sm:flex-row sm:items-center">
          {/* eslint-disable-next-line @next/next/no-img-element -- static SVG illustration */}
          <img src="/illustrations/sprout-pot.svg" alt="" width={220} height={280} className="h-auto w-28" />
          <div>
            <p className="text-lg font-medium">No documents yet</p>
            <p className="mt-1 max-w-md text-muted">
              Start a document and cite papers as you write, or plan a research proposal and let Claude write each section from your library.
            </p>
          </div>
        </div>
      ) : (
        <ul className="mt-6 grid gap-1">
          {docs.map((d) => (
            <li key={d.id} className="item-row">
              <span className="icon-tile">{d.kind === "proposal" ? <ScrollText aria-hidden className="size-[18px]" strokeWidth={1.75} /> : <FileText aria-hidden className="size-[18px]" strokeWidth={1.75} />}</span>
              <div className="min-w-0 flex-1">
                <Link href={`/app/writing/${d.id}`} className="stretched text-lg font-medium break-words">
                  {d.title}
                </Link>
                <p className="mt-1 text-sm text-muted">
                  {d.kind === "proposal" && <span className="mr-2 rounded-full bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent">Proposal</span>}
                  Edited {date.format(new Date(d.updatedAt))}
                </p>
              </div>
              <button className="btn-ghost relative z-10 min-h-10 px-3 text-sm hover:text-danger" onClick={() => remove(d)} aria-label={`Delete ${d.title}`}>
                <Trash2 aria-hidden className="size-4" strokeWidth={1.75} />
                <span className="sr-only sm:not-sr-only">Delete</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
