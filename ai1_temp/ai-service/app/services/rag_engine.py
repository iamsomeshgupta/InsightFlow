import os
import math
import re
from typing import List, Dict, Any, Generator, Tuple
import google.generativeai as genai
from openai import OpenAI
from app.services.vector_store import vector_store_manager

class KeywordRetriever:
    """A lightweight BM25-style keyword search over local document chunks."""
    
    @staticmethod
    def tokenize(text: str) -> List[str]:
        # Lowercase and match alphanumeric tokens
        return re.findall(r'\w+', text.lower())

    @classmethod
    def search(cls, chunks: List[Dict[str, Any]], query: str, top_k: int = 5) -> List[Dict[str, Any]]:
        if not chunks:
            return []

        query_tokens = cls.tokenize(query)
        if not query_tokens:
            return chunks[:top_k]

        # Calculate TF-IDF scoring for each chunk
        doc_count = len(chunks)
        df = {}
        for chunk in chunks:
            seen_tokens = set(cls.tokenize(chunk["text"]))
            for token in seen_tokens:
                df[token] = df.get(token, 0) + 1

        idf = {}
        for token, freq in df.items():
            idf[token] = math.log((doc_count - freq + 0.5) / (freq + 0.5) + 1.0)

        # Average document length
        avg_doc_len = sum(len(cls.tokenize(c["text"])) for c in chunks) / doc_count if doc_count > 0 else 1

        k1 = 1.5
        b = 0.75

        scored_chunks = []
        for chunk in chunks:
            tokens = cls.tokenize(chunk["text"])
            doc_len = len(tokens)
            score = 0.0

            tf = {}
            for token in tokens:
                tf[token] = tf.get(token, 0) + 1

            for token in query_tokens:
                if token in tf:
                    # BM25 formula
                    tf_val = tf[token]
                    idf_val = idf.get(token, 0)
                    numerator = tf_val * (k1 + 1)
                    denominator = tf_val + k1 * (1 - b + b * (doc_len / avg_doc_len))
                    score += idf_val * (numerator / denominator)

            scored_chunks.append((chunk, score))

        # Sort by score descending
        scored_chunks.sort(key=lambda x: x[1], reverse=True)
        
        # Format results
        results = []
        for chunk, score in scored_chunks[:top_k]:
            results.append({
                **chunk,
                "score": float(score)
            })
        return results


def reciprocal_rank_fusion(
    vector_results: List[Dict[str, Any]],
    keyword_results: List[Dict[str, Any]],
    k: int = 60
) -> List[Dict[str, Any]]:
    """Combines semantic and lexical retrieval rankings using RRF."""
    rrf_scores = {}
    
    # Store elements by ID
    chunk_map = {}
    
    # Rank 1-indexed
    for rank, chunk in enumerate(vector_results):
        cid = chunk["id"]
        chunk_map[cid] = chunk
        rrf_scores[cid] = rrf_scores.get(cid, 0.0) + (1.0 / (k + (rank + 1)))

    for rank, chunk in enumerate(keyword_results):
        cid = chunk["id"]
        chunk_map[cid] = chunk
        rrf_scores[cid] = rrf_scores.get(cid, 0.0) + (1.0 / (k + (rank + 1)))

    # Sort chunks by RRF score descending
    sorted_ids = sorted(rrf_scores.items(), key=lambda x: x[1], reverse=True)
    
    fused_results = []
    for cid, rrf_score in sorted_ids:
        # Carry over metadata
        fused_results.append({
            **chunk_map[cid],
            "rrf_score": float(rrf_score)
        })

    return fused_results


def heuristic_rerank(
    chunks: List[Dict[str, Any]],
    query: str,
    top_n: int = 4
) -> List[Dict[str, Any]]:
    """
    Reranks the top chunks by combining term proximity, exact phrase matching,
    and term density over the retrieved documents.
    """
    if not chunks:
        return []

    query_tokens = set(KeywordRetriever.tokenize(query))
    phrase = query.lower().strip()

    scored_chunks = []
    for chunk in chunks:
        text_lower = chunk["text"].lower()
        
        # Factor 1: Vector or RRF score
        base_score = chunk.get("score", chunk.get("rrf_score", 0.5))
        
        # Factor 2: Exact phrase matching
        phrase_boost = 0.5 if phrase in text_lower else 0.0
        
        # Factor 3: Term coverage
        tokens = set(KeywordRetriever.tokenize(chunk["text"]))
        matching_tokens = query_tokens.intersection(tokens)
        coverage_score = len(matching_tokens) / len(query_tokens) if query_tokens else 0.0
        
        final_score = base_score + phrase_boost + (coverage_score * 0.3)
        scored_chunks.append((chunk, final_score))

    scored_chunks.sort(key=lambda x: x[1], reverse=True)
    
    # Return top N reranked chunks
    return [c[0] for c in scored_chunks[:top_n]]


