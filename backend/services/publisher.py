from __future__ import annotations

import logging
import math
import mimetypes
import os
import time
from pathlib import Path
from typing import Any

import requests
from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build
from googleapiclient.http import MediaFileUpload

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# YouTube Shorts
# ---------------------------------------------------------------------------

def upload_to_youtube_shorts(
    video_path: str,
    title: str,
    description: str,
    tags: list[str],
    credentials_dict: dict[str, Any],
) -> dict[str, Any]:
    """
    Upload a video file as a YouTube Short via the YouTube Data API v3.

    :param video_path: Absolute path to the .mp4 clip.
    :param title: Video title (≤100 chars recommended for Shorts).
    :param description: Video description.
    :param tags: List of tag strings (without ``#``).
    :param credentials_dict: OAuth2 credential fields — must contain
        ``token``, ``refresh_token``, ``token_uri``, ``client_id``,
        ``client_secret``.  Matches the shape produced by
        ``google.oauth2.credentials.Credentials.to_json()``.
    :returns: YouTube API ``videos.insert`` response dict.
    """
    creds = Credentials(
        token=credentials_dict["token"],
        refresh_token=credentials_dict.get("refresh_token"),
        token_uri=credentials_dict.get("token_uri", "https://oauth2.googleapis.com/token"),
        client_id=credentials_dict.get("client_id"),
        client_secret=credentials_dict.get("client_secret"),
        scopes=credentials_dict.get("scopes", ["https://www.googleapis.com/auth/youtube.upload"]),
    )

    youtube = build("youtube", "v3", credentials=creds)

    body = {
        "snippet": {
            "title": title[:100],
            "description": description,
            "tags": tags,
            "categoryId": "22",  # People & Blogs — common for Shorts
        },
        "status": {
            "privacyStatus": "public",
            "selfDeclaredMadeForKids": False,
        },
    }

    media = MediaFileUpload(
        video_path,
        mimetype="video/mp4",
        resumable=True,
        chunksize=4 * 1024 * 1024,  # 4 MB chunks
    )

    request = youtube.videos().insert(
        part="snippet,status",
        body=body,
        media_body=media,
    )

    response: dict[str, Any] | None = None
    while response is None:
        status, response = request.next_chunk()
        if status:
            logger.debug("YouTube upload progress: %.1f%%", status.progress() * 100)

    logger.info("YouTube upload complete: video_id=%s", response.get("id"))
    return response


# ---------------------------------------------------------------------------
# TikTok
# ---------------------------------------------------------------------------

_TIKTOK_INIT_URL = "https://open.tiktokapis.com/v2/post/publish/video/init/"
_TIKTOK_STATUS_URL = "https://open.tiktokapis.com/v2/post/publish/status/fetch/"


def upload_to_tiktok(
    video_path: str,
    title: str,
    access_token: str,
) -> dict[str, Any]:
    """
    Upload a video to TikTok using the Content Posting API v2 (file upload flow).

    Flow:
    1. ``POST /v2/post/publish/video/init/``  — get ``upload_url`` and ``publish_id``.
    2. ``PUT <upload_url>``                   — upload the raw bytes.
    3. ``POST /v2/post/publish/status/fetch/`` — poll until status is ``PUBLISH_COMPLETE``.

    :param video_path: Absolute path to the .mp4 clip.
    :param title: TikTok post caption / title (≤150 chars).
    :param access_token: A valid TikTok user access token with ``video.publish`` scope.
    :returns: Final status response dict from the TikTok API.
    :raises requests.HTTPError: On non-2xx API responses.
    :raises TimeoutError: If the upload does not complete within ~5 minutes.
    """
    headers = {
        "Authorization": f"Bearer {access_token}",
        "Content-Type": "application/json; charset=UTF-8",
    }

    video_bytes = Path(video_path).read_bytes()
    video_size = len(video_bytes)
    chunk_size = min(video_size, 10 * 1024 * 1024)  # max 10 MB per chunk (TikTok limit)

    # Step 1: Initialise the upload.
    init_payload = {
        "post_info": {
            "title": title[:150],
            "privacy_level": "PUBLIC_TO_EVERYONE",
            "disable_duet": False,
            "disable_comment": False,
            "disable_stitch": False,
            "video_cover_timestamp_ms": 1000,
        },
        "source_info": {
            "source": "FILE_UPLOAD",
            "video_size": video_size,
            "chunk_size": chunk_size,
            "total_chunk_count": math.ceil(video_size / chunk_size),
        },
    }

    init_resp = requests.post(_TIKTOK_INIT_URL, json=init_payload, headers=headers, timeout=30)
    init_resp.raise_for_status()
    init_data = init_resp.json()["data"]
    upload_url: str = init_data["upload_url"]
    publish_id: str = init_data["publish_id"]

    logger.info("TikTok upload initialised: publish_id=%s", publish_id)

    # Step 2: Upload video chunks.
    offset = 0
    chunk_index = 0
    while offset < video_size:
        chunk = video_bytes[offset : offset + chunk_size]
        chunk_end = offset + len(chunk) - 1
        upload_headers = {
            "Content-Type": "video/mp4",
            "Content-Range": f"bytes {offset}-{chunk_end}/{video_size}",
            "Content-Length": str(len(chunk)),
        }
        put_resp = requests.put(upload_url, data=chunk, headers=upload_headers, timeout=120)
        put_resp.raise_for_status()
        logger.debug(
            "TikTok chunk %d uploaded (bytes %d-%d/%d)",
            chunk_index,
            offset,
            chunk_end,
            video_size,
        )
        offset += len(chunk)
        chunk_index += 1

    # Step 3: Poll for completion.
    status_headers = {
        "Authorization": f"Bearer {access_token}",
        "Content-Type": "application/json; charset=UTF-8",
    }
    max_polls = 30
    poll_interval = 10  # seconds
    for attempt in range(max_polls):
        status_resp = requests.post(
            _TIKTOK_STATUS_URL,
            json={"publish_id": publish_id},
            headers=status_headers,
            timeout=30,
        )
        status_resp.raise_for_status()
        status_data = status_resp.json()["data"]
        current_status = status_data.get("status", "")
        logger.debug("TikTok publish status: %s (attempt %d)", current_status, attempt + 1)

        if current_status == "PUBLISH_COMPLETE":
            logger.info("TikTok upload complete: publish_id=%s", publish_id)
            return status_data

        if current_status in {"FAILED", "PUBLISH_FAILED"}:
            raise RuntimeError(
                f"TikTok publish failed for publish_id={publish_id}: {status_data}"
            )

        time.sleep(poll_interval)

    raise TimeoutError(
        f"TikTok publish did not complete within {max_polls * poll_interval}s "
        f"for publish_id={publish_id}."
    )


