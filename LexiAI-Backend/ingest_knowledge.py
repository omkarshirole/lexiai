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
    batch_size = 32
    for path in files:
        source = (
            path.name
            if target.is_file()
            else str(path.relative_to(target)).replace("\\", "/")
        )
        passages = chunk_text(path.read_text(encoding="utf-8"))
        for start in range(0, len(passages), batch_size):
            batch = passages[start : start + batch_size]
            response = ai.models.embed_content(
                model="gemini-embedding-001",
                contents=batch,
                config={"output_dimensionality": 384},
            )
            embeddings = getattr(response, "embeddings", None) or []
            if len(embeddings) != len(batch):
                raise RuntimeError(
                    f"Expected {len(batch)} embeddings for {source} chunks "
                    f"{start}-{start + len(batch) - 1}, got {len(embeddings)}"
                )

            vectors = []
            for offset, (passage, embedding) in enumerate(zip(batch, embeddings)):
                values = list(getattr(embedding, "values", None) or [])
                if not values:
                    raise RuntimeError(
                        f"Embedding failed for {source} chunk {start + offset}"
                    )
                chunk_index = start + offset
                doc_id = hashlib.sha256(
                    f"{source}:{chunk_index}".encode("utf-8")
                ).hexdigest()
                vectors.append(
                    {
                        "id": doc_id,
                        "values": values,
                        "metadata": {"text": passage, "source": source},
                    }
                )
            index.upsert(
                vectors=vectors,
                namespace=namespace,
            )
            total += len(vectors)
        print(f"{source}: {len(passages)} passages")

    print(f"Indexed {total} passages.")


if __name__ == "__main__":
    main()
