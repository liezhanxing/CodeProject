"""AI Agent management: OpenClaw and Hermes integration."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.api.dependencies import get_db_session, get_current_user
from src.models.child import Child
from src.services.agents.openclaw_client import OpenClawClient
from src.services.agents.hermes_client import HermesClient
from src.services.ai.soul_builder import build_soul_prompt

router = APIRouter(prefix="/agents", tags=["AI导师"])


@router.get("/{child_id}/status")
async def get_agent_status(
    child_id: UUID,
    db: AsyncSession = Depends(get_db_session),
    user: dict = Depends(get_current_user),
):
    result = await db.execute(select(Child).where(Child.id == child_id))
    child = result.scalar_one_or_none()
    if not child:
        raise HTTPException(status_code=404, detail="Child not found")

    openclaw_status = {"status": "not_configured"}
    hermes_status = {"status": "not_configured"}

    if child.openclaw_agent_id:
        try:
            client = OpenClawClient()
            openclaw_status = await client.get_agent_status(child.openclaw_agent_id)
        except Exception:
            openclaw_status = {"status": "unreachable"}

    if child.hermes_profile_id:
        try:
            hermes_status = {"status": "configured", "profile": child.hermes_profile_id}
        except Exception:
            hermes_status = {"status": "unreachable"}

    return {
        "child_id": str(child_id),
        "name": child.name,
        "openclaw": openclaw_status,
        "hermes": hermes_status,
        "tutor_personality": child.tutor_personality,
    }


@router.post("/{child_id}/configure")
async def configure_agent(
    child_id: UUID,
    agent_type: str,  # "openclaw" or "hermes"
    db: AsyncSession = Depends(get_db_session),
    user: dict = Depends(get_current_user),
):
    result = await db.execute(select(Child).where(Child.id == child_id))
    child = result.scalar_one_or_none()
    if not child:
        raise HTTPException(status_code=404, detail="Child not found")

    soul = build_soul_prompt(child)

    if agent_type == "openclaw":
        client = OpenClawClient()
        # Register agent with OpenClaw using SOUL.md as system prompt
        try:
            resp = await client.register_agent(
                name=f"{child.name}的AI辅导老师",
                system_prompt=soul,
            )
            child.openclaw_agent_id = resp.get("agent_id")
            await db.commit()
            return {"child_id": str(child_id), "agent_type": "openclaw", "agent_id": child.openclaw_agent_id}
        except Exception as e:
            raise HTTPException(status_code=502, detail=f"OpenClaw registration failed: {str(e)}")

    elif agent_type == "hermes":
        client = HermesClient()
        # Create Hermes profile with SOUL.md
        try:
            resp = await client.create_profile(
                name=f"{child.name}_tutor",
                system_prompt=soul,
            )
            child.hermes_profile_id = resp.get("profile_id")
            await db.commit()
            return {"child_id": str(child_id), "agent_type": "hermes", "profile_id": child.hermes_profile_id}
        except Exception as e:
            raise HTTPException(status_code=502, detail=f"Hermes profile creation failed: {str(e)}")

    else:
        raise HTTPException(status_code=400, detail="agent_type must be 'openclaw' or 'hermes'")
