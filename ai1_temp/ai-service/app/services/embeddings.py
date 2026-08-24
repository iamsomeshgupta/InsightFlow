import os
from typing import List
from sentence_transformers import SentenceTransformer

class EmbeddingsManager:
    _instance = None
    _model = None

    def __new__(cls, *args, **kwargs):
        if not cls._instance:
            cls._instance = super(EmbeddingsManager, cls).__new__(cls, *args, **kwargs)
        return cls._instance

    def __init__(self):
        # Cache the model instance so it only loads once in memory
        if EmbeddingsManager._model is None:
            print("Loading local SentenceTransformer model (all-MiniLM-L6-v2)...")
            # Using a lightweight local model
            EmbeddingsManager._model = SentenceTransformer('all-MiniLM-L6-v2')
            print("SentenceTransformer model loaded successfully.")

    def get_embedding(self, text: str) -> List[float]:
        """Generate vector embedding for a single text string."""
        cleaned_text = text.replace("\n", " ").strip()
        embedding = EmbeddingsManager._model.encode(cleaned_text, convert_to_numpy=True)
        return embedding.tolist()

    def get_embeddings(self, texts: List[str]) -> List[List[float]]:
        """Generate vector embeddings for a list of text strings."""
        cleaned_texts = [t.replace("\n", " ").strip() for t in texts]
        embeddings = EmbeddingsManager._model.encode(cleaned_texts, convert_to_numpy=True)
        return embeddings.tolist()

embeddings_manager = EmbeddingsManager()
