from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import sessionmaker
from unittest.mock import patch

from backend.main import cleanup_legacy_demo_chargers, migrate_charger_photos_column
from backend.models import Base, Booking, Charger, User


def charger(host_id, title):
    return Charger(
        host_id=host_id,
        title=title,
        city="Lahore",
        area="Gulberg",
        zone="Gulberg III",
        connector_type="Type 2",
        power_kw=11,
        price_per_kwh=58,
        availability="Daily",
        rating=4.8,
        reviews=0,
        latitude=31.5148,
        longitude=74.3572,
        exact_address="Private street",
        arrival_instructions="Ask host for entry instructions.",
    )


def test_cleanup_removes_unowned_and_demo_chargers_but_preserves_host_listings():
    engine = create_engine("sqlite://")
    Base.metadata.create_all(bind=engine)
    session_factory = sessionmaker(bind=engine)

    with session_factory() as db:
        real_host = User(name="Real Host", email="host@evshare.test", password_hash="hash", role="Host")
        demo_host = User(name="Demo Host", email="demo@evshare.test", password_hash="hash", role="Host")
        customer = User(name="Customer", email="customer@evshare.test", password_hash="hash", role="Customer")
        db.add_all([real_host, demo_host, customer])
        db.flush()

        real_charger = charger(real_host.id, "Real home charger")
        demo_charger = charger(demo_host.id, "Demo home charger")
        unowned_charger = charger(None, "Legacy seeded charger")
        db.add_all([real_charger, demo_charger, unowned_charger])
        db.flush()
        db.add_all([
            Booking(
                customer_id=customer.id,
                charger_id=demo_charger.id,
                booking_date="2026-12-20",
                time_slot="9 AM",
                vehicle="EV",
                estimated_kwh=10,
                estimated_cost=580,
            ),
            Booking(
                customer_id=customer.id,
                charger_id=real_charger.id,
                booking_date="2026-12-21",
                time_slot="10 AM",
                vehicle="EV",
                estimated_kwh=10,
                estimated_cost=580,
            ),
        ])
        db.commit()

        deleted = cleanup_legacy_demo_chargers(db)

        assert deleted == 2
        assert [item.title for item in db.query(Charger).all()] == ["Real home charger"]
        assert db.query(Booking).count() == 1

    engine.dispose()


def test_photos_migration_adds_column_to_existing_sqlite_table():
    engine = create_engine("sqlite://")
    with engine.begin() as connection:
        connection.execute(text("CREATE TABLE chargers (id INTEGER PRIMARY KEY)"))

    with patch("backend.main.engine", engine):
        migrate_charger_photos_column()

    columns = {column["name"]: column for column in inspect(engine).get_columns("chargers")}
    assert "photos" in columns
    with engine.connect() as connection:
        connection.execute(text("INSERT INTO chargers (id) VALUES (1)"))
        photos = connection.execute(text("SELECT photos FROM chargers WHERE id = 1")).scalar_one()
    assert photos == "[]"
    engine.dispose()
