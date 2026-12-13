from backend.database import _database_url


def test_vercel_uses_tmp_sqlite_when_database_url_is_missing(monkeypatch):
    monkeypatch.setenv("VERCEL", "1")
    monkeypatch.delenv("DATABASE_URL", raising=False)

    assert _database_url() == "sqlite:////tmp/ev_share.db"


def test_vercel_uses_tmp_sqlite_when_database_url_is_sqlite(monkeypatch):
    monkeypatch.setenv("VERCEL", "1")
    monkeypatch.setenv("DATABASE_URL", "sqlite:///./local.db")

    assert _database_url() == "sqlite:////tmp/ev_share.db"


def test_local_sqlite_fallback_stays_in_project_directory(monkeypatch):
    monkeypatch.delenv("VERCEL", raising=False)
    monkeypatch.delenv("DATABASE_URL", raising=False)

    assert _database_url() == "sqlite:///./ev_share.db"


def test_vercel_normalizes_postgres_url_and_requires_ssl(monkeypatch):
    monkeypatch.setenv("VERCEL", "1")
    monkeypatch.setenv("DATABASE_URL", "postgres://user:secret@db.example.com:5432/evshare")

    assert _database_url() == (
        "postgresql+psycopg://user:secret@db.example.com:5432/evshare?sslmode=require"
    )


def test_vercel_preserves_configured_postgres_ssl_mode(monkeypatch):
    monkeypatch.setenv("VERCEL", "1")
    monkeypatch.setenv(
        "DATABASE_URL",
        "postgresql://user:secret@db.example.com:5432/evshare?sslmode=verify-full",
    )

    assert _database_url() == (
        "postgresql+psycopg://user:secret@db.example.com:5432/evshare?sslmode=verify-full"
    )
