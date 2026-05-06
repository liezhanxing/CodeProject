"""WebSocket connection manager for real-time chat."""

from typing import Dict, Set
from uuid import UUID

from fastapi import WebSocket


class WebSocketManager:
    """Manages WebSocket connections for real-time chat."""

    def __init__(self):
        self.active_connections: Dict[str, Set[WebSocket]] = {}

    async def connect(self, websocket: WebSocket, session_id: str):
        await websocket.accept()
        if session_id not in self.active_connections:
            self.active_connections[session_id] = set()
        self.active_connections[session_id].add(websocket)

    def disconnect(self, websocket: WebSocket, session_id: str):
        if session_id in self.active_connections:
            self.active_connections[session_id].discard(websocket)
            if not self.active_connections[session_id]:
                del self.active_connections[session_id]

    async def send_personal_message(self, message: str, session_id: str):
        connections = self.active_connections.get(session_id, set())
        dead = set()
        for ws in connections:
            try:
                await ws.send_text(message)
            except Exception:
                dead.add(ws)
        for ws in dead:
            connections.discard(ws)

    async def send_json(self, data: dict, session_id: str):
        import json
        connections = self.active_connections.get(session_id, set())
        dead = set()
        for ws in connections:
            try:
                await ws.send_text(json.dumps(data, ensure_ascii=False))
            except Exception:
                dead.add(ws)
        for ws in dead:
            connections.discard(ws)


websocket_manager = WebSocketManager()
