from __future__ import annotations

import logging

import httpx

from app.config import Settings

logger = logging.getLogger(__name__)

ELEVENLABS_SOUND_URL = "https://api.elevenlabs.io/v1/sound-generation"


def generate_sound_effect(
    settings: Settings,
    text: str,
    *,
    duration_seconds: float | None = None,
    prompt_influence: float = 0.45,
    loop: bool = False,
    output_format: str = "mp3_44100_128",
) -> tuple[bytes, str]:
    """
    Returns (audio_bytes, mime_type).
    Default MP3; WAV/PCM formats depend on account tier — caller can override output_format.
    """
    # ElevenLabs enforces a 450-character limit on the text field
    if len(text) > 450:
        text = text[:450].rsplit(" ", 1)[0].rstrip(".,;: ")

    headers = {
        "xi-api-key": settings.elevenlabs_api_key,
        "Accept": "*/*",
    }
    body: dict = {
        "text": text,
        "prompt_influence": prompt_influence,
        "loop": loop,
    }
    if duration_seconds is not None:
        body["duration_seconds"] = duration_seconds

    params = {"output_format": output_format}

    with httpx.Client(timeout=120.0) as client:
        r = client.post(
            ELEVENLABS_SOUND_URL,
            headers=headers,
            json=body,
            params=params,
        )
        if r.status_code >= 400:
            logger.error(
                "ElevenLabs error %s: %s",
                r.status_code,
                r.text[:500],
            )
            r.raise_for_status()

        content_type = r.headers.get("content-type", "audio/mpeg")
        if "mpeg" in content_type or "mp3" in content_type:
            mime = "audio/mpeg"
        elif "wav" in content_type:
            mime = "audio/wav"
        else:
            mime = content_type.split(";")[0].strip() or "application/octet-stream"
        return r.content, mime
