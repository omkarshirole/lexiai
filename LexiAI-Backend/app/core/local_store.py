"""Local JSON vector store used when Pinecone is not configured."""

import hashlib
import json
import math
import threading
from pathlib import Path
from typing import Any

# ponytail: whole store in one JSON file + linear cosine scan; move to Pinecone past ~10k chunks
STORE_PATH = Path(__file__).resolve().parents[2] / "data" / "store.json"
_lock = threading.Lock()


def chunk_text(text: str, size: int = 1800, overlap: int = 200) -> list[str]:
    normalized = text.replace("\r\n", "\n").strip()
    if not normalized:
        return []
    return [normalized[i : i + size] for i in range(0, len(normalized), size - overlap)]


def _load() -> list[dict[str, Any]]:
    if not STORE_PATH.exists():
        return []
    return json.loads(STORE_PATH.read_text(encoding="utf-8"))


def _save(chunks: list[dict[str, Any]]) -> None:
    STORE_PATH.parent.mkdir(parents=True, exist_ok=True)
    tmp = STORE_PATH.with_suffix(".tmp")
    tmp.write_text(json.dumps(chunks), encoding="utf-8")
    tmp.replace(STORE_PATH)


def embed(client: Any, text: str) -> list[float]:
    response = client.models.embed_content(
        model="gemini-embedding-001",
        contents=[text],
        config={"output_dimensionality": 384},
    )
    values = list(response.embeddings[0].values) if response.embeddings else []
    if not values:
        raise RuntimeError("Embedding service returned no vector.")
    return values


def add_document(client: Any, source: str, text: str) -> int:
    passages = chunk_text(text)
    if not passages:
        raise ValueError("Document is empty.")
    new_chunks = [
        {
            "id": hashlib.sha256(f"{source}:{i}".encode()).hexdigest(),
            "source": source,
            "text": p,
            "embedding": embed(client, p),
        }
        for i, p in enumerate(passages)
    ]
    with _lock:
        chunks = [c for c in _load() if c["source"] != source]  # re-upload replaces
        _save(chunks + new_chunks)
    return len(new_chunks)


def list_documents() -> list[dict[str, Any]]:
    docs: dict[str, dict[str, Any]] = {}
    for c in _load():
        d = docs.setdefault(c["source"], {"source": c["source"], "chunks": 0, "chars": 0})
        d["chunks"] += 1
        d["chars"] += len(c["text"])
    return sorted(docs.values(), key=lambda d: d["source"].lower())


def delete_document(source: str) -> bool:
    with _lock:
        chunks = _load()
        kept = [c for c in chunks if c["source"] != source]
        if len(kept) == len(chunks):
            return False
        _save(kept)
    return True


def has_chunks() -> bool:
    return bool(_load())


def _cosine(a: list[float], b: list[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    return dot / (na * nb) if na and nb else 0.0


def search(query_vector: list[float], top_k: int = 6, min_score: float = 0.35) -> list[dict[str, str]]:
    scored = sorted(
        ((_cosine(query_vector, c["embedding"]), c) for c in _load()),
        key=lambda t: t[0],
        reverse=True,
    )
    return [
        {"text": c["text"][:5000], "source": c["source"]}
        for score, c in scored[:top_k]
        if score >= min_score
    ]


if __name__ == "__main__":
    assert chunk_text("") == []
    assert len(chunk_text("a" * 4000)) == 3
    assert abs(_cosine([1, 0], [1, 0]) - 1) < 1e-9 and _cosine([1, 0], [0, 1]) == 0
    print("ok")
