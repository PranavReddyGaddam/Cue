from __future__ import annotations

import logging

from openai import OpenAI

from app.config import Settings

logger = logging.getLogger(__name__)

EMBEDDING_MODEL = "text-embedding-3-small"


def embed_text(settings: Settings, text: str) -> list[float]:
    client = OpenAI(api_key=settings.openai_api_key)
    text_clean = text.strip()
    if not text_clean:
        raise ValueError("empty text for embedding")
    resp = client.embeddings.create(model=EMBEDDING_MODEL, input=text_clean)
    vec = resp.data[0].embedding
    logger.debug("embedded %d chars -> dim %d", len(text_clean), len(vec))
    return list(vec)
