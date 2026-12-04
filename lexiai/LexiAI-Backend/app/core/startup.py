# app/core/startup.py
from contextlib import asynccontextmanager
from services.contract.analyzer import EnhancedContractAnalyzer
from utils.cache import CacheManager
import logging
import os
import nltk 
from pathlib import Path

logger = logging.getLogger(__name__)

def initialize_nltk():
    """Initialize NLTK data for production deployment"""
    candidates = [
        Path(__file__).resolve().parents[2] / 'nltk_data',
        Path(__file__).resolve().parents[1] / 'nltk_data',
        Path(__file__).resolve().parent / 'nltk_data',
        Path(os.getcwd()) / 'nltk_data',
    ]
    for candidate in candidates:
        if candidate.exists() and str(candidate) not in nltk.data.path:
            nltk.data.path.insert(0, str(candidate))

    # Download / verify required data
    required_packages = ['punkt_tab', 'stopwords']
    
    for package in required_packages:
        try:
            # Try to find the package first
            if package == 'punkt_tab':
                nltk.data.find('tokenizers/punkt_tab')
            elif package == 'stopwords':
                nltk.data.find('corpora/stopwords')
            logger.info(f"NLTK package '{package}' found")
        except (LookupError, Exception) as e:
            logger.warning(f"NLTK package '{package}' not found or corrupted: {str(e)}")
            # Skip download attempt to avoid hanging - NLTK features will be degraded


analyzer: EnhancedContractAnalyzer | None = None
cache_manager = CacheManager()
logger = logging.getLogger(__name__)

@asynccontextmanager
async def lifespan(app):
    global analyzer
    logger.info("Initializing Enhanced Contract Analyzer…")
    analyzer = EnhancedContractAnalyzer()
    logger.info("Initailizing NLTK Libraries.....")
    initialize_nltk()
    yield
