import base64
import json
import unittest

from pydantic import ValidationError

from backend.schemas import ChargerCreate, ChargerPublic


def charger_payload(photos):
    return {
        "title": "Verified home charger",
        "city": "Lahore",
        "area": "Gulberg",
        "zone": "Gulberg III",
        "connector_type": "Type 2",
        "power_kw": 11,
        "price_per_kwh": 65,
        "availability": "Daily",
        "latitude": 31.5148,
        "longitude": 74.3572,
        "exact_address": "Private street address",
        "arrival_instructions": "Use the side gate.",
        "photos": photos,
    }


class ChargerPhotoTests(unittest.TestCase):
    def test_create_requires_one_or_two_valid_compressed_photos(self):
        image = base64.b64encode(b"\xff\xd8\xffcompressed-photo").decode("ascii")
        data_url = f"data:image/jpeg;base64,{image}"

        payload = ChargerCreate(**charger_payload([data_url]))

        self.assertEqual(payload.photos, [data_url])
        with self.assertRaises(ValidationError):
            ChargerCreate(**charger_payload([]))
        with self.assertRaises(ValidationError):
            ChargerCreate(**charger_payload(["data:image/jpeg;base64,not-an-image"]))

    def test_public_charger_decodes_stored_photo_json(self):
        photo = "data:image/jpeg;base64,/9j/"
        charger = ChargerPublic.model_validate({
            "id": 7,
            "title": "Verified home charger",
            "city": "Lahore",
            "area": "Gulberg",
            "zone": "Gulberg III",
            "connector_type": "Type 2",
            "power_kw": 11,
            "price_per_kwh": 65,
            "availability": "Daily",
            "rating": 4.8,
            "reviews": 0,
            "latitude": 31.514,
            "longitude": 74.357,
            "is_available": True,
            "photos": json.dumps([photo]),
        })

        self.assertEqual(charger.photos, [photo])


if __name__ == "__main__":
    unittest.main()
