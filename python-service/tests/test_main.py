from pathlib import Path

from fastapi.testclient import TestClient

from main import app

SAMPLES_FOLDER = Path(__file__).parents[2] / "samples"
client = TestClient(app)


def test_analyse_returns_headers_and_suggestions():
    response = client.post("/analyse", files={"file": ("a.csv", b"Prod Code,RRP\nA1,$5\n")})

    assert response.status_code == 200
    assert response.json()["headers"] == ["Prod Code", "RRP"]
    assert response.json()["suggested_mapping"]["price"] == "RRP"


def test_analyse_explains_unreadable_files():
    response = client.post("/analyse", files={"file": ("empty.csv", b"")})

    assert response.status_code == 422
    assert response.json()["detail"] == "That file is empty."


def test_sample_file_from_upload_to_clean():
    sample_bytes = (SAMPLES_FOLDER / "messy_supplier.csv").read_bytes()
    analysis = client.post("/analyse", files={"file": ("messy.csv", sample_bytes)}).json()
    response = client.post(
        "/clean",
        json={
            "headers": analysis["headers"],
            "rows": analysis["rows"],
            "mapping": analysis["suggested_mapping"],
            "first_row_number": analysis["first_row_number"],
        },
    )
    result = response.json()

    assert response.status_code == 200
    assert result["removed"] == {"empty": 1, "duplicates": 1}
    assert result["products"][0] == {
        "row_number": 4,
        "values": {
            "sku": "DR-1001",
            "name": "Cordless drill 18V",
            "price": "189.00",
            "stock": "24",
        },
        "original": {
            "sku": " DR-1001 ",
            "name": "Cordless  drill 18V",
            "price": "$189.00",
            "stock": "24",
        },
        "issues": {},
    }
    assert sum(bool(product["issues"]) for product in result["products"]) == 5


def test_required_fields_must_be_matched():
    response = client.post(
        "/clean",
        json={
            "headers": ["Code"],
            "rows": [["A1"]],
            "mapping": {"sku": "Code"},
            "first_row_number": 2,
        },
    )
    assert response.status_code == 422