def retrieve_context(
    kb_id: str,
    query: str,
    settings: Dict[str, Any] = {}
) -> List[Dict[str, Any]]:
    """Performs full RAG retrieval pipeline: Hybrid Search, Filtering, and Reranking."""
    top_k = settings.get("topK", 6)
    mode = settings.get("mode", "hybrid") # vector, keyword, hybrid
    rerank = settings.get("rerank", True)
    similarity_threshold = settings.get("similarityThreshold", 0.0)

    # 1. Fetch search candidates
    vector_results = []
    keyword_results = []

    if mode in ["vector", "hybrid"]:
        vector_results = vector_store_manager.similarity_search(kb_id, query, top_k=10)
        # Apply similarity threshold if vector mode
        if similarity_threshold > 0:
            vector_results = [r for r in vector_results if r["score"] >= similarity_threshold]

    if mode in ["keyword", "hybrid"]:
        all_kb_chunks = vector_store_manager.get_all_chunks(kb_id)
        keyword_results = KeywordRetriever.search(all_kb_chunks, query, top_k=10)

    # 2. Combine results
    retrieved_chunks = []
    if mode == "vector":
        retrieved_chunks = vector_results
    elif mode == "keyword":
        retrieved_chunks = keyword_results
    else: # hybrid
        retrieved_chunks = reciprocal_rank_fusion(vector_results, keyword_results)

    # 3. Rerank
    if rerank:
        retrieved_chunks = heuristic_rerank(retrieved_chunks, query, top_n=top_k)
    else:
        retrieved_chunks = retrieved_chunks[:top_k]

    return retrieved_chunks


def generate_rag_stream(
    query: str,
    kb_id: str,
    userId: str,
    chat_history: List[Dict[str, str]] = [],
    settings: Dict[str, Any] = {}
) -> Generator[str, None, None]:
    """
    RAG Pipeline: Context retrieval + generation.
    Streams back Server-Sent Events containing text tokens and citations.
    """
    # 1. Retrieve most relevant context chunks
    context_chunks = retrieve_context(kb_id, query, settings)

    # Format citations metadata
    citations = []
    context_str_list = []
    for idx, chunk in enumerate(context_chunks):
        meta = chunk["metadata"]
        citations.append({
            "documentId": meta.get("documentId"),
            "documentName": meta.get("documentName", "Unknown Doc"),
            "pageNumber": meta.get("pageNumber", 1),
            "snippet": chunk["text"],
            "score": chunk.get("score")
        })
        context_str_list.append(
            f"Source [{idx+1}]: {meta.get('documentName')} (Page {meta.get('pageNumber', 1)})\nSnippet:\n{chunk['text']}"
        )

    context_text = "\n\n".join(context_str_list)

    # 2. Construct the prompt
    history_str = ""
    for msg in chat_history:
        role = "User" if msg["role"] == "user" else "Assistant"
        history_str += f"{role}: {msg['content']}\n"

    system_instructions = (
        "You are ResearchMind, a highly intelligent and meticulous AI research assistant.\n"
        "Your goal is to provide precise, professional, and grounded answers using the provided context.\n"
        "Instructions:\n"
        "1. Answer the User's question using ONLY the provided text snippets in the Context section.\n"
        "2. Do NOT invent, assume, or extrapolate facts. If the answer cannot be found in the context, clearly "
        "and politely state that the uploaded documents do not contain enough information to answer.\n"
        "3. Provide inline citations in the format [Source N] where N refers to the source number, grounding every claim you make.\n"
        "4. Be concise, objective, and scholarly.\n"
    )

    prompt = (
        f"{system_instructions}\n"
        f"--- CONTEXT ---\n{context_text or 'No document context available.'}\n\n"
        f"--- CHAT HISTORY ---\n{history_str}\n"
        f"User: {query}\n"
        f"Assistant:"
    )

    # 3. Invoke LLM Generator (Gemini or OpenAI)
    gemini_key = os.environ.get("GEMINI_API_KEY")
    openai_key = os.environ.get("OPENAI_API_KEY")

    # Flag to check if we yielded anything
    yielded_any = False

    if gemini_key:
        try:
            genai.configure(api_key=gemini_key)
            # Default to gemini-2.5-flash for speed and reliability
            model = genai.GenerativeModel('gemini-2.5-flash')
            response = model.generate_content(prompt, stream=True)
            for chunk in response:
                if chunk.text:
                    yield f"event: token\ndata: {chunk.text}\n\n"
                    yielded_any = True
        except Exception as e:
            yield f"event: error\ndata: Gemini API Error: {str(e)}\n\n"
            return
    elif openai_key:
        try:
            client = OpenAI(api_key=openai_key)
            response = client.chat.completions.create(
                model="gpt-4o-mini",
                messages=[{"role": "user", "content": prompt}],
                stream=True,
                temperature=0.2
            )
            for chunk in response:
                if chunk.choices and chunk.choices[0].delta.content:
                    yield f"event: token\ndata: {chunk.choices[0].delta.content}\n\n"
                    yielded_any = True
        except Exception as e:
            yield f"event: error\ndata: OpenAI API Error: {str(e)}\n\n"
            return
    else:
        # Fallback if no keys are provided - return mock RAG answer indicating missing keys
        mock_answer = (
            "**[Demo Mode]** No `GEMINI_API_KEY` or `OPENAI_API_KEY` was detected in the environment.\n\n"
            "Here is the retrieved context that would be sent to the LLM:\n\n"
        )
        for chunk in context_str_list:
            mock_answer += f"```\n{chunk}\n```\n\n"
            
        for char in mock_answer:
            yield f"event: token\ndata: {char}\n\n"
        yielded_any = True

    # 4. Stream Citations
    if yielded_any:
        import json
        yield f"event: sources\ndata: {json.dumps(citations)}\n\n"
