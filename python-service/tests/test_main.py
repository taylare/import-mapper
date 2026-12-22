from fastapi.testclient import TestClient

from main import app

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
