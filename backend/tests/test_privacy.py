import unittest
from datetime import datetime
from types import SimpleNamespace

from backend.routers.bookings import _serialize
from backend.schemas import ChargerPublic


class PrivacyBoundaryTests(unittest.TestCase):
    def setUp(self):
        self.charger = SimpleNamespace(
            id=3,
            title="Test home charger",
            city="Lahore",
            area="Gulberg III",
            photos='["data:image/jpeg;base64,/9j/"]',
            exact_address="Private street address",
            arrival_instructions="Private gate instructions",
        )
        self.booking = SimpleNamespace(
            id=8,
            customer=SimpleNamespace(name="EV Driver"),
            charger_id=3,
            charger=self.charger,
            booking_date="2026-12-20",
            time_slot="9:00 AM – 11:00 AM",
            vehicle="EV",
            estimated_kwh=20,
            estimated_cost=1160,
            status="Pending",
            created_at=datetime(2026, 12, 1),
        )

    def test_booking_private_details_are_hidden_until_accepted(self):
        pending = _serialize(self.booking, reveal_private=True)
        self.assertEqual(pending["customer_name"], "EV Driver")
        self.assertEqual(pending["charger_photos"], ["data:image/jpeg;base64,/9j/"])
        self.assertIsNone(pending["exact_address"])
        self.assertIsNone(pending["arrival_instructions"])

        self.booking.status = "Accepted"
        accepted = _serialize(self.booking, reveal_private=True)
        self.assertEqual(accepted["exact_address"], "Private street address")
        self.assertEqual(accepted["arrival_instructions"], "Private gate instructions")

    def test_public_charger_schema_excludes_private_fields(self):
        public = ChargerPublic.model_fields
        self.assertNotIn("exact_address", public)
        self.assertNotIn("arrival_instructions", public)


if __name__ == "__main__":
    unittest.main()
