from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.database.connection import get_db
from app.database.models import User, Dataset, Message
from app.api.auth import get_current_user
from app.services.insights import generate_dataset_insights
from app.services.anomaly import detect_anomalies

router = APIRouter(prefix="/analysis", tags=["analysis"])

@router.get("/{dataset_id}/insights")
def get_dataset_insights_endpoint(
    dataset_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Generates automated insights and statistical anomalies for a dataset."""
    # Verify dataset ownership
    dataset = db.query(Dataset).filter(Dataset.id == dataset_id, Dataset.user_id == current_user.id).first()
    if not dataset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dataset not found"
        )
        
    try:
        insights = generate_dataset_insights(dataset.filepath)
        anomalies = detect_anomalies(dataset.filepath)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to generate analysis profile: {str(e)}"
        )
        
    return {
        "dataset_id": dataset_id,
        "filename": dataset.filename,
        "insights": insights,
        "anomalies": anomalies
    }

@router.get("/{message_id}/trace")
def get_message_trace_endpoint(
    message_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Retrieves the ReAct agent planning and execution trace timeline for a specific message."""
    message = db.query(Message).filter(Message.id == message_id).first()
    if not message:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Message not found"
        )
        
    # Verify conversation ownership
    convo = message.conversation
    if convo.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Access denied to this conversation history"
        )
        
    return {
        "message_id": message.id,
        "role": message.role,
        "content": message.content,
        "plan": message.plan,
        "trace": message.trace,
        "charts": message.charts,
        "created_at": message.created_at
    }
