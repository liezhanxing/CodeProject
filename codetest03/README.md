# 家庭学习辅导平台 / Family Learning Platform

AI-powered children's tutoring platform for home deployment. Supports multiple independent learning spaces (one per child), OpenClaw/Hermes AI tutor integration, error book (错题本), smart question generation, and Bayesian Knowledge Tracing (BKT) for mastery tracking.

## Architecture

```
                    ┌─────────────┐
                    │   Nginx :80 │
                    └──────┬──────┘
                           │
              ┌────────────┼────────────┐
              │            │            │
       /api/* │     /ws/*  │     /*     │
              │            │            │
        ┌─────▼─────┐      │   ┌────────▼────────┐
        │  FastAPI  │◄─────┘   │    Next.js      │
        │  :8000    │          │    :3000        │
        └─────┬─────┘          └─────────────────┘
              │
    ┌─────────┼──────────┐
    │         │          │
 ┌──▼──┐ ┌───▼───┐ ┌────▼────┐
 │ PG  │ │ Redis │ │ChromaDB │
 │ :5432│ │ :6379 │ │ :8000   │
 └─────┘ └───────┘ └─────────┘
```

### Bounded Contexts (7)

| Context | Routes | Responsibility |
|---|---|---|
| 学习空间 | `/api/v1/spaces/` | Child profiles, space config |
| 学科知识 | `/api/v1/subjects/` | Subjects, knowledge point trees |
| 题库 | `/api/v1/questions/` | Question storage, retrieval, generation |
| 错题本 | `/api/v1/error-book/` | Error collection, LLM analysis, spaced repetition |
| 学情跟踪 | `/api/v1/progress/` | BKT mastery tracking, recommendations |
| AI导师 | `/api/v1/agents/` | OpenClaw/Hermes registration & status |
| 对话 | `/api/v1/chat/` | Real-time WebSocket chat with AI tutor |

## Quick Start

### 1. Clone & configure

```bash
git clone <repo-url>
cd codetest03
cp .env.example .env
# Edit .env with your OPENROUTER_API_KEY
```

### 2. Start services

```bash
docker compose up -d
```

### 3. Seed default data (first run only)

```bash
docker compose run backend python -m src.seed
```

This creates 4 subjects (数学、语文、英语、科学) and a knowledge point tree for 数学.

### 4. Access

Open `http://localhost` in your browser. Create learning spaces for your children via the homepage.

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `OPENROUTER_API_KEY` | Yes | API key for LLM access via OpenRouter |
| `DB_NAME` | No | PostgreSQL database name (default: `learning_platform`) |
| `DB_USER` | No | PostgreSQL user (default: `learning`) |
| `DB_PASSWORD` | No | PostgreSQL password (default: `learning_password`) |
| `JWT_SECRET` | Yes (production) | Secret key for JWT token signing |
| `OPENCLAW_GATEWAY_URL` | No | OpenClaw Gateway URL (default: `http://openclaw:18789`) |
| `HERMES_AGENT_URL` | No | Hermes Agent URL (default: `http://hermes-agent:8642`) |

## API Endpoints (v1)

### Spaces
- `POST /api/v1/spaces/` — Create learning space (returns token + child_id)
- `GET /api/v1/spaces/` — List spaces (requires auth)

### Subjects
- `GET/POST /api/v1/subjects/` — Subject CRUD
- `POST /api/v1/subjects/{id}/knowledge-points` — Create knowledge point
- `GET /api/v1/subjects/{id}/knowledge-tree` — Get knowledge tree

### Questions
- `GET/POST /api/v1/questions/` — Question CRUD
- `POST /api/v1/questions/generate` — Smart question generation (templates + LLM)

### Practice
- `POST /api/v1/practice/generate-and-start` — Generate + start session (all-in-one)
- `POST /api/v1/practice/start` — Start practice session
- `POST /api/v1/practice/{session_id}/answer` — Submit answer
- `POST /api/v1/practice/{session_id}/end` — End session + get score

### Error Book
- `GET/POST /api/v1/error-book/` — Error book operations
- `POST /api/v1/error-book/{record_id}/analyze` — LLM error analysis
- `POST /api/v1/error-book/{record_id}/explain` — Generate child-friendly explanation
- `POST /api/v1/error-book/{record_id}/similar` — Generate similar questions
- `GET /api/v1/error-book/{child_id}/due-reviews` — Get errors due for review today
- `POST /api/v1/error-book/review/{record_id}` — Submit review result

### Progress
- `GET /api/v1/progress/{child_id}` — Progress data with BKT mastery
- `GET /api/v1/progress/{child_id}/recommendations` — Learning recommendations
- `GET /api/v1/progress/{child_id}/knowledge-map` — Knowledge map with mastery

