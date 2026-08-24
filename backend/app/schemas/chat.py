from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel

class ConversationCreate(BaseModel):
    dataset_id: str
    title: str

class ConversationRename(BaseModel):
    title: str

class ConversationBrief(BaseModel):
    id: str
    title: str
    dataset_id: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

class MessageResponse(BaseModel):
    id: str
    role: str
    content: str
    plan: Optional[List[str]] = None
    trace: Optional[List[Dict[str, Any]]] = None
    charts: Optional[List[Dict[str, Any]]] = None
    created_at: datetime

    class Config:
        from_attributes = True

class ConversationResponse(BaseModel):
    id: str
    title: str
    dataset_id: str
    created_at: datetime
    messages: List[MessageResponse] = []

    class Config:
        from_attributes = True

class ChatMessageRequest(BaseModel):
    conversation_id: str
    content: str
