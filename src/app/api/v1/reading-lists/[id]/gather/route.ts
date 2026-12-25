import { errorResponse } from "@/server/http";
import { enqueueGather } from "@/server/queue";
import { getReadingList, restartReadingList } from "@/server/reading-lists";
import { apiSession } from "@/server/session";

type Ctx = { params: Promise<{ id: string }> };

/** Gather the list again with the same question. */
export async function POST(_req: Request, ctx: Ctx) {
  const { session, error } = await apiSession();
  if (error) return error;
  try {
    const { id } = await ctx.params;
    await restartReadingList(session.user.id, id);
    await enqueueGather(id);
    return Response.json(await getReadingList(session.user.id, id));
  } catch (err) {
    return errorResponse(err);
  }
}
