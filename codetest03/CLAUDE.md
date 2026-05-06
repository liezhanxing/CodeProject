# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project: 家庭学习辅导平台 (Family Learning Platform)

AI-powered tutoring platform for children with multiple independent learning spaces, OpenClaw/Hermes AI tutor integration, error book (错题本), and smart question generation.

## Tech Stack

- **Backend**: Python 3.12 + FastAPI + SQLAlchemy (async) + Alembic
- **Frontend**: Next.js 15 (App Router) + TypeScript + Tailwind CSS + Zustand
- **Database**: PostgreSQL 16, Redis 7, ChromaDB (vector store)
- **AI**: OpenRouter (multi-model), OpenClaw Agent, Hermes Agent
- **Deployment**: Docker Compose + Nginx reverse proxy (local home server)

## Directory Structure

```
backend/
  src/
    main.py                     # FastAPI app entry + lifespan (scheduler)
    config.py                   # Settings (pydantic-settings)
    scheduler.py                # Background spaced repetition checker
    core/                       # database, redis, security, websocket
    models/                     # SQLAlchemy ORM models (12 tables)
    schemas/                    # Pydantic request/response
    api/v1/                     # 10 API routers (spaces, subjects, questions, error_book, progress, practice, chat, agents, webhooks, parent)
    services/
      practice_service.py       # Session lifecycle: start, submit, end
      chat_service.py           # Chat with 3 agent types: direct_llm, openclaw, hermes
      knowledge_service.py      # Knowledge tree builder
      bkt_service.py            # Bayesian Knowledge Tracing
      spaced_repetition.py      # Ebbinghaus interval scheduling
      vector_service.py         # ChromaDB wrapper
      ai/
        llm_client.py           # OpenRouter multi-model client
        question_generator.py   # Smart generation (templates + LLM + RAG)
        error_analyzer.py       # LLM error classification + explanation
        soul_builder.py         # SOUL.md personalized tutor prompt builder
        templates.py            # Arithmetic question templates
      agents/
        openclaw_client.py      # OpenClaw Gateway API client
        hermes_client.py        # Hermes Agent API client
  alembic/                      # DB migrations
  scripts/                      # backup.sh, restore.sh
  pyproject.toml

frontend/
  src/app/                      # Next.js App Router (7 pages + parent-dashboard)
  src/components/               # KnowledgeTree, LoadingSpinner
  src/lib/api.ts                # API client (fetch wrappers)
  src/types/                    # TypeScript types
  package.json

nginx/
  nginx.conf                    # Reverse proxy config
```

## Key Commands

### Backend
```bash
cd backend
pip install -e ".[dev]"          # Install dependencies
uvicorn src.main:app --reload    # Run dev server (port 8000)
alembic upgrade head             # Run migrations
alembic revision --autogenerate  # Generate migration from model changes
```

### Frontend
```bash
cd frontend
npm install                      # Install dependencies
npm run dev                      # Run dev server (port 3000)
npm run build                    # Production build
```

### Docker Compose
```bash
docker compose up -d             # Start all services (port 80)
docker compose --profile agents up -d  # Include AI agents
docker compose down              # Stop all services
```

## API Endpoints (v1)

- `POST /api/v1/spaces/` — Create learning space (returns token + child_id)
- `GET /api/v1/spaces/` — List spaces (requires auth)
- `GET/POST /api/v1/subjects/` — Subject CRUD
- `GET/POST /api/v1/questions/` — Question CRUD
- `POST /api/v1/questions/generate` — Smart question generation (templates + LLM)
- `GET/POST /api/v1/error-book/` — Error book operations
- `GET /api/v1/error-book/{child_id}/analysis` — Error analysis
- `POST /api/v1/error-book/{child_id}/generate-review` — Generate review questions from errors
- `GET /api/v1/progress/{child_id}` — Progress data
- `POST /api/v1/practice/generate-and-start` — Generate questions + start session (all-in-one)
- `POST /api/v1/practice/start` — Start practice session
- `POST /api/v1/practice/{session_id}/answer` — Submit answer
- `POST /api/v1/practice/{session_id}/end` — End session + get score
- `GET /api/v1/practice/{session_id}` — Get session details
- `POST /api/v1/error-book/{record_id}/analyze` — LLM error analysis (classify + explain + similar Qs)
- `POST /api/v1/error-book/{record_id}/explain` — Generate detailed child-friendly explanation
- `POST /api/v1/error-book/{record_id}/similar` — Generate similar questions from an error
- `GET /api/v1/error-book/{child_id}/due-reviews` — Get errors due for review today
- `GET /api/v1/error-book/{child_id}/review-summary` — Review status summary
- `POST /api/v1/error-book/review/{record_id}` — Submit review result (updates mastery)
- `POST /api/v1/chat/` — Start chat session
- `GET /api/v1/chat/{session_id}/messages` — Get chat history
- `POST /api/v1/chat/{session_id}/message` — Send message (HTTP fallback)
- `WS /api/v1/chat/ws/{session_id}` — WebSocket real-time chat
- `GET /api/v1/agents/{child_id}/status` — Get OpenClaw/Hermes agent status
- `POST /api/v1/agents/{child_id}/configure` — Register child with OpenClaw or Hermes (SOUL.md)
- `GET /api/v1/parent/dashboard` — Family-level overview (all children)
- `GET /api/v1/parent/export/{child_id}` — Export child's full data as JSON
- `POST /api/v1/webhooks/openclaw` — OpenClaw webhook
- `POST /api/v1/webhooks/hermes` — Hermes webhook

## Architecture

Modular monolith with 7 bounded contexts: 学习空间, 学科, 题库, 错题本, 学情, AI导师, 对话.

Key design patterns:
- **Practice flow**: Generate questions → save to DB → create session → submit answers (auto-record errors) → end session (calculate score)
- **Smart question gen**: Templates (arithmetic, no LLM cost) → RAG (ChromaDB dedup) → LLM (OpenRouter) → quality check
- **Error book**: Auto-collected on wrong answers → LLM analysis → explanation → similar question generation
- **AI tutor**: OpenClaw (messaging gateway) + Hermes (skill-based tasks) + direct LLM fallback
- **BKT** (Bayesian Knowledge Tracing): fully implemented, auto-updates on each practice answer
- **Knowledge graph**: hierarchical knowledge points with tree visualization

## Phase Progress

- **P1 (Done)**: Project skeleton, DB schema (12 tables), Docker Compose, basic CRUD, frontend layout
- **P2 (Done)**: Practice service (start/answer/end), smart question generation (templates + LLM), practice UI, error auto-collection, error analysis endpoint, review question generation
- **P3 (Done)**: Error book full LLM analysis pipeline (classify→explain→similar Qs), spaced repetition scheduling (1d→3d→7d→14d→30d), complete error book UI (list/analysis/review mode), dashboard integration
- **P4 (Done)**: Knowledge point hierarchy management (CRUD + tree builder), BKT mastery tracking (auto-updates per answer), knowledge tree component, progress dashboard (mastery bars, recommendations, session history)
- **P5 (Done)**: OpenClaw/Hermes full integration (register_agent, create_profile, chat routing), WebSocket real-time chat with HTTP fallback, SOUL.md per-child personality builder, AI tutor conversation UI with thinking indicator
- **P6 (Done)**: Parent dashboard + export API, backup/restore scripts, nginx reverse proxy, responsive sidebar, LoadingSpinner component, error handling on all pages, spaced repetition background scheduler, README documentation
