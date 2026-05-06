"""OCR service using OpenRouter vision models."""

import base64
import json
import logging

from src.config import settings
from src.services.ai.llm_client import LLMClient
from src.services.ai.prompts.ocr import OCR_EXTRACTION_PROMPT

logger = logging.getLogger(__name__)


class OCRService:
    """Extract question text from images using vision-capable LLM."""

    def __init__(self, model: str | None = None):
        self.model = model or settings.ocr_model
        self.client = LLMClient(model=self.model)

    async def extract_from_image(self, image_bytes: bytes, mime_type: str) -> dict:
        """Send image to vision model, return extracted question data.

        Returns dict with: question_text, child_answer, correct_answer, subject, confidence
        """
        base64_str = base64.b64encode(image_bytes).decode("utf-8")
        data_url = f"data:{mime_type};base64,{base64_str}"

        messages = [
            {"role": "system", "content": OCR_EXTRACTION_PROMPT},
            {
                "role": "user",
                "content": [
                    {"type": "image_url", "image_url": {"url": data_url}},
                    {"type": "text", "text": "请识别图片中的题目内容，以JSON格式输出。"},
                ],
            },
        ]

        try:
            raw = await self.client.chat_completion(messages, temperature=0.1, max_tokens=1024)
            # Try to extract JSON from the response
            json_str = _extract_json(raw)
            if json_str:
                data = json.loads(json_str)
                return {
                    "question_text": data.get("question_text", ""),
                    "child_answer": data.get("child_answer"),
                    "correct_answer": data.get("correct_answer"),
                    "subject": data.get("subject", "其他"),
                    "confidence": float(data.get("confidence", 0)),
                }
        except Exception:
            logger.exception("OCR extraction failed")

        # Fallback: return the raw text if available
        try:
            question_text = raw
        except NameError:
            question_text = ""

        return {
            "question_text": question_text,
            "child_answer": None,
            "correct_answer": None,
            "subject": "其他",
            "confidence": 0,
        }


def _extract_json(text: str) -> str | None:
    """Extract JSON from LLM response that may contain surrounding text."""
    text = text.strip()
    if text.startswith("{"):
        return text
    # Try to find JSON block
    start = text.find("{")
    end = text.rfind("}")
    if start != -1 and end != -1:
        return text[start : end + 1]
    return None
