from datetime import datetime

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    role: Mapped[str] = mapped_column(String(20), default="Customer")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    chargers: Mapped[list["Charger"]] = relationship(back_populates="host")


class Charger(Base):
    __tablename__ = "chargers"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    host_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    title: Mapped[str] = mapped_column(String(160))
    city: Mapped[str] = mapped_column(String(80), default="Lahore", index=True)
    area: Mapped[str] = mapped_column(String(100), index=True)
    zone: Mapped[str] = mapped_column(String(100))
    connector_type: Mapped[str] = mapped_column(String(30))
    power_kw: Mapped[float] = mapped_column(Float)
    price_per_kwh: Mapped[float] = mapped_column(Float)
    availability: Mapped[str] = mapped_column(String(120), default="Daily · 8 AM – 10 PM")
    rating: Mapped[float] = mapped_column(Float, default=4.8)
    reviews: Mapped[int] = mapped_column(Integer, default=0)
    latitude: Mapped[float] = mapped_column(Float)
    longitude: Mapped[float] = mapped_column(Float)
    exact_address: Mapped[str] = mapped_column(String(255))
    arrival_instructions: Mapped[str] = mapped_column(Text)
    photos: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    is_available: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    host: Mapped[User | None] = relationship(back_populates="chargers")
    bookings: Mapped[list["Booking"]] = relationship(back_populates="charger")


class Booking(Base):
    __tablename__ = "bookings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    customer_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    charger_id: Mapped[int] = mapped_column(ForeignKey("chargers.id"))
    booking_date: Mapped[str] = mapped_column(String(20))
    time_slot: Mapped[str] = mapped_column(String(60))
    vehicle: Mapped[str] = mapped_column(String(120))
    estimated_kwh: Mapped[float] = mapped_column(Float)
    estimated_cost: Mapped[float] = mapped_column(Float)
    status: Mapped[str] = mapped_column(String(20), default="Pending", index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    charger: Mapped[Charger] = relationship(back_populates="bookings")
    customer: Mapped[User] = relationship()
