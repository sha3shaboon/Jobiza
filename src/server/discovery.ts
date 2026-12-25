import "server-only";
import { searchArxiv } from "@/lib/discovery/arxiv";
import { searchOpenAlex } from "@/lib/discovery/openalex";
import { searchPubmed } from "@/lib/discovery/pubmed";
import { searchSemanticScholar } from "@/lib/discovery/semantic-scholar";
import type { DiscoveredRecord, DiscoverySource, SearchOptions } from "@/lib/discovery/types";
import { env } from "@/lib/env";

export const ALL_SOURCES: DiscoverySource[] = ["openalex", "semantic_scholar", "arxiv", "pubmed"];

/** One search function per database, with the server's API keys where set. */
export function searchers(): Record<DiscoverySource, (q: SearchOptions) => Promise<DiscoveredRecord[]>> {
  const e = process.env;
  return {
    openalex: (o) => searchOpenAlex(o, { apiKey: e.OPENALEX_API_KEY, mailto: env().CONTACT_EMAIL }),
    semantic_scholar: (o) => searchSemanticScholar(o, { apiKey: e.SEMANTIC_SCHOLAR_API_KEY }),
    arxiv: (o) => searchArxiv(o),
    pubmed: (o) => searchPubmed(o, { apiKey: e.NCBI_API_KEY }),
  };
}
