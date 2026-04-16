# Cue

AI-powered sound generation. Describe a vibe and get back a custom audio effect in seconds.

---

## Stack

| Layer | Tech |
|---|---|
| Frontend | React + TypeScript + Vite + Tailwind CSS v4 |
| Backend | FastAPI (Python) |
| Embeddings | OpenAI `text-embedding-3-small` |
| Vector DB | Turbopuffer |
| Sound synthesis | ElevenLabs Sound Effects API |

---

## Project Structure

```
Cue/
├── frontend/       # Vite React app
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── pages/
│   │   └── styles/
│   └── public/
│       └── fonts/
└── backend/        # FastAPI server
    ├── app/
    │   ├── routers/
    │   ├── services/
    │   └── models/
    └── seeds/      # Turbopuffer knowledge base seeding
```

---

## Getting Started

### Prerequisites

- Node.js 20+
- Python 3.11+

### Backend

```bash
cd backend
python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt

cp .env.example .env
# Fill in your API keys in .env

uvicorn app.main:app --reload
```

The API will be available at `http://localhost:8000`.

#### Seed the knowledge base (first run only)

```bash
cd backend
source venv/bin/activate
python -m seeds.seed_knowledge_base
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

The app will be available at `http://localhost:5173`.

---

## Environment Variables

Copy `backend/.env.example` to `backend/.env` and fill in:

| Variable | Description |
|---|---|
| `OPENAI_API_KEY` | OpenAI API key (used for embeddings) |
| `ELEVENLABS_API_KEY` | ElevenLabs API key (sound generation) |
| `TURBOPUFFER_API_KEY` | Turbopuffer API key (vector search) |
| `TURBOPUFFER_REGION` | Turbopuffer region (default: `gcp-us-central1`) |
| `TURBOPUFFER_NAMESPACE` | Namespace for concept vectors (default: `cue-sound-concepts`) |

---

## Development

```bash
# Frontend type-check + build
cd frontend && npm run build

# Backend (with hot reload)
cd backend && uvicorn app.main:app --reload
```
