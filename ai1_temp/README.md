# ResearchMind – AI Research & Document Intelligence Platform

ResearchMind is a production-grade, full-stack AI research and document intelligence application. It allows researchers and developers to upload document PDFs, compile them into isolated, multi-source knowledge bases, query them using an advanced **Retrieval-Augmented Generation (RAG)** pipeline, and trace claims back to physical pages using precise grounding citations. It also includes an automated **RAG Evaluation Dashboard** featuring LLM-as-a-Judge audit tools.

---

## 1. System Architecture & Ingestion Flow

ResearchMind uses a decoupled microservices architecture to process documents and handle queries asynchronously:

```mermaid
graph TD
    Client[React SPA Frontend] <-->|JSON / Server-Sent Events| NodeServer[Node.js Express Backend]
    NodeServer <-->|Mongoose ODM| MongoDB[(MongoDB Metadata Store)]
    NodeServer <-->|Multipart Uploads & REST Callbacks| FastAPIEngine[FastAPI Python AI Service]
    FastAPIEngine <-->|Local Persistent IO| ChromaDB[(ChromaDB Vector Store)]
    FastAPIEngine <-->|Streaming Prompts| LLM[LLM API: Gemini / OpenAI]
```

### Ingestion Pipeline
1. **Multer Ingest**: The user uploads a PDF in the UI. The Express server buffers it in `/uploads` and registers the document with status `Processing` in MongoDB.
2. **FastAPI Dispatch**: Express sends a non-blocking payload containing local path coordinates and a `callbackUrl` to the FastAPI processing queue.
3. **Async Extraction & Normalization**: FastAPI spawns a background worker to extract text page-by-page (retaining page markers), cleans trailing hyphenations, and normalizes whitespaces.
4. **Recursive Chunking**: Chunks the text using a custom recursive splitting algorithm, attaching metadata tags (`userId`, `kbId`, `documentId`, `pageNumber`, `chunkId`).
5. **Local Vectorization**: Generates embeddings using a local sentence-transformer model (`all-MiniLM-L6-v2`) and writes them into persistent ChromaDB indexes (isolated by KB collection).
6. **Completion Callback**: FastAPI hits the Node.js `callbackUrl` webhook to update the document status to `Ready` and save the count of vector chunks.

---

## 2. Tech Stack

- **Frontend**: React.js, JavaScript, React Router, Axios, Lucide React, Glassmorphic CSS (vanilla design system).
- **Backend (API Gateway)**: Node.js, Express.js, Multer, JSON Web Tokens (JWT), Bcrypt, Mongoose.
- **AI Service**: Python 3.12, FastAPI, Uvicorn, ChromaDB, PyPDF, SentenceTransformers, Google Generative AI, OpenAI.
- **Database**: MongoDB (metadata, chat logs, user schemas).

---

## 3. Advanced RAG Retrieval Pipeline

ResearchMind implements a retrieval pipeline that merges lexical (keyword) and semantic (vector) queries:

```text
User Question
     │
     ▼
┌──────────────┐
│  Embedding   │
└──────┬───────┘
       │
       ├─────────────────────────────────┐
       ▼                                 ▼
┌──────────────┐                  ┌──────────────┐
│ Vector Search│                  │  BM25 Search │
│  (ChromaDB)  │                  │  (Lexical)   │
└──────┬───────┘                  └──────┬───────┘
       │                                 │
       └────────────────┬────────────────┘
                        ▼
             ┌─────────────────────┐
             │Reciprocal Rank Fusion│
             └──────────┬──────────┘
                        ▼
             ┌─────────────────────┐
             │  Heuristic Reranker │
             └──────────┬──────────┘
                        ▼
             ┌─────────────────────┐
             │ Grounded LLM System │  ◄── Prompt constraints: Use ONLY context
             └──────────┬──────────┘
                        ▼
             ┌─────────────────────┐
             │ Streaming SSE & Cit │
             └─────────────────────┘
```

1. **Hybrid Search**: Query searches vector space (ChromaDB cosine similarity) and lexical space (Python BM25 keyword parser) concurrently.
2. **Reciprocal Rank Fusion (RRF)**: Merges scores to select the best components from both semantic and lexical paths.
3. **Reranker Scoring**: Scores the top 10 chunks based on keyword density, proximity markers, and semantic vectors.
4. **Strict Grounding Prompt**: Generates a streaming prompt containing context blocks. The LLM is instructed to answer *strictly* using the text, add citations in the format `[Source N]`, and say "not enough information" if facts are missing.
5. **Server-Sent Events (SSE)**: Streams text tokens in real time, followed by final citation JSON blocks.

---

## 4. API Documentation

### Authentication (`/api/auth`)
- `POST /register`: Registers a new user account.
- `POST /login`: Log in and receive a JWT.
- `GET /me`: Verifies active session token.

### Knowledge Bases (`/api/knowledge-bases`)
- `GET /`: Retrieve all knowledge bases for the user.
- `POST /`: Create a new knowledge base.
- `GET /:id`: Fetch a specific knowledge base metadata.
- `DELETE /:id`: Clear knowledge base metadata, chat history, documents, and FastAPI collections.

### Documents (`/api/documents`)
- `POST /upload`: Uploads a PDF file (Multer) and schedules FastAPI background processing.
- `GET /`: Lists all files.
- `DELETE /:id`: Deletes document metadata, physical file, and vector indexes.

### Chat Interface (`/api/chat`)
- `GET /conversations`: Load conversations.
- `GET /conversations/:id`: Load message logs for a session.
- `POST /`: Sends a query, retrieves context, and returns a Server-Sent Event stream of answer tokens.

### RAG Evaluation Suite (`/api/evaluation`)
- `POST /run`: Generates synthetic questions from PDFs, runs RAG, scores them, and logs evaluations in MongoDB.
- `GET /results`: Fetches historic RAG evaluation runs.

---

## 5. Local Setup Instructions

### Prerequisites
- Node.js (v20+)
- Python (3.12+)
- MongoDB (running locally on port 27017 or Atlas connection string)

### 1. Run MongoDB
Ensure MongoDB is running locally at `mongodb://127.0.0.1:27017/researchmind`.

### 2. Configure Environment Variables
Create `.env` files in `server/` and `ai-service/`:

**`server/.env`**:
```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/researchmind
JWT_SECRET=researchmind-production-secret-key-salt-9982
AI_SERVICE_URL=http://127.0.0.1:8000
```

**`ai-service/.env`**:
```env
GEMINI_API_KEY=your_google_gemini_api_key
OPENAI_API_KEY=your_openai_api_key (optional)
```

### 3. Setup Python AI Service
```bash
cd ai-service
python -m venv .venv
# On Windows PowerShell:
.venv\Scripts\activate
# On Linux/macOS:
source .venv/bin/activate

pip install -r requirements.txt
python main.py
```
FastAPI runs on `http://127.0.0.1:8000`.

### 4. Setup Express Server
```bash
cd server
npm install
npm run dev
```
Express runs on `http://127.0.0.1:5000`.

### 5. Setup React Client
```bash
cd client
npm install
npm run dev
```
React client runs on `http://localhost:5173`.

---

## 6. Docker Deployment (Optional)

We provide a complete Docker Compose file to run the database and services in single-command orchestration:

Ensure you have your environment variables set, then run:
```bash
docker-compose up --build
```
This mounts shared volumes to allow direct filesystem IO between the backend file upload folder and the Python PDF parser.
