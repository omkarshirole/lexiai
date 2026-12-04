import sys
from pathlib import Path
# Add app directory to sys.path to resolve local imports when run without --app-dir
sys.path.append(str(Path(__file__).parent.resolve()))

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from api.v1 import health, contract_analysis, embeddings
from core.config import settings
from core.startup import lifespan
import os

app = FastAPI(
    title="LexiAI API", 
    version="5.0.0",
    description="AI-Powered Legal Assistant with Contract Analysis and RAG Chat",
    lifespan=lifespan
)

# CORS configuration
ALLOWED_ORIGINS = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:3001",
    os.getenv("FRONTEND_URL", "")
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin for origin in ALLOWED_ORIGINS if origin],
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)

# Register routers
app.include_router(health.router, prefix="/api/v1")
app.include_router(contract_analysis.router, prefix="/api/v1") 
app.include_router(embeddings.router, prefix="/api/v1")

@app.get("/")
async def root():
    """Root endpoint with API information"""
    return {
        "message": "LexiAI Backend API - AI-Powered Legal Assistant",
        "version": "5.0.0",
        "endpoints": {
            "contract_analysis": "/api/v1/contract-analysis/analyze",
            "health": "/api/v1/health",
            "docs": "/docs"
        }
    }
