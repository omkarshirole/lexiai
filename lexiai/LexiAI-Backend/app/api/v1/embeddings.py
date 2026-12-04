from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from google import genai
from core.config import settings
import numpy as np
import logging

logger = logging.getLogger(__name__)

router = APIRouter(tags=["embeddings"])

# Load Gemini client lazily
_client = None

def get_gemini_client():
    global _client
    if _client is None:
        api_keys = settings.GEMINI_KEY_LIST
        if api_keys:
            # Use the first key in the pool for embeddings/reranking
            _client = genai.Client(api_key=api_keys[0])
            logger.info("Gemini client for embeddings initialized successfully.")
        else:
            # Fall back to default initialization (from GEMINI_API_KEY env)
            try:
                _client = genai.Client()
                logger.info("Gemini client for embeddings initialized with default credentials.")
            except Exception as e:
                logger.error(f"Failed to initialize Gemini client: {e}")
    return _client

class EmbeddingRequest(BaseModel):
    text: str

class EmbeddingResponse(BaseModel):
    embedding: list[float]
    dimension: int

class RerankRequest(BaseModel):
    query: str
    documents: list[str]
    top_k: int = 5

class RerankResponse(BaseModel):
    documents: list[str]

@router.post("/embed", response_model=EmbeddingResponse)
async def generate_embedding(req: EmbeddingRequest):
    """Generate embedding using Gemini API (dimension: 384)"""
    client = get_gemini_client()
    if not client:
        raise HTTPException(status_code=500, detail="Gemini client not initialized")
    
    try:
        response = client.models.embed_content(
            model="gemini-embedding-001",
            contents=[req.text],
            config={"output_dimensionality": 384}
        )
        
        if not response.embeddings:
            raise HTTPException(status_code=500, detail="Failed to get embedding from Gemini API")
            
        embedding = response.embeddings[0].values
        return EmbeddingResponse(
            embedding=embedding,
            dimension=len(embedding)
        )
    except Exception as e:
        logger.error(f"Embedding generation failed: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Embedding generation failed: {str(e)}")

@router.post("/rerank", response_model=RerankResponse)
async def rerank_documents(req: RerankRequest):
    """Rerank documents against a query using Gemini embeddings & cosine similarity"""
    if not req.documents:
        return RerankResponse(documents=[])
        
    client = get_gemini_client()
    if not client:
        raise HTTPException(status_code=500, detail="Gemini client not initialized")
        
    try:
        # 1. Embed query
        query_response = client.models.embed_content(
            model="gemini-embedding-001",
            contents=[req.query],
            config={"output_dimensionality": 384}
        )
        if not query_response.embeddings:
            raise HTTPException(status_code=500, detail="Failed to embed query")
        query_vector = np.array(query_response.embeddings[0].values)
        
        # 2. Embed documents in a batch call
        doc_response = client.models.embed_content(
            model="gemini-embedding-001",
            contents=req.documents,
            config={"output_dimensionality": 384}
        )
        if not doc_response.embeddings:
            raise HTTPException(status_code=500, detail="Failed to embed documents")
        
        doc_vectors = np.array([emb.values for emb in doc_response.embeddings])
        
        # 3. Calculate cosine similarity
        query_norm = query_vector / np.linalg.norm(query_vector)
        doc_norms = doc_vectors / np.linalg.norm(doc_vectors, axis=1, keepdims=True)
        scores = np.dot(doc_norms, query_norm)
        
        # Sort documents by score descending
        doc_score_pairs = list(zip(req.documents, scores))
        doc_score_pairs.sort(key=lambda x: x[1], reverse=True)
        
        # Select top_k documents
        top_docs = [doc for doc, score in doc_score_pairs[:req.top_k]]
        return RerankResponse(documents=top_docs)
    except Exception as e:
        logger.error(f"Reranking failed: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Reranking failed: {str(e)}")

