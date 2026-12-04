# LexiAI Mobile

Mobile legal research assistant built with **Expo / React Native** (`LexiAI-Mobile`) and a lean **FastAPI** RAG backend (`LexiAI-Backend`).

## Structure

- `LexiAI-Mobile/` — Expo React Native app with streaming RAG chat, interactive source citations, and on-device conversation history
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

### 2. Start the Mobile App

```shell
cd LexiAI-Mobile
npm install
npx expo start
```

Open with **Expo Go**, press `a` for Android emulator, `i` for iOS simulator, or `w` for Web. On a physical phone, tap the header status pill and set the backend URL to your machine's LAN IP (for example `http://192.168.1.x:8000`).
