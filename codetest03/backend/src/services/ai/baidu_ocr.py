"""Baidu OCR service for Chinese text recognition.

Uses Baidu AI Cloud OCR API (General OCR - High Precision).
Free tier: 500 calls/day.
Docs: https://ai.baidu.com/ai-doc/OCR/zk3h7xz52
"""

import base64
import httpx
import logging

from src.config import settings

logger = logging.getLogger(__name__)

# Baidu OAuth token endpoint
TOKEN_URL = "https://aip.baidubce.com/oauth/2.0/token"

# Baidu OCR API endpoints
OCR_URL = "https://aip.baidubce.com/rest/2.0/ocr/v1/accurate_basic"
OCR_URL_WITH_POSITION = "https://aip.baidubce.com/rest/2.0/ocr/v1/accurate"


class BaiduOCRService:
    """Baidu OCR service with automatic token management."""

    def __init__(self):
        self._access_token: str | None = None

    async def _get_access_token(self) -> str:
        if self._access_token:
            return self._access_token

        async with httpx.AsyncClient(timeout=10) as client:
            resp = await client.post(
                TOKEN_URL,
                params={
                    "grant_type": "client_credentials",
                    "client_id": settings.baidu_ocr_api_key,
                    "client_secret": settings.baidu_ocr_secret_key,
                },
            )
            resp.raise_for_status()
            data = resp.json()
            self._access_token = data["access_token"]
            return self._access_token

    async def recognize(self, image_bytes: bytes) -> str:
        """Recognize text from image, return full text string.

        Uses accurate_basic mode (high precision, supports Chinese well).
        """
        token = await self._get_access_token()
        image_b64 = base64.b64encode(image_bytes).decode("utf-8")

        async with httpx.AsyncClient(timeout=30) as client:
            resp = await client.post(
                OCR_URL,
                params={"access_token": token},
                headers={"Content-Type": "application/x-www-form-urlencoded"},
                data={"image": image_b64, "detect_direction": "false"},
            )
            resp.raise_for_status()
            data = resp.json()

        # Parse words
        if "words_result" not in data:
            logger.warning(f"Baidu OCR returned no words: {data}")
            return ""

        lines = [item["words"] for item in data["words_result"]]
        return "\n".join(lines)
