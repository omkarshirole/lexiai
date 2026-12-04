import sys
from pathlib import Path

# Allow running via `uvicorn app.main:app` or `uvicorn main:app`
sys.path.append(str(Path(__file__).parent.resolve()))

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from api.v1 import embeddings, health, rag

app = FastAPI(
    title="LexiAI Mobile API",
    version="5.0.0",
    description="FastAPI backend for LexAI Mobile legal research chat and embeddings",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)

app.include_router(rag.router, prefix="/api")
app.include_router(health.router, prefix="/api/v1")
app.include_router(embeddings.router, prefix="/api/v1")


@app.get("/")
async def root():
    """Root endpoint with API information."""
    return {
        "message": "LexiAI Mobile Backend API",
        "version": "5.0.0",
        "endpoints": {
            "rag": "/api/rag",
            "embed": "/api/v1/embed",
            "health": "/api/v1/health",
            "docs": "/docs",
        },
    }
