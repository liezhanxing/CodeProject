import httpx

from src.config import settings


class HermesClient:
    """Client for Hermes Agent HTTP API."""

    def __init__(self):
        self.base_url = settings.hermes_agent_url.rstrip("/")

    async def create_profile(self, name: str, system_prompt: str) -> dict:
        """Create a new Hermes profile with SOUL.md system prompt."""
        async with httpx.AsyncClient(timeout=30) as client:
            resp = await client.post(
                f"{self.base_url}/api/profiles",
                json={"name": name, "system_prompt": system_prompt},
            )
            resp.raise_for_status()
            return resp.json()

    async def invoke_skill(self, profile: str, skill: str, parameters: dict) -> dict:
        async with httpx.AsyncClient(timeout=120) as client:
            resp = await client.post(
                f"{self.base_url}/api/skills/{skill}",
                json={"profile": profile, "parameters": parameters},
            )
            resp.raise_for_status()
            return resp.json()

    async def chat(self, profile: str, message: str) -> str:
        async with httpx.AsyncClient(timeout=60) as client:
            resp = await client.post(
                f"{self.base_url}/api/chat",
                json={"profile": profile, "message": message},
            )
            resp.raise_for_status()
            return resp.json().get("response", "")
