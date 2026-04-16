from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field


class GenerateRequest(BaseModel):
    query: str = Field(..., min_length=1, max_length=4000)


class TimingsMs(BaseModel):
    retrieval: int = 0
    synthesis: int = 0
    generation: int = 0
    delivered: int = 0
    total: int = 0


class RetrievedConcept(BaseModel):
    id: str
    title: str
    description: str
    tags: list[str]
    mood_category: str
    use_case_category: str
    frequency_profile: str
    duration_type: str
    # Lower $dist from turbopuffer = closer match (cosine distance).
    distance: float
    similarity_score: float


class GenerateSuccessBody(BaseModel):
    audio_base64: str
    mime_type: str
    synthesized_prompt: str
    retrieved_concepts: list[RetrievedConcept]
    timings_ms: TimingsMs
    mood: str | None = None
    use_case: str | None = None


class GenerateErrorDetail(BaseModel):
    message: str
    stage: str
    elapsed_ms: int
    synthesized_prompt: str | None = None
    retrieved_concepts: list[RetrievedConcept] | None = None


class SuggestionItem(BaseModel):
    id: str
    label: str
    genre: str
    prompt: str


class HealthResponse(BaseModel):
    status: Literal["ok", "degraded"] = "ok"
    turbopuffer: Literal["connected", "error"] = "connected"
    detail: str | None = None


# NDJSON stream event types (discriminated in client by "type")
class StreamStageEvent(BaseModel):
    type: Literal["stage"] = "stage"
    stage: Literal["retrieval", "synthesis", "generation", "delivered"]
    status: Literal["complete"] = "complete"
    duration_ms: int


class StreamCompleteEvent(BaseModel):
    type: Literal["complete"] = "complete"
    payload: GenerateSuccessBody


class StreamErrorEvent(BaseModel):
    type: Literal["error"] = "error"
    http_status: int
    stage: str
    elapsed_ms: int
    message: str
    synthesized_prompt: str | None = None
    retrieved_concepts: list[RetrievedConcept] | None = None
    partial_timings_ms: dict[str, Any] | None = None
