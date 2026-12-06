# LexAI

Legal research assistant for web and mobile, built with **Expo / React Native** (`LexiAI-Mobile`) and a **FastAPI** retrieval and generation backend (`LexiAI-Backend`).

## Structure

- `LexiAI-Mobile/` — responsive Expo web and mobile app with streamed answers, interactive citations, and locally saved research history
- `LexiAI-Backend/` — FastAPI server providing `/api/rag` (SSE streaming + Pinecone retrieval + Gemini generation), `/api/v1/embed`, `/api/v1/health`, and `ingest_knowledge.py`

## Quick Start

### 1. Start the Backend

```shell
cd LexiAI-Backend
cp .env.example .env
# Set GEMINI_API_KEY (and optionally PINECONE_API_KEY + PINECONE_INDEX_NAME)
python -m venv .venv
.venv/Scripts/pip install -r requirements.txt
.venv/Scripts/uvicorn main:app --host 0.0.0.0 --port 8000
```

To populate your Pinecone index (384 dimensions matching `gemini-embedding-001`) with `.txt` or `.md` files:

```shell
python ingest_knowledge.py ./knowledge
```

### 2. Start the Website or Mobile App

```shell
cd LexiAI-Mobile
npm install
npx expo start
```

Press `w` to open the responsive website, or scan the QR code with **Expo Go**. You can also run the browser directly with `npm run web`. For a production static site, use `npm run build:web`; the exported site is written to `LexiAI-Mobile/dist/`.

On a physical phone, open Connection settings and set the backend URL to your machine's LAN IP (for example `http://192.168.1.x:8000`).
