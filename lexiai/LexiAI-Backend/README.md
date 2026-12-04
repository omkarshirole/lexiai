# LexiAI backend

See the [project README](../README.md) for local setup. Run `uvicorn main:app --host 127.0.0.1 --port 8000` from this directory.

The API exposes `/api/v1/embed` for 384-dimensional Gemini embeddings, `/api/v1/contract-analysis/analyze` for PDF contract analysis, and `/api/v1/health`. Set `GEMINI_API_KEY` in `.env`.
