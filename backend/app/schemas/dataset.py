from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel

class DatasetRename(BaseModel):
    filename: str

class DatasetBrief(BaseModel):
    id: str
    filename: str
    row_count: int
    col_count: int
    created_at: datetime

    class Config:
        from_attributes = True

class DatasetResponse(BaseModel):
    id: str
    filename: str
    filepath: str
    row_count: int
    col_count: int
    schema_metadata: Optional[List[Dict[str, Any]]] = None
    summary_stats: Optional[Dict[str, Any]] = None
    profile_data: Optional[Dict[str, Any]] = None
    created_at: datetime

    class Config:
        from_attributes = True
