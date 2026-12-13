import os
import logging
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker


logger = logging.getLogger(__name__)
ROOT_ENV = Path(__file__).resolve().parents[1] / ".env"
load_dotenv(ROOT_ENV)


def _sqlite_fallback_url() -> str:
    if os.getenv("VERCEL") == "1":
        return "sqlite:////tmp/ev_share.db"
    return "sqlite:///./ev_share.db"


class Base(DeclarativeBase):
    pass


def _database_url() -> str:
    url = (os.getenv("DATABASE_URL") or "").strip()
    if not url:
        return _sqlite_fallback_url()
    if url.lower().startswith("sqlite") and os.getenv("VERCEL") == "1":
        return _sqlite_fallback_url()
    if url.startswith("postgres://"):
        return url.replace("postgres://", "postgresql+psycopg://", 1)
    if url.startswith("postgresql://"):
        return url.replace("postgresql://", "postgresql+psycopg://", 1)
    return url


def _create_database():
    url = _database_url()
    options = {"connect_args": {"check_same_thread": False}} if url.startswith("sqlite") else {}
    engine = create_engine(url, pool_pre_ping=True, **options)
    if url.startswith("sqlite"):
        return engine
    try:
        with engine.connect():
            return engine
    except Exception as exc:
        logger.warning("PostgreSQL connection failed; using local SQLite fallback (%s).", exc.__class__.__name__)
        engine.dispose()
        fallback = create_engine(
            _sqlite_fallback_url(),
            connect_args={"check_same_thread": False},
            pool_pre_ping=True,
        )
        return fallback


engine = _create_database()
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
