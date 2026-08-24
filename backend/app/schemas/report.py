from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel

class ReportCreate(BaseModel):
    dataset_id: str
    title: str
    selected_insights: Optional[List[Dict[str, Any]]] = None

class ReportResponse(BaseModel):
    id: str
    user_id: str
    dataset_id: str
    title: str
    selected_insights: Optional[List[Dict[str, Any]]] = None
    html_content: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True
