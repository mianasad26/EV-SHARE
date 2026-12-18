import hashlib
import logging
import os
import time
from collections import Counter
from pathlib import Path

from dotenv import load_dotenv
from fastapi import APIRouter, Depends, HTTPException
from groq import Groq, NotFoundError
from sqlalchemy.orm import Session

ROOT_ENV = Path(__file__).resolve().parents[2] / ".env"
load_dotenv(ROOT_ENV, override=True)

from ..database import get_db
from ..models import Charger
from ..public_chargers import PUBLIC_CHARGERS
from ..schemas import AIChatRequest, AIChatResponse


router = APIRouter(prefix="/api/ai", tags=["AI assistant"])
PRIMARY_MODEL = "llama-3.3-70b-versatile"
FALLBACK_MODEL = "llama-3.1-8b-instant"
PREFERRED_MODELS = (
    PRIMARY_MODEL,
    "meta-llama/llama-4-scout-17b-16e-instruct",
    FALLBACK_MODEL,
)
EXCLUDED_MODEL_TERMS = (
    "whisper",
    "tts",
    "guard",
    "orpheus",
    "reasoning",
    "reasoner",
    "deepseek-r1",
    "qwq",
    "/o1",
    "/o3",
    "/o4",
)
EMPTY_RESPONSE_FALLBACK = "Sorry, I couldn't generate a response right now. Please try again."
AI_BUSY_MESSAGE = "Our EV assistant is momentarily busy—please try again in a moment."
_MODEL_CACHE: dict[str, str] = {}
logger = logging.getLogger(__name__)


def _available_chat_models(client: Groq) -> list[str]:
    model_ids = []
    for model in client.models.list().data:
        model_id = getattr(model, "id", "")
        if not model_id or any(term in model_id.lower() for term in EXCLUDED_MODEL_TERMS):
            continue
        model_ids.append(model_id)

    preferred = [model for model in PREFERRED_MODELS if model in model_ids]
    return preferred + [model for model in model_ids if model not in preferred]


def _create_completion(client: Groq, api_key: str, messages: list[dict[str, str]]):
    cache_key = hashlib.sha256(api_key.encode("utf-8")).hexdigest()
    attempted: set[str] = set()
    last_not_found: NotFoundError | None = None

    def create_for_model(model: str):
        return client.chat.completions.create(
            model=model,
            messages=messages,
            temperature=0.3,
            max_tokens=500,
        )

    def retry_after_service_error(model: str, error: Exception):
        status_code = getattr(error, "status_code", None)
        if status_code not in (500, 503) or model not in (PRIMARY_MODEL, FALLBACK_MODEL):
            raise error
        alternate_model = FALLBACK_MODEL if model == PRIMARY_MODEL else PRIMARY_MODEL
        if alternate_model in attempted:
            raise error

        time.sleep(0.6)
        completion = create_for_model(alternate_model)
        _MODEL_CACHE[cache_key] = alternate_model
        return completion

    cached_model = _MODEL_CACHE.get(cache_key)
    if cached_model:
        try:
            return create_for_model(cached_model)
        except NotFoundError as exc:
            last_not_found = exc
            attempted.add(cached_model)
            _MODEL_CACHE.pop(cache_key, None)
        except Exception as exc:
            attempted.add(cached_model)
            return retry_after_service_error(cached_model, exc)

    for model in _available_chat_models(client):
        if model in attempted:
            continue
        try:
            completion = create_for_model(model)
        except NotFoundError as exc:
            last_not_found = exc
            continue
        except Exception as exc:
            attempted.add(model)
            return retry_after_service_error(model, exc)
        _MODEL_CACHE[cache_key] = model
        return completion

    if last_not_found:
        raise last_not_found
    raise RuntimeError("Groq returned no eligible text chat models.")


def _completion_text(completion) -> str:
    if not completion.choices:
        return EMPTY_RESPONSE_FALLBACK

    choice = completion.choices[0]
    message = choice.message
    for candidate in (
        message.content,
        getattr(message, "fallback_text", None),
        getattr(choice, "text", None),
    ):
        if isinstance(candidate, str) and candidate.strip():
            return candidate.strip()
    return EMPTY_RESPONSE_FALLBACK


def _normalize_listing_type(value: str | None, default: str = "home") -> str:
    if value in ("public", "home"):
        return value
    return default


def _charger_dedupe_key(title: str, city: str, zone: str) -> tuple[str, str, str]:
    return (
        " ".join(title.lower().split()),
        " ".join(city.lower().split()),
        " ".join(zone.lower().split()),
    )


