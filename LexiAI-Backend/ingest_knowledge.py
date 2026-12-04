"""Ingest UTF-8 .txt or .md legal documents into the Pinecone index."""

import hashlib
import os
import sys
from pathlib import Path

from dotenv import load_dotenv
from google import genai
from pinecone import Pinecone

load_dotenv(Path(__file__).resolve().parent / ".env")


def collect_files(target: Path) -> list[Path]:
    if target.is_file():
        return [target] if target.suffix.lower() in {".txt", ".md"} else []
    return sorted(
        p for p in target.rglob("*") if p.is_file() and p.suffix.lower() in {".txt", ".md"}
    )


def chunk_text(text: str, size: int = 1800, overlap: int = 200) -> list[str]:
    normalized = text.replace("\r\n", "\n").strip()
    if not normalized:
        return []
    step = size - overlap
    return [normalized[i : i + size] for i in range(0, len(normalized), step)]


def main() -> None:
    if len(sys.argv) < 2:
        print("Usage: python ingest_knowledge.py <file-or-directory>", file=sys.stderr)
        sys.exit(1)

    for var in ("GEMINI_API_KEY", "PINECONE_API_KEY", "PINECONE_INDEX_NAME"):
        if not os.getenv(var):
            print(f"Missing {var}", file=sys.stderr)
            sys.exit(1)

    target = Path(sys.argv[1]).resolve()
    files = collect_files(target)
    if not files:
        raise RuntimeError("No .txt or .md files found.")

    ai = genai.Client(api_key=os.environ["GEMINI_API_KEY"])
    index = Pinecone(api_key=os.environ["PINECONE_API_KEY"]).Index(
        os.environ["PINECONE_INDEX_NAME"]
    )
    namespace = os.getenv("PUBLIC_PINECONE_NAMESPACE", "")

    total = 0
    for path in files:
        source = (
            path.name
            if target.is_file()
            else str(path.relative_to(target)).replace("\\", "/")
        )
        passages = chunk_text(path.read_text(encoding="utf-8"))
        for i, passage in enumerate(passages):
            response = ai.models.embed_content(
                model="gemini-embedding-001",
                contents=[passage],
                config={"output_dimensionality": 384},
            )
            values = list(response.embeddings[0].values) if response.embeddings else []
            if not values:
                raise RuntimeError(f"Embedding failed for {source} chunk {i}")
            doc_id = hashlib.sha256(f"{source}:{i}".encode("utf-8")).hexdigest()
            index.upsert(
                vectors=[
                    {"id": doc_id, "values": values, "metadata": {"text": passage, "source": source}}
                ],
                namespace=namespace,
            )
            total += 1
        print(f"{source}: {len(passages)} passages")

    print(f"Indexed {total} passages.")


if __name__ == "__main__":
    main()
