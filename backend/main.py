from contextlib import asynccontextmanager
import logging
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import Index, inspect, or_, text
from sqlalchemy.orm import Session

ROOT_ENV = Path(__file__).resolve().parents[1] / ".env"
load_dotenv(ROOT_ENV, override=True)

from .database import Base, SessionLocal, engine
from .models import Booking, Charger, User
from .routers import auth, bookings, chargers, ai_assistant


logger = logging.getLogger(__name__)


def migrate_charger_city_column():
    columns = {column["name"] for column in inspect(engine).get_columns("chargers")}
    if "city" not in columns:
        with engine.begin() as connection:
            connection.execute(text("ALTER TABLE chargers ADD COLUMN city VARCHAR(80) NOT NULL DEFAULT 'Lahore'"))
    Index("ix_chargers_city", Charger.city).create(bind=engine, checkfirst=True)


def migrate_charger_photos_column():
    columns = {column["name"] for column in inspect(engine).get_columns("chargers")}
    if "photos" in columns:
        return
    alter_column = (
        "ALTER TABLE chargers ADD COLUMN IF NOT EXISTS photos TEXT NOT NULL DEFAULT '[]'"
        if engine.dialect.name == "postgresql"
        else "ALTER TABLE chargers ADD COLUMN photos TEXT NOT NULL DEFAULT '[]'"
    )
    with engine.begin() as connection:
        connection.execute(text(alter_column))


def cleanup_legacy_demo_chargers(db: Session) -> int:
    demo_owner_ids = [
        user_id
        for (user_id,) in db.query(User.id).filter(
            or_(
                User.email.ilike("demo@%"),
                User.email.ilike("demo+%@%"),
                User.email.ilike("seed@%"),
                User.email.ilike("seed+%@%"),
                User.name.ilike("demo%"),
                User.name.ilike("seed%"),
            )
        ).all()
    ]
    charger_filter = Charger.host_id.is_(None)
    if demo_owner_ids:
        charger_filter = or_(charger_filter, Charger.host_id.in_(demo_owner_ids))
    charger_ids = [
        charger_id
        for (charger_id,) in db.query(Charger.id).filter(charger_filter).all()
    ]
    if not charger_ids:
        return 0

    db.query(Booking).filter(Booking.charger_id.in_(charger_ids)).delete(synchronize_session=False)
    deleted_count = db.query(Charger).filter(Charger.id.in_(charger_ids)).delete(synchronize_session=False)
    db.commit()
    logger.info("Removed %d unowned or demo-owned charger listings", deleted_count)
    return deleted_count


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(bind=engine)
    migrate_charger_city_column()
    migrate_charger_photos_column()
    with SessionLocal() as db:
        cleanup_legacy_demo_chargers(db)
    yield


app = FastAPI(title="EV Share API", version="1.1.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(chargers.router)
app.include_router(bookings.router)
app.include_router(ai_assistant.router)


@app.get("/api/health")
def health():
    return {"status": "ok"}
