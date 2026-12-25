import type { ReadingItem, ReadingStage } from "@/db/schema";
import type { MergedRecord } from "@/lib/discovery/merge";

export const DEPTHS = {
  /** A short way into a topic. */
  starter: { min: 5, max: 10, label: "Starter path" },
  /** A fuller reading for a thesis chapter or a review. */
  deep: { min: 12, max: 20, label: "Deep dive" },
} as const;
export type Depth = keyof typeof DEPTHS;

/** How many search hits Claude chooses from. */
export const MAX_CANDIDATES = 60;

/**
 * Shortlist search hits for Claude: hits found high up in a result list come
 * first, then hits several databases agree on, then well-cited ones. Hits
 * without a title, or with neither an abstract nor a way to fetch them, are left out.
 */
export function shortlist(records: MergedRecord[], max = MAX_CANDIDATES): MergedRecord[] {
  return records
    .filter((r) => r.title.trim().length > 8 && (r.abstract || r.doi || r.url || r.openAccessPdfUrl))
    .sort(
      (a, b) =>
        a.bestRank - b.bestRank ||
        b.sources.length - a.sources.length ||
        (b.citationCount ?? 0) - (a.citationCount ?? 0) ||
        Number(Boolean(b.abstract)) - Number(Boolean(a.abstract)),
    )
    .slice(0, max);
}

export type OrderPlan = {
  stages: ReadingStage[];
  /** Claude's picks in reading order; ids point into the candidate list ("P1", "P2", …). */
  picks: { id: string; stage: number; reason: string; focus?: string }[];
};

/** Candidate ids as Claude sees them. */
export const candidateId = (i: number) => `P${i + 1}`;

/**
 * Turn Claude's picks into reading-list items. Unknown or repeated ids are
 * dropped, stages are kept in order with empty ones removed, and papers are
 * numbered by stage first, then by the order Claude gave within the stage.
 */
export function buildItems(candidates: MergedRecord[], plan: OrderPlan, max: number): { stages: ReadingStage[]; items: ReadingItem[] } {
  const byId = new Map(candidates.map((c, i) => [candidateId(i), c]));
  const stageCount = Math.max(1, plan.stages.length);
  const seen = new Set<string>();
  const picks = plan.picks
    .map((p, position) => ({ ...p, id: p.id.trim().toUpperCase(), position }))
    .filter((p) => {
      if (!byId.has(p.id) || seen.has(p.id)) return false;
      seen.add(p.id);
      return true;
    })
    .map((p) => ({ ...p, stage: Math.min(stageCount - 1, Math.max(0, Math.round(p.stage) || 0)) }))
    .sort((a, b) => a.stage - b.stage || a.position - b.position)
    .slice(0, max);

  // Keep only stages that hold a paper, and renumber them.
  const fallback: ReadingStage = { title: "Reading", purpose: "" };
  const used = [...new Set(picks.map((p) => p.stage))].sort((a, b) => a - b);
  const remap = new Map(used.map((old, i) => [old, i]));
  const stages = used.map((old) => {
    const s = plan.stages[old] ?? fallback;
    return { title: s.title.trim().slice(0, 80) || fallback.title, purpose: s.purpose.trim().slice(0, 400) };
  });

  const items: ReadingItem[] = picks.map((p, i) => {
    const c = byId.get(p.id)!;
    return {
      key: c.key,
      order: i + 1,
      stage: remap.get(p.stage) ?? 0,
      reason: p.reason.trim().slice(0, 500),
      focus: p.focus?.trim().slice(0, 300) || undefined,
      title: c.title.slice(0, 1000),
      authors: c.authors.slice(0, 20),
      year: c.year,
      venue: c.venue?.slice(0, 300),
      abstract: c.abstract?.slice(0, 3000),
      doi: c.doi,
      url: c.url,
      openAccessPdfUrl: c.openAccessPdfUrl,
      citationCount: c.citationCount,
      sources: c.sources,
    };
  });
  return { stages, items };
}

/** "Ada Lovelace, Charles Babbage et al." */
export function shortAuthors(authors: string[]): string {
  if (!authors.length) return "Unknown authors";
  if (authors.length <= 2) return authors.join(", ");
  return `${authors[0]}, ${authors[1]} et al.`;
}
