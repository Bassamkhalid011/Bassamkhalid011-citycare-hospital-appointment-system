"""
Quick smoke tests for the CityCare Hospital API.
Run with:  pytest tests/ -v  (from the backend/ folder with PYTHONPATH set)

Each test hits the TestClient directly — no real PostgreSQL required when
DATABASE_URL is overridden to use SQLite in the fixture.
"""
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

# Override DB to in-memory SQLite for tests
import os
os.environ["DATABASE_URL"] = "sqlite:///./test.db"
os.environ["JWT_SECRET"] = "test-secret"

from app.database import Base, get_db
from app.main import app

# In-memory SQLite engine
engine = create_engine("sqlite:///./test.db", connect_args={"check_same_thread": False})
TestingSession = sessionmaker(bind=engine)
Base.metadata.create_all(bind=engine)


def override_get_db():
    db = TestingSession()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db
client = TestClient(app)


# ── Helpers ───────────────────────────────────────────────────────────────────

def register(email, name="Test User", phone="03001234567", password="Test1234!"):
    return client.post("/api/auth/register", json={
        "full_name": name, "email": email, "phone": phone, "password": password
    })


def login(email, password="Test1234!"):
    r = client.post("/api/auth/login", json={"email": email, "password": password})
    return r.json().get("access_token")


def auth(token):
    return {"Authorization": f"Bearer {token}"}


# ── Auth tests ────────────────────────────────────────────────────────────────

def test_register_patient():
    r = register("newpatient@test.com")
    assert r.status_code == 201
    assert r.json()["user"]["role"] == "patient"


def test_duplicate_email():
    register("dup@test.com")
    r = register("dup@test.com")
    assert r.status_code == 409


def test_login_success():
    register("logintest@test.com")
    r = client.post("/api/auth/login", json={"email": "logintest@test.com", "password": "Test1234!"})
    assert r.status_code == 200
    assert "access_token" in r.json()


def test_login_wrong_password():
    register("wrongpw@test.com")
    r = client.post("/api/auth/login", json={"email": "wrongpw@test.com", "password": "wrong"})
    assert r.status_code == 401


def test_me_requires_auth():
    r = client.get("/api/auth/me")
    assert r.status_code == 401


def test_me_authenticated():
    register("metest@test.com")
    token = login("metest@test.com")
    r = client.get("/api/auth/me", headers=auth(token))
    assert r.status_code == 200
    assert r.json()["email"] == "metest@test.com"


# ── Departments ───────────────────────────────────────────────────────────────

def test_departments_public():
    r = client.get("/api/departments")
    assert r.status_code == 200
    assert isinstance(r.json(), list)


# ── Validation tests ──────────────────────────────────────────────────────────

def test_invalid_phone_rejected():
    r = register("badphone@test.com", phone="abc")
    assert r.status_code == 422


def test_short_name_rejected():
    r = register("shortname@test.com", name="X")
    assert r.status_code == 422
