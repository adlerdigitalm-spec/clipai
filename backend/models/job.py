from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Any

from pydantic import BaseModel, Field


class JobStatus(str, Enum):
    pending = "pending"
    transcribing = "transcribing"
    analyzing = "analyzing"
    clipping = "clipping"
    done = "done"
    error = "error"


class TranscriptSegment(BaseModel):
    start: float
    end: float
    text: str


class Highlight(BaseModel):
    start: float = Field(..., description="Start time in seconds")
    end: float = Field(..., description="End time in seconds")
    title: str = Field(..., description="Generic title for the clip")
    description: str = Field(..., description="Short description of the highlight")
    tiktok_title: str = Field(..., description="Optimised title for TikTok (≤150 chars)")
    reels_title: str = Field(..., description="Optimised title for Instagram Reels (≤2200 chars, punchy)")
    shorts_title: str = Field(..., description="Optimised title for YouTube Shorts (≤100 chars)")
    hashtags: list[str] = Field(default_factory=list, description="List of 5 hashtags without the # sign")


class ClipResult(BaseModel):
    highlight_index: int
    clip_path: str
    srt_path: str | None = None
    platform_uploads: dict[str, Any] = Field(
        default_factory=dict,
        description="Map of platform name → upload result dict",
    )


class VideoJob(BaseModel):
    id: str
    status: JobStatus = JobStatus.pending
    filename: str
    original_path: str | None = None
    video_duration: float | None = None
    transcript: list[TranscriptSegment] = Field(default_factory=list)
    highlights: list[Highlight] = Field(default_factory=list)
    clips: list[ClipResult] = Field(default_factory=list)
    error: str | None = None
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)


# ---------------------------------------------------------------------------
# Request / response schemas used by the API routers
# ---------------------------------------------------------------------------


class UploadResponse(BaseModel):
    job_id: str
    message: str = "Video upload accepted. Processing started."


class PublishRequest(BaseModel):
    clip_indices: list[int] = Field(
        ...,
        description="Zero-based indices into VideoJob.clips to publish",
    )
    platforms: list[str] = Field(
        ...,
        description="Platforms to upload to: 'youtube', 'tiktok', 'instagram'",
    )
    # Platform-specific credentials / tokens supplied by the caller
    youtube_credentials: dict[str, Any] | None = None
    tiktok_access_token: str | None = None
    instagram_access_token: str | None = None


class PublishResponse(BaseModel):
    job_id: str
    results: list[dict[str, Any]] = Field(default_factory=list)