def _merge_chargers(db_chargers: list, extra_chargers: list | None) -> list[dict]:
    merged: list[dict] = []
    seen: set[tuple[str, str, str]] = set()

    def add_entry(
        *,
        title: str,
        city: str,
        zone: str,
        connector_type: str,
        power_kw: float,
        price_per_kwh: float,
        listing_type: str,
    ) -> None:
        key = _charger_dedupe_key(title, city, zone)
        if key in seen:
            return
        seen.add(key)
        merged.append({
            "title": title,
            "city": city,
            "zone": zone,
            "connector_type": connector_type,
            "power_kw": float(power_kw),
            "price_per_kwh": float(price_per_kwh),
            "listingType": listing_type,
        })

    for charger in db_chargers:
        zone = (getattr(charger, "zone", None) or getattr(charger, "area", "") or "").strip()
        add_entry(
            title=charger.title,
            city=charger.city,
            zone=zone,
            connector_type=charger.connector_type,
            power_kw=charger.power_kw,
            price_per_kwh=charger.price_per_kwh,
            listing_type=_normalize_listing_type(getattr(charger, "listingType", None), "home"),
        )

    for charger in PUBLIC_CHARGERS:
        zone = (charger.get("zone") or charger.get("area") or "").strip()
        add_entry(
            title=charger["title"],
            city=charger["city"],
            zone=zone,
            connector_type=charger["connector_type"],
            power_kw=charger["power_kw"],
            price_per_kwh=charger["price_per_kwh"],
            listing_type="public",
        )

    for charger in extra_chargers or []:
        if not getattr(charger, "is_available", True):
            continue
        zone = (getattr(charger, "zone", None) or getattr(charger, "area", "") or "").strip()
        add_entry(
            title=charger.title,
            city=charger.city,
            zone=zone,
            connector_type=charger.connector_type,
            power_kw=charger.power_kw,
            price_per_kwh=charger.price_per_kwh,
            listing_type=_normalize_listing_type(getattr(charger, "listingType", None), "home"),
        )

    return merged


@router.post("/chat", response_model=AIChatResponse)
def chat(payload: AIChatRequest, db: Session = Depends(get_db)):
    api_key = os.getenv("GROQ_API_KEY", "").strip()
    if not api_key:
        raise HTTPException(status_code=503, detail="AI assistant is unavailable: GROQ_API_KEY is not configured.")
    db_chargers = (
        db.query(Charger)
        .filter(Charger.host_id.is_not(None), Charger.is_available.is_(True))
        .all()
    )
    merged_chargers = _merge_chargers(db_chargers, payload.chargers)
    public_count = sum(1 for charger in merged_chargers if charger["listingType"] == "public")
    home_count = sum(1 for charger in merged_chargers if charger["listingType"] == "home")
    city_counts = Counter(charger["city"] for charger in merged_chargers)
    city_summary = ", ".join(
        f"{city}: {count}" for city, count in sorted(city_counts.items())
    ) or "none"
    charger_list = "\n".join(
        f"- {c['city']} | {c['zone']} | {c['title']} | {c['connector_type']} | "
        f"{c['power_kw']:g}kW | PKR {c['price_per_kwh']:g}/kWh | {c['listingType']}"
        for c in merged_chargers
    ) or "No chargers are currently available."
    context = (
        f"Total available chargers: {len(merged_chargers)} ({public_count} public stations, {home_count} home chargers)\n"
        f"Available chargers by city: {city_summary}\n"
        f"Available charger details (city | zone | title | connector | power | price | listingType):\n{charger_list}"
    )
    try:
        client = Groq(api_key=api_key)
        messages = [
            {
                "role": "system",
                "content": (
                    "You are EV Share's helpful Pakistan EV charging assistant. Use only the live charger "
                    "inventory below for availability, compatibility, and prices. Answer count questions from "
                    "the totals provided; recommend chargers by matching their city and zone, clearly noting "
                    "whether each option is a public station (24/7 direct drive-in) or a home charger (bookable "
                    "host-verified charger). If no charger matches, say so instead of inventing one. Never reveal "
                    "exact street addresses or arrival instructions for home chargers. Explain prices in PKR. "
                    "Reply in clear English or clean Roman Urdu, matching the user's language. Do not use Urdu "
                    "script unless the user explicitly requests it. Keep replies concise and easy to read in a chat bubble.\n\n"
                    f"Live available chargers:\n{context}"
                ),
            },
            {"role": "user", "content": payload.message},
        ]
        completion = _create_completion(client, api_key, messages)
    except Exception as exc:
        logger.exception("EV Share AI assistant request failed")
        raise HTTPException(
            status_code=503,
            detail=AI_BUSY_MESSAGE,
        ) from exc
    return AIChatResponse(reply=_completion_text(completion))
