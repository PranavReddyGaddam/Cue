"""
Cue API — FastAPI entrypoint.

Cue monorepo: configure secrets via backend/.env (never commit real keys).
Requires TURBOPUFFER_API_KEY, TURBOPUFFER_NAMESPACE, TURBOPUFFER_REGION (e.g. gcp-us-central1),
OPENAI_API_KEY, ELEVENLABS_API_KEY.
"""
from __future__ import annotations

import logging
import sys

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.routers import generate, health, suggestions

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
    stream=sys.stdout,
)
logger = logging.getLogger(__name__)

app = FastAPI(title="Cue API", version="0.1.0")

_settings = get_settings()
_origins = [o.strip() for o in _settings.cors_origins.split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(suggestions.router)
app.include_router(generate.router)


@app.get("/")
def root() -> dict[str, str]:
    return {"service": "cue-api", "docs": "/docs"}
