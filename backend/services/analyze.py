from __future__ import annotations

import json
import logging
import os
import re

import anthropic

from models.job import Highlight, TranscriptSegment

logger = logging.getLogger(__name__)

_client: anthropic.Anthropic | None = None

_SYSTEM_PROMPT = """\
You are an expert social-media video editor. Your job is to identify the most \
engaging highlight segments from a video transcript that would perform well as \
short-form vertical clips on TikTok, Instagram Reels, and YouTube Shorts.

Return ONLY a valid JSON array — no prose, no markdown fences. Each element \
must have exactly these keys:
  start        (number, seconds)
  end          (number, seconds)
  title        (string, generic descriptive title ≤80 chars)
  description  (string, 1-2 sentence summary ≤200 chars)
  tiktok_title (string, punchy TikTok title ≤150 chars — hooks, trending phrases)
  reels_title  (string, Instagram Reels caption ≤2200 chars — engaging, emoji ok)
  shorts_title (string, YouTube Shorts title ≤100 chars — SEO-friendly)
  hashtags     (array of exactly 5 strings, no # sign, relevant to the clip)
"""

_USER_TEMPLATE = """\
Below is the full transcript with timestamps (format: [start_seconds - end_seconds] text).

{transcript_block}

Identify between 3 and 5 highlight segments. Each segment must:
- Be between 15 and 60 seconds long (end - start in that range).
- Start and end on natural speech boundaries (don't cut mid-sentence).
- Cover a self-contained, compelling moment (story, insight, funny moment, \
emotional beat, controversial take, actionable tip).
- Have high standalone value — the clip should make sense without context.

Return a JSON array as described in your instructions.
"""


def _get_client() -> anthropic.Anthropic:
    global _client
    if _client is None:
        _client = anthropic.Anthropic(api_key=os.environ["ANTHROPIC_API_KEY"])
    return _client


def _build_transcript_block(segments: list[TranscriptSegment]) -> str:
    lines: list[str] = []
    for seg in segments:
        lines.append(f"[{seg.start:.1f} - {seg.end:.1f}] {seg.text}")
    return "\n".join(lines)


def _parse_highlights(raw_json: str) -> list[Highlight]:
    """Parse the JSON array returned by Claude into Highlight objects."""
    # Strip any accidental markdown fences that Claude might have added.
    cleaned = raw_json.strip()
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
    cleaned = re.sub(r"\s*```$", "", cleaned)

    data: list[dict] = json.loads(cleaned)

    highlights: list[Highlight] = []
    for item in data:
        highlights.append(
            Highlight(
                start=float(item["start"]),
                end=float(item["end"]),
                title=str(item.get("title", "")),
                description=str(item.get("description", "")),
                tiktok_title=str(item.get("tiktok_title", "")),
                reels_title=str(item.get("reels_title", "")),
                shorts_title=str(item.get("shorts_title", "")),
                hashtags=[str(h) for h in item.get("hashtags", [])],
            )
        )
    return highlights


def analyze_highlights(
    segments: list[TranscriptSegment],
    video_duration: float | None = None,
) -> list[Highlight]:
    """
    Use Claude (claude-sonnet-4-6) to identify 3-5 highlight segments from
    the provided transcript that are suitable for TikTok / Reels / Shorts.

    :param segments: Ordered list of transcript segments with timestamps.
    :param video_duration: Total video duration in seconds (used for logging).
    :returns: List of :class:`Highlight` objects, typically 3-5 entries.
    :raises anthropic.AnthropicError: On API or authentication failures.
    :raises json.JSONDecodeError: If Claude returns malformed JSON (rare).
    """
    client = _get_client()

    transcript_block = _build_transcript_block(segments)
    user_message = _USER_TEMPLATE.format(transcript_block=transcript_block)

    logger.info(
        "Sending transcript to Claude for highlight analysis "
        "(segments=%d, duration=%.1fs)",
        len(segments),
        video_duration or 0.0,
    )

    response = client.messages.create(
        model="claude-sonnet-4-6",
        max_tokens=4096,
        system=_SYSTEM_PROMPT,
        messages=[{"role": "user", "content": user_message}],
    )

    raw_text = response.content[0].text
    logger.debug("Claude raw response: %s", raw_text[:500])

    highlights = _parse_highlights(raw_text)

    # Clamp to 3-5 highlights; trust Claude's ordering (best first).
    highlights = highlights[:5]

    logger.info("Extracted %d highlight(s) from transcript.", len(highlights))
    return highlights
