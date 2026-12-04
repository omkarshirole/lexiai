import logging
from google import genai
from core.config import settings

logger = logging.getLogger(__name__)

_client: genai.Client | None = None


def get_gemini_client() -> genai.Client | None:
    """Return a lazily initialized shared Google GenAI client."""
    global _client
    if _client is None:
        api_keys = settings.GEMINI_KEY_LIST
        if api_keys:
            _client = genai.Client(api_key=api_keys[0])
            logger.info("Gemini client initialized successfully.")
        else:
            try:
                _client = genai.Client()
                logger.info("Gemini client initialized with default credentials.")
            except Exception as exc:
                logger.error("Failed to initialize Gemini client: %s", exc)
    return _client
