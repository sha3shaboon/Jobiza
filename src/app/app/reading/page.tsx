import type { Metadata } from "next";
import { ReadingLists } from "@/components/reading/reading-lists";
import { listReadingLists } from "@/server/reading-lists";
import { requireSession } from "@/server/session";

export const metadata: Metadata = { title: "Reading lists" };

export default async function ReadingPage() {
  const { user } = await requireSession();
  return <ReadingLists initialLists={await listReadingLists(user.id)} />;
}
