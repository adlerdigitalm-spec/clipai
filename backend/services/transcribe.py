from __future__ import annotations

import os

from openai import OpenAI

from models.job import TranscriptSegment

_client: OpenAI | None = None


def _get_client() -> OpenAI:
    global _client
    if _client is None:
        _client = OpenAI(api_key=os.environ["OPENAI_API_KEY"])
    return _client


def transcribe(filepath: str) -> list[TranscriptSegment]:
    """
    Transcribe a video/audio file using the OpenAI Whisper API.

    Returns a list of :class:`TranscriptSegment` objects, each containing
    ``start``, ``end``, and ``text`` fields derived from the Whisper segment
    timestamps.

    :param filepath: Absolute path to the media file on disk.
    :raises openai.OpenAIError: On API or authentication failures.
    :raises FileNotFoundError: If *filepath* does not exist.
    """
    client = _get_client()

    with open(filepath, "rb") as audio_file:
        response = client.audio.transcriptions.create(
            model="whisper-1",
            file=audio_file,
            response_format="verbose_json",
            timestamp_granularities=["segment"],
        )

    segments: list[TranscriptSegment] = []
    raw_segments = getattr(response, "segments", None) or []

    for seg in raw_segments:
        # The verbose_json response contains dicts or objects depending on SDK version.
        if isinstance(seg, dict):
            start = float(seg.get("start", 0.0))
            end = float(seg.get("end", 0.0))
            text = str(seg.get("text", "")).strip()
        else:
            start = float(getattr(seg, "start", 0.0))
            end = float(getattr(seg, "end", 0.0))
            text = str(getattr(seg, "text", "")).strip()

        if text:
            segments.append(TranscriptSegment(start=start, end=end, text=text))

    return segments
