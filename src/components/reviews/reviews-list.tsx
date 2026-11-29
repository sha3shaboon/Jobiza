"use client";

import { Telescope } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client-api";
import type { listReviews } from "@/server/reviews";

type Summary = Awaited<ReturnType<typeof listReviews>>[number];

const MODES = [
  {
    id: "agentic",
    title: "Research it for me",
    body: "Jobiza plans the searches, screens hundreds of abstracts, reads the most relevant studies and writes a cited synthesis. Takes a few minutes.",
  },
  {
    id: "screening",
    title: "I'll screen the papers",
    body: "You set the criteria and decide on every paper, with Claude's suggestions alongside. Keeps a PRISMA log for systematic reviews.",
  },
] as const;

export const STATUS_TEXT: Record<string, string> = {
  draft: "Draft",
  searching: "Searching",
  screening: "Screening",
  retrieving: "Reading studies",
  extracting: "Filling table",
  synthesizing: "Writing synthesis",
  ready: "Ready",
  failed: "Needs attention",
};

export function ReviewsList({ initialReviews }: { initialReviews: Summary[] }) {
  const router = useRouter();
  const [question, setQuestion] = useState("");
  const [mode, setMode] = useState<"agentic" | "screening">("agentic");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { review } = await api<{ review: { id: string } }>("/api/v1/reviews", {
        method: "POST",
        body: JSON.stringify({ question, mode }),
      });
      router.push(`/app/reviews/${review.id}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <div>
      <h1 className="page-title">Literature reviews</h1>
      <p className="page-lede">Search OpenAlex, Semantic Scholar, arXiv and PubMed, and turn what you find into a cited synthesis.</p>

      <form onSubmit={create} className="tile grain mt-8 bg-field p-6 text-[var(--field-text)] sm:p-8">
        <label htmlFor="question" className="block max-w-[24ch] text-[1.75rem] leading-[1.1] font-bold tracking-[-0.03em]">
          What&apos;s your research question?
        </label>
        <textarea
          id="question"
          name="question"
          rows={2}
          required
          minLength={10}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Does sleep deprivation affect memory consolidation in adolescents?"
          className="input mt-5 resize-y border-transparent bg-[var(--field-text)] py-3 text-[#183021] placeholder:text-[#56645b] focus:border-blossom"
        />
        <fieldset className="mt-5">
          <legend className="mb-2 text-sm font-semibold text-[var(--field-muted)]">How do you want to work?</legend>
          <div className="grid gap-3 md:grid-cols-2">
            {MODES.map((m) => (
              <label
                key={m.id}
                className={`flex cursor-pointer gap-3 rounded-[18px] border-2 p-4 transition-colors duration-150 ${
                  mode === m.id ? "border-blossom bg-blossom text-[var(--blossom-fg)]" : "border-[var(--field-border)] hover:bg-field-2"
                }`}
              >
                <input type="radio" name="mode" value={m.id} checked={mode === m.id} onChange={() => setMode(m.id)} className="mt-1 accent-[#183021]" />
                <span>
                  <span className="block font-semibold">{m.title}</span>
                  <span className={`mt-1 block text-sm leading-relaxed ${mode === m.id ? "text-[#3f4f45]" : "text-[var(--field-muted)]"}`}>{m.body}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        {error && (
          <p role="alert" className="mt-4 rounded-[var(--r-control)] bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
            {error}
          </p>
        )}
        <button className="btn-blossom mt-6" disabled={busy || question.trim().length < 10}>
          <Telescope aria-hidden className="size-[18px]" strokeWidth={1.9} />
          {busy ? "Starting…" : mode === "agentic" ? "Start researching" : "Set up the review"}
        </button>
      </form>

      <section aria-labelledby="past" className="mt-12">
        <h2 id="past" className="section-title">
          Your reviews
        </h2>
        {initialReviews.length === 0 ? (
          <p className="mt-2 text-muted">Reviews you start will be listed here.</p>
        ) : (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
            {initialReviews.map((r) => (
              <li key={r.id} className="panel relative flex flex-col p-5 transition-[border-color] duration-200 hover:border-[color-mix(in_oklab,var(--border),var(--text)_20%)]">
                <div className="flex items-center justify-between gap-3">
                  <span className="tag">
                    <Telescope aria-hidden className="size-3.5" strokeWidth={2} />
                    {r.mode === "agentic" ? "Researched by Jobiza" : "Screened by you"}
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      r.status === "ready" ? "bg-tile-sage text-tile-ink" : r.status === "failed" ? "bg-danger-soft text-danger" : "bg-surface-2 text-muted"
                    }`}
                  >
                    {STATUS_TEXT[r.status]}
                  </span>
                </div>
                <Link href={`/app/reviews/${r.id}`} className="stretched mt-3 line-clamp-2 text-[17px] leading-snug font-semibold break-words">
                  {r.title}
                </Link>
                <p className="mt-1 text-sm text-muted">{r.records ? `${r.records} records, ${r.included} included` : "No records yet"}</p>
                {r.records > 0 && (
                  <span className="mt-auto block pt-4" aria-hidden>
                    <span className="meter block">
                      <span className="block h-full origin-left rounded-full bg-field dark:bg-blossom" style={{ transform: `scaleX(${r.screened / r.records})` }} />
                    </span>
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
