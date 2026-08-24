import os
import time
import json
import random
from typing import List, Dict, Any
import google.generativeai as genai
from openai import OpenAI
from app.services.vector_store import vector_store_manager
from app.services.embeddings import embeddings_manager
from app.services.rag_engine import retrieve_context, KeywordRetriever

def call_llm_json(prompt: str, system_instruction: str = "") -> str:
    """Invokes the configured LLM and returns the text response."""
    gemini_key = os.environ.get("GEMINI_API_KEY")
    openai_key = os.environ.get("OPENAI_API_KEY")

    if gemini_key:
        try:
            genai.configure(api_key=gemini_key)
            model = genai.GenerativeModel(
                'gemini-2.5-flash',
                generation_config={"response_mime_type": "application/json"} if "json" in prompt.lower() else None
            )
            response = model.generate_content(
                f"{system_instruction}\n\n{prompt}" if system_instruction else prompt
            )
            return response.text.strip()
        except Exception as e:
            print(f"Gemini evaluation LLM call error: {e}")
            return ""
    elif openai_key:
        try:
            client = OpenAI(api_key=openai_key)
            response = client.chat.completions.create(
                model="gpt-4o-mini",
                messages=[
                    {"role": "system", "content": system_instruction},
                    {"role": "user", "content": prompt}
                ],
                response_format={"type": "json_object"} if "json" in prompt.lower() else None,
                temperature=0.0
            )
            return response.choices[0].message.content.strip()
        except Exception as e:
            print(f"OpenAI evaluation LLM call error: {e}")
            return ""
    else:
        # Mock responses if no API key is available
        if "json" in prompt.lower():
            return json.dumps({
                "query": "What is the primary contribution of this research?",
                "referenceAnswer": "The primary contribution is a novel methodology."
            })
        return "1.0"


def generate_synthetic_qa(kb_id: str, num_questions: int = 3) -> List[Dict[str, str]]:
    """
    Selects random text chunks from the vector database and prompts the LLM
    to generate realistic questions and reference answers based on them.
    """
    chunks = vector_store_manager.get_all_chunks(kb_id)
    if not chunks:
        return []

    # Pick random unique chunks up to num_questions
    sample_size = min(len(chunks), num_questions * 2)
    selected_chunks = random.sample(chunks, sample_size)

    qa_pairs = []
    
    for chunk in selected_chunks:
        if len(qa_pairs) >= num_questions:
            break
            
        chunk_text = chunk["text"]
        doc_name = chunk["metadata"].get("documentName", "Source")

        prompt = (
            "You are an AI research evaluator. Given the following document text fragment, generate "
            "exactly ONE research question and its detailed reference answer based strictly on the text.\n"
            "Format the output as a valid JSON object with the keys 'query' and 'referenceAnswer'. Do not add markdown headers.\n\n"
            f"Document Source: {doc_name}\n"
            f"Text Fragment:\n{chunk_text}\n"
        )
        
        system_instruction = "Generate valid JSON with 'query' and 'referenceAnswer'."
        
        response_text = call_llm_json(prompt, system_instruction)
        try:
            qa = json.loads(response_text)
            if qa.get("query") and qa.get("referenceAnswer"):
                qa_pairs.append({
                    "query": qa["query"],
                    "referenceAnswer": qa["referenceAnswer"],
                    "sourceDoc": doc_name
                })
        except Exception as e:
            print(f"Failed to parse generated Q&A: {e}. Raw response: {response_text}")

    # Fallback if generation failed
    if not qa_pairs:
        qa_pairs = [
            {
                "query": f"What is the main finding in {chunks[0]['metadata'].get('documentName', 'document')}?",
                "referenceAnswer": "Please configure API keys to generate authentic research questions.",
                "sourceDoc": chunks[0]['metadata'].get('documentName', 'document')
            }
        ]

    return qa_pairs[:num_questions]


def evaluate_retrieval_relevance(query: str, context_chunks: List[Dict[str, Any]]) -> float:
    """
    Evaluates semantic coverage of retrieved chunks relative to the query
    by calculating average cosine embedding similarity.
    """
    if not context_chunks:
        return 0.0

    query_emb = embeddings_manager.get_embedding(query)
    
    total_score = 0.0
    for chunk in context_chunks:
        chunk_emb = embeddings_manager.get_embedding(chunk["text"])
        # Cosine similarity
        dot_product = sum(q * c for q, c in zip(query_emb, chunk_emb))
        q_norm = math.sqrt(sum(q * q for q in query_emb))
        c_norm = math.sqrt(sum(c * c for c in chunk_emb))
        similarity = dot_product / (q_norm * c_norm) if (q_norm * c_norm) > 0 else 0.0
        total_score += max(0.0, similarity)

    return total_score / len(context_chunks)