### AI Tutor
- `POST /api/v1/chat/` — Start chat session
- `GET /api/v1/chat/{session_id}/messages` — Get chat history
- `POST /api/v1/chat/{session_id}/message` — Send message (HTTP fallback)
- `WS /api/v1/chat/ws/{session_id}` — WebSocket real-time chat
- `GET /api/v1/agents/{child_id}/status` — Get OpenClaw/Hermes status
- `POST /api/v1/agents/{child_id}/configure` — Register with OpenClaw or Hermes

### Parent Dashboard
- `GET /api/v1/parent/dashboard` — Family-level overview
- `GET /api/v1/parent/export/{child_id}` — Export child's full data as JSON

### Webhooks
- `POST /api/v1/webhooks/openclaw` — OpenClaw webhook receiver
- `POST /api/v1/webhooks/hermes` — Hermes webhook receiver

## Key Features

### Practice Flow
Generate questions → save to DB → create session → submit answers (auto-record errors) → end session (calculate score)

### Smart Question Generation
Templates (arithmetic, no LLM cost) → RAG (ChromaDB dedup) → LLM (OpenRouter) → quality check

### Error Book
Auto-collected on wrong answers → LLM analysis → explanation → similar question generation → spaced repetition review (1d→3d→7d→14d→30d)

### AI Tutor
- **Direct LLM**: OpenRouter via OpenClaw Gateway, supports multiple models
- **SOUL.md**: Per-child personality builder for personalized teaching
- **WebSocket**: Real-time chat with thinking indicator
- **HTTP fallback**: Reliable fallback when WebSocket unavailable

### BKT (Bayesian Knowledge Tracing)
Auto-updates mastery probability on each practice answer. Parameters: p_known, p_slip, p_guess, p_transition.

### Spaced Repetition
Background scheduler checks for due reviews every 30 minutes and logs reminders. Review intervals: 1d → 3d → 7d → 14d → 30d.

## Backup & Restore

### Backup
```bash
bash backend/scripts/backup.sh
```
Creates timestamped .sql dump in `backups/`. Keeps last 10 backups.

### Restore
```bash
bash backend/scripts/restore.sh backups/backup_20260430_120000.sql
```
Restores from a .sql dump file (requires confirmation).

## Project Structure

```
backend/
  src/
    main.py                     # FastAPI entry + lifespan (scheduler)
    config.py                   # Pydantic Settings
    scheduler.py                # Background spaced repetition checker
    api/v1/                     # 10 routers (spaces, subjects, questions, error_book, progress, practice, chat, agents, webhooks, parent)
    core/                       # database, redis, security, websocket
    models/                     # 12 SQLAlchemy ORM models
    services/
      practice_service.py       # Session lifecycle
      chat_service.py           # 3 agent types: direct_llm, openclaw, hermes
      knowledge_service.py      # Knowledge tree builder
      bkt_service.py            # Bayesian Knowledge Tracing
      spaced_repetition.py      # Ebbinghaus scheduling
      vector_service.py         # ChromaDB wrapper
      ai/                       # llm_client, question_generator, error_analyzer, soul_builder, templates
      agents/                   # openclaw_client, hermes_client

frontend/
  src/app/                      # Next.js App Router pages
  src/components/               # KnowledgeTree, LoadingSpinner
  src/lib/api.ts                # API client

nginx/
  nginx.conf                    # Reverse proxy config

backups/                        # Database backups (gitignored)
```

## Tech Stack

- **Backend**: Python 3.12 + FastAPI + SQLAlchemy (async) + Alembic
- **Frontend**: Next.js 15 (App Router) + TypeScript + Tailwind CSS
- **Database**: PostgreSQL 16, Redis 7, ChromaDB (vector store)
- **AI**: OpenRouter (multi-model), OpenClaw Agent, Hermes Agent
- **Deployment**: Docker Compose + Nginx reverse proxy

## Phase Progress

- **P1 (Done)**: Project skeleton, DB schema (12 tables), Docker Compose, JWT auth, space CRUD
- **P2 (Done)**: Practice service, smart question generation, practice UI, error auto-collection
- **P3 (Done)**: Error book LLM pipeline, spaced repetition, complete error book UI
- **P4 (Done)**: Knowledge point hierarchy, BKT mastery tracking, progress dashboard
- **P5 (Done)**: OpenClaw/Hermes integration, WebSocket chat, SOUL.md, AI tutor UI
- **P6 (Done)**: Parent dashboard, backup/restore, nginx proxy, responsive sidebar, loading states, documentation
