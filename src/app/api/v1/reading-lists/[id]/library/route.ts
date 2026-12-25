import { z } from "zod";
import { errorResponse } from "@/server/http";
import { addItemsToLibrary, getReadingList } from "@/server/reading-lists";
import { apiSession } from "@/server/session";

type Ctx = { params: Promise<{ id: string }> };

const body = z.object({ keys: z.array(z.string().min(1).max(400)).max(50).optional() });

/** Add some or all of the list's papers to the library. */
export async function POST(req: Request, ctx: Ctx) {
  const { session, error } = await apiSession();
  if (error) return error;
  const parsed = body.safeParse((await req.json().catch(() => ({}))) ?? {});
  if (!parsed.success) return Response.json({ error: "Choose which papers to add." }, { status: 400 });
  try {
    const { id } = await ctx.params;
    const result = await addItemsToLibrary(session.user.id, id, parsed.data.keys);
    return Response.json({ result, list: await getReadingList(session.user.id, id) });
  } catch (err) {
    return errorResponse(err);
  }
}
