# LexiAI frontend

See the [project README](../README.md) for setup, environment variables, ingestion, and checks.

The Next.js app provides a public homepage and account-free chat at `/chat`. It retrieves from Pinecone when configured and labels general Gemini answers otherwise. The separate contract review workspace uses the FastAPI backend.
