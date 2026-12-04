"use client";

import { Suspense, useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowUp } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

type Message = { role: "user" | "assistant"; content: string };

export default function ChatPage() {
  return (
    <Suspense fallback={<main className="min-h-dvh bg-[#f6f5f1] px-5 py-12 text-[#52675b]">Opening chat…</main>}>
      <ChatContent />
    </Suspense>
  );
}

function ChatContent() {
  const searchParams = useSearchParams();
  const [question, setQuestion] = useState(searchParams.get("q") || "");
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, draft, error]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = question.trim();
    if (!query || busy) return;
    const history = messages.slice(-6);
    setMessages((current) => [...current, { role: "user", content: query }]);
    setQuestion("");
    setDraft("");
    setError("");
    setBusy(true);

    try {
      const response = await fetch("/api/rag", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, history }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.error || "Unable to answer right now.");
      }
      if (!response.body) throw new Error("No answer was returned.");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let pending = "";
      let answer = "";
      let completed = false;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        pending += decoder.decode(value, { stream: true });
        const lines = pending.split("\n");
        pending = lines.pop() || "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const data = JSON.parse(line.slice(6));
          if (data.type === "chunk") {
            answer += data.content;
            setDraft(answer);
          } else if (data.type === "complete") {
            completed = true;
            setMessages((current) => [...current, { role: "assistant", content: data.content || answer }]);
            setDraft("");
          } else if (data.type === "error") {
            throw new Error(data.error);
          }
        }
      }
      if (!completed) throw new Error("The answer ended unexpectedly.");
    } catch (cause) {
      setDraft("");
      setError(cause instanceof Error ? cause.message : "Unable to answer right now.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-dvh bg-[#f6f5f1] text-[#192423] flex flex-col">
      <header className="home-nav">
        <div className="mx-auto flex max-w-4xl items-center gap-3 px-5 py-4">
          <span className="text-xl font-semibold tracking-[-0.05em]">LexAI</span>
          <Link href="/" className="ml-auto text-sm font-medium text-[#456157] underline-offset-4 hover:underline">
            Home
          </Link>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-5">
        {messages.length === 0 ? (
          <section className="flex flex-1 flex-col justify-center py-16">
            <h1 className="max-w-2xl font-serif text-4xl tracking-[-0.04em] sm:text-5xl">What would you like to understand?</h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-[#5c6864]">
              Ask in your own words. LexAI shows source references when available and labels general AI answers.
            </p>
          </section>
        ) : (
          <section className="flex-1 space-y-6 py-8" aria-live="polite">
            {messages.map((message, index) => (
              <article key={index} className={message.role === "user" ? "ml-auto max-w-[85%] rounded-2xl bg-[#dce9e1] px-5 py-4" : "max-w-3xl rounded-2xl border border-[#dde3dc] bg-white px-5 py-4 shadow-sm"}>
                <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-[#456258]">{message.role === "user" ? "You" : "LexAI"}</p>
                <div className="prose prose-sm max-w-none whitespace-pre-wrap text-[#192423]">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content}</ReactMarkdown>
                </div>
              </article>
            ))}
            {draft && <article className="max-w-3xl rounded-2xl border border-[#dde3dc] bg-white px-5 py-4 whitespace-pre-wrap">{draft}</article>}
            {error && (
              <div role="alert" className="max-w-3xl border-t border-[#b68762] bg-[#fff9ef] px-5 py-4 text-[#734f2e]">
                <p>{error}</p>
                <button
                  type="button"
                  className="mt-3 text-sm font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2"
                  onClick={() => {
                    const lastQuestion = [...messages].reverse().find((message) => message.role === "user");
                    if (lastQuestion) setQuestion(lastQuestion.content);
                    setError("");
                  }}
                >
                  Put the question back in the box
                </button>
              </div>
            )}
            <div ref={bottomRef} />
          </section>
        )}

        <form onSubmit={submit} className="sticky bottom-0 bg-[#f6f5f1] pb-6 pt-4">
          <div className="flex items-end gap-3 rounded-2xl border border-[#bac9be] bg-white p-3 shadow-sm focus-within:border-[#347462]">
            <label htmlFor="question" className="sr-only">Your legal question</label>
            <textarea
              id="question"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  event.currentTarget.form?.requestSubmit();
                }
              }}
              placeholder="Ask your legal question..."
              rows={2}
              maxLength={4000}
              className="min-h-14 flex-1 resize-none bg-transparent px-2 py-2 text-base outline-none placeholder:text-[#63766b]"
            />
            <button type="submit" disabled={!question.trim() || busy} aria-label="Send question" className="home-action flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#183d37] text-white disabled:opacity-40">
              <ArrowUp size={20} />
            </button>
          </div>
          <p className="mt-3 text-center text-xs text-[#596a60]">{busy ? "Writing an answer…" : "This conversation is not saved. Refreshing clears it."}</p>
        </form>
      </div>
    </main>
  );
}
