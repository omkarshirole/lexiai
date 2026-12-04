import { NextResponse } from "next/server";
import { Pinecone } from "@pinecone-database/pinecone";
import { GoogleGenAI } from "@google/genai";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";

export async function GET(req: Request) {
  if (process.env.NODE_ENV === "production") return NextResponse.json({ error: "Not found" }, { status: 404 });
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const url = new URL(req.url);
  const query = url.searchParams.get("q") || "What is Section 498A of IPC?";
  
  const results: Record<string, unknown> = { query };

  try {
    const genai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
    
    // Step 1: Generate embedding
    const embedResponse = await genai.models.embedContent({
      model: "gemini-embedding-001",
      contents: query,
      config: { outputDimensionality: 384 },
    });
    const queryVector = embedResponse.embeddings?.[0]?.values || [];
    results.embedding = { status: "OK", dimension: queryVector.length };

    // Step 2: Query Pinecone
    const pc = new Pinecone({ apiKey: process.env.PINECONE_API_KEY! });
    const index = pc.Index(process.env.PINECONE_INDEX_NAME!);
    const ns = process.env.PUBLIC_PINECONE_NAMESPACE || "";
    
    const queryResponse = await index.namespace(ns).query({
      vector: queryVector,
      topK: 5,
      includeMetadata: true,
    });

    const matches = queryResponse.matches?.map(m => ({
      score: m.score,
      metadataKeys: m.metadata ? Object.keys(m.metadata) : [],
      textPreview: m.metadata?.text 
        ? String(m.metadata.text).slice(0, 200) + "..." 
        : "(no text field)",
      allMetadata: m.metadata,
    })) || [];

    results.pinecone = {
      status: "OK",
      namespace: ns || "(default)",
      matchCount: matches.length,
      matches,
    };

  } catch (e) {
    results.error = e instanceof Error ? e.message : "Debug request failed";
  }

  return NextResponse.json(results, { status: 200 });
}
