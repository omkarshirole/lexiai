import logging
from fastapi import APIRouter
from core.config import settings

router = APIRouter(prefix="/health", tags=["Health"])
logger = logging.getLogger(__name__)


@router.get("")
async def health_check():
    """Health check endpoint for monitoring and deployment probes."""
    try:
        gemini_ready = bool(settings.GEMINI_KEY_LIST)
        pinecone_ready = bool(settings.PINECONE_API_KEY and settings.PINECONE_INDEX_NAME)
        return {
            "status": "healthy",
            "version": "5.0.0",
            "services": {
                "rag": "available" if gemini_ready else "unavailable",
                "embeddings": "available" if gemini_ready else "unavailable",
                "gemini_ai": "available" if gemini_ready else "unavailable",
                "pinecone": "available" if pinecone_ready else "unavailable",
            },
            "environment": settings.ENV,
        }
    except Exception as exc:
        logger.error("Health check failed: %s", exc)
        return {"status": "degraded", "error": str(exc)}
