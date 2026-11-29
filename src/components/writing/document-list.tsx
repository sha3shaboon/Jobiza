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
    <div>
      <h1 className="page-title">Writing</h1>
      <p className="page-lede">Draft with citations from your library, check every claim, and export to Word, PDF or LaTeX.</p>

      <div className="mt-8 grid gap-3 sm:grid-cols-2 sm:gap-4">
        <button
          onClick={create}
          disabled={busy}
          className="tile flex min-h-40 flex-col items-start bg-tile-butter text-left transition-transform duration-200 ease-[var(--ease-enter)] hover:-translate-y-0.5 active:scale-[0.98] active:duration-0 disabled:opacity-60 motion-reduce:hover:translate-y-0"
        >
          <Plus aria-hidden className="absolute top-6 right-6 size-7" strokeWidth={1.8} />
          <span className="mt-auto pr-10 text-2xl font-bold tracking-[-0.03em]">{busy ? "Creating…" : "New document"}</span>
          <span className="mt-1 text-sm text-[#3f4f45]">A blank page. Cite papers from your library as you write.</span>
        </button>
        <Link
          href="/app/writing/proposal/new"
          className="tile flex min-h-40 flex-col items-start bg-tile-sage transition-transform duration-200 ease-[var(--ease-enter)] hover:-translate-y-0.5 active:scale-[0.98] active:duration-0 motion-reduce:hover:translate-y-0"
        >
          <ScrollText aria-hidden className="absolute top-6 right-6 size-7" strokeWidth={1.8} />
          <span className="mt-auto pr-10 text-2xl font-bold tracking-[-0.03em]">New research proposal</span>
          <span className="mt-1 text-sm text-[#3f4f45]">Plan it with Claude, then have each section written from your library.</span>
        </Link>
      </div>

      <section aria-labelledby="docs-title" className="mt-12">
        <h2 id="docs-title" className="section-title">
          Your documents
        </h2>
        {docs.length === 0 ? (
          <p className="mt-2 text-muted">Documents and proposals you start will be listed here.</p>
        ) : (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
            {docs.map((d) => (
              <li key={d.id} className="panel relative flex flex-col p-5 transition-[border-color] duration-200 hover:border-[color-mix(in_oklab,var(--border),var(--text)_20%)]">
                <div className="flex items-start justify-between gap-3">
                  <span className="tag">
                    {d.kind === "proposal" ? <ScrollText aria-hidden className="size-3.5" strokeWidth={2} /> : <FileText aria-hidden className="size-3.5" strokeWidth={2} />}
                    {d.kind === "proposal" ? "Proposal" : "Document"}
                  </span>
                  <button className="btn-ghost relative z-10 -mt-2 -mr-2 size-10 min-h-10 p-0 hover:text-danger" onClick={() => remove(d)} aria-label={`Delete ${d.title}`} title="Delete">
                    <Trash2 aria-hidden className="size-[18px]" strokeWidth={1.8} />
                  </button>
                </div>
                <Link href={`/app/writing/${d.id}`} className="stretched mt-2 line-clamp-2 text-[17px] leading-snug font-semibold break-words">
                  {d.title}
                </Link>
                <p className="mt-1 text-sm text-muted">Edited {date.format(new Date(d.updatedAt))}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
