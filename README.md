# LexiAI

A legal research assistant that answers **only from your own documents**. Upload PDFs or notes, ask a question, and LexiAI replies with the case type, the provisions that apply, relevant cases and a plain-language explanation, each backed by numbered citations. If your documents don't cover the question, it says so instead of guessing.

## What's inside

- `LexiAI-Backend/`: a FastAPI server that runs the whole pipeline (Gemini embeddings, retrieval, Gemini answers) and also serves the web app at `/app`.
- `LexiAI-Mobile/`: the Expo / React Native app for iOS, Android and web.
- `LexiAI-Backend/rust/`: an optional Rust text chunker.
- `brand/`: the LexiAI logo and concept files.

## How it answers

1. **Upload** PDF, `.txt` or `.md` files in the web app's Library, or with `ingest_knowledge.py`.
2. **Index**: text is extracted, split into chunks and embedded with `gemini-embedding-001` (384 dimensions).
3. **Retrieve**: the passages closest to your question are found in the local vector store, or in Pinecone if it's configured.
4. **Answer**: one Gemini call classifies the case (Criminal, Civil, Family, Property and so on) and writes three sections, each with `[n]` citations:
   - Applicable provisions
   - Relevant cases
   - Simple explanation

   Any section the sources can't support says "Not found in the uploaded documents."
5. **Stream**: the answer arrives over server-sent events, as a `sources` event, then `chunk` events, then a `complete` event that carries the case type.

## Quick start

### Backend and web app

```shell
cd LexiAI-Backend
cp .env.example .env          # set GEMINI_API_KEY
python -m venv .venv
.venv/Scripts/pip install -r requirements.txt
.venv/Scripts/uvicorn main:app --app-dir app --port 8000
```

Open http://localhost:8000/app, add documents in the Library and start asking.

Pinecone is optional. Set `PINECONE_API_KEY` and `PINECONE_INDEX_NAME` to use it. Without them, LexiAI keeps its vectors in a local JSON store under `data/`.

### Mobile app

```shell
cd LexiAI-Mobile
npm install
npx expo start
```

Press `w` for the web build, or scan the QR code with Expo Go. On a physical phone, set the backend URL in Connection settings to your computer's LAN IP, for example `http://192.168.1.x:8000`.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/rag` | Readiness: whether Gemini and a knowledge base are configured |
| `POST` | `/api/rag` | Ask a question (SSE stream by default; send `"stream": false` for JSON) |
| `GET` / `POST` / `DELETE` | `/api/documents` | List, add or remove documents |
| `GET` | `/api/v1/health` | Health check |

## Tests

```shell
cd LexiAI-Backend
.venv/Scripts/python -m unittest tests.test_api tests.test_ingest_knowledge
```

## License

See [LICENSE](LICENSE).
