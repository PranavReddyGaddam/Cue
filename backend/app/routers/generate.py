from __future__ import annotations

import base64
import json
import logging
import time
from collections.abc import Iterator

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse

from app.config import Settings, get_settings
from app.models.schemas import (
    GenerateRequest,
    GenerateSuccessBody,
    StreamCompleteEvent,
    StreamErrorEvent,
    StreamStageEvent,
    TimingsMs,
)
from app.services import (
    embeddings_service,
    elevenlabs_service,
    prompt_synthesis_service,
    turbopuffer_service,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api", tags=["generate"])


def _ndjson_line(model: object) -> str:
    if hasattr(model, "model_dump"):
        return json.dumps(model.model_dump()) + "\n"
    return json.dumps(model) + "\n"


@router.post("/generate")
def generate(
    body: GenerateRequest,
    settings: Settings = Depends(get_settings),
) -> StreamingResponse:
    total_start = time.perf_counter()
    q = body.query.strip()
    if not q:
        raise HTTPException(status_code=400, detail="Query must not be empty")

    timings: dict[str, int] = {
        "retrieval": 0,
        "synthesis": 0,
        "generation": 0,
        "delivered": 0,
        "total": 0,
    }

    t_ret = time.perf_counter()
    try:
        vec = embeddings_service.embed_text(settings, q)
        concepts = turbopuffer_service.query_similar(settings, vec, top_k=6)
    except Exception as e:
        elapsed_ms = int((time.perf_counter() - total_start) * 1000)
        logger.exception(
            "pipeline_error stage=retrieval elapsed_ms=%s error=%s",
            elapsed_ms,
            e,
        )
        raise HTTPException(
            status_code=503,
            detail=f"Vector retrieval is unavailable: {e!s}",
        ) from e
    timings["retrieval"] = int((time.perf_counter() - t_ret) * 1000)

    t_syn = time.perf_counter()
    try:
        synthesized = prompt_synthesis_service.synthesize_elevenlabs_prompt(
            settings, q, concepts
        )
    except Exception as e:
        elapsed_ms = int((time.perf_counter() - total_start) * 1000)
        logger.exception(
            "pipeline_error stage=synthesis elapsed_ms=%s error=%s",
            elapsed_ms,
            e,
        )
        raise HTTPException(
            status_code=502,
            detail=f"Prompt synthesis failed: {e!s}",
        ) from e
    timings["synthesis"] = int((time.perf_counter() - t_syn) * 1000)

    mood = concepts[0].mood_category if concepts else None
    use_case = concepts[0].use_case_category if concepts else None

    def event_stream() -> Iterator[str]:
        yield _ndjson_line(
            StreamStageEvent(
                stage="retrieval",
                status="complete",
                duration_ms=timings["retrieval"],
            )
        )
        yield _ndjson_line(
            StreamStageEvent(
                stage="synthesis",
                status="complete",
                duration_ms=timings["synthesis"],
            )
        )
        t_gen = time.perf_counter()
        try:
            audio, mime = elevenlabs_service.generate_sound_effect(
                settings, synthesized, duration_seconds=10.0, prompt_influence=0.6
            )
        except Exception as e:
            elapsed_ms = int((time.perf_counter() - total_start) * 1000)
            gen_partial = int((time.perf_counter() - t_gen) * 1000)
            logger.exception(
                "pipeline_error stage=generation elapsed_ms=%s error=%s",
                elapsed_ms,
                e,
            )
            yield _ndjson_line(
                StreamErrorEvent(
                    http_status=502,
                    stage="generation",
                    elapsed_ms=elapsed_ms,
                    message=f"ElevenLabs generation failed: {e!s}",
                    synthesized_prompt=synthesized,
                    retrieved_concepts=concepts,
                    partial_timings_ms={
                        **timings,
                        "generation": gen_partial,
                    },
                )
            )
            return
        timings["generation"] = int((time.perf_counter() - t_gen) * 1000)
        t_del = time.perf_counter()
        b64 = base64.b64encode(audio).decode("ascii")
        timings["delivered"] = int((time.perf_counter() - t_del) * 1000)
        timings["total"] = int((time.perf_counter() - total_start) * 1000)

        yield _ndjson_line(
            StreamStageEvent(
                stage="generation",
                status="complete",
                duration_ms=timings["generation"],
            )
        )
        yield _ndjson_line(
            StreamStageEvent(
                stage="delivered",
                status="complete",
                duration_ms=timings["delivered"],
            )
        )
        payload = GenerateSuccessBody(
            audio_base64=b64,
            mime_type=mime,
            synthesized_prompt=synthesized,
            retrieved_concepts=concepts,
            timings_ms=TimingsMs(
                retrieval=timings["retrieval"],
                synthesis=timings["synthesis"],
                generation=timings["generation"],
                delivered=timings["delivered"],
                total=timings["total"],
            ),
            mood=mood,
            use_case=use_case,
        )
        yield _ndjson_line(StreamCompleteEvent(payload=payload))

    return StreamingResponse(event_stream(), media_type="application/x-ndjson")
