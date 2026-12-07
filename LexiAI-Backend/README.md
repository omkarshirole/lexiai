# LexiAI Mobile Backend

FastAPI backend serving RAG legal research chat, Gemini embeddings, and health checks for **LexiAI Mobile**.

## Setup

```shell
python -m venv .venv
.venv/Scripts/pip install -r requirements.txt
.venv/Scripts/uvicorn main:app --host 0.0.0.0 --port 8000
```

Configure `GEMINI_API_KEY` (and optionally `PINECONE_API_KEY`, `PINECONE_INDEX_NAME`, `PUBLIC_PINECONE_NAMESPACE`) in `.env` (see `.env.example`).

## Endpoints

- `GET /api/rag` — check Gemini and Pinecone readiness
- `POST /api/rag` — stream SSE legal research answers with source citations
- `POST /api/v1/embed` — generate 384-dimensional `gemini-embedding-001` vectors
- `GET /api/v1/health` — service health probe

## Feed Knowledge Base

```shell
python ingest_knowledge.py ./knowledge
```

## Web dashboard + RAG chat (local, no external database)

```bash
python -m venv .venv && .venv/Scripts/activate   # Windows
pip install -r requirements.txt
cp .env.example .env    # set GEMINI_API_KEY
uvicorn main:app --reload --port 8000
```

Open http://localhost:8000 — the **Dashboard** shows status and your document library
(PDF, `.txt`, `.md`, or pasted text); **Chat** answers **only** from those documents with
numbered citations. With an empty library, or no matching passage, it says so instead of guessing.
Scanned PDFs (images, no text layer) need OCR first. Documents are chunked, embedded with Gemini and stored locally in
`data/store.json`. Pinecone is optional: if `PINECONE_*` is set it is used instead.

API: `GET/POST/DELETE /api/documents`, `GET/POST /api/rag` (SSE stream).
