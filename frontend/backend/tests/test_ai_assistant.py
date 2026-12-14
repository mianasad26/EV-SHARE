import hashlib
import os
import unittest
from types import SimpleNamespace
from unittest.mock import patch

import httpx
from fastapi import HTTPException
from groq import NotFoundError

from backend.routers import ai_assistant
from backend.routers.ai_assistant import (
    AI_BUSY_MESSAGE,
    EMPTY_RESPONSE_FALLBACK,
    FALLBACK_MODEL,
    PRIMARY_MODEL,
    _available_chat_models,
    chat,
)
from backend.schemas import AIChatRequest


class FakeDatabase:
    def __init__(self, chargers):
        self.chargers = chargers

    def query(self, _model):
        return self

    def filter(self, *_conditions):
        return self

    def all(self):
        return self.chargers


def charger(title, city, zone):
    return SimpleNamespace(
        title=title,
        city=city,
        zone=zone,
        connector_type="Type 2",
        power_kw=11,
        price_per_kwh=65,
        rating=4.8,
        availability="Daily",
        is_available=True,
    )


class ProviderServiceError(Exception):
    def __init__(self, status_code):
        super().__init__(f"provider error {status_code}")
        self.status_code = status_code


class AIAssistantTests(unittest.TestCase):
    def setUp(self):
        ai_assistant._MODEL_CACHE.clear()

    @patch("backend.routers.ai_assistant.Groq")
    def test_prefers_direct_models_and_excludes_reasoning_and_audio_models(self, groq_client):
        client = groq_client.return_value
        client.models.list.return_value = SimpleNamespace(data=[
            SimpleNamespace(id="custom/fast-chat"),
            SimpleNamespace(id="deepseek-r1-distill-llama-70b"),
            SimpleNamespace(id="qwen/qwq-32b"),
            SimpleNamespace(id="custom/reasoning-only"),
            SimpleNamespace(id="openai/o3-mini"),
            SimpleNamespace(id="voice-tts"),
            SimpleNamespace(id="meta-llama/llama-guard-4-12b"),
            SimpleNamespace(id="orpheus-voice"),
            SimpleNamespace(id=FALLBACK_MODEL),
            SimpleNamespace(id="meta-llama/llama-4-scout-17b-16e-instruct"),
            SimpleNamespace(id=PRIMARY_MODEL),
        ])

        models = _available_chat_models(client)

        self.assertEqual(
            models,
            [
                PRIMARY_MODEL,
                "meta-llama/llama-4-scout-17b-16e-instruct",
                FALLBACK_MODEL,
                "custom/fast-chat",
            ],
        )

    @patch.dict(os.environ, {"GROQ_API_KEY": "test-key"})
    @patch("backend.routers.ai_assistant.Groq")
    def test_discovers_retries_and_caches_a_available_model(self, groq_client):
        response = httpx.Response(
            404,
            request=httpx.Request("POST", "https://api.groq.com"),
        )
        missing_model = NotFoundError("model not found", response=response, body={})
        completion = SimpleNamespace(
            choices=[SimpleNamespace(message=SimpleNamespace(content="There are two chargers in Lahore."))]
        )
        client = groq_client.return_value
        client.models.list.return_value = SimpleNamespace(data=[
            SimpleNamespace(id="voice-tts"),
            SimpleNamespace(id="meta-llama/llama-guard-4-12b"),
            SimpleNamespace(id=PRIMARY_MODEL),
            SimpleNamespace(id=FALLBACK_MODEL),
        ])
        client.chat.completions.create.side_effect = [missing_model, completion, completion]
        db = FakeDatabase([
            charger("Gulberg Home Plug", "Lahore", "Gulberg III"),
            charger("DHA Home Plug", "Lahore", "DHA Phase 5"),
        ])

        result = chat(AIChatRequest(message="How many chargers are available in Lahore?"), db)
        cached_result = chat(AIChatRequest(message="Recommend one in Lahore."), db)

        self.assertEqual(result.reply, "There are two chargers in Lahore.")
        self.assertEqual(cached_result.reply, result.reply)
        self.assertEqual(groq_client.call_count, 2)
        calls = client.chat.completions.create.call_args_list
        self.assertEqual(
            [call.kwargs["model"] for call in calls],
            [PRIMARY_MODEL, FALLBACK_MODEL, FALLBACK_MODEL],
        )
        client.models.list.assert_called_once_with()
        prompt = calls[0].kwargs["messages"][0]["content"]
        self.assertIn("Total available chargers: 2", prompt)
        self.assertIn("Available chargers by city: Lahore: 2", prompt)
        self.assertIn("Gulberg III, Lahore", prompt)
        self.assertIn("clean Roman Urdu", prompt)

    @patch.dict(os.environ, {"GROQ_API_KEY": "test-key"})
    @patch("backend.routers.ai_assistant.Groq")
    def test_uses_provider_fallback_text_or_safe_empty_response(self, groq_client):
        client = groq_client.return_value
        client.models.list.return_value = SimpleNamespace(data=[SimpleNamespace(id=PRIMARY_MODEL)])
        client.chat.completions.create.side_effect = [
            SimpleNamespace(choices=[
                SimpleNamespace(message=SimpleNamespace(content="", fallback_text="Provider fallback text"))
            ]),
            SimpleNamespace(choices=[
                SimpleNamespace(message=SimpleNamespace(content="", fallback_text=None))
            ]),
        ]
        db = FakeDatabase([])

        result = chat(AIChatRequest(message="Hello"), db)
        empty_result = chat(AIChatRequest(message="Hello again"), db)

        self.assertEqual(result.reply, "Provider fallback text")
        self.assertEqual(empty_result.reply, EMPTY_RESPONSE_FALLBACK)

    @patch.dict(os.environ, {"GROQ_API_KEY": "test-key"})
    @patch("backend.routers.ai_assistant.Groq")
    def test_all_not_found_models_return_a_friendly_error(self, groq_client):
        response = httpx.Response(
            404,
            request=httpx.Request("POST", "https://api.groq.com"),
        )
        client = groq_client.return_value
        client.models.list.return_value = SimpleNamespace(data=[
            SimpleNamespace(id=PRIMARY_MODEL),
            SimpleNamespace(id=FALLBACK_MODEL),
        ])
        client.chat.completions.create.side_effect = [
            NotFoundError("first model missing", response=response, body={"error": "first model missing"}),
            NotFoundError("exact last Groq error", response=response, body={"error": "exact last Groq error"}),
        ]

        with self.assertRaises(HTTPException) as raised:
            chat(AIChatRequest(message="Find a charger."), FakeDatabase([]))

        self.assertEqual(raised.exception.status_code, 503)
        self.assertEqual(raised.exception.detail, AI_BUSY_MESSAGE)
        self.assertEqual(
            [call.kwargs["model"] for call in client.chat.completions.create.call_args_list],
            [PRIMARY_MODEL, FALLBACK_MODEL],
        )

    @patch.dict(os.environ, {"GROQ_API_KEY": "test-key"})
    @patch("backend.routers.ai_assistant.time.sleep")
    @patch("backend.routers.ai_assistant.Groq")
    def test_fallback_model_service_error_retries_primary_after_delay(self, groq_client, sleep):
        api_key = "test-key"
        ai_assistant._MODEL_CACHE[hashlib.sha256(api_key.encode("utf-8")).hexdigest()] = FALLBACK_MODEL
        client = groq_client.return_value
        completion = SimpleNamespace(
            choices=[SimpleNamespace(message=SimpleNamespace(content="Try the nearby host charger."))]
        )
        client.chat.completions.create.side_effect = [ProviderServiceError(503), completion]

        result = chat(AIChatRequest(message="Find a charger."), FakeDatabase([]))

        self.assertEqual(result.reply, "Try the nearby host charger.")
        self.assertEqual(
            [call.kwargs["model"] for call in client.chat.completions.create.call_args_list],
            [FALLBACK_MODEL, PRIMARY_MODEL],
        )
        sleep.assert_called_once_with(0.6)

    @patch.dict(os.environ, {"GROQ_API_KEY": "test-key"})
    @patch("backend.routers.ai_assistant.time.sleep")
    @patch("backend.routers.ai_assistant.Groq")
    def test_both_service_errors_return_only_friendly_message(self, groq_client, sleep):
        api_key = "test-key"
        ai_assistant._MODEL_CACHE[hashlib.sha256(api_key.encode("utf-8")).hexdigest()] = FALLBACK_MODEL
        client = groq_client.return_value
        client.chat.completions.create.side_effect = [
            ProviderServiceError(500),
            ProviderServiceError(503),
        ]

        with self.assertRaises(HTTPException) as raised:
            chat(AIChatRequest(message="Find a charger."), FakeDatabase([]))

        self.assertEqual(raised.exception.status_code, 503)
        self.assertEqual(raised.exception.detail, AI_BUSY_MESSAGE)
        self.assertNotIn("provider error", raised.exception.detail)
        sleep.assert_called_once_with(0.6)

    @patch.dict(os.environ, {}, clear=True)
    def test_missing_groq_key_returns_clear_service_error(self):
        with self.assertRaises(HTTPException) as raised:
            chat(AIChatRequest(message="How many chargers are available?"), FakeDatabase([]))

        self.assertEqual(raised.exception.status_code, 503)
        self.assertIn("GROQ_API_KEY", raised.exception.detail)


if __name__ == "__main__":
    unittest.main()
