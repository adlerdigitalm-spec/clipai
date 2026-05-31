from __future__ import annotations

from typing import Any

# In-memory job store: maps job_id (str) → job dict serialised via VideoJob.model_dump()
# For MVP / single-process deployments only.  In production replace with Redis or a DB.
job_store: dict[str, dict[str, Any]] = {}
