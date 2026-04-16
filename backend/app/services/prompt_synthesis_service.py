from __future__ import annotations

import logging

from openai import OpenAI

from app.config import Settings
from app.models.schemas import RetrievedConcept

logger = logging.getLogger(__name__)

SYSTEM_PROMPT = """You are an expert sound designer writing prompts for the ElevenLabs Sound Effects API.

Your task: produce ONE single paragraph that will be used verbatim as the generation prompt.

Requirements:
- HARD LIMIT: 400 characters maximum (ElevenLabs enforces this — going over causes an error).
- Optimize for ElevenLabs: concrete sonic layers (transients, textures, motion), spatial cues, dynamics, and material qualities.
- Faithfully honor the user's original intent and subject.
- Weave in atmosphere and emotional tone from the retrieved concept documents without listing sources.
- No bullet points, no dialogue, no meta commentary — only the final prompt paragraph.
- Count your characters before responding. Stay under 400."""


def synthesize_elevenlabs_prompt(
    settings: Settings,
    user_query: str,
    concepts: list[RetrievedConcept],
) -> str:
    client = OpenAI(api_key=settings.openai_api_key)
    lines = []
    for i, c in enumerate(concepts, start=1):
        lines.append(
            f"{i}. {c.title} (similarity {c.similarity_score:.3f})\n"
            f"   Description: {c.description}\n"
            f"   Tags: {', '.join(c.tags)}\n"
            f"   Mood: {c.mood_category}; Use case: {c.use_case_category}; "
            f"Spectrum: {c.frequency_profile}; Duration type: {c.duration_type}"
        )
    block = "\n".join(lines)
    user_msg = (
        f"User request:\n{user_query.strip()}\n\n"
        f"Retrieved sound concept documents:\n{block}\n\n"
        "Write the final ElevenLabs sound effect prompt paragraph now."
    )
    resp = client.chat.completions.create(
        model="gpt-4o",
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_msg},
        ],
        temperature=0.7,
        max_tokens=200,
    )
    text = (resp.choices[0].message.content or "").strip()
    if not text:
        logger.error("OpenAI returned empty synthesis")
        raise RuntimeError("empty synthesis from model")
    # Hard truncation at word boundary to stay within ElevenLabs' 450-char limit
    text = _truncate_to_chars(text, limit=440)
    logger.info("synthesized prompt length=%d chars", len(text))
    return text


_ELEVENLABS_CHAR_LIMIT = 440


def _truncate_to_chars(text: str, limit: int = _ELEVENLABS_CHAR_LIMIT) -> str:
    """Truncate to `limit` characters at the nearest word boundary."""
    if len(text) <= limit:
        return text
    truncated = text[:limit]
    last_space = truncated.rfind(" ")
    if last_space > limit // 2:
        truncated = truncated[:last_space]
    return truncated.rstrip(".,;: ")
