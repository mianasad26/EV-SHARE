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
