"use client";

import { Check, ChevronDown, ExternalLink, LibraryBig, MessageCircleQuestion, Plus, RefreshCw, Trash2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client-api";
import { SOURCE_LABELS, type DiscoverySource } from "@/lib/discovery/types";
import { shortAuthors } from "@/lib/reading/order";
import type { ReadingListDetail, ReadingListItem } from "@/server/reading-lists";
import { LIST_STATUS } from "./reading-lists";

const STEPS = ["Planning the search", "Searching", "Choosing a reading order"];
const ease = [0.25, 1, 0.5, 1] as const;

function stepIndex(detail: string | null) {
  if (!detail) return 0;
  if (detail.startsWith("Searching")) return 1;
  if (detail.startsWith("Choosing")) return 2;
  return 0;
}

const STAGE_TILES = ["bg-tile-sage", "bg-tile-butter", "bg-tile-rose", "bg-tile-pink"];

export function ReadingListView({ initial }: { initial: ReadingListDetail }) {
  const router = useRouter();
  const [list, setList] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [adding, setAdding] = useState<string | "all" | null>(null);
  const gathering = list.status === "gathering";

  const refresh = useCallback(async () => {
    setList(await api<ReadingListDetail>(`/api/v1/reading-lists/${list.id}`));
  }, [list.id]);

  // Poll while gathering, and while added papers are still being read into the library.
  const processing = list.items.some((i) => i.library && (i.library.status === "queued" || i.library.status === "processing"));
  useEffect(() => {
    if (!gathering && !processing) return;
    const t = setInterval(() => void refresh().catch(() => undefined), gathering ? 2000 : 4000);
    return () => clearInterval(t);
  }, [gathering, processing, refresh]);

  // Animate the list in only when it arrives while the reader is watching.
  const [watched, setWatched] = useState(gathering);

  const read = list.items.filter((i) => i.read).length;
  const notInLibrary = list.items.filter((i) => !i.library).length;

  async function addToLibrary(keys?: string[]) {
    setAdding(keys ? keys[0] : "all");
    setError(null);
    setNotice(null);
    try {
      const res = await api<{ result: { added: number; linked: number; unavailable: number }; list: ReadingListDetail }>(
        `/api/v1/reading-lists/${list.id}/library`,
        { method: "POST", body: JSON.stringify(keys ? { keys } : {}) },
      );
      setList(res.list);
      const { added, linked, unavailable } = res.result;
      const parts = [
        added ? `Added ${added} ${added === 1 ? "paper" : "papers"} to your library` : null,
        linked ? `${linked} ${linked === 1 ? "was" : "were"} already there` : null,
        unavailable ? `${unavailable} couldn't be fetched` : null,
      ].filter(Boolean);
      if (!keys) setNotice(parts.length ? `${parts.join(". ")}.` : "Everything is already in your library.");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setAdding(null);
    }
  }

  async function toggleRead(item: ReadingListItem) {
    const next = !item.read;
    setList((l) => ({ ...l, items: l.items.map((i) => (i.key === item.key ? { ...i, read: next } : i)) }));
    try {
      await api(`/api/v1/reading-lists/${list.id}/items`, { method: "PATCH", body: JSON.stringify({ key: item.key, read: next }) });
    } catch (err) {
      setList((l) => ({ ...l, items: l.items.map((i) => (i.key === item.key ? { ...i, read: !next } : i)) }));
      setError((err as Error).message);
    }
  }

  async function gatherAgain() {
    setError(null);
    setNotice(null);
    try {
      setList(await api<ReadingListDetail>(`/api/v1/reading-lists/${list.id}/gather`, { method: "POST" }));
      setWatched(true);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function remove() {
    if (!confirm("Delete this reading list? Papers you added stay in your library.")) return;
    try {
      await api(`/api/v1/reading-lists/${list.id}`, { method: "DELETE" });
      router.push("/app/reading");
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div>
      <Link href="/app/reading" className="text-sm font-medium text-muted hover:text-text">
        ← Reading lists
      </Link>
      <div className="tile mt-3 flex flex-wrap items-start justify-between gap-4 bg-tile-butter sm:p-8">
        <div className="max-w-3xl min-w-0">
          <h1 className="text-[2rem] leading-[1.08] font-bold tracking-[-0.035em] break-words sm:text-[2.5rem]">{list.title}</h1>
          <p className="mt-2 text-[17px] text-[#4d4528]">{list.question}</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-sm font-semibold ${list.status === "failed" ? "bg-danger-soft text-danger" : "bg-white/70 text-tile-ink"}`}>
          {list.status === "ready" ? (list.depth === "deep" ? "Deep dive" : "Starter path") : LIST_STATUS[list.status]}
        </span>
      </div>

      {gathering && <Gathering detail={list.statusDetail} queries={list.queries} />}

      {(list.status === "failed" || error) && (
        <div role="alert" className="mt-4 flex flex-wrap items-center gap-3 rounded-[var(--r-control)] bg-danger-soft px-4 py-3 text-sm text-danger">
          <span>{error ?? list.statusDetail}</span>
          {list.status === "failed" && (
            <button className="btn-secondary min-h-9 px-3 text-sm" onClick={gatherAgain}>
              Try again
            </button>
          )}
        </div>
      )}

      {!gathering && list.items.length > 0 && (
        <>
          <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_320px]">
            <div className="panel p-6">
              <h2 className="section-title">How to read this</h2>
              <p className="mt-2 text-[17px] leading-relaxed">{list.overview}</p>
              <ol className="mt-5 flex flex-wrap gap-2" aria-label="Stages">
                {list.stages.map((s, i) => (
                  <li key={i} className={`rounded-full px-3 py-1 text-sm font-semibold text-tile-ink ${STAGE_TILES[i % STAGE_TILES.length]}`}>
                    {i + 1}. {s.title}
                  </li>
                ))}
              </ol>
            </div>
            <div className="panel flex flex-col p-6">
              <p className="text-sm font-semibold text-muted">Progress</p>
              <p className="mt-1 text-[2.5rem] leading-none font-bold tracking-[-0.04em] tabular-nums">
                {read}
                <span className="text-xl font-semibold text-muted"> of {list.items.length} read</span>
              </p>
              <span className="meter mt-4 block" aria-hidden>
                <span
                  className="block h-full origin-left rounded-full bg-field transition-transform duration-500 ease-[var(--ease-move)] dark:bg-blossom"
                  style={{ transform: `scaleX(${read / list.items.length})` }}
                />
              </span>
              <div className="mt-5 flex flex-col gap-2">
                <button className="btn-primary" onClick={() => addToLibrary()} disabled={adding !== null || notInLibrary === 0}>
                  <LibraryBig aria-hidden className="size-[18px]" strokeWidth={1.9} />
                  {notInLibrary === 0 ? "All in your library" : adding === "all" ? "Adding…" : `Add ${notInLibrary === list.items.length ? "all" : notInLibrary} to library`}
                </button>
                <Link href={`/app/ask?q=${encodeURIComponent(list.question)}`} className="btn-secondary">
                  <MessageCircleQuestion aria-hidden className="size-[18px]" strokeWidth={1.9} />
                  Ask about this
                </Link>
              </div>
            </div>
          </div>

          <AnimatePresence>
            {notice && (
              <motion.p
                role="status"
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2, ease }}
                className="mt-4 rounded-[var(--r-control)] bg-tile-sage px-4 py-3 text-sm text-tile-ink"
              >
                {notice}
              </motion.p>
            )}
          </AnimatePresence>

          <div className="mt-10 space-y-10">
            {list.stages.map((stage, s) => {
              const items = list.items.filter((i) => i.stage === s);
              if (!items.length) return null;
              return (
                <section key={s} aria-labelledby={`stage-${s}`}>
                  <div className="flex items-start gap-4">
                    <span aria-hidden className={`grid size-12 shrink-0 place-items-center rounded-[16px] text-lg font-bold text-tile-ink ${STAGE_TILES[s % STAGE_TILES.length]}`}>
                      {s + 1}
                    </span>
                    <div className="min-w-0">
                      <h2 id={`stage-${s}`} className="text-[1.5rem] leading-tight font-bold tracking-[-0.03em]">
                        {stage.title}
                      </h2>
                      {stage.purpose && <p className="mt-1 text-muted">{stage.purpose}</p>}
                    </div>
                  </div>
                  <ol className="mt-5 space-y-3">
                    {items.map((item) => (
                      <motion.li
                        key={item.key}
                        initial={watched ? { opacity: 0, y: 10 } : false}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.35, ease, delay: watched ? Math.min(item.order, 12) * 0.04 : 0 }}
                      >
                        <PaperCard item={item} adding={adding === item.key} onAdd={() => addToLibrary([item.key])} onToggleRead={() => toggleRead(item)} />
                      </motion.li>
                    ))}
                  </ol>
                </section>
              );
            })}
          </div>

          <footer className="mt-12 flex flex-wrap items-center gap-3 border-t-2 border-border pt-6 text-sm text-muted">
            {list.counts && (
              <span>
                Chosen from {list.counts.considered} of {list.counts.found} papers found
                {list.queries.length ? ` with ${list.queries.length} searches` : ""}.
                {list.counts.unavailable.length > 0 && ` Not searched this time: ${list.counts.unavailable.map((u) => SOURCE_LABELS[u.source as DiscoverySource] ?? u.source).join(", ")}.`}
              </span>
            )}
            <span className="ml-auto flex gap-2">
              <button className="btn-ghost min-h-10 px-3 text-sm" onClick={gatherAgain}>
                <RefreshCw aria-hidden className="size-4" strokeWidth={1.9} />
                Gather again
              </button>
              <button className="btn-ghost min-h-10 px-3 text-sm text-danger" onClick={remove}>
                <Trash2 aria-hidden className="size-4" strokeWidth={1.9} />
                Delete
              </button>
            </span>
          </footer>
        </>
      )}

      {list.status === "failed" && list.items.length === 0 && (
        <div className="mt-6 flex justify-end">
          <button className="btn-ghost min-h-10 px-3 text-sm text-danger" onClick={remove}>
            <Trash2 aria-hidden className="size-4" strokeWidth={1.9} />
            Delete
          </button>
        </div>
      )}
    </div>
  );
}

function Gathering({ detail, queries }: { detail: string | null; queries: string[] }) {
  const at = stepIndex(detail);
  return (
    <div className="panel mt-6 p-6" aria-live="polite">
      <ol className="flex flex-wrap gap-2">
        {STEPS.map((s, i) => (
          <li
            key={s}
            className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold transition-colors duration-300 ${
              i < at ? "bg-tile-sage text-tile-ink" : i === at ? "bg-field text-[var(--field-text)]" : "bg-surface-2 text-muted"
            }`}
          >
            {i < at ? <Check aria-hidden className="size-4" strokeWidth={2.4} /> : <span className="tabular-nums">{i + 1}</span>}
            {s}
          </li>
        ))}
      </ol>
      <p className="mt-5 text-[17px] font-semibold">{detail ?? "Starting"}…</p>
      <span className="meter mt-3 block overflow-hidden" aria-hidden>
        <span className="block h-full w-1/3 sweep rounded-full bg-field dark:bg-blossom" />
      </span>
      {queries.length > 0 && (
        <div className="mt-5">
          <p className="text-sm text-muted">Searching for</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {queries.map((q) => (
              <li key={q} className="tag">
                {q}
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="mt-5 text-sm text-muted">This usually takes under a minute. You can leave this page; the list keeps gathering.</p>
    </div>
  );
}

function PaperCard({ item, adding, onAdd, onToggleRead }: { item: ReadingListItem; adding: boolean; onAdd: () => void; onToggleRead: () => void }) {
  const [open, setOpen] = useState(false);
  const link = item.doi ? `https://doi.org/${item.doi}` : item.url ?? item.openAccessPdfUrl;
  const meta = [shortAuthors(item.authors), item.year, item.venue].filter(Boolean).join(" · ");
  const lib = item.library;
  const libBusy = lib && (lib.status === "queued" || lib.status === "processing");

  return (
    <article className={`panel flex gap-4 p-5 transition-opacity duration-300 sm:gap-5 ${item.read ? "opacity-70" : ""}`}>
      <button
        onClick={onToggleRead}
        aria-pressed={Boolean(item.read)}
        aria-label={item.read ? `Mark “${item.title}” as unread` : `Mark “${item.title}” as read`}
        title={item.read ? "Read" : "Mark as read"}
        className={`relative grid size-11 shrink-0 place-items-center rounded-full border-2 text-[15px] font-bold tabular-nums transition-[background-color,border-color,color,transform] duration-200 active:scale-[0.92] ${
          item.read ? "border-field bg-field text-[var(--field-text)] dark:border-blossom dark:bg-blossom dark:text-[var(--blossom-fg)]" : "border-border hover:border-text"
        }`}
      >
        <AnimatePresence initial={false} mode="popLayout">
          {item.read ? (
            <motion.span key="tick" initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0 }} transition={{ duration: 0.18, ease }}>
              <Check aria-hidden className="size-5" strokeWidth={2.6} />
            </motion.span>
          ) : (
            <motion.span key="n" initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0 }} transition={{ duration: 0.18, ease }}>
              {item.order}
            </motion.span>
          )}
        </AnimatePresence>
      </button>

      <div className="min-w-0 flex-1">
        <h3 className="text-[17px] leading-snug font-semibold break-words">{item.title}</h3>
        <p className="mt-1 text-sm text-muted">{meta}</p>
        <p className="mt-3 leading-relaxed">{item.reason}</p>
        {item.focus && (
          <p className="mt-2 text-sm">
            <span className="font-semibold text-[var(--cite)]">Look for: </span>
            {item.focus}
          </p>
        )}

        <AnimatePresence initial={false}>
          {open && item.abstract && (
            <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.14 } }} transition={{ duration: 0.2, ease }}>
              <p className="mt-3 rounded-[var(--r-control)] bg-surface-2 p-4 text-sm leading-relaxed">{item.abstract}</p>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {lib ? (
            <Link href={`/app/library/${lib.id}`} className="btn-secondary min-h-10 px-3.5 text-sm">
              <LibraryBig aria-hidden className="size-4" strokeWidth={1.9} />
              {libBusy ? "Reading into library…" : lib.status === "failed" ? "In library (couldn't read)" : "Open in library"}
            </Link>
          ) : (
            <button className="btn-secondary min-h-10 px-3.5 text-sm" onClick={onAdd} disabled={adding}>
              <Plus aria-hidden className="size-4" strokeWidth={2} />
              {adding ? "Adding…" : "Add to library"}
            </button>
          )}
          {item.abstract && (
            <button className="btn-ghost min-h-10 px-3 text-sm" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
              <ChevronDown aria-hidden className={`size-4 transition-transform duration-200 ${open ? "rotate-180" : ""}`} strokeWidth={2} />
              Abstract
            </button>
          )}
          {link && (
            <a href={link} target="_blank" rel="noreferrer" className="btn-ghost min-h-10 px-3 text-sm">
              <ExternalLink aria-hidden className="size-4" strokeWidth={1.9} />
              {item.doi ? "DOI" : "Source"}
            </a>
          )}
          {item.citationCount !== undefined && <span className="ml-auto text-sm text-muted tabular-nums">{item.citationCount.toLocaleString()} citations</span>}
        </div>
      </div>
    </article>
  );
}
