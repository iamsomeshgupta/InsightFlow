import os
import requests
from fastapi import FastAPI, BackgroundTasks, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from typing import List, Dict, Any, Optional

from app.services.document_processor import process_pdf
from app.services.vector_store import vector_store_manager
from app.services.rag_engine import generate_rag_stream
from app.evaluation.evaluator import run_full_evaluation

# Load environment variables
from dotenv import load_dotenv
load_dotenv()

app = FastAPI(
    title="ResearchMind AI Service",
    description="Python FastAPI engine for document intelligence, vector embeddings, semantic search, and RAG evaluation.",
    version="1.0.0"
)

# Enable CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- Pydantic Schema Declarations ---

class ProcessDocumentRequest(BaseModel):
    docId: str
    kbId: str
    userId: str
    filePath: str
    fileName: str
    callbackUrl: str

class QueryRequest(BaseModel):
    query: str
    kbId: str
    userId: str
    chatHistory: List[Dict[str, str]] = []
    settings: Dict[str, Any] = Field(default_factory=dict)

class EvaluateRequest(BaseModel):
    kbId: str
    userId: str
    numQuestions: int = 3

# --- Background Worker Functions ---

def run_document_ingestion(req: ProcessDocumentRequest):
    """
    Background worker that parses the PDF, chunks it,
    generates embeddings, stores them in ChromaDB,
    and reports success/failure back to the Express webhook.
    """
    try:
        print(f"Starting background processing for document: {req.fileName} (ID: {req.docId})")
        
        # 1. Process PDF page-by-page and chunk
        chunks = process_pdf(
            file_path=req.filePath,
            file_name=req.fileName,
            doc_id=req.docId,
            kb_id=req.kbId,
            user_id=req.userId
        )
        
        # 2. Embed and Index chunks in ChromaDB
        vector_store_manager.add_chunks(kb_id=req.kbId, chunks=chunks)

        # 3. Call Express webhook on success
        payload = {
            "docId": req.docId,
            "status": "Ready",
            "chunkCount": len(chunks)
        }
        requests.patch(req.callbackUrl, json=payload)
        print(f"Ingestion successful for document: {req.fileName}")

    except Exception as e:
        print(f"Ingestion failed for document: {req.fileName}. Error: {str(e)}")
        # Call Express webhook on failure
        payload = {
            "docId": req.docId,
            "status": "Failed",
            "errorMessage": str(e)
        }
        try:
            requests.patch(req.callbackUrl, json=payload)
        except Exception as conn_err:
            print(f"Failed to submit failure webhook back to Node: {conn_err}")

# --- API Route Definitions ---

@app.get("/health")
def health_check():
    return {"status": "ok", "service": "ResearchMind AI Python Service"}

@app.post("/api/process-document", status_code=status.HTTP_202_ACCEPTED)
def process_document(request: ProcessDocumentRequest, background_tasks: BackgroundTasks):
    """
    Triggers document processing asynchronously and returns immediately.
    """
    if not os.path.exists(request.filePath):
        raise HTTPException(
            status_code=400,
            detail=f"Temporary file not found on disk: {request.filePath}"
        )
    
    background_tasks.add_task(run_document_ingestion, request)
    return {"message": "Processing started in background"}

@app.post("/api/query")
def query_rag(request: QueryRequest):
    """
    Streams RAG response tokens and citations using Server-Sent Events (SSE).
    """
    try:
        return StreamingResponse(
            generate_rag_stream(
                query=request.query,
                kb_id=request.kbId,
                userId=request.userId,
                chat_history=request.chatHistory,
                settings=request.settings
            ),
            media_type="text/event-stream"
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/evaluate")
def evaluate_rag(request: EvaluateRequest):
    """
    Generates synthetic Q&As and evaluates RAG metrics (relevance, faithfulness, latency).
    """
    try:
        report = run_full_evaluation(
            kb_id=request.kbId,
            userId=request.userId,
            num_questions=request.numQuestions
        )
        return report
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.delete("/api/kb/{kb_id}")
def delete_kb_vectors(kb_id: str):
    """Deletes vectors associated with a Knowledge Base."""
    try:
        vector_store_manager.delete_knowledge_base(kb_id)
        return {"message": f"Vectors for KB {kb_id} cleared"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.delete("/api/documents/{doc_id}")
def delete_document_vectors(doc_id: str):
    """Deletes vectors associated with a document ID from SQLite."""
    try:
        cursor = vector_store_manager.conn.cursor()
        cursor.execute("DELETE FROM embeddings WHERE document_id = ?", (doc_id,))
        vector_store_manager.conn.commit()
        return {"message": f"Vectors for document {doc_id} deleted"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    host = os.environ.get("HOST", "127.0.0.1")
    uvicorn.run("main:app", host=host, port=8000, reload=True)
