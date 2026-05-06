import httpx

from src.config import settings


class OpenClawClient:
    """Client for OpenClaw Gateway REST API."""

    def __init__(self):
        self.base_url = settings.openclaw_gateway_url.rstrip("/")

    async def register_agent(self, name: str, system_prompt: str) -> dict:
        """Register a new agent with OpenClaw Gateway using SOUL.md."""
        async with httpx.AsyncClient(timeout=30) as client:
            resp = await client.post(
                f"{self.base_url}/api/v1/agents",
                json={"name": name, "system_prompt": system_prompt},
            )
            resp.raise_for_status()
            return resp.json()

    async def send_message(self, agent_id: str, content: str, context: dict | None = None) -> str:
        async with httpx.AsyncClient(timeout=60) as client:
            resp = await client.post(
                f"{self.base_url}/api/v1/agents/{agent_id}/message",
                json={"content": content, "context": context or {}},
            )
            resp.raise_for_status()
            return resp.json().get("response", "")

    async def get_agent_status(self, agent_id: str) -> dict:
        async with httpx.AsyncClient(timeout=10) as client:
            resp = await client.get(f"{self.base_url}/api/v1/agents/{agent_id}/status")
            return resp.json() if resp.status_code == 200 else {"status": "unknown"}
