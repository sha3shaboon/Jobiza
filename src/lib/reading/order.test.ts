import { describe, expect, it } from "vitest";
import type { MergedRecord } from "@/lib/discovery/merge";
import { buildItems, candidateId, shortAuthors, shortlist } from "./order";

const rec = (n: number, extra: Partial<MergedRecord> = {}): MergedRecord => ({
  key: `doi:10.1/${n}`,
  title: `A study of something number ${n}`,
  authors: ["A. Author", "B. Author", "C. Author"],
  year: 2000 + n,
  doi: `10.1/${n}`,
  abstract: `Abstract ${n}`,
  sources: ["openalex"],
  sourceIds: { openalex: `W${n}` },
  bestRank: n,
  ...extra,
});

describe("shortlist", () => {
  it("drops hits with no title or no way to read them, and ranks the rest", () => {
    const records = [
      rec(3),
      rec(1, { sources: ["openalex", "pubmed"] }),
      rec(1, { key: "x", citationCount: 5 }),
      rec(2, { title: "Short" }),
      rec(0, { key: "none", doi: undefined, abstract: undefined, url: undefined }),
    ];
    const out = shortlist(records, 10);
    expect(out.map((r) => r.key)).toEqual(["doi:10.1/1", "x", "doi:10.1/3"]);
  });

  it("caps the number of candidates", () => {
    expect(shortlist(Array.from({ length: 80 }, (_, i) => rec(i)), 60)).toHaveLength(60);
  });
});

describe("buildItems", () => {
  const candidates = [rec(1), rec(2), rec(3), rec(4)];

  it("numbers papers by stage, then by Claude's order within a stage", () => {
    const { stages, items } = buildItems(
      candidates,
      {
        stages: [
          { title: "Foundations", purpose: "The basics." },
          { title: "Key studies", purpose: "The core." },
        ],
        picks: [
          { id: candidateId(2), stage: 1, reason: "Core study." },
          { id: candidateId(0), stage: 0, reason: "Review first.", focus: "Definitions" },
          { id: candidateId(1), stage: 1, reason: "Builds on P3." },
        ],
      },
      10,
    );
    expect(stages.map((s) => s.title)).toEqual(["Foundations", "Key studies"]);
    expect(items.map((i) => [i.order, i.stage, i.key])).toEqual([
      [1, 0, "doi:10.1/1"],
      [2, 1, "doi:10.1/3"],
      [3, 1, "doi:10.1/2"],
    ]);
    expect(items[0].focus).toBe("Definitions");
  });

  it("ignores unknown and repeated ids, clamps stages and drops empty ones", () => {
    const { stages, items } = buildItems(
      candidates,
      {
        stages: [
          { title: "Empty", purpose: "" },
          { title: "Used", purpose: "" },
        ],
        picks: [
          { id: "p2", stage: 7, reason: "Out-of-range stage." },
          { id: "P2", stage: 1, reason: "Repeat." },
          { id: "P99", stage: 0, reason: "Unknown." },
        ],
      },
      10,
    );
    expect(stages).toEqual([{ title: "Used", purpose: "" }]);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ order: 1, stage: 0, key: "doi:10.1/2", reason: "Out-of-range stage." });
  });

  it("keeps at most the requested number of papers", () => {
    const { items } = buildItems(
      candidates,
      { stages: [{ title: "All", purpose: "" }], picks: candidates.map((_, i) => ({ id: candidateId(i), stage: 0, reason: "r" })) },
      2,
    );
    expect(items.map((i) => i.order)).toEqual([1, 2]);
  });
});

describe("shortAuthors", () => {
  it("shortens long author lists", () => {
    expect(shortAuthors([])).toBe("Unknown authors");
    expect(shortAuthors(["A", "B"])).toBe("A, B");
    expect(shortAuthors(["A", "B", "C"])).toBe("A, B et al.");
  });
});
