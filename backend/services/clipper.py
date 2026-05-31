from __future__ import annotations

import logging
import math
import os
from pathlib import Path

import ffmpeg

from models.job import Highlight

logger = logging.getLogger(__name__)

# Target dimensions for vertical short-form video.
TARGET_WIDTH = 1080
TARGET_HEIGHT = 1920

# SRT timestamp formatting helper
def _srt_timestamp(seconds: float) -> str:
    """Convert fractional seconds to SRT timestamp format HH:MM:SS,mmm."""
    ms = int(round(seconds * 1000))
    h = ms // 3_600_000
    ms %= 3_600_000
    m = ms // 60_000
    ms %= 60_000
    s = ms // 1000
    ms %= 1000
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def cut_clip(
    source_path: str,
    output_path: str,
    start: float,
    end: float,
) -> str:
    """
    Extract a segment from *source_path*, re-encode it to 9:16 (1080×1920)
    with a blurred background to pad any letterbox/pillarbox content, and
    write the result to *output_path*.

    The pipeline:
    1. Seek to *start* with accurate frame seeking.
    2. Scale the video to fill the target rectangle (``scale``, ``crop``).
    3. Create a blurred background version (``scale``, ``boxblur``).
    4. Overlay the sharp foreground on the blurred background.
    5. Re-encode with H.264 / AAC for broad platform compatibility.

    :param source_path: Absolute path to the source video file.
    :param output_path: Absolute path for the output clip.
    :param start: Start time in seconds.
    :param end: End time in seconds.
    :returns: *output_path* on success.
    :raises ffmpeg.Error: On ffmpeg subprocess failure.
    """
    duration = end - start
    if duration <= 0:
        raise ValueError(f"end ({end}) must be greater than start ({start})")

    Path(output_path).parent.mkdir(parents=True, exist_ok=True)

    # --- Build filter graph ---
    # Input with precise seeking.
    inp = ffmpeg.input(source_path, ss=start, t=duration)
    video = inp.video
    audio = inp.audio

    # Background layer: scale to fill 1080×1920, then blur.
    bg = (
        video
        .filter("scale", TARGET_WIDTH, TARGET_HEIGHT, force_original_aspect_ratio="increase")
        .filter("crop", TARGET_WIDTH, TARGET_HEIGHT)
        .filter("boxblur", luma_radius=20, luma_power=2)
    )

    # Foreground layer: scale to fit inside 1080×1920, preserving aspect ratio.
    fg = video.filter(
        "scale",
        TARGET_WIDTH,
        TARGET_HEIGHT,
        force_original_aspect_ratio="decrease",
    )

    # Overlay foreground centred on blurred background.
    composed = ffmpeg.filter(
        [bg, fg],
        "overlay",
        x="(main_w-overlay_w)/2",
        y="(main_h-overlay_h)/2",
    )

    output = ffmpeg.output(
        composed,
        audio,
        output_path,
        vcodec="libx264",
        acodec="aac",
        video_bitrate="4M",
        audio_bitrate="192k",
        preset="fast",
        movflags="+faststart",
        pix_fmt="yuv420p",
    )

    logger.info(
        "Cutting clip %.2fs–%.2fs → %s",
        start,
        end,
        output_path,
    )
    ffmpeg.run(output, overwrite_output=True, quiet=True)
    return output_path


def generate_srt(
    segments: list,  # list[TranscriptSegment] — avoid circular import
    clip_start: float,
    clip_end: float,
    output_path: str,
) -> str:
    """
    Generate an SRT subtitle file covering only the time range [clip_start, clip_end].

    Timestamps in the SRT file are relative to the clip (i.e. clip_start → 0).

    :param segments: Full transcript segment list from :class:`TranscriptSegment`.
    :param clip_start: Clip start time in seconds (relative to the original video).
    :param clip_end: Clip end time in seconds (relative to the original video).
    :param output_path: Absolute path for the output .srt file.
    :returns: *output_path* on success.
    """
    Path(output_path).parent.mkdir(parents=True, exist_ok=True)

    # Collect segments that overlap the clip window.
    relevant = [
        seg for seg in segments
        if seg.end > clip_start and seg.start < clip_end
    ]

    lines: list[str] = []
    for i, seg in enumerate(relevant, start=1):
        # Clamp to clip boundaries, then shift to clip-relative time.
        rel_start = max(seg.start, clip_start) - clip_start
        rel_end = min(seg.end, clip_end) - clip_start

        lines.append(str(i))
        lines.append(f"{_srt_timestamp(rel_start)} --> {_srt_timestamp(rel_end)}")
        lines.append(seg.text.strip())
        lines.append("")  # blank line between entries

    with open(output_path, "w", encoding="utf-8") as fh:
        fh.write("\n".join(lines))

    logger.info("Generated SRT with %d subtitle(s) → %s", len(relevant), output_path)
    return output_path
