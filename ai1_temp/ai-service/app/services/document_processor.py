import re
import os
from typing import List, Dict, Any
from pypdf import PdfReader

def clean_text(text: str) -> str:
    """Normalize whitespace and clean up raw PDF text."""
    if not text:
        return ""
    # Replace multiple spaces/newlines with a single space/newline
    text = re.sub(r'[ \t]+', ' ', text)
    # Fix hyphenated words at the end of lines
    text = re.sub(r'(\w+)-\n(\w+)', r'\1\2', text)
    # Clean up double newlines but preserve paragraph splits
    text = re.sub(r'\n{3,}', '\n\n', text)
    return text.strip()

class RecursiveTextSplitter:
    def __init__(self, chunk_size: int = 500, chunk_overlap: int = 50):
        self.chunk_size = chunk_size
        self.chunk_overlap = chunk_overlap
        self.separators = ["\n\n", "\n", " ", ""]

    def split_text(self, text: str) -> List[str]:
        """Split a long text string into overlapping chunks recursively."""
        return self._split(text, self.separators)

    def _split(self, text: str, separators: List[str]) -> List[str]:
        if len(text) <= self.chunk_size:
            return [text]

        # Find the best separator to split on
        separator = separators[0]
        next_separators = separators[1:]
        
        splits = []
        if separator:
            splits = text.split(separator)
        else:
            # character split if no separators left
            splits = list(text)

        chunks = []
        current_chunk = ""

        for part in splits:
            # Re-add separator if it's not empty and not the last character
            joined_part = part + (separator if separator != "" else "")
            
            if len(current_chunk) + len(joined_part) <= self.chunk_size:
                current_chunk += joined_part
            else:
                if current_chunk:
                    chunks.append(current_chunk.strip())
                
                # If a single part exceeds chunk size, split it with next level separator
                if len(joined_part) > self.chunk_size and next_separators:
                    sub_chunks = self._split(joined_part, next_separators)
                    # Add them, but handle overlapping for the last sub_chunk
                    for sc in sub_chunks[:-1]:
                        chunks.append(sc.strip())
                    current_chunk = sub_chunks[-1]
                else:
                    current_chunk = joined_part

        if current_chunk:
            chunks.append(current_chunk.strip())

        # Post-process: implement overlapping
        overlapped_chunks = []
        for i, chunk in enumerate(chunks):
            if i == 0:
                overlapped_chunks.append(chunk)
            else:
                # Grab overlap from previous chunk
                prev_chunk = chunks[i-1]
                overlap_len = min(self.chunk_overlap, len(prev_chunk))
                overlap_text = prev_chunk[-overlap_len:]
                overlapped_chunks.append(overlap_text + " " + chunk)

        return overlapped_chunks

def process_pdf(
    file_path: str,
    file_name: str,
    doc_id: str,
    kb_id: str,
    user_id: str,
    chunk_size: int = 500,
    chunk_overlap: int = 50
) -> List[Dict[str, Any]]:
    """
    Extracts text page-by-page from a PDF file, cleans it,
    splits it into chunks, and returns a list of chunk dicts with metadata.
    """
    if not os.path.exists(file_path):
        raise FileNotFoundError(f"PDF file not found at {file_path}")

    reader = PdfReader(file_path)
    all_chunks = []
    chunk_index = 0
    splitter = RecursiveTextSplitter(chunk_size=chunk_size, chunk_overlap=chunk_overlap)

    for page_idx, page in enumerate(reader.pages):
        page_num = page_idx + 1
        raw_text = page.extract_text()
        cleaned = clean_text(raw_text)

        if not cleaned:
            continue

        page_chunks = splitter.split_text(cleaned)

        for chunk_text in page_chunks:
            if not chunk_text.strip():
                continue
                
            all_chunks.append({
                "id": f"{doc_id}_{chunk_index}",
                "text": chunk_text,
                "metadata": {
                    "userId": user_id,
                    "kbId": kb_id,
                    "documentId": doc_id,
                    "documentName": file_name,
                    "pageNumber": page_num,
                    "chunkId": f"{doc_id}_{chunk_index}"
                }
            })
            chunk_index += 1

    return all_chunks
