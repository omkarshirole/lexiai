# LexiAI

LexiAI is a Next.js legal research chat and contract review app with a FastAPI service for embeddings and PDF analysis. Chat searches a Pinecone index populated from supplied documents, then asks Gemini to answer using the retrieved passages and cite them.

## Run locally

1. Create a PostgreSQL database.
2. In `LexiAI/.env.local`, set `DATABASE_URL`, `BETTER_AUTH_SECRET` (at least 32 characters), `BETTER_AUTH_URL=http://localhost:3000`, `GEMINI_API_KEY`, `PINECONE_API_KEY`, `PINECONE_INDEX_NAME`, and `BACKEND_URL=http://127.0.0.1:8000/api/v1`. Set `PUBLIC_PINECONE_NAMESPACE` if your index uses a namespace.
3. In `LexiAI-Backend/.env`, set `GEMINI_API_KEY`. Optional: set `FRONTEND_URL` for CORS.
4. Install and start the backend:

   ```shell
   cd LexiAI-Backend
   python -m venv .venv
   .venv/Scripts/pip install -r requirements.txt
   .venv/Scripts/uvicorn main:app --host 127.0.0.1 --port 8000
   ```

5. Install and start the frontend in a second terminal:

   ```shell
   cd LexiAI
   npm install
   npx prisma db push
   npm run dev
   ```

6. Open [http://localhost:3000](http://localhost:3000), read the homepage, and select **Open chat**. Chat does not require an account.

The Pinecone index must have 384 dimensions, matching `gemini-embedding-001`. With Pinecone configured, chat uses supplied passages and cites them. Without Pinecone, it uses Gemini for a clearly labeled general AI answer.

## Feed the knowledge base

Place UTF-8 `.txt` or `.md` files in a directory, then run this from `LexiAI`:

```shell
npm run ingest -- ./knowledge
```

The command chunks files and stores their text and relative filename as Pinecone metadata. Copy website content into a text or Markdown file before running it. Reindexing replaces matching chunk IDs; if a file is removed or becomes shorter, delete obsolete vectors from Pinecone separately.

## Checks

```shell
cd LexiAI
npx tsc --noEmit
npm run lint
npm run build
```

For the backend, run `python -m compileall -q app` from `LexiAI-Backend`.
