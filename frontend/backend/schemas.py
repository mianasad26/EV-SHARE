import base64
import json
import re
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


MAX_CHARGER_PHOTOS = 2
MAX_PHOTO_DATA_URL_LENGTH = 2_000_000
PHOTO_DATA_URL_PATTERN = re.compile(r"^data:(image/jpeg|image/webp);base64,(.+)$")


def _validate_photo_data_urls(photos: list[str]) -> list[str]:
    if not 1 <= len(photos) <= MAX_CHARGER_PHOTOS:
        raise ValueError("Upload one or two charger verification photos.")
    for photo in photos:
        if len(photo) > MAX_PHOTO_DATA_URL_LENGTH:
            raise ValueError("Each compressed charger photo must be smaller than 2 MB.")
        match = PHOTO_DATA_URL_PATTERN.fullmatch(photo)
        if not match:
            raise ValueError("Charger photos must be compressed JPEG or WebP images.")
        mime_type, encoded = match.groups()
        try:
            image = base64.b64decode(encoded, validate=True)
        except ValueError as exc:
            raise ValueError("A charger photo is not valid base64 image data.") from exc
        is_jpeg = mime_type == "image/jpeg" and image.startswith(b"\xff\xd8\xff")
        is_webp = mime_type == "image/webp" and image.startswith(b"RIFF") and image[8:12] == b"WEBP"
        if not (is_jpeg or is_webp):
            raise ValueError("A charger photo does not match its declared image format.")
    return photos


def _decode_photos(value):
    if value is None:
        return []
    if isinstance(value, str):
        try:
            value = json.loads(value)
        except json.JSONDecodeError as exc:
            raise ValueError("Stored charger photos are not valid JSON.") from exc
    if not isinstance(value, list) or not all(isinstance(photo, str) for photo in value):
        raise ValueError("Stored charger photos must be a list of image URLs.")
    return value


class UserCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    role: str = Field(pattern="^(Customer|Host)$")

    @field_validator("password")
    @classmethod
    def bcrypt_password_fits(cls, value: str) -> str:
        if len(value.encode("utf-8")) > 72:
            raise ValueError("Password must be no more than 72 UTF-8 bytes.")
        return value


class UserLogin(BaseModel):
    email: EmailStr
    password: str
    role: str = Field(pattern="^(Customer|Host)$")

    @field_validator("password")
    @classmethod
    def bcrypt_password_fits(cls, value: str) -> str:
        if len(value.encode("utf-8")) > 72:
            raise ValueError("Password must be no more than 72 UTF-8 bytes.")
        return value


class UserPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    email: EmailStr
    role: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserPublic


class ChargerBase(BaseModel):
    title: str = Field(min_length=3, max_length=160)
    city: str = Field(min_length=2, max_length=80)
    area: str = Field(min_length=2, max_length=100)
    zone: str = Field(min_length=2, max_length=100)
    connector_type: str = Field(pattern="^(Type 2|CCS2|GB/T|Type 1)$")
    power_kw: float = Field(gt=0, le=500)
    price_per_kwh: float = Field(gt=0, le=10000)
    availability: str = Field(min_length=3, max_length=120)
    latitude: float = Field(ge=23.5, le=37.5)
    longitude: float = Field(ge=60.0, le=78.0)
    exact_address: str = Field(min_length=5, max_length=255)
    arrival_instructions: str = Field(min_length=5, max_length=2000)


class ChargerCreate(ChargerBase):
    photos: list[str] = Field(min_length=1, max_length=MAX_CHARGER_PHOTOS)

    @field_validator("photos")
    @classmethod
    def validate_photos(cls, value: list[str]) -> list[str]:
        return _validate_photo_data_urls(value)


class ChargerUpdate(ChargerBase):
    is_available: bool
    exact_address: str | None = Field(default=None, min_length=5, max_length=255)
    arrival_instructions: str | None = Field(default=None, min_length=5, max_length=2000)


class ChargerPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    title: str
    city: str
    area: str
    zone: str
    connector_type: str
    power_kw: float
    price_per_kwh: float
    availability: str
    rating: float
    reviews: int
    latitude: float
    longitude: float
    is_available: bool
    photos: list[str] = Field(default_factory=list)

    @field_validator("photos", mode="before")
    @classmethod
    def parse_photos(cls, value):
        return _decode_photos(value)


class ChargerHostView(ChargerPublic):
    exact_address: str
    arrival_instructions: str


class BookingCreate(BaseModel):
    charger_id: int
    booking_date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    time_slot: str = Field(min_length=3, max_length=60)
    vehicle: str = Field(min_length=2, max_length=120)
    estimated_kwh: float = Field(gt=0, le=500)


class BookingStatusUpdate(BaseModel):
    status: str = Field(pattern="^(Accepted|Rejected|Cancelled|Completed)$")


class BookingResponse(BaseModel):
    id: int
    customer_name: str
    charger_id: int
    charger_title: str
    city: str
    area: str
    booking_date: str
    time_slot: str
    vehicle: str
    estimated_kwh: float
    estimated_cost: float
    status: str
    exact_address: str | None = None
    arrival_instructions: str | None = None
    charger_photos: list[str] = Field(default_factory=list)
    created_at: datetime

    @field_validator("charger_photos", mode="before")
    @classmethod
    def parse_charger_photos(cls, value):
        return _decode_photos(value)


class AIChatCharger(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    city: str = Field(min_length=1, max_length=100)
    zone: str = Field(default="", max_length=120)
    area: str = Field(default="", max_length=120)
    connector_type: str = Field(default="CCS2", max_length=40)
    power_kw: float = Field(gt=0, le=1000)
    price_per_kwh: float = Field(gt=0, le=10000)
    listingType: str | None = Field(default=None, max_length=20)
    availability: str = Field(default="Available", max_length=120)
    is_available: bool = True


class AIChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    chargers: list[AIChatCharger] | None = Field(default=None, max_length=500)


class AIChatResponse(BaseModel):
    reply: str
