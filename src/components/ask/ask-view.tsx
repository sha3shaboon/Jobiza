"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { MessageCitation } from "@/db/schema";
import { api } from "@/lib/client-api";
import type { ConversationSummary } from "@/server/chat";
import type { PaperSummary } from "@/server/library";
import { Answer } from "./answer";
import { Composer } from "./composer";
import { ScopePicker } from "./scope-picker";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations: MessageCitation[];
  error: string | null;
  pending?: boolean;
};

type Conversation = ConversationSummary & { messages: (Message & { createdAt: string })[] };

const SUGGESTIONS = [
  "Summarise the main findings",
  "What methods did these studies use?",
  "Where do the sources disagree?",
  "What are the limitations the authors mention?",
];

/** Reads a Server-Sent Events response, calling `onEvent` for each JSON payload. */
async function readEvents(res: Response, onEvent: (e: { type: string } & Record<string, unknown>) => void) {
  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let idx;
    while ((idx = buffer.indexOf("\n\n")) >= 0) {
      const raw = buffer.slice(0, idx);
      buffer = buffer.slice(idx + 2);
      const line = raw.split("\n").find((l) => l.startsWith("data: "));
      if (line) onEvent(JSON.parse(line.slice(6)));
    }
  }
}

export function AskView({
  conversations: initialConversations,
  papers,
  conversation,
  initialScope,
  initialQuestion,
}: {
  conversations: ConversationSummary[];
  papers: PaperSummary[];
  conversation: Conversation | null;
  initialScope: string[];
  /** A question typed on the home page: asked straight away. */
  initialQuestion?: string;
}) {
  const [conversations, setConversations] = useState(initialConversations);
  const [conversationId, setConversationId] = useState(conversation?.id ?? null);
  const [messages, setMessages] = useState<Message[]>(conversation?.messages ?? []);
  const [scope, setScope] = useState<string[]>(initialScope);
  const [draft, setDraft] = useState("");
  const [streaming, setStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  async function changeScope(next: string[]) {
    setScope(next);
    if (conversationId) {
      await api(`/api/v1/conversations/${conversationId}`, { method: "PATCH", body: JSON.stringify({ scopePaperIds: next }) }).catch(() => undefined);
    }
  }

  async function ask(question: string) {
    const q = question.trim();
    if (!q || streaming) return;
    setDraft("");
    setStreaming(true);
    const assistantId = `pending-${Date.now()}`;
    setMessages((m) => [
      ...m,
      { id: `q-${Date.now()}`, role: "user", content: q, citations: [], error: null },
      { id: assistantId, role: "assistant", content: "", citations: [], error: null, pending: true },
    ]);
    const patchAssistant = (fn: (m: Message) => Message) =>
      setMessages((list) => list.map((m) => (m.id === assistantId ? fn(m) : m)));

    try {
      let id = conversationId;
      if (!id) {
        const { conversation: created } = await api<{ conversation: ConversationSummary }>("/api/v1/conversations", {
          method: "POST",
          body: JSON.stringify({ scopePaperIds: scope }),
        });
        id = created.id;
        setConversationId(id);
        setConversations((list) => [{ ...created, title: q.slice(0, 80) }, ...list]);
        window.history.replaceState(null, "", `/app/ask/${id}`);
      } else {
        setConversations((list) => {
          const current = list.find((c) => c.id === id);
          return current ? [current, ...list.filter((c) => c.id !== id)] : list;
        });
      }

      const controller = new AbortController();
      abortRef.current = controller;
      const res = await fetch(`/api/v1/conversations/${id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q }),
        signal: controller.signal,
      });
      if (!res.ok || !res.body) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? "Couldn't send your question.");
      }
      await readEvents(res, (e) => {
        if (e.type === "text") patchAssistant((m) => ({ ...m, content: m.content + (e.text as string) }));
        if (e.type === "done") {
          const msg = e.message as { id: string; content: string; citations: MessageCitation[]; error: string | null };
          patchAssistant(() => ({ ...msg, role: "assistant", pending: false }));
        }
        if (e.type === "error") patchAssistant((m) => ({ ...m, pending: false, error: e.error as string }));
      });
    } catch (err) {
      const aborted = (err as Error).name === "AbortError";
      patchAssistant((m) => ({ ...m, pending: false, error: aborted ? "Stopped." : (err as Error).message }));
    } finally {
      abortRef.current = null;
      setStreaming(false);
      patchAssistant((m) => ({ ...m, pending: false }));
    }
  }

  const noPapers = papers.length === 0;

  // A question typed on the home page is asked once, as soon as the screen opens.
  // Deferred, so a development double-mount cancels the first attempt instead of asking twice.
  const askedInitial = useRef(false);
  useEffect(() => {
    if (!initialQuestion || askedInitial.current || noPapers) return;
    const t = setTimeout(() => {
      askedInitial.current = true;
      void ask(initialQuestion);
    }, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once for the question passed in
  }, [initialQuestion, noPapers]);

  return (
    <div className="grid gap-8 lg:grid-cols-[16rem_minmax(0,1fr)]">
      <aside aria-label="Your questions" className="hidden min-w-0 lg:block lg:sticky lg:top-24 lg:self-start">
        <Link href="/app/ask" className="btn-primary w-full">
          <Plus aria-hidden className="size-[18px]" strokeWidth={1.75} />
          New question
        </Link>
        <nav className="panel mt-4 max-h-[calc(100vh-12rem)] overflow-y-auto p-2">
          <h2 className="px-3 pt-2 pb-1 text-sm font-semibold text-muted">Earlier questions</h2>
          {conversations.length === 0 ? (
            <p className="px-3 pb-2 text-sm text-muted">Your questions will be listed here.</p>
          ) : (
            <ul className="grid gap-0.5">
              {conversations.map((c) => (
                <li key={c.id} className="min-w-0">
                  <Link
                    href={`/app/ask/${c.id}`}
                    aria-current={c.id === conversationId ? "page" : undefined}
                    className={`block truncate rounded-[12px] px-3 py-2.5 text-sm ${c.id === conversationId ? "bg-tile-rose font-semibold text-tile-ink" : "text-muted hover:bg-surface-2 hover:text-text"}`}
                  >
                    {c.title}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </nav>
      </aside>

      <section className="flex min-h-[calc(100vh-5rem)] min-w-0 flex-col">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="page-title">Ask</h1>
          <div className="flex items-center gap-2">
            <Link href="/app/ask" className="btn-secondary min-h-10 px-3.5 text-sm lg:hidden">
              <Plus aria-hidden className="size-4" strokeWidth={2} />
              New
            </Link>
            <ScopePicker papers={papers} value={scope} onChange={changeScope} />
          </div>
        </div>

        <div className="flex-1 py-6">
          {messages.length === 0 ? (
            <EmptyState noPapers={noPapers} onPick={(s) => setDraft(s)} />
          ) : (
            <ol className="grid gap-6">
              {messages.map((m) =>
                m.role === "user" ? (
                  <li key={m.id} className="max-w-[40rem] justify-self-start rounded-[22px] rounded-bl-[8px] bg-tile-rose px-5 py-3.5 text-tile-ink">
                    <p className="sr-only">You asked</p>
                    <p className="text-lg font-semibold whitespace-pre-wrap">{m.content}</p>
                  </li>
                ) : (
                  <li key={m.id}>
                    <Answer content={m.content} citations={m.citations} pending={Boolean(m.pending)} error={m.error} />
                  </li>
                ),
              )}
            </ol>
          )}
          <div ref={endRef} />
        </div>

        <div className="sticky bottom-24 pt-2 pb-2 md:bottom-0 md:pb-6">
          <Composer
            value={draft}
            onChange={setDraft}
            onSubmit={() => void ask(draft)}
            onStop={() => abortRef.current?.abort()}
            streaming={streaming}
            disabled={noPapers}
            placeholder={noPapers ? "Add a paper to your library first…" : "Ask a question about your papers…"}
          />
        </div>
      </section>
    </div>
  );
}

function EmptyState({ noPapers, onPick }: { noPapers: boolean; onPick: (s: string) => void }) {
  if (noPapers) {
    return (
      <div className="tile flex flex-col items-start gap-5 bg-tile-pink sm:flex-row sm:items-center">
        {/* eslint-disable-next-line @next/next/no-img-element -- static SVG illustration */}
        <img src="/illustrations/sprout-pot.svg" alt="" width={220} height={280} className="h-auto w-28" />
        <div>
          <p className="text-2xl font-bold tracking-[-0.03em]">Add papers to ask about</p>
          <p className="mt-1 max-w-md text-[#3f4f45]">Jobiza answers only from your library, so every answer can cite the page.</p>
          <Link href="/app/library" className="btn mt-4 bg-field text-[var(--field-text)] hover:bg-field-2">
            Go to your library
          </Link>
        </div>
      </div>
    );
  }
  return (
    <div className="tile bg-tile-rose sm:p-8">
      <p className="max-w-[22ch] text-[1.75rem] leading-[1.1] font-bold tracking-[-0.03em]">Ask anything about your papers.</p>
      <p className="mt-2 max-w-[48ch] text-[#3f4f45]">Every claim in the answer links to the page it came from. Try one of these:</p>
      <ul className="mt-6 flex flex-wrap gap-2">
        {SUGGESTIONS.map((s) => (
          <li key={s}>
            <button type="button" onClick={() => onPick(s)} className="btn min-h-10 rounded-full bg-white px-4 text-sm font-medium text-tile-ink hover:bg-white/70">
              {s}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
