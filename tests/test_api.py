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
# Start every run from an empty database so fixed test emails don't clash
if os.path.exists("test.db"):
    os.remove("test.db")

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


@pytest.mark.parametrize("password", [
    "Ab1!xyz",      # 7 characters
    "abcdefg1!",    # no capital letter
    "Abcdefgh!",    # no digit
    "Abcdefg12",    # no special symbol
])
def test_weak_password_rejected(password):
    r = register(f"weak_{password[:3]}@test.com", password=password)
    assert r.status_code == 422


@pytest.mark.parametrize("email", ["not-an-email", "a@b", "user@@test.com", "user test@test.com"])
def test_bad_email_rejected(email):
    assert register(email).status_code == 422


# ── Patient health ────────────────────────────────────────────────────────────

import uuid
from datetime import date, timedelta
from app import models


def _uid():
    return uuid.uuid4().hex[:8]


def _department_id():
    db = TestingSession()
    try:
        dept = db.query(models.Department).filter_by(name="Health Test Dept").first()
        if not dept:
            dept = models.Department(name="Health Test Dept")
            db.add(dept)
            db.commit()
            db.refresh(dept)
        return dept.id
    finally:
        db.close()


def _new_patient():
    email = f"hp_{_uid()}@test.com"
    r = register(email)
    return r.json()["user"]["id"], r.json()["access_token"]


def _new_doctor():
    all_week = [{"weekday": d, "start_time": "09:00", "end_time": "17:00"} for d in range(7)]
    r = client.post("/api/auth/register/doctor", json={
        "full_name": "Dr Health Test", "email": f"hd_{_uid()}@test.com", "phone": "03001234567",
        "password": "Test1234!", "department_id": _department_id(), "availability": all_week,
    })
    assert r.status_code == 201, r.text
    token = r.json()["access_token"]
    doctor_id = client.get("/api/doctors/me", headers=auth(token)).json()["id"]
    return doctor_id, token


def _new_receptionist():
    r = client.post("/api/auth/register/receptionist", json={
        "full_name": "Front Desk", "email": f"hr_{_uid()}@test.com",
        "phone": "03001234567", "password": "Test1234!",
    })
    return r.json()["access_token"]


def _book(patient_token, doctor_id):
    r = client.post("/api/appointments", headers=auth(patient_token), json={
        "doctor_id": doctor_id,
        "appointment_date": (date.today() + timedelta(days=1)).isoformat(),
        "start_time": "09:00",
    })
    assert r.status_code == 201, r.text


def test_health_empty_record_returns_nulls():
    _, token = _new_patient()
    r = client.get("/api/patients/me/health", headers=auth(token))
    assert r.status_code == 200
    body = r.json()
    assert body["weight_kg"] is None and body["systolic_bp"] is None
    assert body["patient_email"].startswith("hp_")


def test_patient_edits_own_health():
    _, token = _new_patient()
    r = client.put("/api/patients/me/health", headers=auth(token),
                   json={"weight_kg": 70.5, "systolic_bp": 120, "diastolic_bp": 80})
    assert r.status_code == 200, r.text
    # Partial update keeps earlier values
    r = client.put("/api/patients/me/health", headers=auth(token), json={"heart_rate": 75})
    body = r.json()
    assert body["weight_kg"] == 70.5 and body["systolic_bp"] == 120 and body["heart_rate"] == 75
    assert body["updated_by_name"] == "Test User"


def test_receptionist_edits_any_patient():
    pid, ptoken = _new_patient()
    rtoken = _new_receptionist()
    r = client.put(f"/api/patients/{pid}/health", headers=auth(rtoken), json={"blood_group": "ab+"})
    assert r.status_code == 200, r.text
    assert r.json()["blood_group"] == "AB+"
    assert r.json()["updated_by_name"] == "Front Desk"
    assert client.get("/api/patients/me/health", headers=auth(ptoken)).json()["blood_group"] == "AB+"


def test_doctor_reads_own_patient_but_cannot_edit():
    pid, ptoken = _new_patient()
    client.put("/api/patients/me/health", headers=auth(ptoken), json={"heart_rate": 66})
    doctor_id, dtoken = _new_doctor()
    _book(ptoken, doctor_id)
    r = client.get(f"/api/patients/{pid}/health", headers=auth(dtoken))
    assert r.status_code == 200 and r.json()["heart_rate"] == 66
    r = client.put(f"/api/patients/{pid}/health", headers=auth(dtoken), json={"heart_rate": 90})
    assert r.status_code == 403


def test_doctor_cannot_view_unrelated_patient():
    pid, _ = _new_patient()
    _, dtoken = _new_doctor()
    assert client.get(f"/api/patients/{pid}/health", headers=auth(dtoken)).status_code == 403


def test_health_unknown_patient_404():
    rtoken = _new_receptionist()
    assert client.get("/api/patients/999999/health", headers=auth(rtoken)).status_code == 404


def test_patient_cannot_edit_others():
    other_id, _ = _new_patient()
    _, token = _new_patient()
    assert client.put(f"/api/patients/{other_id}/health", headers=auth(token),
                      json={"heart_rate": 70}).status_code == 403


@pytest.mark.parametrize("payload", [
    {"weight_kg": 0},
    {"height_cm": 300},
    {"heart_rate": 300},
    {"spo2": 101},
    {"temperature_c": 50},
    {"heart_function": 120},
    {"blood_glucose": 5},
    {"blood_group": "C+"},
    {"systolic_bp": 100, "diastolic_bp": 110},
    {"date_of_birth": (date.today() + timedelta(days=2)).isoformat()},
])
def test_invalid_health_values_rejected(payload):
    _, token = _new_patient()
    r = client.put("/api/patients/me/health", headers=auth(token), json=payload)
    assert r.status_code == 422


def test_diastolic_checked_against_saved_systolic():
    _, token = _new_patient()
    client.put("/api/patients/me/health", headers=auth(token), json={"systolic_bp": 110})
    r = client.put("/api/patients/me/health", headers=auth(token), json={"diastolic_bp": 115})
    assert r.status_code == 422
