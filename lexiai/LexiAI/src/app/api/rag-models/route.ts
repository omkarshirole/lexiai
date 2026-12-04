import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";

export async function GET() {
  if (process.env.NODE_ENV === "production") return NextResponse.json({ error: "Not found" }, { status: 404 });
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const genai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
    
    // List available models
    const models: string[] = [];
    const pager = await genai.models.list();
    for await (const model of pager) {
      if (model.name) {
        models.push(model.name);
      }
    }
    
    // Filter embedding models
    const embeddingModels = models.filter(m => 
      m.toLowerCase().includes("embed")
    );
    
    return NextResponse.json({ 
      totalModels: models.length,
      embeddingModels,
      allModels: models.slice(0, 50) // first 50
    });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Model lookup failed" });
  }
}
