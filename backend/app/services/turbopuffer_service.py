from __future__ import annotations

import json
import logging
from typing import Any

from turbopuffer import Turbopuffer

from app.config import Settings
from app.models.schemas import RetrievedConcept

logger = logging.getLogger(__name__)


def _client(settings: Settings) -> Turbopuffer:
    return Turbopuffer(
        api_key=settings.turbopuffer_api_key,
        region=settings.turbopuffer_region,
    )


def _parse_tags(raw: Any) -> list[str]:
    if raw is None:
        return []
    if isinstance(raw, list):
        return [str(x) for x in raw]
    if isinstance(raw, str):
        s = raw.strip()
        if s.startswith("["):
            try:
                data = json.loads(s)
                if isinstance(data, list):
                    return [str(x) for x in data]
            except json.JSONDecodeError:
                pass
        return [t.strip() for t in s.split(",") if t.strip()]
    return [str(raw)]


def distance_to_similarity(distance: float) -> float:
    """
    turbopuffer returns $dist for cosine_distance: lower is more similar.
    Map to a bounded (0,1] score for UI: similarity = 1 / (1 + dist).
    """
    try:
        d = float(distance)
    except (TypeError, ValueError):
        return 0.0
    return 1.0 / (1.0 + max(d, 0.0))


def upsert_concepts(
    settings: Settings,
    rows: list[dict[str, Any]],
 *,
    schema: dict[str, Any] | None = None,
) -> None:
    ns = _client(settings).namespace(settings.turbopuffer_namespace)
    kwargs: dict[str, Any] = {
        "upsert_rows": rows,
        "distance_metric": "cosine_distance",
    }
    if schema:
        kwargs["schema"] = schema
    ns.write(**kwargs)


def query_similar(
    settings: Settings,
    vector: list[float],
    *,
    top_k: int = 6,
) -> list[RetrievedConcept]:
    ns = _client(settings).namespace(settings.turbopuffer_namespace)
    result = ns.query(
        rank_by=("vector", "ANN", vector),
        limit=top_k,
        include_attributes=[
            "title",
            "description",
            "tags",
            "mood_category",
            "use_case_category",
            "frequency_profile",
            "duration_type",
        ],
    )
    out: list[RetrievedConcept] = []
    for row in result.rows or []:
        rid = str(row.id) if row.id is not None else ""
        dist = getattr(row, "$dist", None)
        if dist is None:
            dist = 1.0
        title = str(getattr(row, "title", "") or "")
        description = str(getattr(row, "description", "") or "")
        mood = str(getattr(row, "mood_category", "") or "")
        use_case = str(getattr(row, "use_case_category", "") or "")
        freq = str(getattr(row, "frequency_profile", "") or "")
        dur = str(getattr(row, "duration_type", "") or "")
        tags = _parse_tags(getattr(row, "tags", None))
        d = float(dist)
        out.append(
            RetrievedConcept(
                id=rid,
                title=title,
                description=description,
                tags=tags,
                mood_category=mood,
                use_case_category=use_case,
                frequency_profile=freq,
                duration_type=dur,
                distance=d,
                similarity_score=distance_to_similarity(d),
            )
        )
    return out


def ping_namespace(settings: Settings) -> None:
    """Lightweight query to verify auth + namespace; raises on failure."""
    import random

    ns = _client(settings).namespace(settings.turbopuffer_namespace)
    # Non-zero probe vector (all-zero can break cosine similarity).
    dim = 1536  # text-embedding-3-small
    rng = random.Random(42)
    vec = [rng.gauss(0.0, 0.02) for _ in range(dim)]
    ns.query(
        rank_by=("vector", "ANN", vec),
        limit=1,
        include_attributes=["title"],
    )
