from __future__ import annotations

from fastapi import APIRouter, HTTPException

from models.job import PublishRequest, PublishResponse, VideoJob
from store import job_store

router = APIRouter(prefix="/publish", tags=["publish"])


@router.post("/{job_id}", response_model=PublishResponse)
async def publish_clips(job_id: str, body: PublishRequest) -> PublishResponse:
    """
    Publish one or more clips from a completed job to the requested platforms.

    The caller supplies:
    - ``clip_indices`` — zero-based positions in ``VideoJob.clips`` to publish.
    - ``platforms``    — any combination of ``"youtube"``, ``"tiktok"``, ``"instagram"``.
    - Platform-specific credentials/tokens as optional fields.

    Results are persisted back into the job store and returned in the response.
    """
    raw = job_store.get(job_id)
    if raw is None:
        raise HTTPException(status_code=404, detail=f"Job '{job_id}' not found.")

    job = VideoJob(**raw)

    if job.status != "done":
        raise HTTPException(
            status_code=409,
            detail=f"Job is not finished yet (current status: {job.status}). "
                   "Wait until status is 'done' before publishing.",
        )

    # Import lazily to avoid circular imports at module load time.
    from services.publisher import (  # noqa: PLC0415
        upload_to_instagram_reels,
        upload_to_tiktok,
        upload_to_youtube_shorts,
    )

    results: list[dict] = []

    for idx in body.clip_indices:
        if idx < 0 or idx >= len(job.clips):
            raise HTTPException(
                status_code=422,
                detail=f"Clip index {idx} is out of range (job has {len(job.clips)} clip(s)).",
            )

        clip = job.clips[idx]
        highlight = job.highlights[clip.highlight_index]
        upload_results: dict[str, object] = {}

        for platform in body.platforms:
            platform_lower = platform.lower()

            if platform_lower == "youtube":
                if not body.youtube_credentials:
                    raise HTTPException(
                        status_code=422,
                        detail="youtube_credentials are required when publishing to YouTube.",
                    )
                upload_results["youtube"] = upload_to_youtube_shorts(
                    video_path=clip.clip_path,
                    title=highlight.shorts_title,
                    description=highlight.description,
                    tags=highlight.hashtags,
                    credentials_dict=body.youtube_credentials,
                )

            elif platform_lower == "tiktok":
                if not body.tiktok_access_token:
                    raise HTTPException(
                        status_code=422,
                        detail="tiktok_access_token is required when publishing to TikTok.",
                    )
                upload_results["tiktok"] = upload_to_tiktok(
                    video_path=clip.clip_path,
                    title=highlight.tiktok_title,
                    access_token=body.tiktok_access_token,
                )

            elif platform_lower == "instagram":
                if not body.instagram_access_token:
                    raise HTTPException(
                        status_code=422,
                        detail="instagram_access_token is required when publishing to Instagram.",
                    )
                upload_results["instagram"] = upload_to_instagram_reels(
                    video_path=clip.clip_path,
                    caption=highlight.reels_title,
                    access_token=body.instagram_access_token,
                )

            else:
                raise HTTPException(
                    status_code=422,
                    detail=f"Unknown platform '{platform}'. Supported: youtube, tiktok, instagram.",
                )

        # Persist upload results back into the job store.
        clip.platform_uploads.update(upload_results)
        job.clips[idx] = clip
        job_store[job_id] = job.model_dump()

        results.append({"clip_index": idx, "uploads": upload_results})

    return PublishResponse(job_id=job_id, results=results)
