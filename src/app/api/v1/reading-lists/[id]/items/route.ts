import { z } from "zod";
import { errorResponse } from "@/server/http";
import { setItemRead } from "@/server/reading-lists";
import { apiSession } from "@/server/session";

type Ctx = { params: Promise<{ id: string }> };

const body = z.object({ key: z.string().min(1).max(400), read: z.boolean() });

/** Tick a paper off as read, or untick it. */
export async function PATCH(req: Request, ctx: Ctx) {
  const { session, error } = await apiSession();
  if (error) return error;
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Choose a paper." }, { status: 400 });
  try {
    await setItemRead(session.user.id, (await ctx.params).id, parsed.data.key, parsed.data.read);
    return new Response(null, { status: 204 });
  } catch (err) {
    return errorResponse(err);
  }
}
