from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    app_name: str = "Family Learning Platform"
    app_env: str = "development"
    debug: bool = True

    # Database
    database_url: str = "postgresql://learning:learning_password@localhost:5432/learning_platform"

    # Redis
    redis_url: str = "redis://localhost:6379/0"

    # ChromaDB
    chroma_host: str = "localhost"
    chroma_port: int = 8000

    # LLM (阿里云百炼 - OpenAI 兼容)
    dashscope_api_key: str = ""
    dashscope_base_url: str = "https://dashscope.aliyuncs.com/compatible-mode/v1"
    default_model: str = "qwen-plus"
    question_gen_model: str = "qwen-plus"
    explanation_model: str = "qwen-max"

    # OCR (photo upload for error book)
    ocr_model: str = "openai/gpt-4o-mini"
    upload_dir: str = "/backups/uploads"
    max_upload_size_mb: int = 10

    # Baidu OCR (Chinese text recognition, free tier: 500/day)
    baidu_ocr_api_key: str = ""
    baidu_ocr_secret_key: str = ""

    # OpenClaw
    openclaw_gateway_url: str = "http://localhost:18789"

    # Hermes Agent
    hermes_agent_url: str = "http://localhost:8642"

    # JWT
    jwt_secret: str = "dev-secret-change-me"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 1440

    model_config = {"env_file": ".env", "env_file_encoding": "utf-8"}


settings = Settings()