# ---------------------------------------------------------------------------
# Instagram Reels
# ---------------------------------------------------------------------------

_IG_BASE = "https://graph.facebook.com/v19.0"


def upload_to_instagram_reels(
    video_path: str,
    caption: str,
    access_token: str,
    instagram_user_id: str | None = None,
) -> dict[str, Any]:
    """
    Upload a video as an Instagram Reel via the Meta Graph API.

    Flow (server-side upload for videos already on disk):
    1. ``GET /me?fields=id`` to resolve the IG user id (if not supplied).
    2. ``POST /{ig_user_id}/media`` with ``media_type=REELS`` and ``video_url``
       pointing to a publicly accessible URL.  Since the clip is local, we
       first upload it to a temporary URL via the ``/me/videos`` endpoint
       (Facebook video upload), then use that as the video source.
    3. Poll ``GET /{container_id}?fields=status_code`` until ``FINISHED``.
    4. ``POST /{ig_user_id}/media_publish`` with the container id.

    .. note::
        The Meta Graph API requires the video to be accessible via a public
        HTTPS URL.  In production you would upload the clip to S3 (or similar)
        and pass the signed URL.  This implementation performs a direct
        multipart upload to Facebook's video endpoint as a fallback.

    :param video_path: Absolute path to the .mp4 clip.
    :param caption: Reel caption (≤2200 chars).
    :param access_token: A long-lived user access token with
        ``instagram_basic``, ``instagram_content_publish`` permissions.
    :param instagram_user_id: The IG user ID to publish to.  Resolved from
        ``/me`` if omitted.
    :returns: ``media_publish`` response dict containing the ``id`` of the
        published Reel.
    :raises requests.HTTPError: On non-2xx API responses.
    :raises TimeoutError: If the container does not reach ``FINISHED`` status.
    """
    session = requests.Session()
    session.params = {"access_token": access_token}  # type: ignore[assignment]

    # Resolve IG user id.
    if not instagram_user_id:
        me_resp = session.get(f"{_IG_BASE}/me", params={"fields": "id"}, timeout=15)
        me_resp.raise_for_status()
        instagram_user_id = me_resp.json()["id"]

    # Step 1: Upload video to Facebook (returns a video id / public URL).
    # We use the Facebook Graph API video upload endpoint to get a hosted URL.
    video_name = Path(video_path).name
    mime_type, _ = mimetypes.guess_type(video_path)
    mime_type = mime_type or "video/mp4"

    with open(video_path, "rb") as vf:
        fb_upload_resp = session.post(
            f"{_IG_BASE}/me/videos",
            files={"source": (video_name, vf, mime_type)},
            data={"published": "false"},  # keep unlisted
            timeout=300,
        )
    fb_upload_resp.raise_for_status()
    fb_video_id: str = fb_upload_resp.json()["id"]

    # Construct a video URL from the FB video id.
    video_url = (
        f"https://www.facebook.com/video/embed?video_id={fb_video_id}"
    )

    # Step 2: Create the IG media container.
    container_resp = session.post(
        f"{_IG_BASE}/{instagram_user_id}/media",
        params={
            "media_type": "REELS",
            "video_url": video_url,
            "caption": caption[:2200],
            "share_to_feed": "true",
        },
        timeout=30,
    )
    container_resp.raise_for_status()
    container_id: str = container_resp.json()["id"]
    logger.info("IG media container created: %s", container_id)

    # Step 3: Poll until the container is ready.
    max_polls = 30
    poll_interval = 10
    for attempt in range(max_polls):
        status_resp = session.get(
            f"{_IG_BASE}/{container_id}",
            params={"fields": "status_code"},
            timeout=15,
        )
        status_resp.raise_for_status()
        status_code = status_resp.json().get("status_code", "")
        logger.debug("IG container status: %s (attempt %d)", status_code, attempt + 1)

        if status_code == "FINISHED":
            break
        if status_code == "ERROR":
            raise RuntimeError(
                f"Instagram media container {container_id} entered ERROR state."
            )
        time.sleep(poll_interval)
    else:
        raise TimeoutError(
            f"Instagram media container {container_id} did not finish processing "
            f"within {max_polls * poll_interval}s."
        )

    # Step 4: Publish the container.
    publish_resp = session.post(
        f"{_IG_BASE}/{instagram_user_id}/media_publish",
        params={"creation_id": container_id},
        timeout=30,
    )
    publish_resp.raise_for_status()
    result = publish_resp.json()
    logger.info("Instagram Reel published: id=%s", result.get("id"))
    return result
