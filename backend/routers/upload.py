from __future__ import annotations

import os
import uuid
from pathlib import Path

from fastapi import APIRouter, File, HTTPException, UploadFile

from models.job import JobStatus, UploadResponse, VideoJob
from store import job_store

router = APIRouter(prefix="/upload", tags=["upload"])

ALLOWED_EXTENSIONS = {".mp4", ".mov", ".avi", ".mkv", ".webm", ".m4v", ".flv"}
MAX_UPLOAD_BYTES = int(os.getenv("MAX_UPLOAD_SIZE_MB", "500")) * 1024 * 1024
UPLOAD_BASE = os.getenv("UPLOAD_DIR", "/tmp/clipai")


@router.post("", response_model=UploadResponse, status_code=202)
async def upload_video(file: UploadFile = File(...)) -> UploadResponse:
    """
    Accept a multipart video upload, persist it to disk, create a job entry,
    and kick off the async Celery processing pipeline.
    """
    # --- validate extension ---
    original_filename = file.filename or "upload"
    suffix = Path(original_filename).suffix.lower()
    if suffix not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=422,
            detail=f"Unsupported file type '{suffix}'. Allowed: {sorted(ALLOWED_EXTENSIONS)}",
        )

    # --- read payload (streaming to avoid OOM on large files) ---
    job_id = str(uuid.uuid4())
    job_dir = Path(UPLOAD_BASE) / job_id
    job_dir.mkdir(parents=True, exist_ok=True)

    dest_path = job_dir / f"original{suffix}"
    total_bytes = 0
    chunk_size = 1024 * 256  # 256 KB

    with dest_path.open("wb") as out_fh:
        while True:
            chunk = await file.read(chunk_size)
            if not chunk:
                break
            total_bytes += len(chunk)
            if total_bytes > MAX_UPLOAD_BYTES:
                dest_path.unlink(missing_ok=True)
                raise HTTPException(
                    status_code=413,
                    detail=f"File exceeds maximum allowed size of {MAX_UPLOAD_BYTES // (1024 * 1024)} MB.",
                )
            out_fh.write(chunk)

    # --- create job record ---
    job = VideoJob(
        id=job_id,
        status=JobStatus.pending,
        filename=original_filename,
        original_path=str(dest_path),
    )
    job_store[job_id] = job.model_dump()

    # --- enqueue Celery task ---
    # Import here to avoid circular import at module load time
    from worker import process_video  # noqa: PLC0415

    process_video.delay(job_id, str(dest_path))

    return UploadResponse(job_id=job_id)


@router.get("/jobs/{job_id}", response_model=VideoJob)
async def get_job(job_id: str) -> VideoJob:
    """Return the current status and results for a job."""
    raw = job_store.get(job_id)
    if raw is None:
        raise HTTPException(status_code=404, detail=f"Job '{job_id}' not found.")
    return VideoJob(**raw)
