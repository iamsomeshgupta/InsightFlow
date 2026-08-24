import os
import json
import sqlite3
import math
from typing import List, Dict, Any
from app.services.embeddings import embeddings_manager

DB_PATH = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "vector_store.db")

def cosine_similarity(v1: List[float], v2: List[float]) -> float:
    """Calculate cosine similarity between two float vectors."""
    dot_product = sum(x * y for x, y in zip(v1, v2))
    norm_v1 = math.sqrt(sum(x * x for x in v1))
    norm_v2 = math.sqrt(sum(x * x for x in v2))
    if not norm_v1 or not norm_v2:
        return 0.0
    return dot_product / (norm_v1 * norm_v2)

class VectorStoreManager:
    _instance = None

    def __new__(cls, *args, **kwargs):
        if not cls._instance:
            cls._instance = super(VectorStoreManager, cls).__new__(cls, *args, **kwargs)
        return cls._instance

    def __init__(self):
        # Initialize SQLite database
        self.conn = sqlite3.connect(DB_PATH, check_same_thread=False)
        self.conn.row_factory = sqlite3.Row
        self._init_db()

    def _init_db(self):
        cursor = self.conn.cursor()
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS embeddings (
                id TEXT PRIMARY KEY,
                kb_id TEXT,
                document_id TEXT,
                document_name TEXT,
                page_number INTEGER,
                text TEXT,
                embedding TEXT,
                user_id TEXT
            )
        """)
        # Indexes for fast querying
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_kb_id ON embeddings(kb_id)")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_doc_id ON embeddings(document_id)")
        self.conn.commit()

    def add_chunks(self, kb_id: str, chunks: List[Dict[str, Any]]):
        """Generates embeddings and inserts chunks into the SQLite database."""
        if not chunks:
            return

        cursor = self.conn.cursor()
        
        # Extract text list to generate embeddings in bulk
        texts = [c["text"] for c in chunks]
        embeddings = embeddings_manager.get_embeddings(texts)

        for idx, chunk in enumerate(chunks):
            meta = chunk["metadata"]
            emb_json = json.dumps(embeddings[idx])
            
            cursor.execute(
                """
                INSERT OR REPLACE INTO embeddings 
                (id, kb_id, document_id, document_name, page_number, text, embedding, user_id)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    chunk["id"],
                    kb_id,
                    meta.get("documentId"),
                    meta.get("documentName"),
                    meta.get("pageNumber"),
                    chunk["text"],
                    emb_json,
                    meta.get("userId")
                )
            )
        
        self.conn.commit()
        print(f"Added {len(chunks)} chunks to SQLite vector store for KB {kb_id}")

    def delete_document(self, kb_id: str, doc_id: str):
        """Removes all chunks belonging to a document from SQLite."""
        cursor = self.conn.cursor()
        cursor.execute(
            "DELETE FROM embeddings WHERE kb_id = ? AND document_id = ?",
            (kb_id, doc_id)
        )
        self.conn.commit()
        print(f"Deleted vectors for document {doc_id} from SQLite")

    def delete_knowledge_base(self, kb_id: str):
        """Deletes all chunks associated with a Knowledge Base."""
        cursor = self.conn.cursor()
        cursor.execute(
            "DELETE FROM embeddings WHERE kb_id = ?",
            (kb_id,)
        )
        self.conn.commit()
        print(f"Deleted SQLite collection for KB {kb_id}")

    def similarity_search(self, kb_id: str, query: str, top_k: int = 5) -> List[Dict[str, Any]]:
        """Performs vector similarity search over SQLite chunks."""
        cursor = self.conn.cursor()
        
        # Get all chunks in this KB
        cursor.execute(
            "SELECT id, document_id, document_name, page_number, text, embedding, user_id FROM embeddings WHERE kb_id = ?",
            (kb_id,)
        )
        rows = cursor.fetchall()
        
        if not rows:
            return []

        # Generate query embedding
        query_emb = embeddings_manager.get_embedding(query)

        scored_results = []
        for row in rows:
            chunk_emb = json.loads(row["embedding"])
            score = cosine_similarity(query_emb, chunk_emb)
            
            scored_results.append({
                "id": row["id"],
                "text": row["text"],
                "metadata": {
                    "userId": row["user_id"],
                    "kbId": kb_id,
                    "documentId": row["document_id"],
                    "documentName": row["document_name"],
                    "pageNumber": row["page_number"],
                    "chunkId": row["id"]
                },
                "score": float(score)
            })

        # Sort by similarity score descending
        scored_results.sort(key=lambda x: x["score"], reverse=True)
        return scored_results[:top_k]

    def get_all_chunks(self, kb_id: str) -> List[Dict[str, Any]]:
        """Retrieves all chunks inside a Knowledge Base."""
        cursor = self.conn.cursor()
        cursor.execute(
            "SELECT id, document_id, document_name, page_number, text, user_id FROM embeddings WHERE kb_id = ?",
            (kb_id,)
        )
        rows = cursor.fetchall()
        
        chunks = []
        for row in rows:
            chunks.append({
                "id": row["id"],
                "text": row["text"],
                "metadata": {
                    "userId": row["user_id"],
                    "kbId": kb_id,
                    "documentId": row["document_id"],
                    "documentName": row["document_name"],
                    "pageNumber": row["page_number"],
                    "chunkId": row["id"]
                }
            })
        return chunks

vector_store_manager = VectorStoreManager()
