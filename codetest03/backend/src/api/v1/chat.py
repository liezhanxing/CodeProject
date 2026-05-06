import json
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, WebSocket, WebSocketDisconnect, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.api.dependencies import get_current_user, get_db_session
from src.core.websocket import websocket_manager
from src.core.database import async_session
from src.models.chat import ChatMessage, ChatSession
from src.services.chat_service import ChatService

router = APIRouter(prefix="/chat", tags=["对话"])


@router.post("/", status_code=status.HTTP_201_CREATED)
async def create_chat_session(
    child_id: UUID,
    subject_id: UUID | None = None,
    agent_type: str = "direct_llm",
    db: AsyncSession = Depends(get_db_session),
    user: dict = Depends(get_current_user),
):
    service = ChatService(db)
    session = await service.start_session(child_id, subject_id, agent_type)
    return {"session_id": str(session.id)}


@router.get("/{session_id}/messages")
async def get_messages(
    session_id: UUID,
    db: AsyncSession = Depends(get_db_session),
    user: dict = Depends(get_current_user),
):
    service = ChatService(db)
    messages = await service.get_messages(session_id)
    return [
        {"id": str(m.id), "role": m.role, "content": m.content, "created_at": str(m.created_at)}
        for m in messages
    ]


@router.post("/{session_id}/message")
async def send_message(
    session_id: UUID,
    content: str,
    db: AsyncSession = Depends(get_db_session),
    user: dict = Depends(get_current_user),
):
    service = ChatService(db)
    response = await service.send_message(session_id, content)
    return {"response": response}


@router.websocket("/ws/{session_id}")
async def websocket_endpoint(websocket: WebSocket, session_id: str):
    await websocket_manager.connect(websocket, session_id)

    try:
        while True:
            data = await websocket.receive_text()
            try:
                payload = json.loads(data)
                message = payload.get("content", "")
            except json.JSONDecodeError:
                message = data

            if not message.strip():
                continue

            # Notify user message received
            await websocket_manager.send_json({
                "type": "user_message",
                "content": message,
            }, session_id)

            # Send thinking indicator
            await websocket_manager.send_json({
                "type": "thinking",
                "content": "思考中...",
            }, session_id)

            # Get AI response
            try:
                async with async_session() as db:
                    service = ChatService(db)
                    response = await service.send_message(UUID(session_id), message)
                    await db.commit()
            except Exception as e:
                response = f"抱歉，老师暂时无法回复：{str(e)}"

            # Send AI response
            await websocket_manager.send_json({
                "type": "tutor_message",
                "content": response,
            }, session_id)

    except WebSocketDisconnect:
        websocket_manager.disconnect(websocket, session_id)
    except Exception:
        websocket_manager.disconnect(websocket, session_id)
