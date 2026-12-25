export const QUEUE_NAME = "jobiza";
export type JobName = "ping" | "ingest-paper" | "review-step" | "gather-reading";
export type IngestJob = { paperId: string };
export type GatherJob = { listId: string };
export type ReviewStepJob = { reviewId: string; step: "run" | "search" | "ai-screen" | "retrieve" | "extract" | "synthesize" };
