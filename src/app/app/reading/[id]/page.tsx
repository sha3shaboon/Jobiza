import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReadingListView } from "@/components/reading/reading-list-view";
import { LibraryError } from "@/server/library";
import { getReadingList } from "@/server/reading-lists";
import { requireSession } from "@/server/session";

export const metadata: Metadata = { title: "Reading list" };

export default async function ReadingListPage({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireSession();
  const { id } = await params;
  let list;
  try {
    list = await getReadingList(user.id, id);
  } catch (err) {
    if (err instanceof LibraryError) notFound();
    throw err;
  }
  return <ReadingListView initial={list} />;
}
