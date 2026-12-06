import base64
import binascii
import io

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field

from core import local_store
from core.config import settings
from core.gemini import get_gemini_client

router = APIRouter(tags=["documents"])


class DocumentIn(BaseModel):
    source: str = Field(min_length=1, max_length=200)
    text: str | None = Field(None, max_length=500_000)
    # Base64 file bytes, for PDFs (read in the browser, extracted here).
    data: str | None = Field(None, max_length=30_000_000)


def pdf_to_text(raw: bytes) -> str:
    from pypdf import PdfReader

    reader = PdfReader(io.BytesIO(raw))
    if reader.is_encrypted:
        raise ValueError("This PDF is password-protected.")
    pages = [(page.extract_text() or "").strip() for page in reader.pages]
    text = "\n\n".join(p for p in pages if p)
    if not text:
        # ponytail: no OCR; scanned PDFs need OCR (e.g. Tesseract) before upload
        raise ValueError("No text found in this PDF. Scanned PDFs need OCR first.")
    return text


@router.get("/documents")
async def list_docs():
    return {"documents": local_store.list_documents()}


@router.post("/documents")
def add_doc(doc: DocumentIn):
    client = get_gemini_client()
    if not settings.GEMINI_KEY_LIST or not client:
        raise HTTPException(503, "Set GEMINI_API_KEY to index documents.")
    source = doc.source.strip()
    try:
        if doc.data:
            if not source.lower().endswith(".pdf"):
                raise ValueError("File uploads must be PDFs; send text files as text.")
            text = pdf_to_text(base64.b64decode(doc.data, validate=True))
        else:
            text = doc.text or ""
        chunks = local_store.add_document(client, source, text)
    except (ValueError, binascii.Error) as exc:
        raise HTTPException(400, str(exc)) from exc
    except Exception as exc:
        raise HTTPException(502, f"Indexing failed: {exc}") from exc
    return {"source": source, "chunks": chunks}


@router.delete("/documents")
async def delete_doc(source: str = Query(...)):
    if not local_store.delete_document(source):
        raise HTTPException(404, "Document not found.")
    return {"deleted": source}
