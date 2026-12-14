import hashlib
import os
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
_MODEL_CACHE: dict[str, str] = {}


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

    cached_model = _MODEL_CACHE.get(cache_key)
    if cached_model:
        try:
            return client.chat.completions.create(
                model=cached_model,
                messages=messages,
                temperature=0.3,
                max_tokens=500,
            )
        except NotFoundError as exc:
            last_not_found = exc
            attempted.add(cached_model)
            _MODEL_CACHE.pop(cache_key, None)

    for model in _available_chat_models(client):
        if model in attempted:
            continue
        try:
            completion = client.chat.completions.create(
                model=model,
                messages=messages,
                temperature=0.3,
                max_tokens=500,
            )
        except NotFoundError as exc:
            last_not_found = exc
            continue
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


@router.post("/chat", response_model=AIChatResponse)
def chat(payload: AIChatRequest, db: Session = Depends(get_db)):
    api_key = os.getenv("GROQ_API_KEY", "").strip()
    if not api_key:
        raise HTTPException(status_code=503, detail="AI assistant is unavailable: GROQ_API_KEY is not configured.")
    chargers = (
        db.query(Charger)
        .filter(Charger.host_id.is_not(None), Charger.is_available.is_(True))
        .all()
    )
    city_counts = Counter(charger.city for charger in chargers)
    city_summary = ", ".join(
        f"{city}: {count}" for city, count in sorted(city_counts.items())
    ) or "none"
    charger_list = "\n".join(
        f"- {c.title}, {c.zone}, {c.city}; {c.connector_type}, {c.power_kw:g} kW, "
        f"PKR {c.price_per_kwh:g}/kWh, rating {c.rating:.1f}, {c.availability}"
        for c in chargers
    ) or "No chargers are currently available."
    context = (
        f"Total available chargers: {len(chargers)}\n"
        f"Available chargers by city: {city_summary}\n"
        f"Available charger details:\n{charger_list}"
    )
    try:
        client = Groq(api_key=api_key)
        messages = [
            {
                "role": "system",
                "content": (
                    "You are EV Share's helpful Pakistan EV charging assistant. Use only the live charger "
                    "inventory below for availability, compatibility, and prices. Answer count questions from "
                    "the totals provided; recommend chargers by matching their city and zone. If no charger "
                    "matches, say so instead of inventing one. Never reveal exact street addresses or arrival "
                    "instructions. Explain prices in PKR. Reply in clear English or clean Roman Urdu, "
                    "matching the user's language. Do not use Urdu script unless the user explicitly requests "
                    "it. Keep replies concise and easy to read in a chat bubble.\n\n"
                    f"Live available chargers:\n{context}"
                ),
            },
            {"role": "user", "content": payload.message},
        ]
        completion = _create_completion(client, api_key, messages)
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"AI assistant request failed: {exc}",
        ) from exc
    return AIChatResponse(reply=_completion_text(completion))
