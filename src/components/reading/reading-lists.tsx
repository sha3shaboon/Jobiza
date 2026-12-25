"use client";

import { ListOrdered, Sparkles } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client-api";
import type { ReadingListSummary } from "@/server/reading-lists";

const DEPTHS = [
  { id: "starter", label: "Starter path", hint: "5–10 papers to get into a topic" },
  { id: "deep", label: "Deep dive", hint: "12–20 papers for a chapter or a review" },
] as const;

const EXAMPLES = [
  "How do large language models handle long documents?",
  "An app that nudges students to sleep before exams",
  "Does urban green space improve mental health?",
];

export const LIST_STATUS: Record<string, string> = { gathering: "Gathering", ready: "Ready", failed: "Needs attention" };

export function ReadingLists({ initialLists }: { initialLists: ReadingListSummary[] }) {
  const router = useRouter();
  const [question, setQuestion] = useState("");
  const [depth, setDepth] = useState<"starter" | "deep">("starter");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { list } = await api<{ list: { id: string } }>("/api/v1/reading-lists", { method: "POST", body: JSON.stringify({ question, depth }) });
      router.push(`/app/reading/${list.id}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <div>
      <h1 className="page-title">Reading lists</h1>
      <p className="page-lede">Describe a question or an idea. Jobiza gathers papers from four databases and suggests the order to read them in.</p>

      <form onSubmit={create} className="tile grain mt-8 bg-tile-pink sm:p-8">
        <label htmlFor="question" className="block max-w-[26ch] text-[1.75rem] leading-[1.1] font-bold tracking-[-0.03em]">
          What do you want to read up on?
        </label>
        <textarea
          id="question"
          name="question"
          rows={2}
          required
          minLength={10}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="A question you're asking, or an idea you're exploring"
          className="input mt-5 resize-y border-transparent bg-white py-3 text-[#183021] placeholder:text-[#6b5560] focus:border-field"
        />
        <div className="mt-3 flex flex-wrap gap-2">
          {EXAMPLES.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => setQuestion(ex)}
              className="rounded-full bg-white/60 px-3 py-1.5 text-left text-sm text-tile-ink transition-[background-color,transform] duration-150 hover:bg-white active:scale-[0.97]"
            >
              {ex}
            </button>
          ))}
        </div>

        <fieldset className="mt-6">
          <legend className="mb-2 text-sm font-semibold">How much reading?</legend>
          <div role="radiogroup" className="inline-flex flex-wrap gap-1 rounded-full bg-white/60 p-1">
            {DEPTHS.map((d) => (
              <button
                key={d.id}
                type="button"
                role="radio"
                aria-checked={depth === d.id}
                onClick={() => setDepth(d.id)}
                className={`relative min-h-10 rounded-full px-4 text-[15px] font-medium transition-colors duration-200 ${depth === d.id ? "text-[var(--field-text)]" : "text-tile-ink"}`}
              >
                {depth === d.id && (
                  <motion.span layoutId="depth-pill" aria-hidden className="absolute inset-0 rounded-full bg-field" transition={{ duration: 0.25, ease: [0.25, 1, 0.5, 1] }} />
                )}
                <span className="relative">{d.label}</span>
              </button>
            ))}
          </div>
          <p className="mt-2 text-sm text-[#5b4651]">{DEPTHS.find((d) => d.id === depth)!.hint}</p>
        </fieldset>

        {error && (
          <p role="alert" className="mt-4 rounded-[var(--r-control)] bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
            {error}
          </p>
        )}
        <button className="btn-primary mt-6" disabled={busy || question.trim().length < 10}>
          <Sparkles aria-hidden className="size-[18px]" strokeWidth={1.9} />
          {busy ? "Starting…" : "Gather papers"}
        </button>
      </form>

      <section aria-labelledby="lists" className="mt-12">
        <h2 id="lists" className="section-title">
          Your reading lists
        </h2>
        {initialLists.length === 0 ? (
          <p className="mt-2 text-muted">Lists you gather will be listed here.</p>
        ) : (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
            {initialLists.map((l) => (
              <li key={l.id} className="panel relative flex flex-col p-5 transition-[border-color] duration-200 hover:border-[color-mix(in_oklab,var(--border),var(--text)_20%)]">
                <div className="flex items-center justify-between gap-3">
                  <span className="tag">
                    <ListOrdered aria-hidden className="size-3.5" strokeWidth={2} />
                    {l.depth === "deep" ? "Deep dive" : "Starter path"}
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      l.status === "ready" ? "bg-tile-sage text-tile-ink" : l.status === "failed" ? "bg-danger-soft text-danger" : "bg-surface-2 text-muted"
                    }`}
                  >
                    {LIST_STATUS[l.status]}
                  </span>
                </div>
                <Link href={`/app/reading/${l.id}`} className="stretched mt-3 line-clamp-2 text-[17px] leading-snug font-semibold break-words">
                  {l.title}
                </Link>
                <p className="mt-1 text-sm text-muted">{l.papers ? `${l.read} of ${l.papers} read` : l.status === "gathering" ? l.statusDetail ?? "Gathering papers" : "No papers yet"}</p>
                {l.papers > 0 && (
                  <span className="mt-auto block pt-4" aria-hidden>
                    <span className="meter block">
                      <span className="block h-full origin-left rounded-full bg-field dark:bg-blossom" style={{ transform: `scaleX(${l.read / l.papers})` }} />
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
