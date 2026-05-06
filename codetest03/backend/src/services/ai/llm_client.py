import httpx

from src.config import settings


class LLMClient:
    """Multi-model LLM client via OpenRouter API."""

    def __init__(self, model: str | None = None):
        self.model = model or settings.default_model
        self.base_url = settings.dashscope_base_url.rstrip("/")
        self.api_key = settings.dashscope_api_key

    async def chat_completion(self, messages: list[dict], temperature: float = 0.7, max_tokens: int = 2048) -> str:
        if not self.api_key:
            return "[LLM未配置] 请在 .env 中设置 DASHSCOPE_API_KEY"

        async with httpx.AsyncClient(timeout=60) as client:
            resp = await client.post(
                f"{self.base_url}/chat/completions",
                headers={
                    "Authorization": f"Bearer {self.api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": self.model,
                    "messages": messages,
                    "temperature": temperature,
                    "max_tokens": max_tokens,
                },
            )
            resp.raise_for_status()
            data = resp.json()
            return data["choices"][0]["message"]["content"]

    async def json_completion(self, messages: list[dict], temperature: float = 0.3) -> dict:
        content = await self.chat_completion(messages, temperature=temperature)
        import json
        return json.loads(content)
