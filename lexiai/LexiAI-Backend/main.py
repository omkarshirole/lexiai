import sys
from pathlib import Path

# Add the 'app' directory to the Python path to resolve imports within it
app_path = Path(__file__).parent / "app"
sys.path.append(str(app_path.resolve()))

# Import the FastAPI application from app/main.py
from app.main import app
