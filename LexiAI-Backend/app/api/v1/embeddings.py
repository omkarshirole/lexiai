import asyncio
import logging
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from core.gemini import get_gemini_client

logger = logging.getLogger(__name__)

router = APIRouter(tags=["embeddings"])


class EmbeddingRequest(BaseModel):
    text: str


class EmbeddingResponse(BaseModel):
    embedding: list[float]
    dimension: int


@router.post("/embed", response_model=EmbeddingResponse)
async def generate_embedding(req: EmbeddingRequest):
    """Generate a 384-dimensional embedding using gemini-embedding-001."""
    client = get_gemini_client()
    if not client:
        raise HTTPException(status_code=500, detail="Gemini client not initialized")

    try:
        response = await asyncio.to_thread(
            client.models.embed_content,
            model="gemini-embedding-001",
            contents=[req.text],
            config={"output_dimensionality": 384},
        )
        if not response.embeddings:
            raise HTTPException(
                status_code=500, detail="Failed to get embedding from Gemini API"
            )

        embedding = list(response.embeddings[0].values)
        return EmbeddingResponse(embedding=embedding, dimension=len(embedding))
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("Embedding generation failed: %s", exc)
        raise HTTPException(
            status_code=500, detail=f"Embedding generation failed: {exc}"
        ) from exc
