import json
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ..auth import get_current_user, require_host
from ..database import get_db
from ..models import Booking, Charger, User
from ..schemas import BookingCreate, BookingResponse, BookingStatusUpdate


router = APIRouter(prefix="/api/bookings", tags=["bookings"])


def _serialize(booking: Booking, reveal_private: bool = False) -> dict:
    charger = booking.charger
    accepted = reveal_private and booking.status == "Accepted"
    return {
        "id": booking.id,
        "customer_name": booking.customer.name,
        "charger_id": charger.id,
        "charger_title": charger.title,
        "city": charger.city,
        "area": charger.area,
        "booking_date": booking.booking_date,
        "time_slot": booking.time_slot,
        "vehicle": booking.vehicle,
        "estimated_kwh": booking.estimated_kwh,
        "estimated_cost": booking.estimated_cost,
        "status": booking.status,
        "exact_address": charger.exact_address if accepted else None,
        "arrival_instructions": charger.arrival_instructions if accepted else None,
        "charger_photos": json.loads(charger.photos or "[]"),
        "created_at": booking.created_at,
    }


@router.post("", response_model=BookingResponse, status_code=status.HTTP_201_CREATED)
def create_booking(
    payload: BookingCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if user.role != "Customer":
        raise HTTPException(status_code=403, detail="Only customers can request bookings.")
    try:
        requested_date = date.fromisoformat(payload.booking_date)
    except ValueError:
        raise HTTPException(status_code=422, detail="Booking date must be a valid calendar date.")
    if requested_date < date.today():
        raise HTTPException(status_code=422, detail="Booking date cannot be in the past.")
    charger = db.get(Charger, payload.charger_id)
    if charger is None or not charger.is_available:
        raise HTTPException(status_code=404, detail="This charger is not available.")
    booking = Booking(
        customer_id=user.id,
        charger_id=charger.id,
        booking_date=payload.booking_date,
        time_slot=payload.time_slot,
        vehicle=payload.vehicle.strip(),
        estimated_kwh=payload.estimated_kwh,
        estimated_cost=round(payload.estimated_kwh * charger.price_per_kwh, 2),
    )
    db.add(booking)
    db.commit()
    db.refresh(booking)
    return _serialize(booking)


@router.get("", response_model=list[BookingResponse])
def list_bookings(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    query = db.query(Booking)
    if user.role == "Host":
        query = query.join(Charger).filter(Charger.host_id == user.id)
    else:
        query = query.filter(Booking.customer_id == user.id)
    bookings = query.order_by(Booking.created_at.desc()).all()
    return [_serialize(item, reveal_private=item.status == "Accepted") for item in bookings]


@router.get("/{booking_id}", response_model=BookingResponse)
def get_booking(
    booking_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    booking = db.get(Booking, booking_id)
    if booking is None:
        raise HTTPException(status_code=404, detail="Booking not found.")
    if booking.customer_id != user.id and booking.charger.host_id != user.id:
        raise HTTPException(status_code=404, detail="Booking not found.")
    return _serialize(booking, reveal_private=booking.status == "Accepted")


@router.patch("/{booking_id}", response_model=BookingResponse)
def update_booking_status(
    booking_id: int,
    payload: BookingStatusUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    booking = db.get(Booking, booking_id)
    if booking is None:
        raise HTTPException(status_code=404, detail="Booking not found.")
    if payload.status == "Cancelled":
        if booking.customer_id != user.id or booking.status not in {"Pending", "Accepted"}:
            raise HTTPException(status_code=403, detail="This booking cannot be cancelled by this account.")
    else:
        if user.role != "Host" or booking.charger.host_id != user.id:
            raise HTTPException(status_code=403, detail="Only the charger host can update this request.")
        if payload.status in {"Accepted", "Rejected"}:
            if booking.status != "Pending":
                raise HTTPException(status_code=409, detail="Only pending booking requests can be reviewed.")
        elif payload.status == "Completed":
            if booking.status != "Accepted":
                raise HTTPException(status_code=409, detail="Only accepted bookings can be completed.")
        else:
            raise HTTPException(status_code=422, detail="Hosts can accept, reject, or complete bookings.")
    booking.status = payload.status
    db.commit()
    db.refresh(booking)
    return _serialize(booking, reveal_private=booking.status == "Accepted")
