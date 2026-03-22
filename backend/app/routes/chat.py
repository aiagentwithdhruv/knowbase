"""Chat routes: WebSocket streaming chat, REST completions, conversations."""

from __future__ import annotations

import json
from typing import Optional

from fastapi import APIRouter, Depends, Query, WebSocket, WebSocketDisconnect

from app.core.security import CurrentUser, get_current_user, get_ws_user
from app.schemas.chat import (
    ChatCompletionRequest,
    ChatCompletionResponse,
    ConversationCreateRequest,
    ConversationResponse,
    MessageResponse,
)
from app.schemas.common import DataResponse, ListResponse
from app.services import chat_service

router = APIRouter(prefix="/chat", tags=["Chat"])


# ── WebSocket chat ───────────────────────────────────────────────────────

@router.websocket("/ws/{conversation_id}")
async def websocket_chat(
    websocket: WebSocket,
    conversation_id: str,
    token: Optional[str] = Query(None),
):
    """WebSocket endpoint for streaming chat.

    Connect: wss://<host>/api/v1/chat/ws/{conversation_id}?token=<jwt>

    Client sends: {"type": "message", "content": "..."}
    Server sends: {"type": "chunk"/"citations"/"done"/"error", ...}
    """
    # Auth
    try:
        user = await get_ws_user(websocket, token)
    except Exception:
        return

    await websocket.accept()

    try:
        while True:
            raw = await websocket.receive_text()

            try:
                msg = json.loads(raw)
            except json.JSONDecodeError:
                await websocket.send_json(
                    {"type": "error", "code": "INVALID_JSON", "message": "Invalid JSON"}
                )
                continue

            msg_type = msg.get("type")

            if msg_type == "stop":
                await websocket.send_json(
                    {"type": "done", "message_id": "", "tokens_used": 0, "latency_ms": 0}
                )
                continue

            if msg_type != "message":
                await websocket.send_json(
                    {"type": "error", "code": "INVALID_TYPE", "message": f"Unknown message type: {msg_type}"}
                )
                continue

            content = msg.get("content", "").strip()
            if not content:
                await websocket.send_json(
                    {"type": "error", "code": "EMPTY_MESSAGE", "message": "Message content is empty"}
                )
                continue

            collection_ids = msg.get("collection_ids")

            # Stream response
            try:
                async for event in chat_service.chat_stream(
                    conversation_id=conversation_id,
                    organization_id=user.organization_id,
                    user_id=user.id,
                    message=content,
                    collection_ids=collection_ids,
                ):
                    await websocket.send_json(event)

            except Exception as exc:
                await websocket.send_json(
                    {"type": "error", "code": "CHAT_ERROR", "message": str(exc)}
                )

    except WebSocketDisconnect:
        pass


# ── REST completions ─────────────────────────────────────────────────────

@router.post("/completions", response_model=DataResponse[ChatCompletionResponse])
async def chat_completion(
    body: ChatCompletionRequest,
    user: CurrentUser = Depends(get_current_user),
):
    result = await chat_service.chat_complete(
        conversation_id=body.conversation_id,
        organization_id=user.organization_id,
        user_id=user.id,
        message=body.message,
        collection_ids=body.collection_ids,
    )
    return DataResponse(data=ChatCompletionResponse(**result))


# ── Conversations CRUD ──────────────────────────────────────────────────

@router.get("/conversations", response_model=ListResponse[ConversationResponse])
async def list_conversations(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    user: CurrentUser = Depends(get_current_user),
):
    conversations, total = await chat_service.list_conversations(
        user.id, user.organization_id, page=page, page_size=page_size
    )
    return ListResponse(
        data=[ConversationResponse(**c) for c in conversations],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/conversations/{conversation_id}", response_model=DataResponse[ConversationResponse])
async def get_conversation(
    conversation_id: str,
    user: CurrentUser = Depends(get_current_user),
):
    conv = await chat_service.get_conversation(conversation_id, user.organization_id)
    return DataResponse(data=ConversationResponse(**conv))


@router.post("/conversations", response_model=DataResponse[ConversationResponse], status_code=201)
async def create_conversation(
    body: ConversationCreateRequest,
    user: CurrentUser = Depends(get_current_user),
):
    conv = await chat_service.create_conversation(
        user.id, user.organization_id, title=body.title
    )
    return DataResponse(data=ConversationResponse(**conv))


@router.delete("/conversations/{conversation_id}", status_code=200)
async def delete_conversation(
    conversation_id: str,
    user: CurrentUser = Depends(get_current_user),
):
    await chat_service.delete_conversation(conversation_id, user.organization_id, user.id)
    return {"data": None, "message": "Conversation deleted"}


@router.get("/conversations/{conversation_id}/messages", response_model=ListResponse[MessageResponse])
async def list_messages(
    conversation_id: str,
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
    user: CurrentUser = Depends(get_current_user),
):
    messages, total = await chat_service.get_messages(
        conversation_id, user.organization_id, page=page, page_size=page_size
    )
    return ListResponse(
        data=[MessageResponse(**m) for m in messages],
        total=total,
        page=page,
        page_size=page_size,
    )
