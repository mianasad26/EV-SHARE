from contextlib import asynccontextmanager
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import Index, inspect, text

ROOT_ENV = Path(__file__).resolve().parents[1] / ".env"
load_dotenv(ROOT_ENV, override=True)

from .database import Base, SessionLocal, engine
from .models import Charger
from .routers import auth, bookings, chargers, ai_assistant


SEED_CHARGERS = [
    ("Gulberg Garden Chargepoint", "Lahore", "Gulberg III", "Type 2", 11, 58, 31.5148, 74.3572),
    ("DHA Phase 5 Home Charger", "Lahore", "DHA Phase 5", "CCS2", 22, 64, 31.4695, 74.4057),
    ("Garden Town Green Plug", "Lahore", "Garden Town", "Type 2", 7.4, 52, 31.5082, 74.3236),
    ("Cantt Smart Home Charger", "Lahore", "Lahore Cantt", "GB/T", 11, 61, 31.5482, 74.3975),
    ("Model Town Solar Charge", "Lahore", "Model Town", "Type 1", 7.4, 55, 31.4834, 74.3251),
    ("Johar Town Neighbour Plug", "Lahore", "Johar Town", "CCS2", 22, 67, 31.4697, 74.2733),
    ("F-7 Markaz City Charge", "Islamabad", "F-7 Markaz", "Type 2", 11, 68, 33.7215, 73.0565),
    ("F-10 Green Home Charger", "Islamabad", "F-10", "CCS2", 22, 72, 33.6989, 73.0140),
    ("G-11 Neighbour Charge", "Islamabad", "G-11", "Type 2", 7.4, 62, 33.6697, 72.9925),
    ("E-7 Solar EV Point", "Islamabad", "E-7", "GB/T", 11, 75, 33.7165, 73.0752),
    ("DHA Phase 2 Home Plug", "Islamabad", "DHA Phase 2", "CCS2", 22, 76, 33.5292, 73.1196),
    ("Bahria Phase 7 Chargepoint", "Rawalpindi", "Bahria Town Phase 7", "Type 2", 11, 66, 33.5006, 73.1095),
    ("Saddar Neighbour Charger", "Rawalpindi", "Saddar", "GB/T", 7.4, 60, 33.5975, 73.0479),
    ("Satellite Town Home Charge", "Rawalpindi", "Satellite Town", "Type 2", 11, 63, 33.6429, 73.0715),
    ("Clifton Block 4 EV Home", "Karachi", "Clifton Block 4", "CCS2", 22, 82, 24.8138, 67.0309),
    ("DHA Phase 6 Solar Plug", "Karachi", "DHA Phase 6", "Type 2", 11, 78, 24.8036, 67.0614),
    ("PECHS Green Charger", "Karachi", "PECHS", "GB/T", 7.4, 70, 24.8673, 67.0647),
    ("Gulshan-e-Iqbal Home Point", "Karachi", "Gulshan-e-Iqbal", "Type 2", 11, 68, 24.9233, 67.0931),
    ("Peoples Colony EV Plug", "Faisalabad", "Peoples Colony", "Type 2", 11, 59, 31.4166, 73.1083),
    ("Canal Road Home Charger", "Faisalabad", "Canal Road", "CCS2", 22, 65, 31.3851, 73.1179),
    ("Multan Cantt Neighbour Plug", "Multan", "Cantt", "GB/T", 7.4, 58, 30.1984, 71.4687),
    ("Bosan Road Solar Charge", "Multan", "Bosan Road", "Type 2", 11, 62, 30.2477, 71.5087),
    ("Hayatabad Home Charger", "Peshawar", "Hayatabad", "CCS2", 22, 67, 33.9967, 71.4377),
    ("University Town EV Point", "Peshawar", "University Town", "Type 2", 11, 63, 33.9995, 71.5168),
    ("Sialkot Cantt Green Plug", "Sialkot", "Cantt", "Type 2", 11, 61, 32.4945, 74.5365),
    ("Gujranwala Model Town Charge", "Gujranwala", "Model Town", "GB/T", 7.4, 57, 32.1571, 74.1887),
]


def migrate_charger_city_column():
    columns = {column["name"] for column in inspect(engine).get_columns("chargers")}
    if "city" not in columns:
        with engine.begin() as connection:
            connection.execute(text("ALTER TABLE chargers ADD COLUMN city VARCHAR(80) NOT NULL DEFAULT 'Lahore'"))
    Index("ix_chargers_city", Charger.city).create(bind=engine, checkfirst=True)


def charger_seed_values(seed: tuple) -> dict:
    title, city, zone, connector_type, power_kw, price_per_kwh, latitude, longitude = seed
    return {
        "title": title,
        "city": city,
        "area": zone,
        "zone": zone,
        "connector_type": connector_type,
        "power_kw": power_kw,
        "price_per_kwh": price_per_kwh,
        "availability": "Daily · 8 AM – 10 PM",
        "rating": 4.7 + (len(title) % 4) * 0.1,
        "reviews": 12 + len(title) % 29,
        "latitude": latitude,
        "longitude": longitude,
        "exact_address": f"Private residential street, {zone}, {city}",
        "arrival_instructions": "Please message your host on arrival for gate and parking directions.",
    }


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(bind=engine)
    migrate_charger_city_column()
    with SessionLocal() as db:
        existing_titles = {
            (title, city)
            for title, city in db.query(Charger.title, Charger.city).all()
        }
        missing = [
            Charger(**charger_seed_values(seed))
            for seed in SEED_CHARGERS
            if (seed[0], seed[1]) not in existing_titles
        ]
        if missing:
            db.add_all(missing)
            db.commit()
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
