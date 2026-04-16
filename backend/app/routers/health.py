from __future__ import annotations

import logging

from fastapi import APIRouter, Depends

from app.config import Settings, get_settings
from app.models.schemas import HealthResponse
from app.services import turbopuffer_service

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health", response_model=HealthResponse)
def health(settings: Settings = Depends(get_settings)) -> HealthResponse:
    try:
        turbopuffer_service.ping_namespace(settings)
        return HealthResponse(status="ok", turbopuffer="connected")
    except Exception as e:
        logger.exception("health: turbopuffer ping failed: %s", e)
        return HealthResponse(
            status="degraded",
            turbopuffer="error",
            detail=str(e),
        )
