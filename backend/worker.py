from __future__ import annotations

import logging
import os
from datetime import datetime
from pathlib import Path

from celery import Celery

from store import job_store

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Celery application
# ---------------------------------------------------------------------------

REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6379/0")

celery_app = Celery(
    "clipai",
    broker=REDIS_URL,
    backend=REDIS_URL,
)
celery_app.conf.update(
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    timezone="UTC",
    enable_utc=True,
    task_track_started=True,
    worker_prefetch_multiplier=1,  # process one task at a time per worker
    task_acks_late=True,           # acknowledge only after the task succeeds
)

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _update_job(job_id: str, **kwargs: object) -> None:
    """Merge *kwargs* into the stored job dict and refresh *updated_at*."""
    raw = job_store.get(job_id)
    if raw is None:
        logger.warning("_update_job called for unknown job_id=%s", job_id)
        return
    raw.update(kwargs)
    raw["updated_at"] = datetime.utcnow().isoformat()
    job_store[job_id] = raw


# ---------------------------------------------------------------------------
# Task
# ---------------------------------------------------------------------------

@celery_app.task(bind=True, name="worker.process_video", max_retries=0)
def process_video(self, job_id: str, filepath: str) -> None:  # type: ignore[override]
    """
    Celery task that drives the full ClipAI processing pipeline:

    1. **Transcribing** — call OpenAI Whisper on the uploaded video file.
    2. **Analyzing** — call Claude (claude-sonnet-4-6) to identify highlights.
    3. **Clipping** — cut each highlight and generate an SRT file.
    4. **Done** — update job status and store all results.

    Any exception transitions the job to ``error`` status.

    :param job_id: UUID of the job (must exist in *job_store*).
    :param filepath: Absolute path to the uploaded source video.
    """
    # Lazy imports to keep module load fast and avoid circular imports.
    from services.transcribe import transcribe  # noqa: PLC0415
    from services.analyze import analyze_highlights  # noqa: PLC0415
    from services.clipper import cut_clip, generate_srt  # noqa: PLC0415
    from models.job import ClipResult  # noqa: PLC0415

    try:
        # ------------------------------------------------------------------
        # Stage 1: Transcription
        # ------------------------------------------------------------------
        logger.info("[%s] Stage 1/3: transcribing %s", job_id, filepath)
        _update_job(job_id, status="transcribing")

        segments = transcribe(filepath)
        _update_job(
            job_id,
            transcript=[seg.model_dump() for seg in segments],
        )
        logger.info("[%s] Transcription done: %d segment(s)", job_id, len(segments))

        # ------------------------------------------------------------------
        # Stage 2: Highlight analysis
        # ------------------------------------------------------------------
        logger.info("[%s] Stage 2/3: analyzing highlights", job_id)
        _update_job(job_id, status="analyzing")

        # Try to read video duration from the job store (set at upload time if
        # available; otherwise pass None and let Claude do its best).
        raw = job_store.get(job_id, {})
        video_duration: float | None = raw.get("video_duration")

        highlights = analyze_highlights(segments, video_duration=video_duration)
        _update_job(
            job_id,
            highlights=[h.model_dump() for h in highlights],
        )
        logger.info("[%s] Analysis done: %d highlight(s)", job_id, len(highlights))

        # ------------------------------------------------------------------
        # Stage 3: Clipping
        # ------------------------------------------------------------------
        logger.info("[%s] Stage 3/3: clipping %d highlight(s)", job_id, len(highlights))
        _update_job(job_id, status="clipping")

        job_dir = Path(filepath).parent
        clips_dir = job_dir / "clips"
        clips_dir.mkdir(parents=True, exist_ok=True)

        clip_results: list[ClipResult] = []

        for i, highlight in enumerate(highlights):
            clip_filename = f"clip_{i:02d}.mp4"
            clip_path = str(clips_dir / clip_filename)

            srt_filename = f"clip_{i:02d}.srt"
            srt_path = str(clips_dir / srt_filename)

            cut_clip(
                source_path=filepath,
                output_path=clip_path,
                start=highlight.start,
                end=highlight.end,
            )

            generate_srt(
                segments=segments,
                clip_start=highlight.start,
                clip_end=highlight.end,
                output_path=srt_path,
            )

            clip_results.append(
                ClipResult(
                    highlight_index=i,
                    clip_path=clip_path,
                    srt_path=srt_path,
                )
            )
            logger.info(
                "[%s] Clip %d/%d done: %s",
                job_id,
                i + 1,
                len(highlights),
                clip_path,
            )

        # ------------------------------------------------------------------
        # Final: mark as done
        # ------------------------------------------------------------------
        _update_job(
            job_id,
            status="done",
            clips=[cr.model_dump() for cr in clip_results],
        )
        logger.info("[%s] Processing complete (%d clip(s) produced).", job_id, len(clip_results))

    except Exception as exc:  # noqa: BLE001
        logger.exception("[%s] Processing failed: %s", job_id, exc)
        _update_job(job_id, status="error", error=str(exc))
        raise