def evaluate_context_relevance(query: str, context: str) -> float:
    """LLM-as-a-judge: Rate how relevant the retrieved context is to the user query."""
    if not context.strip():
        return 0.0

    prompt = (
        "You are an expert AI evaluator. Rate the relevance of the retrieved context text to answering the user query.\n"
        "Instructions:\n"
        "Provide a decimal score between 0.0 and 1.0, where:\n"
        "- 1.0: The context contains all necessary facts and directly answers the query.\n"
        "- 0.5: The context is partially relevant but misses key information.\n"
        "- 0.0: The context is entirely irrelevant or empty.\n"
        "Return ONLY the raw float score (e.g. 0.85). Do not include any other text.\n\n"
        f"Query: {query}\n"
        f"Retrieved Context:\n{context}\n"
    )

    resp = call_llm_json(prompt)
    try:
        # extract any float from response
        matches = re.findall(r"0\.\d+|1\.0|0", resp)
        if matches:
            return float(matches[0])
    except Exception as e:
        print(f"Failed to parse context relevance score: {e}")
    return 0.5


def evaluate_faithfulness(query: str, context: str, answer: str) -> float:
    """LLM-as-a-judge: Rate if the generated answer is faithful to the context (no hallucinations)."""
    if not context.strip() or not answer.strip():
        return 0.0

    prompt = (
        "You are an expert AI evaluator. Rate the faithfulness of the generated answer compared to the provided context.\n"
        "Instructions:\n"
        "Provide a decimal score between 0.0 and 1.0, where:\n"
        "- 1.0: The answer contains only facts directly mentioned in or logically inferred from the context. Absolutely no external facts or hallucinations.\n"
        "- 0.0: The answer contains statements, claims, or data points that are completely fabricated and not supported by the context.\n"
        "Return ONLY the raw float score (e.g. 0.95). Do not include any other text.\n\n"
        f"Context:\n{context}\n"
        f"Generated Answer:\n{answer}\n"
    )

    resp = call_llm_json(prompt)
    try:
        matches = re.findall(r"0\.\d+|1\.0|0", resp)
        if matches:
            return float(matches[0])
    except Exception as e:
        print(f"Failed to parse faithfulness score: {e}")
    return 0.5


def run_full_evaluation(kb_id: str, userId: str, num_questions: int = 3) -> Dict[str, Any]:
    """Runs end-to-end evaluation pipeline on synthetic question/answer pairs."""
    # 1. Generate questions
    print("Generating synthetic Q&A pairs...")
    test_cases = generate_synthetic_qa(kb_id, num_questions)
    
    results = []
    total_retrieval = 0.0
    total_context = 0.0
    total_faithfulness = 0.0
    total_latency = 0.0

    for case in test_cases:
        query = case["query"]
        ref_answer = case["referenceAnswer"]

        start_time = time.time()

        # 2. Retrieve chunks
        settings = {"topK": 4, "mode": "hybrid", "rerank": True}
        retrieved_chunks = retrieve_context(kb_id, query, settings)
        
        # Compile context string
        context_str = "\n\n".join([c["text"] for c in retrieved_chunks])
        
        # Compile citations for saving
        sources = [{
            "documentName": c["metadata"].get("documentName", "Source"),
            "pageNumber": c["metadata"].get("pageNumber", 1),
            "snippet": c["text"],
            "score": c.get("score", 0.0)
        } for c in retrieved_chunks]

        # 3. Generate Answer (mock full RAG response generation sync)
        # Using RAG engine prompt styles
        prompt = (
            f"Use ONLY the following context to answer. Quote sources.\n"
            f"Context: {context_str}\n\n"
            f"Query: {query}"
        )
        generated_answer = call_llm_json(prompt)
        
        latency_ms = int((time.time() - start_time) * 1000)

        # 4. Score Metrics
        retrieval_score = evaluate_retrieval_relevance(query, retrieved_chunks)
        context_score = evaluate_context_relevance(query, context_str)
        faithfulness_score = evaluate_faithfulness(query, context_str, generated_answer)

        # Accumulate
        total_retrieval += retrieval_score
        total_context += context_score
        total_faithfulness += faithfulness_score
        total_latency += latency_ms

        results.append({
            "query": query,
            "referenceAnswer": ref_answer,
            "generatedAnswer": generated_answer,
            "sources": sources,
            "metrics": {
                "retrievalRelevance": float(round(retrieval_score, 2)),
                "contextRelevance": float(round(context_score, 2)),
                "faithfulness": float(round(faithfulness_score, 2)),
                "latencyMs": latency_ms
            }
        })

    # Compute averages
    count = len(test_cases) if test_cases else 1
    summary = {
        "avgRetrievalRelevance": float(round(total_retrieval / count, 2)),
        "avgContextRelevance": float(round(total_context / count, 2)),
        "avgFaithfulness": float(round(total_faithfulness / count, 2)),
        "avgLatencyMs": int(total_latency / count)
    }

    return {
        "summary": summary,
        "results": results
    }
