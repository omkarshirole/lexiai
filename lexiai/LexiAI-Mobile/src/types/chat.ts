export type SourceCitation = {
  index: number;
  source: string;
  excerpt: string;
};

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: number;
  sources?: SourceCitation[];
  grounded?: boolean;
};

export type ChatThread = {
  id: string;
  title: string;
  updatedAt: number;
  messages: ChatMessage[];
};

export type RagStatus = {
  status: "ok";
  knowledgeBaseConnected: boolean;
  geminiConfigured: boolean;
};
