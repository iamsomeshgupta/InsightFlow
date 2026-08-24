# InsightFlow – AI-Powered Data Analyst Agent

InsightFlow is a production-quality full-stack AI application designed to serve as a portfolio-ready **AI Engineer / Software Engineer** project. It enables users to upload CSV datasets, explore column characteristics, view automatically generated data insights, identify statistical outliers, and consult a multi-step **AI Data Analyst Agent** that plans its analysis, executes secure queries, runs sandboxed Python code, and renders interactive Chart.js visualizations.

---

## 💡 The Core Paradigm Shift

In standard chatbot applications, natural language questions are passed directly to an LLM, leading to hallucinations, inaccuracies, and an inability to perform complex calculations:

### Traditional Chatbot
```text
User ───► LLM ───► Answer (Often fabricated numbers or incorrect assumptions)
```

### AI Data Analyst Agent (InsightFlow)
```text
User ───► Agent ───► Planning ───► Tool Selection ───► Data Analysis ───► Visualization ───► Grounded Answer
```
InsightFlow implements a **Reasoning and Action (ReAct)** loop. The agent understands the schema, writes a plan, calls DuckDB SQL or Sandboxed Python to verify calculations, evaluates results, generates visual plots, and synthesizes a grounded response entirely backed by actual tool outputs.

---

## 🛠️ Tech Stack

* **Frontend**: React.js, JavaScript, React Router, Axios, Chart.js (`react-chartjs-2`), Lucide React icons, Custom Zinc CSS variables (no Tailwind).
* **Backend**: FastAPI (Python), Uvicorn, SQLAlchemy ORM (SQLite/PostgreSQL), bcrypt, PyJWT.
* **Data Core**: DuckDB (in-memory read-only SQL execution), Pandas & NumPy (restricted sandbox execution), scikit-learn (Isolation Forest anomaly detection).
* **LLM Model**: Gemini 1.5 Flash (via `google-generativeai`) or OpenAI `gpt-4o-mini` (via `openai`).

---

## 🚀 Key Features

1. **Dual-Database Support**: Boots out of the box using a local SQLite file (`data/insightflow.db`) but dynamically shifts to PostgreSQL in production if a connection string is supplied.
2. **Dynamic Data Profiler**: On file upload, automatically computes dataset shapes, row counts, duplicate metrics, missing ratios, column categories, descriptive stats, and potential datetime/ID fields.
3. **Automated Insights Dashboard**: Runs univariate and bivariate checks to discover strong Pearson correlations, category distribution dominance, and temporal monthly/quarterly trends.
4. **Outlier Anomaly Detector**: Identifies deviations using a statistical standard deviation threshold (Z-score > 3) or Isolation Forest for multi-dimensional numeric datasets.
5. **Observability Trace Timeline**: The UI features an expandable timeline showing the agent's exact logical steps, executed code, DuckDB tables, latency, and outputs.
6. **SQL Inspector**: Displays the raw executed SQL statements mapped directly to client questions for total query transparency.
7. **Restricted Sandbox Environment**: Blocks system libraries (`os`, `sys`, `subprocess`, `shutil`) and disables unsafe python built-ins (`open`, `eval`) while enforcing read-only SQL permissions.
8. **Interactive Report Builder**: Checklist workbook where users choose which insights and outliers to bundle into a styled printable HTML document (print or save to PDF).

---

## 🗺️ System Architecture

```mermaid
graph TD
    User[React Client] -->|1. Upload CSV / Query| API[FastAPI Server]
    API -->|2. Register/Login| DB[(SQLite / PostgreSQL)]
    API -->|3. Profile & Load| Duck[DuckDB In-Memory]
    API -->|4. Trigger Agent Loop| Agent[Agent Orchestrator]
    Agent -->|5. Multi-Step Loop| LLM[Gemini 1.5 Flash / GPT-4o-mini]
    LLM -->|6. Select Tool| Tools{Tools Router}
    Tools -->|Schema Tool| Pandas[Pandas Schema Parse]
    Tools -->|SQL Query Tool| Duck
    Tools -->|Python Sandbox| Sandbox[Restricted exec sandbox]
    Tools -->|Chart Tool| Charts[Chart Config Generator]
    Tools -->|Exit Loop| Agent
    Agent -->|7. Store Messages & Trace| DB
    Agent -->|8. Return Answer & Chart JSON| User
```

---

## ⚙️ Environment Variables

Create a `.env` file in the `backend/` directory:

```env
# JWT Secret Key
JWT_SECRET=super_secret_jwt_key_change_me_in_production

# Database URI (defaults to local SQLite if left empty)
DATABASE_URL=sqlite:///./data/insightflow.db

# LLM API Keys (Provide at least one)
GEMINI_API_KEY=your_gemini_api_key_here
OPENAI_API_KEY=your_openai_api_key_here
```

---

## 📦 Getting Started

### Prerequisites
* Python 3.10+
* Node.js 18+
* npm

### Option A: Local Dev Setup

#### 1. Setup Backend
```bash
cd backend
python -m venv .venv
# On Windows:
.venv\Scripts\activate
# Install dependencies
pip install -r requirements.txt
# Run FastAPI server (runs on port 8000)
python main.py
```

#### 2. Setup Frontend
```bash
cd frontend
npm install
# Run Vite development server (runs on port 5173)
npm run dev
```
Open `http://localhost:5173` in your browser.

### Option B: Docker Compose Setup

Run both services in container environments:
```bash
docker-compose up --build
```
* **Frontend**: `http://localhost`
* **Backend**: `http://localhost:8000`

---

## 🧪 Running Tests

A comprehensive integration test suite verifies password hashing, JWT credentials, Python sandbox blocks, and SQL safety checks:
```bash
cd backend
.venv\Scripts\python -m pytest tests/
```

---

## 📖 API Documentation Summary

### Authentication
* `POST /api/auth/register` - Registers a new account.
* `POST /api/auth/login` - Authenticates and returns JWT.
* `GET /api/auth/me` - Retrieves profile data.

### Datasets
* `POST /api/datasets/upload` - Uploads and profiles a CSV.
* `GET /api/datasets` - Lists uploaded brief records.
* `GET /api/datasets/{id}` - Returns full metadata profile.
* `PATCH /api/datasets/{id}` - Renames dataset filename.
* `DELETE /api/datasets/{id}` - Deletes dataset and files.
* `GET /api/datasets/{id}/preview` - Returns paginated search/sort rows.

### Conversational Chat
* `POST /api/conversations` - Starts a conversation session.
* `GET /api/conversations` - Lists user conversation sessions.
* `GET /api/conversations/{id}` - Fetches full chat history with traces.
* `DELETE /api/conversations/{id}` - Deletes a session.
* `POST /api/chat` - Submits a query, executing the ReAct agent.

### Analytical Insights
* `GET /api/analysis/{dataset_id}/insights` - Gets automated highlights and outliers.
* `GET /api/analysis/{message_id}/trace` - Gets the step trace of a message.
* `POST /api/reports/generate` - Compiles a printable report.
* `GET /api/reports` - Lists compiled reports.
