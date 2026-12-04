import { readFile, readdir } from "node:fs/promises";
import { basename, extname, join, relative, resolve } from "node:path";
import { createHash } from "node:crypto";
import nextEnv from "@next/env";
import { GoogleGenAI } from "@google/genai";
import { Pinecone } from "@pinecone-database/pinecone";

nextEnv.loadEnvConfig(process.cwd());

const input = process.argv[2];
if (!input) {
  console.error("Usage: npm run ingest -- <file-or-directory>");
  process.exit(1);
}
for (const name of ["GEMINI_API_KEY", "PINECONE_API_KEY", "PINECONE_INDEX_NAME"]) {
  if (!process.env[name]) {
    console.error(`Missing ${name}`);
    process.exit(1);
  }
}

async function filesAt(path) {
  const entries = await readdir(path, { withFileTypes: true });
  const nested = await Promise.all(entries.map(async (entry) => {
    const child = join(path, entry.name);
    return entry.isDirectory() ? filesAt(child) : [child];
  }));
  return nested.flat();
}

function chunks(text, size = 1800, overlap = 200) {
  const normalized = text.replace(/\r\n/g, "\n").trim();
  const parts = [];
  for (let start = 0; start < normalized.length; start += size - overlap) {
    parts.push(normalized.slice(start, start + size));
  }
  return parts;
}

const target = resolve(input);
const paths = (await import("node:fs/promises")).stat(target).then((stat) =>
  stat.isDirectory() ? filesAt(target) : [target]
);
const files = (await paths).filter((path) => [".txt", ".md"].includes(extname(path).toLowerCase()));
if (files.length === 0) throw new Error("No .txt or .md files found.");

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const index = new Pinecone({ apiKey: process.env.PINECONE_API_KEY })
  .Index(process.env.PINECONE_INDEX_NAME)
  .namespace(process.env.PUBLIC_PINECONE_NAMESPACE || "");

let count = 0;
for (const path of files) {
  const source = relative(target, path) || basename(path);
  const text = await readFile(path, "utf8");
  const passages = chunks(text);
  for (let i = 0; i < passages.length; i++) {
    const response = await ai.models.embedContent({
      model: "gemini-embedding-001",
      contents: passages[i],
      config: { outputDimensionality: 384 },
    });
    const values = response.embeddings?.[0]?.values;
    if (!values?.length) throw new Error(`Embedding failed for ${source} chunk ${i}`);
    const id = createHash("sha256").update(`${source}:${i}`).digest("hex");
    await index.upsert([{ id, values, metadata: { text: passages[i], source } }]);
    count++;
  }
  console.log(`${source}: ${passages.length} passages`);
}
console.log(`Indexed ${count} passages. Reingesting a changed file updates matching passage IDs; remove obsolete IDs separately.`);
