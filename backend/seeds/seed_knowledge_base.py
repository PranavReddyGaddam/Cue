"""
Idempotent seed: upserts stable ids into turbopuffer namespace (same id = update, no duplicates).

Run from repo root:
  cd backend && python -m seeds.seed_knowledge_base

Or:
  cd backend && PYTHONPATH=. python seeds/seed_knowledge_base.py
"""
from __future__ import annotations

import os
import sys
import time

from dotenv import load_dotenv

# Allow running as script: add backend parent to path
_BACKEND_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _BACKEND_ROOT not in sys.path:
    sys.path.insert(0, _BACKEND_ROOT)

load_dotenv(os.path.join(_BACKEND_ROOT, ".env"))

from app.config import Settings
from app.services import embeddings_service, turbopuffer_service
from seeds.concept_catalog import CONCEPTS, assert_catalog_size, embedding_source_text


def main() -> None:
    assert_catalog_size(50)
    settings = Settings()

    schema = {
        "description": {
            "type": "string",
            "full_text_search": True,
        }
    }

    batch_size = 8
    rows: list[dict] = []
    for i, c in enumerate(CONCEPTS):
        text = embedding_source_text(c)
        vec = embeddings_service.embed_text(settings, text)
        tags_csv = ", ".join(c["tags"])
        rows.append(
            {
                "id": c["id"],
                "vector": vec,
                "title": c["title"],
                "description": c["description"],
                "tags": tags_csv,
                "mood_category": c["mood_category"],
                "use_case_category": c["use_case_category"],
                "frequency_profile": c["frequency_profile"],
                "duration_type": c["duration_type"],
            }
        )
        if len(rows) >= batch_size or i == len(CONCEPTS) - 1:
            t0 = time.perf_counter()
            turbopuffer_service.upsert_concepts(settings, rows, schema=schema)
            print(
                f"upserted {len(rows)} rows in {time.perf_counter() - t0:.2f}s "
                f"(through {c['id']})"
            )
            rows = []

    print(f"done. total concepts: {len(CONCEPTS)} namespace={settings.turbopuffer_namespace}")


if __name__ == "__main__":
    main()
