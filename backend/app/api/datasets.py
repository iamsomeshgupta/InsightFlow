import os
import uuid
import pandas as pd
import numpy as np
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, status, Query
from sqlalchemy.orm import Session
from app.database.connection import get_db
from app.database.models import Dataset
from app.api.auth import get_current_user
from app.database.models import User
from app.schemas.dataset import DatasetResponse, DatasetBrief, DatasetRename
from app.services.profiler import analyze_csv_metadata
from app.config import settings

router = APIRouter(prefix="/datasets", tags=["datasets"])

@router.post("/upload", response_model=DatasetResponse, status_code=status.HTTP_201_CREATED)
async def upload_dataset(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Uploads a CSV file, parses metadata/statistics, and stores references."""
    # Validate extension
    filename = file.filename
    if not filename.endswith(".csv"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file format. Only CSV files are supported."
        )
    
    # Save the file
    dataset_id = str(uuid.uuid4())
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    saved_filename = f"{dataset_id}_{filename}"
    filepath = os.path.join(settings.UPLOAD_DIR, saved_filename)
    
    try:
        with open(filepath, "wb") as buffer:
            # Read in chunks for memory safety
            while chunk := await file.read(1024 * 1024):  # 1MB chunks
                buffer.write(chunk)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to write file to disk: {str(e)}"
        )
    
    # Extract metadata using the Profiler service
    try:
        analysis = analyze_csv_metadata(filepath)
    except Exception as e:
        # Cleanup file if profile failed
        if os.path.exists(filepath):
            os.remove(filepath)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to profile dataset. Please ensure it is a valid CSV. Error: {str(e)}"
        )
    
    # Create database record
    new_dataset = Dataset(
        id=dataset_id,
        user_id=current_user.id,
        filename=filename,
        filepath=filepath,
        row_count=analysis["row_count"],
        col_count=analysis["col_count"],
        schema_metadata=analysis["schema_metadata"],
        summary_stats=analysis["summary_stats"],
        profile_data=analysis["profile_data"]
    )
    
    db.add(new_dataset)
    db.commit()
    db.refresh(new_dataset)
    return new_dataset

@router.get("", response_model=List[DatasetBrief])
def get_datasets(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Retrieves all datasets belonging to the current user."""
    return db.query(Dataset).filter(Dataset.user_id == current_user.id).order_by(Dataset.created_at.desc()).all()

@router.get("/{id}", response_model=DatasetResponse)
def get_dataset(
    id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Retrieves full details for a specific dataset."""
    dataset = db.query(Dataset).filter(Dataset.id == id, Dataset.user_id == current_user.id).first()
    if not dataset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dataset not found"
        )
    return dataset

@router.patch("/{id}", response_model=DatasetBrief)
def rename_dataset(
    id: str,
    rename_data: DatasetRename,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Renames a dataset."""
    dataset = db.query(Dataset).filter(Dataset.id == id, Dataset.user_id == current_user.id).first()
    if not dataset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dataset not found"
        )
    
    dataset.filename = rename_data.filename
    db.commit()
    db.refresh(dataset)
    return dataset

@router.delete("/{id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_dataset(
    id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Deletes a dataset and its corresponding physical file."""
    dataset = db.query(Dataset).filter(Dataset.id == id, Dataset.user_id == current_user.id).first()
    if not dataset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dataset not found"
        )
    
    # Remove physical file
    if os.path.exists(dataset.filepath):
        try:
            os.remove(dataset.filepath)
        except Exception:
            pass  # Fail silently on file removal if it is missing or locked
            
    db.delete(dataset)
    db.commit()
    return

@router.get("/{id}/preview")
def get_dataset_preview(
    id: str,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    sort_by: Optional[str] = None,
    sort_desc: bool = False,
    search: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Reads the dataset and returns a paginated list of rows with sorting and searching."""
    dataset = db.query(Dataset).filter(Dataset.id == id, Dataset.user_id == current_user.id).first()
    if not dataset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dataset not found"
        )
    
    if not os.path.exists(dataset.filepath):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Physical dataset file is missing on server"
        )
        
    try:
        df = pd.read_csv(dataset.filepath)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Could not load data file: {str(e)}"
        )
    
    # Handle search filter (if search query provided)
    if search:
        search_lower = search.lower()
        mask = np.column_stack([df[col].astype(str).str.lower().str.contains(search_lower, na=False) for col in df.columns])
        df = df[mask.any(axis=1)]
        
    total_records = len(df)
    
    # Sort
    if sort_by and sort_by in df.columns:
        df = df.sort_values(by=sort_by, ascending=not sort_desc)
        
    # Paginate
    start = (page - 1) * limit
    end = start + limit
    df_slice = df.iloc[start:end]
    
    # Convert NaNs/Infs to None so standard json parses correctly
    df_slice = df_slice.replace({np.nan: None, np.inf: None, -np.inf: None})
    
    # Convert list of dicts
    records = df_slice.to_dict(orient="records")
    
    return {
        "page": page,
        "limit": limit,
        "total_records": total_records,
        "columns": list(df.columns),
        "data": records
    }
