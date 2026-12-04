import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "LexAI | Ask a legal question",
  description: "Ask legal questions and see whether an answer is based on connected source documents or general AI knowledge.",
};

const questions = [
  "What makes a contract enforceable in India?",
  "What should I check in a rental agreement?",
  "What does a termination clause mean?",
];

export default function Home() {
  const sourcesConfigured = Boolean(
    process.env.PINECONE_API_KEY && process.env.PINECONE_INDEX_NAME
  );

  return (
    <main className="min-h-dvh bg-[#f7f5ef] text-[#19342c]">
      <header className="home-nav sticky top-0 z-30">
        <div className="mx-auto flex h-17 max-w-6xl items-center justify-between px-5 sm:px-8">
          <Link href="/" className="text-[1.4rem] font-semibold tracking-[-0.06em] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#193f36]" aria-label="LexAI home">
            LexAI
          </Link>
          <nav aria-label="Main navigation" className="flex items-center gap-5 text-sm font-medium sm:gap-8">
            <a href="#answers" className="hidden text-[#52685c] hover:text-[#19342c] focus-visible:underline sm:inline">How answers work</a>
            <a href="#questions" className="hidden text-[#52685c] hover:text-[#19342c] focus-visible:underline sm:inline">Questions to try</a>
            <Link href="/chat" className="text-[#19342c] underline decoration-[#ad8b57] decoration-2 underline-offset-6 hover:decoration-[#19342c] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#193f36]">Chat</Link>
          </nav>
        </div>
      </header>

      <section className="mx-auto grid max-w-6xl gap-12 px-5 pb-20 pt-16 sm:px-8 lg:grid-cols-[1.2fr_0.8fr] lg:items-end lg:gap-20 lg:pb-27 lg:pt-25">
        <div>
          <p className="mb-5 text-sm font-medium text-[#5b6f61]">Legal questions, explained clearly</p>
          <h1 className="max-w-[12ch] font-serif text-[clamp(3.4rem,6.2vw,6rem)] leading-[1.02] tracking-[-0.055em]">
            Ask the question. <span className="text-[#a18452]">Know the basis.</span>
          </h1>
          <p className="mt-7 max-w-xl text-lg leading-8 text-[#52675b]">
            LexAI helps you understand legal terms and processes. When a source library is connected, you can see the documents behind an answer.
          </p>
          <Link
            href="/chat"
            className="home-action mt-8 inline-flex min-h-12 items-center justify-center rounded-md bg-[#193f36] px-6 text-sm font-semibold text-white hover:bg-[#2c574b] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#193f36]"
          >
            Open the chat
          </Link>
          <p className="mt-4 text-sm text-[#5b7163]">No account required. Your conversation stays in this browser tab.</p>
        </div>

        <div id="questions" className="scroll-mt-28 border-t border-[#b7c5b7] pt-5 lg:mb-2">
          <h2 className="text-base font-semibold">Start with a question</h2>
          <p className="mt-1 text-sm leading-6 text-[#5b6f61]">Select one to open it in chat.</p>
          <ol className="mt-4 divide-y divide-[#d9e0d6]">
            {questions.map((question, index) => (
              <li key={question}>
                <Link
                  href={{ pathname: "/chat", query: { q: question } }}
                  className="group flex min-h-17 items-start gap-4 py-4 text-sm font-medium leading-6 hover:text-[#8d7041] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#193f36]"
                >
                  <span className="pt-0.5 text-xs tabular-nums text-[#5d705f]">0{index + 1}</span>
                  <span>{question}</span>
                  <span aria-hidden="true" className="ml-auto text-[#819487] transition-transform group-hover:translate-x-1">↗</span>
                </Link>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="answers" className="scroll-mt-18 border-y border-[#d7ded4] bg-white">
        <div className="mx-auto grid max-w-6xl gap-12 px-5 py-16 sm:px-8 lg:grid-cols-[0.7fr_1.3fr] lg:gap-24 lg:py-22">
          <div>
            <p className="text-sm font-medium text-[#7c6038]">Where an answer comes from</p>
            <h2 className="mt-3 max-w-sm font-serif text-4xl leading-tight tracking-[-0.04em]">The source changes what you can trust.</h2>
          </div>
          <div className="divide-y divide-[#dbe2d9] border-y border-[#dbe2d9]">
            <div className="grid gap-3 py-6 sm:grid-cols-[10rem_1fr] sm:gap-8">
              <h3 className="font-semibold">Connected sources</h3>
              <p className="text-sm leading-7 text-[#53685b]">LexAI searches supplied documents for relevant passages. Answers include document references when those passages support the response.</p>
            </div>
            <div className="grid gap-3 py-6 sm:grid-cols-[10rem_1fr] sm:gap-8">
              <h3 className="font-semibold">General AI</h3>
              <p className="text-sm leading-7 text-[#53685b]">Without a connected library, LexAI answers from the model and labels the response as unverified against supplied sources.</p>
            </div>
            <div className="grid gap-3 py-6 sm:grid-cols-[10rem_1fr] sm:gap-8">
              <h3 className="font-semibold">This workspace</h3>
              <p className="text-sm leading-7 text-[#53685b]">
                {sourcesConfigured
                  ? "Source search is configured. If no matching passage is found, the chat says so."
                  : "A source library is not connected yet. Chat currently gives clearly labeled general AI answers."}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-10 px-5 py-16 sm:px-8 lg:grid-cols-[1fr_1fr] lg:gap-24 lg:py-22">
        <div>
          <h2 className="font-serif text-4xl leading-tight tracking-[-0.04em]">Use it to understand. Verify before you act.</h2>
          <p className="mt-5 max-w-lg text-base leading-8 text-[#53685b]">
            LexAI is a starting point for legal research. Check primary legal sources and speak with a qualified professional before making decisions with legal consequences.
          </p>
        </div>
        <div className="border-t border-[#b7c5b7] pt-5">
          <h3 className="font-semibold">What happens to a conversation?</h3>
          <p className="mt-3 text-sm leading-7 text-[#53685b]">
            This public chat does not require sign-in. Messages are kept in the current page while you use it and disappear when you refresh.
          </p>
          <Link href="/chat" className="mt-6 inline-block text-sm font-semibold text-[#193f36] underline decoration-[#ad8b57] decoration-2 underline-offset-6 hover:decoration-[#193f36]">
            Go to chat
          </Link>
        </div>
      </section>

      <footer className="border-t border-[#d7ded4]">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-7 text-sm text-[#5b6f61] sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <span className="font-semibold text-[#19342c]">LexAI</span>
          <span>Legal information with a visible distinction between sources and general AI.</span>
        </div>
      </footer>
    </main>
  );
}
