import Constants from "expo-constants";
import { Platform } from "react-native";
import { ChatMessage, RagStatus, SourceCitation } from "../types/chat";

export function getDefaultServerUrl(): string {
  const hostUri =
    Constants.expoConfig?.hostUri ??
    (Constants as unknown as { manifest2?: { extra?: { expoGo?: { debuggerHost?: string } } } })
      .manifest2?.extra?.expoGo?.debuggerHost;

  if (hostUri && typeof hostUri === "string") {
    const host = hostUri.split(":")[0];
    if (host && host !== "localhost" && host !== "127.0.0.1") {
      return `http://${host}:8000`;
    }
  }

  if (Platform.OS === "android") {
    return "http://10.0.2.2:8000";
  }

  return "http://localhost:8000";
}

export function normalizeServerUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, "");
  if (!trimmed) return getDefaultServerUrl();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `http://${trimmed}`;
}

export async function fetchRagStatus(baseUrl: string): Promise<RagStatus> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(`${normalizeServerUrl(baseUrl)}/api/rag`, {
      method: "GET",
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`Server responded with ${res.status}`);
    }
    const data = await res.json();
    return {
      status: "ok",
      knowledgeBaseConnected: Boolean(data.knowledgeBaseConnected),
      geminiConfigured: Boolean(data.geminiConfigured),
    };
  } finally {
    clearTimeout(timeout);
  }
}

export function stripTrailingSourcesSection(content: string): {
  body: string;
  fallbackSources: SourceCitation[];
} {
  const match = content.match(/\n\nSources:\n([\s\S]+)$/);
  if (!match) {
    return { body: content, fallbackSources: [] };
  }
  const body = content.slice(0, match.index).trimEnd();
  const lines = match[1].split("\n").map((l) => l.trim()).filter(Boolean);
  const fallbackSources: SourceCitation[] = [];
  for (const line of lines) {
    const item = line.match(/^\[(\d+)\]\s*(.+)$/);
    if (item) {
      fallbackSources.push({
        index: Number(item[1]),
        source: item[2].trim(),
        excerpt: "",
      });
    }
  }
  return { body, fallbackSources };
}

type StreamParams = {
  baseUrl: string;
  query: string;
  history: Pick<ChatMessage, "role" | "content">[];
  signal?: AbortSignal;
  onSources?: (sources: SourceCitation[], grounded: boolean) => void;
  onChunk: (accumulatedText: string) => void;
  onComplete: (result: {
    content: string;
    sources: SourceCitation[];
    grounded: boolean;
  }) => void;
  onError: (message: string) => void;
};

export function streamRagAnswer({
  baseUrl,
  query,
  history,
  signal,
  onSources,
  onChunk,
  onComplete,
  onError,
}: StreamParams): void {
  const url = `${normalizeServerUrl(baseUrl)}/api/rag`;
  const xhr = new XMLHttpRequest();
  let processedLength = 0;
  let pending = "";
  let answer = "";
  let resolvedSources: SourceCitation[] = [];
  let isGrounded = false;
  let finished = false;

  const finishWithError = (msg: string) => {
    if (finished) return;
    finished = true;
    onError(msg);
  };

  const handleAbort = () => {
    if (finished) return;
    finished = true;
    xhr.abort();
  };

  if (signal) {
    if (signal.aborted) {
      handleAbort();
      return;
    }
    signal.addEventListener("abort", handleAbort, { once: true });
  }

  const processEvents = (chunkText: string) => {
    pending += chunkText;
    const lines = pending.split("\n");
    pending = lines.pop() ?? "";

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith("data: ")) continue;
      try {
        const event = JSON.parse(line.slice(6));
        if (event.type === "sources" && Array.isArray(event.sources)) {
          resolvedSources = event.sources;
          isGrounded = Boolean(event.grounded);
          onSources?.(resolvedSources, isGrounded);
        } else if (event.type === "chunk" && typeof event.content === "string") {
          answer += event.content;
          onChunk(answer);
        } else if (event.type === "complete") {
          if (finished) return;
          finished = true;
          const rawContent =
            typeof event.content === "string" && event.content.trim()
              ? event.content
              : answer;
          const { body, fallbackSources } = stripTrailingSourcesSection(rawContent);
          const finalSources =
            Array.isArray(event.sources) && event.sources.length > 0
              ? (event.sources as SourceCitation[])
              : resolvedSources.length > 0
                ? resolvedSources
                : fallbackSources;
          const finalGrounded =
            typeof event.grounded === "boolean"
              ? event.grounded
              : finalSources.length > 0;

          signal?.removeEventListener("abort", handleAbort);
          onComplete({
            content: finalSources.length > 0 ? body : rawContent,
            sources: finalSources,
            grounded: finalGrounded,
          });
        } else if (event.type === "error") {
          signal?.removeEventListener("abort", handleAbort);
          finishWithError(
            typeof event.error === "string"
              ? event.error
              : "The answer could not be completed."
          );
        }
      } catch {
        // Ignore partial or malformed JSON line
      }
    }
  };

  xhr.open("POST", url);
  xhr.setRequestHeader("Content-Type", "application/json");
  xhr.timeout = 60000;

  xhr.onprogress = () => {
    if (finished) return;
    const responseText = xhr.responseText || "";
    if (responseText.length > processedLength) {
      const delta = responseText.slice(processedLength);
      processedLength = responseText.length;
      processEvents(delta);
    }
  };

  xhr.onload = () => {
    if (finished) return;
    signal?.removeEventListener("abort", handleAbort);

    if (xhr.status < 200 || xhr.status >= 300) {
      try {
        const parsed = JSON.parse(xhr.responseText);
        finishWithError(parsed.error || `Request failed (${xhr.status}).`);
      } catch {
        finishWithError(`Server error (${xhr.status}). Check your LexAI server URL.`);
      }
      return;
    }

    const responseText = xhr.responseText || "";
    if (responseText.length > processedLength) {
      const delta = responseText.slice(processedLength);
      processedLength = responseText.length;
      processEvents(delta);
    }
    if (pending.trim()) {
      processEvents("\n");
    }

    if (!finished) {
      if (answer.trim()) {
        const { body, fallbackSources } = stripTrailingSourcesSection(answer);
        finished = true;
        onComplete({
          content: fallbackSources.length > 0 ? body : answer,
          sources: resolvedSources.length > 0 ? resolvedSources : fallbackSources,
          grounded: isGrounded || fallbackSources.length > 0,
        });
      } else {
        finishWithError("The answer ended unexpectedly. Please try again.");
      }
    }
  };

  xhr.onerror = () => {
    signal?.removeEventListener("abort", handleAbort);
    finishWithError(
      `Unable to reach ${normalizeServerUrl(baseUrl)}. Make sure the LexAI FastAPI backend is running.`
    );
  };

  xhr.ontimeout = () => {
    signal?.removeEventListener("abort", handleAbort);
    finishWithError("Request timed out. Please check your connection and try again.");
  };

  xhr.send(
    JSON.stringify({
      query,
      history: history.slice(-6).map((m) => ({ role: m.role, content: m.content })),
    })
  );
}
