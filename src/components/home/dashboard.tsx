import { FileText, Library, MessageCircleQuestion, PenLine, ScrollText, Telescope, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { RelativeTime } from "./relative-time";

type Recent = { kind: "document" | "proposal" | "review" | "question"; id: string; title: string; href: string; at: string };

const KIND: Record<Recent["kind"], { label: string; icon: LucideIcon }> = {
  document: { label: "Document", icon: FileText },
  proposal: { label: "Proposal", icon: ScrollText },
  review: { label: "Literature review", icon: Telescope },
  question: { label: "Question", icon: MessageCircleQuestion },
};

const plural = (n: number, one: string, many: string) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

/** Home once setup is done: the four things you do here, and where you left off. */
export function Dashboard({
  greeting,
  counts,
  recent,
}: {
  greeting: string;
  counts: { papers: number; questions: number; reviews: number; documents: number };
  recent: Recent[];
}) {
  const actions: { href: string; title: string; detail: string; count: string; icon: LucideIcon }[] = [
    { href: "/app/library", title: "Library", detail: "Add PDFs, DOIs and links", count: plural(counts.papers, "paper", "papers"), icon: Library },
    { href: "/app/ask", title: "Ask", detail: "Answers that cite the page", count: plural(counts.questions, "question", "questions"), icon: MessageCircleQuestion },
    { href: "/app/reviews", title: "Literature reviews", detail: "Search, screen and synthesise", count: plural(counts.reviews, "review", "reviews"), icon: Telescope },
    { href: "/app/writing", title: "Writing", detail: "Drafts, proposals and exports", count: plural(counts.documents, "document", "documents"), icon: PenLine },
  ];

  return (
    <div className="mx-auto grid max-w-6xl gap-x-12 gap-y-10 xl:grid-cols-[minmax(0,1fr)_15rem]">
      <div className="min-w-0">
        <h1 className="text-3xl font-semibold tracking-[-0.02em] text-balance">{greeting}</h1>
        <p className="mt-2 text-lg text-muted text-pretty">Your library is growing. Pick up where you left off, or start something new.</p>

        <ul className="mt-8 grid gap-3 sm:grid-cols-2">
          {actions.map(({ href, title, detail, count, icon: Icon }) => (
            <li key={href}>
              <Link
                href={href}
                className="group flex h-full items-start gap-4 rounded-[14px] border border-border bg-surface p-4 transition-[background-color,border-color,transform] duration-200 hover:border-[color-mix(in_oklab,var(--accent),transparent_70%)] hover:bg-surface-2 active:scale-[0.99] active:duration-0"
              >
                <span className="icon-tile transition-colors duration-200 group-hover:bg-accent group-hover:text-accent-fg">
                  <Icon aria-hidden className="size-5" strokeWidth={1.75} />
                </span>
                <span className="min-w-0">
                  <span className="block font-medium">{title}</span>
                  <span className="block text-sm text-muted">{detail}</span>
                  <span className="mt-2 block text-sm font-medium tabular-nums text-accent">{count}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>

        <section aria-labelledby="recent-title" className="mt-12">
          <h2 id="recent-title" className="text-lg font-medium">
            Pick up where you left off
          </h2>
          {recent.length === 0 ? (
            <p className="mt-2 text-muted">Questions, reviews and documents you work on will appear here.</p>
          ) : (
            <ul className="mt-3 grid gap-1">
              {recent.map((r) => {
                const { label, icon: Icon } = KIND[r.kind];
                return (
                  <li key={`${r.kind}-${r.id}`} className="item-row">
                    <span className="icon-tile">
                      <Icon aria-hidden className="size-[18px]" strokeWidth={1.75} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <Link href={r.href} className="stretched block truncate font-medium">
                        {r.title}
                      </Link>
                      <span className="block text-sm text-muted">
                        {label} · <RelativeTime iso={r.at} />
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <aside aria-hidden className="hidden xl:block xl:pt-24">
        {/* eslint-disable-next-line @next/next/no-img-element -- static SVG illustration */}
        <img src="/illustrations/sprout-pot.svg" alt="" width={220} height={280} className="h-auto w-44" />
      </aside>
    </div>
  );
}
