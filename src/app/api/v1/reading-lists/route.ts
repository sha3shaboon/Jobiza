import { z } from "zod";
import { errorResponse } from "@/server/http";
import { enqueueGather } from "@/server/queue";
import { createReadingList, listReadingLists } from "@/server/reading-lists";
import { apiSession } from "@/server/session";

export async function GET() {
  const { session, error } = await apiSession();
  if (error) return error;
  try {
    return Response.json({ lists: await listReadingLists(session.user.id) });
  } catch (err) {
    return errorResponse(err);
  }
}

const body = z.object({ question: z.string().trim().min(10).max(1000), depth: z.enum(["starter", "deep"]).default("starter") });

/** Start gathering papers for a question or idea. */
export async function POST(req: Request) {
  const { session, error } = await apiSession();
  if (error) return error;
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Describe your question or idea in at least a short sentence." }, { status: 400 });
  try {
    const list = await createReadingList(session.user.id, parsed.data);
    await enqueueGather(list.id);
    return Response.json({ list }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
