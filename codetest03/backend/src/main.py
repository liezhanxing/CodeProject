import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from src.api.v1 import agents, chat, error_book, parent, practice, progress, questions, spaces, subjects, webhooks
from src.config import settings


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: start spaced repetition checker
    from src.scheduler import start_spaced_repetition_checker
    task = asyncio.create_task(start_spaced_repetition_checker())
    yield
    # Shutdown
    task.cancel()
    try:
        await task
    except asyncio.CancelledError:
        pass


app = FastAPI(
    title=settings.app_name,
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routers
app.include_router(spaces.router, prefix="/api/v1")
app.include_router(subjects.router, prefix="/api/v1")
app.include_router(questions.router, prefix="/api/v1")
app.include_router(error_book.router, prefix="/api/v1")
app.include_router(progress.router, prefix="/api/v1")
app.include_router(agents.router, prefix="/api/v1")
app.include_router(chat.router, prefix="/api/v1")
app.include_router(practice.router, prefix="/api/v1")
app.include_router(webhooks.router, prefix="/api/v1")
app.include_router(parent.router, prefix="/api/v1")


@app.get("/health")
async def health_check():
    return {"status": "ok", "version": "0.1.0"}
