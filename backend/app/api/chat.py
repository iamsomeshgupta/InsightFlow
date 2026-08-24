from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional
from app.database.connection import get_db
from app.database.models import User, Dataset, Conversation, Message
from app.api.auth import get_current_user
from app.schemas.chat import (
    ConversationCreate, ConversationResponse, ConversationBrief, 
    ConversationRename, ChatMessageRequest, MessageResponse
)
from app.agents.orchestrator import AgentOrchestrator

router = APIRouter(tags=["chat"])

@router.post("/conversations", response_model=ConversationBrief, status_code=status.HTTP_201_CREATED)
def create_conversation(
    data: ConversationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Creates a new analysis conversation session for a dataset."""
    # Verify dataset belongs to user
    dataset = db.query(Dataset).filter(Dataset.id == data.dataset_id, Dataset.user_id == current_user.id).first()
    if not dataset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dataset not found"
        )
        
    convo = Conversation(
        user_id=current_user.id,
        dataset_id=data.dataset_id,
        title=data.title
    )
    db.add(convo)
    db.commit()
    db.refresh(convo)
    return convo

@router.get("/conversations", response_model=List[ConversationBrief])
def get_conversations(
    dataset_id: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Lists conversations. Optionally filters by dataset_id."""
    query = db.query(Conversation).filter(Conversation.user_id == current_user.id)
    if dataset_id:
        query = query.filter(Conversation.dataset_id == dataset_id)
    return query.order_by(Conversation.updated_at.desc()).all()

@router.get("/conversations/{id}", response_model=ConversationResponse)
def get_conversation(
    id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Retrieves full conversation details including messages (with plans and traces)."""
    convo = db.query(Conversation).filter(Conversation.id == id, Conversation.user_id == current_user.id).first()
    if not convo:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found"
        )
    return convo

@router.patch("/conversations/{id}", response_model=ConversationBrief)
def rename_conversation(
    id: str,
    data: ConversationRename,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Renames a conversation session."""
    convo = db.query(Conversation).filter(Conversation.id == id, Conversation.user_id == current_user.id).first()
    if not convo:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found"
        )
    convo.title = data.title
    db.commit()
    db.refresh(convo)
    return convo

@router.delete("/conversations/{id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_conversation(
    id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Deletes a conversation session."""
    convo = db.query(Conversation).filter(Conversation.id == id, Conversation.user_id == current_user.id).first()
    if not convo:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found"
        )
    db.delete(convo)
    db.commit()
    return

@router.post("/chat", response_model=MessageResponse)
def send_chat_message(
    chat_data: ChatMessageRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Sends a user question, triggers the agentic ReAct loop, and returns the analysis response."""
    convo = db.query(Conversation).filter(
        Conversation.id == chat_data.conversation_id, 
        Conversation.user_id == current_user.id
    ).first()
    
    if not convo:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation session not found"
        )
        
    dataset = db.query(Dataset).filter(Dataset.id == convo.dataset_id).first()
    if not dataset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dataset associated with this conversation was deleted"
        )

    # 1. Save user query message
    user_msg = Message(
        conversation_id=convo.id,
        role="user",
        content=chat_data.content
    )
    db.add(user_msg)
    db.commit()
    
    # 2. Extract context history
    history_messages = db.query(Message).filter(Message.conversation_id == convo.id).order_by(Message.created_at.asc()).all()
    
    # Build a history structure for orchestrator (excluding the current user message itself since it's passed separately)
    history_list = []
    for msg in history_messages[:-1]:  # exclude the user query we just saved
        history_list.append({
            "role": msg.role,
            "content": msg.content
        })
        
    # 3. Spin up agent orchestrator
    try:
        orchestrator = AgentOrchestrator(dataset.filepath)
        agent_result = orchestrator.execute_agent_loop(chat_data.content, history_list)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Agent Execution Failure: {str(e)}"
        )
        
    # 4. Save assistant answer message
    assistant_msg = Message(
        conversation_id=convo.id,
        role="assistant",
        content=agent_result["final_answer"],
        plan=agent_result["plan"],
        trace=agent_result["trace"],
        charts=agent_result["charts"]
    )
    
    db.add(assistant_msg)
    
    # Touch updated_at for conversation
    convo.title = convo.title  # simple trigger
    
    db.commit()
    db.refresh(assistant_msg)
    
    return assistant_msg
