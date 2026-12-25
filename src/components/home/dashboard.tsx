import { ArrowUp, FileText, Library, ListOrdered, MessageCircleQuestion, PenLine, Plus, ScrollText, Telescope, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { RelativeTime } from "./relative-time";

export type Recent = {
  kind: "document" | "proposal" | "review" | "question" | "reading";
  id: string;
  title: string;
  href: string;
  at: string;
  /** Reviews: how much of the screening is done. Reading lists: how much is read. */
  progress?: { done: number; total: number; label: string };
};

const KIND: Record<Recent["kind"], { label: string; icon: LucideIcon }> = {
  document: { label: "Document", icon: FileText },
  proposal: { label: "Proposal", icon: ScrollText },
  review: { label: "Review", icon: Telescope },
  question: { label: "Question", icon: MessageCircleQuestion },
  reading: { label: "Reading list", icon: ListOrdered },
};

const word = (n: number, one: string, many: string) => (n === 1 ? one : many);

/** A coloured block that opens a section. */
function Tile({ href, count, label, icon: Icon, className }: { href: string; count: number; label: string; icon: LucideIcon; className: string }) {
  return (
    <Link
      href={href}
      className={`tile group flex min-h-32 flex-col justify-end p-4 transition-transform duration-200 ease-[var(--ease-enter)] hover:-translate-y-0.5 active:scale-[0.98] active:duration-0 sm:min-h-36 sm:p-6 motion-reduce:hover:translate-y-0 ${className}`}
    >
      <Icon aria-hidden className="absolute top-4 right-4 size-6 sm:top-6 sm:right-6 sm:size-7" strokeWidth={1.8} />
      <span className="text-[2.25rem] leading-none font-bold tracking-[-0.05em] tabular-nums sm:text-5xl">{count.toLocaleString()}</span>
      <span className="mt-1.5 text-sm font-semibold sm:text-lg">{label}</span>
    </Link>
  );
}

/** Home once setup is done: ask, the library, the other sections, and where you left off. */
export function Dashboard({
  greeting,
  counts,
  recent,
}: {
  greeting: string;
  counts: { papers: number; papersThisWeek: number; questions: number; reviews: number; documents: number; readingLists: number };
  recent: Recent[];
}) {
  return (
    <div>
      <h1 className="page-title">{greeting}</h1>
      <p className="page-lede">Your library is growing. What do you want to find out today?</p>

      <div className="mt-8 grid gap-3 sm:gap-4 lg:grid-cols-6">
        {/* Ask: the main thing you come here to do. */}
        <section aria-labelledby="ask-title" className="tile flex min-h-72 flex-col bg-field text-[var(--field-text)] grain lg:col-span-4 lg:row-span-2">
          <h2 id="ask-title" className="max-w-[16ch] text-[1.75rem] leading-[1.1] font-bold tracking-[-0.03em] sm:text-[2rem]">
            Ask anything across your {counts.papers.toLocaleString()} {word(counts.papers, "paper", "papers")}
          </h2>
          <p className="mt-2 max-w-[34ch] text-[var(--field-muted)]">Every answer cites the page it came from.</p>
          {/* eslint-disable-next-line @next/next/no-img-element -- static SVG illustration */}
          <img
            src="/illustrations/sprout-pot.svg"
            alt=""
            width={220}
            height={280}
            className="pointer-events-none absolute top-2 right-4 hidden h-auto w-44 sm:block xl:w-52"
          />
          <form action="/app/ask" className="relative mt-auto flex items-center gap-2 rounded-[18px] bg-[var(--field-text)] p-1.5 pl-5 sm:max-w-[70%]">
            <label htmlFor="home-question" className="sr-only">
              Your question
            </label>
            <input
              id="home-question"
              name="q"
              required
              maxLength={2000}
              autoComplete="off"
              placeholder="Type a question…"
              className="min-h-11 min-w-0 flex-1 bg-transparent text-base text-[#183021] outline-none placeholder:text-[#56645b]"
            />
            <button aria-label="Ask" className="btn-blossom size-11 shrink-0 p-0">
              <ArrowUp aria-hidden className="size-5" strokeWidth={2.2} />
            </button>
          </form>
        </section>

        {/* The library, in blossom pink. */}
        <section aria-labelledby="lib-title" className="tile flex min-h-60 flex-col bg-tile-pink lg:col-span-2 lg:row-span-2">
          <Library aria-hidden className="absolute top-6 right-6 size-7" strokeWidth={1.8} />
          <span className="text-[4.5rem] leading-[0.9] font-bold tracking-[-0.05em] tabular-nums">{counts.papers.toLocaleString()}</span>
          <h2 id="lib-title" className="mt-1.5 text-lg font-semibold">
            <Link href="/app/library" className="hover:underline hover:underline-offset-4">
              {word(counts.papers, "Paper", "Papers")} in your library
            </Link>
          </h2>
          <p className="text-sm text-[#3f4f45]">
            {counts.papersThisWeek > 0 ? `${counts.papersThisWeek.toLocaleString()} added this week` : "Nothing new this week"}
          </p>
          <Link href="/app/library" className="btn mt-auto bg-field text-[var(--field-text)] hover:bg-field-2">
            <Plus aria-hidden className="size-[18px]" strokeWidth={2} />
            Add papers
          </Link>
        </section>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4 lg:col-span-6">
          <Tile href="/app/reading" count={counts.readingLists} label={word(counts.readingLists, "Reading list", "Reading lists")} icon={ListOrdered} className="bg-tile-pink" />
          <Tile href="/app/reviews" count={counts.reviews} label={word(counts.reviews, "Review", "Reviews")} icon={Telescope} className="bg-tile-sage" />
          <Tile href="/app/writing" count={counts.documents} label={word(counts.documents, "Document", "Documents")} icon={PenLine} className="bg-tile-butter" />
          <Tile href="/app/ask" count={counts.questions} label={word(counts.questions, "Question", "Questions")} icon={MessageCircleQuestion} className="bg-tile-rose" />
        </div>
      </div>

      <section aria-labelledby="recent-title" className="mt-12">
        <h2 id="recent-title" className="section-title">
          Pick up where you left off
        </h2>
        {recent.length === 0 ? (
          <p className="mt-2 text-muted">Questions, reading lists, reviews and documents you work on will appear here.</p>
        ) : (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
            {recent.map((r) => {
              const { label, icon: Icon } = KIND[r.kind];
              const share = r.progress && r.progress.total > 0 ? r.progress.done / r.progress.total : null;
              return (
                <li
                  key={`${r.kind}-${r.id}`}
                  className="panel relative flex flex-col p-5 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-[color-mix(in_oklab,var(--border),var(--text)_20%)] motion-reduce:hover:translate-y-0"
                >
                  <span className="tag self-start">
                    <Icon aria-hidden className="size-3.5" strokeWidth={2} />
                    {label}
                  </span>
                  <Link href={r.href} className="stretched mt-3 line-clamp-2 text-[17px] leading-snug font-semibold">
                    {r.title}
                  </Link>
                  <span className="mt-1 text-sm text-muted">
                    {r.progress ? r.progress.label : <RelativeTime iso={r.at} />}
                  </span>
                  {share !== null && (
                    <span className="mt-auto block pt-4" aria-hidden>
                      <span className="meter block">
                        <span className="block h-full origin-left rounded-full bg-field dark:bg-blossom" style={{ transform: `scaleX(${share})` }} />
                      </span>
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
