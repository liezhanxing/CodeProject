"""Chat service: manages conversation with AI tutor via LLM, OpenClaw, or Hermes."""

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from src.models.chat import ChatMessage, ChatSession
from src.models.child import Child
from src.models.error_record import ErrorRecord
from src.models.question import Question
from src.models.subject import Subject
from src.services.ai.llm_client import LLMClient
from src.services.ai.soul_builder import build_soul_prompt
from src.services.agents.openclaw_client import OpenClawClient
from src.services.agents.hermes_client import HermesClient


class ChatService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.llm = LLMClient()
        self.openclaw = OpenClawClient()
        self.hermes = HermesClient()

    async def _get_recent_errors(self, child_id: UUID, limit: int = 5) -> list[ErrorRecord]:
        """Get recent unmastered errors for this child."""
        result = await self.db.execute(
            select(ErrorRecord)
            .options(joinedload(ErrorRecord.question))
            .where(
                ErrorRecord.child_id == child_id,
                ErrorRecord.mastery_status != "mastered",
            )
            .order_by(ErrorRecord.created_at.desc())
            .limit(limit)
        )
        return list(result.scalars().all())

    async def start_session(self, child_id: UUID, subject_id: UUID | None = None, agent_type: str = "direct_llm") -> ChatSession:
        session = ChatSession(
            child_id=child_id,
            agent_type=agent_type,
            subject_id=subject_id,
        )
        self.db.add(session)
        await self.db.flush()
        return session

    async def send_message(self, session_id: UUID, content: str) -> str:
        """Send a message and get AI tutor response."""
        # Save user message
        user_msg = ChatMessage(session_id=session_id, role="child", content=content)
        self.db.add(user_msg)
        await self.db.flush()

        # Build system prompt with SOUL.md + recent errors
        result = await self.db.execute(
            select(ChatSession, Child, Subject)
            .join(Child, ChatSession.child_id == Child.id)
            .outerjoin(Subject, ChatSession.subject_id == Subject.id)
            .where(ChatSession.id == session_id)
        )
        row = result.one_or_none()
        if not row:
            raise ValueError(f"Chat session {session_id} not found")

        session, child, subject = row

        # Fetch recent errors and inject into system prompt
        recent_errors = await self._get_recent_errors(child.id)

        # Get conversation history (last 10 messages)
        history_result = await self.db.execute(
            select(ChatMessage)
            .where(ChatMessage.session_id == session_id)
            .order_by(ChatMessage.created_at.desc())
            .limit(10)
        )
        history = list(reversed(history_result.scalars().all()))

        # Route based on agent_type
        if session.agent_type == "openclaw" and child.openclaw_agent_id:
            response = await self._via_openclaw(child, content)
        elif session.agent_type == "hermes" and child.hermes_profile_id:
            response = await self._via_hermes(child, content)
        else:
            response = await self._via_direct_llm(child, subject, history, content, recent_errors)

        # Save AI response
        ai_msg = ChatMessage(session_id=session_id, role="tutor", content=response)
        self.db.add(ai_msg)
        await self.db.flush()

        return response

    async def _via_openclaw(self, child: Child, content: str) -> str:
        """Route through OpenClaw agent."""
        try:
            return await self.openclaw.send_message(
                child.openclaw_agent_id,
                content,
                context={"child_name": child.name, "grade": child.grade},
            )
        except Exception as e:
            return f"OpenClaw连接失败：{str(e)}，已切换到直连模式。"

    async def _via_hermes(self, child: Child, content: str) -> str:
        """Route through Hermes agent."""
        try:
            return await self.hermes.chat(child.hermes_profile_id, content)
        except Exception as e:
            return f"Hermes连接失败：{str(e)}，已切换到直连模式。"

    async def _via_direct_llm(self, child: Child, subject: Subject | None, history: list[ChatMessage], content: str, recent_errors: list[ErrorRecord] | None = None) -> str:
        """Direct LLM call with SOUL.md system prompt + recent errors."""
        system_prompt = build_soul_prompt(child, subject, recent_errors=recent_errors)
        messages = [{"role": "system", "content": system_prompt}]

        for msg in history[-10:]:
            role = "user" if msg.role == "child" else "assistant"
            messages.append({"role": role, "content": msg.content})

        messages.append({"role": "user", "content": content})

        return await self.llm.chat_completion(messages, temperature=0.7, max_tokens=1024)

    async def get_messages(self, session_id: UUID) -> list[ChatMessage]:
        result = await self.db.execute(
            select(ChatMessage)
            .where(ChatMessage.session_id == session_id)
            .order_by(ChatMessage.created_at)
        )
        return list(result.scalars().all())
