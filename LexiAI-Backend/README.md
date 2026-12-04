# LexiAI Mobile Backend

FastAPI backend serving RAG legal research chat, Gemini embeddings, and health checks for **LexAI Mobile**.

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
