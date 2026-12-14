from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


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
    pass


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
    created_at: datetime


class AIChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)


class AIChatResponse(BaseModel):
    reply: str
