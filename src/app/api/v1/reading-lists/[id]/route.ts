import { errorResponse } from "@/server/http";
import { deleteReadingList, getReadingList } from "@/server/reading-lists";
import { apiSession } from "@/server/session";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  const { session, error } = await apiSession();
  if (error) return error;
  try {
    return Response.json(await getReadingList(session.user.id, (await ctx.params).id));
  } catch (err) {
    return errorResponse(err);
  }
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const { session, error } = await apiSession();
  if (error) return error;
  try {
    await deleteReadingList(session.user.id, (await ctx.params).id);
    return new Response(null, { status: 204 });
  } catch (err) {
    return errorResponse(err);
  }
}
