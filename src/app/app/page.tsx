import type { Metadata } from "next";
import Link from "next/link";
import { isDesktop } from "@/lib/env";
import { Dashboard as Overview } from "@/components/home/dashboard";
import { listConversations } from "@/server/chat";
import { listDocuments } from "@/server/documents";
import { libraryCounts } from "@/server/library";
import { listReadingLists } from "@/server/reading-lists";
import { listReviews } from "@/server/reviews";
import { requireSession } from "@/server/session";
import { getSettings } from "@/server/settings";

export const metadata: Metadata = { title: "Home" };

export default async function Home() {
  const { user } = await requireSession();
  const [settings, library] = await Promise.all([getSettings(user.id), libraryCounts(user.id)]);
  const steps = [
    // The desktop app has no account to create.
    ...(isDesktop() ? [] : [{ done: true, title: "Create your account", detail: "Done.", href: null }]),
    {
      done: settings.hasApiKey,
      title: "Add your Anthropic API key",
      detail: "Jobiza uses your own key, so you only pay for what you use.",
      href: "/app/settings",
    },
    {
      done: Boolean(settings.model),
      title: "Choose a Claude model",
      detail: "Pick the model that answers your questions. You can change it any time.",
      href: "/app/settings",
    },
    {
      done: library.total > 0,
      title: "Add your first paper",
      detail: "Upload a PDF, or import one by DOI or link.",
      href: "/app/library",
    },
  ];
  const next = steps.find((s) => !s.done && s.href);
  const greeting = user.name === "You" ? "Welcome" : `Hello, ${user.name.split(" ")[0]}`;

  // Once everything is set up, home becomes a place to pick up where you left off.
  if (steps.every((s) => s.done)) {
    const [documents, reviews, conversations, readingLists] = await Promise.all([
      listDocuments(user.id),
      listReviews(user.id),
      listConversations(user.id),
      listReadingLists(user.id),
    ]);
    const recent = [
      ...documents.map((d) => ({ kind: d.kind === "proposal" ? ("proposal" as const) : ("document" as const), id: d.id, title: d.title, href: `/app/writing/${d.id}`, at: d.updatedAt })),
      ...reviews.map((r) => ({
        kind: "review" as const,
        id: r.id,
        title: r.title,
        href: `/app/reviews/${r.id}`,
        at: r.updatedAt,
        progress:
          r.records > 0
            ? { done: r.screened, total: r.records, label: r.screened < r.records ? `${(r.records - r.screened).toLocaleString()} of ${r.records.toLocaleString()} papers left to screen` : `${r.included.toLocaleString()} papers included` }
            : undefined,
      })),
      ...readingLists.map((l) => ({
        kind: "reading" as const,
        id: l.id,
        title: l.title,
        href: `/app/reading/${l.id}`,
        at: l.updatedAt,
        progress: l.papers > 0 ? { done: l.read, total: l.papers, label: `${l.read} of ${l.papers} papers read` } : undefined,
      })),
      ...conversations.map((c) => ({ kind: "question" as const, id: c.id, title: c.title, href: `/app/ask/${c.id}`, at: c.updatedAt })),
    ]
      .sort((a, b) => b.at.localeCompare(a.at))
      .slice(0, 6);
    return (
      <Overview
        greeting={greeting}
        counts={{ papers: library.total, papersThisWeek: library.thisWeek, questions: conversations.length, reviews: reviews.length, documents: documents.length, readingLists: readingLists.length }}
        recent={recent}
      />
    );
  }

  return (
    <div className="grid gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div>
        <h1 className="page-title">{greeting}</h1>
        <p className="page-lede">{`${steps.length === 4 ? "Four" : "Three"} steps and your library is ready to grow.`}</p>

        <ol className="mt-8 grid gap-3">
          {steps.map((s, i) => (
            <li
              key={s.title}
              className={`grid grid-cols-[2.75rem_1fr] gap-x-4 rounded-[var(--r-card)] p-5 ${s === next ? "bg-field text-[var(--field-text)] grain relative" : "panel"}`}
            >
              <span
                className={`flex size-11 items-center justify-center rounded-[14px] text-base font-bold ${
                  s.done ? "bg-tile-sage text-tile-ink" : s === next ? "bg-blossom text-[var(--blossom-fg)]" : "bg-surface-2 text-muted"
                }`}
              >
                {s.done ? (
                  <svg width="18" height="18" viewBox="0 0 16 16" aria-hidden>
                    <path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                ) : (
                  i + 1
                )}
                <span className="sr-only">{s.done ? "Done:" : "To do:"}</span>
              </span>
              <div className="self-center">
                <h2 className={`text-lg font-semibold ${s.done ? "text-muted line-through decoration-1" : ""}`}>{s.title}</h2>
                {!s.done && <p className={`mt-1 ${s === next ? "text-[var(--field-muted)]" : "text-muted"}`}>{s.detail}</p>}
                {!s.done && s.href && s === next && (
                  <Link href={s.href} className="btn-blossom mt-4">
                    {s.title}
                  </Link>
                )}
              </div>
            </li>
          ))}
        </ol>
      </div>

      <aside aria-label="Your library" className="tile flex flex-col self-start bg-tile-pink">
        {/* eslint-disable-next-line @next/next/no-img-element -- static SVG illustration with filters */}
        <img src="/illustrations/sprout-pot.svg" alt="" width={220} height={280} className="h-auto w-36" />
        {library.total === 0 ? (
          <>
            <h2 className="mt-4 text-xl font-bold tracking-[-0.02em]">Your library is empty</h2>
            <p className="mt-1 text-[#3f4f45]">Papers you add show up here, ready to answer questions with the page they came from.</p>
          </>
        ) : (
          <>
            <h2 className="mt-4 text-xl font-bold tracking-[-0.02em]">
              {library.total} {library.total === 1 ? "paper" : "papers"} in your library
            </h2>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link href="/app/ask" className="btn bg-field text-[var(--field-text)] hover:bg-field-2">
                Ask a question
              </Link>
              <Link href="/app/library" className="btn border-2 border-[#183021]/20 text-tile-ink hover:bg-white/40">
                Open library
              </Link>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
