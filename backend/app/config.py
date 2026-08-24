import os
from pydantic_settings import BaseSettings
from pydantic import Field

class Settings(BaseSettings):
    PROJECT_NAME: str = "InsightFlow - AI-Powered Data Analyst"
    API_V1_STR: str = "/api"
    SECRET_KEY: str = Field(default="super_secret_jwt_key_change_me_in_production", validation_alias="JWT_SECRET")
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days
    
    # Database
    DATABASE_URL: str = Field(default="sqlite:///./data/insightflow.db")
    
    # Uploads
    UPLOAD_DIR: str = Field(default="./data/uploads")
    MAX_FILE_SIZE: int = 100 * 1024 * 1024  # 100MB
    
    # AI Keys
    GEMINI_API_KEY: str | None = None
    OPENAI_API_KEY: str | None = None
    
    # Agent constraints
    MAX_AGENT_STEPS: int = 10
    QUERY_TIMEOUT_SECONDS: int = 30

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"
        extra = "ignore"

settings = Settings()

# Ensure directories exist
os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
os.makedirs("./data", exist_ok=True)
