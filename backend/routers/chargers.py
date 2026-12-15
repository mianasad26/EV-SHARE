import json

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from ..auth import get_current_user, require_host
from ..database import get_db
from ..models import Charger, User
from ..schemas import ChargerCreate, ChargerHostView, ChargerPublic, ChargerUpdate


router = APIRouter(prefix="/api/chargers", tags=["chargers"])


@router.get("", response_model=list[ChargerPublic])
def list_chargers(
    city: str | None = None,
    zone: str | None = None,
    area: str | None = None,
    connector_type: str | None = None,
    keyword: str | None = None,
    max_price: float | None = Query(default=None, gt=0),
    available_only: bool = True,
    db: Session = Depends(get_db),
):
    query = db.query(Charger).filter(Charger.host_id.is_not(None))
    if available_only:
        query = query.filter(Charger.is_available.is_(True))
    if city:
        query = query.filter(Charger.city.ilike(city.strip()))
    if zone:
        query = query.filter(Charger.zone.ilike(f"%{zone.strip()}%"))
    if area:
        query = query.filter(Charger.area.ilike(f"%{area.strip()}%"))
    if connector_type:
        query = query.filter(Charger.connector_type == connector_type)
    if keyword:
        query = query.filter(Charger.title.ilike(f"%{keyword.strip()}%"))
    if max_price is not None:
        query = query.filter(Charger.price_per_kwh <= max_price)
    return [ChargerPublic.model_validate(charger).model_copy(update={
        "latitude": round(charger.latitude, 3),
        "longitude": round(charger.longitude, 3),
    }) for charger in query.order_by(Charger.rating.desc()).all()]


@router.get("/mine", response_model=list[ChargerPublic])
def my_chargers(user: User = Depends(require_host), db: Session = Depends(get_db)):
    chargers = db.query(Charger).filter(Charger.host_id == user.id).order_by(Charger.id.desc()).all()
    return [ChargerPublic.model_validate(charger).model_copy(update={
        "latitude": round(charger.latitude, 3),
        "longitude": round(charger.longitude, 3),
    }) for charger in chargers]


@router.get("/mine/details", response_model=list[ChargerHostView])
def my_charger_details(user: User = Depends(require_host), db: Session = Depends(get_db)):
    return db.query(Charger).filter(Charger.host_id == user.id).order_by(Charger.id.desc()).all()


@router.post("", response_model=ChargerPublic, status_code=status.HTTP_201_CREATED)
def create_charger(
    payload: ChargerCreate,
    user: User = Depends(require_host),
    db: Session = Depends(get_db),
):
    charger_data = payload.model_dump(exclude={"photos"})
    charger = Charger(**charger_data, host_id=user.id, photos=json.dumps(payload.photos))
    db.add(charger)
    db.commit()
    db.refresh(charger)
    return ChargerPublic.model_validate(charger).model_copy(update={
        "latitude": round(charger.latitude, 3),
        "longitude": round(charger.longitude, 3),
    })


@router.put("/{charger_id}", response_model=ChargerPublic)
def update_charger(
    charger_id: int,
    payload: ChargerUpdate,
    user: User = Depends(require_host),
    db: Session = Depends(get_db),
):
    charger = db.get(Charger, charger_id)
    if charger is None or charger.host_id != user.id:
        raise HTTPException(status_code=404, detail="Charger not found.")
    for key, value in payload.model_dump(exclude_unset=True, exclude_none=True).items():
        setattr(charger, key, value)
    db.commit()
    db.refresh(charger)
    return ChargerPublic.model_validate(charger).model_copy(update={
        "latitude": round(charger.latitude, 3),
        "longitude": round(charger.longitude, 3),
    })
