"""Pydantic v2 request/response schemas with validation."""
from __future__ import annotations
from datetime import date, time, datetime
from decimal import Decimal
from typing import Optional, List
from pydantic import BaseModel, EmailStr, field_validator, model_validator
from .models import UserRole, AppointmentStatus


# ── Auth ──────────────────────────────────────────────────────────────────────

def check_password_strength(v: str) -> str:
    """Registration passwords: 8+ characters with an uppercase letter, a digit and a symbol."""
    if len(v) < 8:
        raise ValueError("Password must be at least 8 characters")
    if not any(c.isupper() for c in v):
        raise ValueError("Password must contain at least one capital letter")
    if not any(c.isdigit() for c in v):
        raise ValueError("Password must contain at least one digit")
    if not any(not c.isalnum() and not c.isspace() for c in v):
        raise ValueError("Password must contain at least one special symbol (e.g. ! @ # $)")
    return v


class UserRegister(BaseModel):
    full_name: str
    email: EmailStr
    phone: str
    password: str

    @field_validator("full_name")
    @classmethod
    def name_length(cls, v: str) -> str:
        v = v.strip()
        if not 2 <= len(v) <= 100:
            raise ValueError("Name must be 2–100 characters")
        return v

    @field_validator("phone")
    @classmethod
    def phone_digits(cls, v: str) -> str:
        if not v.isdigit():
            raise ValueError("Phone must contain only digits")
        if not 10 <= len(v) <= 13:
            raise ValueError("Phone must be 10–13 digits")
        return v

    @field_validator("password")
    @classmethod
    def password_min(cls, v: str) -> str:
        return check_password_strength(v)


class DoctorRegister(BaseModel):
    full_name: str
    email: EmailStr
    phone: str
    password: str
    department_id: int
    specialization: Optional[str] = None
    experience_years: Optional[int] = None
    consultation_fee: Optional[Decimal] = None
    slot_minutes: int = 30
    # Weekly schedule; omitted → Mon–Fri 09:00–17:00
    availability: Optional[List["AvailabilityItem"]] = None

    @field_validator("full_name")
    @classmethod
    def name_length(cls, v: str) -> str:
        v = v.strip()
        if not 2 <= len(v) <= 100:
            raise ValueError("Name must be 2–100 characters")
        return v

    @field_validator("phone")
    @classmethod
    def phone_digits(cls, v: str) -> str:
        if not v.isdigit():
            raise ValueError("Phone must contain only digits")
        if not 10 <= len(v) <= 13:
            raise ValueError("Phone must be 10–13 digits")
        return v

    @field_validator("password")
    @classmethod
    def password_min(cls, v: str) -> str:
        return check_password_strength(v)


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    id: int
    full_name: str
    email: str
    phone: str
    role: UserRole
    created_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# ── Departments ───────────────────────────────────────────────────────────────

class DepartmentOut(BaseModel):
    id: int
    name: str
    description: Optional[str] = None

    model_config = {"from_attributes": True}


# ── Doctors ───────────────────────────────────────────────────────────────────

class DoctorOut(BaseModel):
    id: int
    specialization: str
    experience_years: int
    consultation_fee: Decimal
    slot_minutes: int
    user: UserOut
    department: DepartmentOut

    model_config = {"from_attributes": True}


class SlotOut(BaseModel):
    time: str          # "HH:MM"
    available: bool
    booked: bool


# ── Availability ──────────────────────────────────────────────────────────────

class AvailabilityItem(BaseModel):
    weekday: int       # 0=Monday … 6=Sunday
    start_time: time
    end_time: time

    @field_validator("weekday")
    @classmethod
    def weekday_range(cls, v: int) -> int:
        if not 0 <= v <= 6:
            raise ValueError("weekday must be 0–6")
        return v

    @model_validator(mode="after")
    def time_order(self) -> "AvailabilityItem":
        if self.start_time >= self.end_time:
            raise ValueError("start_time must be before end_time")
        return self


class AvailabilityOut(BaseModel):
    id: int
    weekday: int
    start_time: time
    end_time: time

    model_config = {"from_attributes": True}


class DoctorWithScheduleOut(DoctorOut):
    availabilities: List[AvailabilityOut] = []


# ── Appointments ──────────────────────────────────────────────────────────────

class AppointmentCreate(BaseModel):
    doctor_id: int
    appointment_date: date
    start_time: time
    reason: Optional[str] = None
    # Receptionist walk-in: either existing patient_id or new patient details
    patient_id: Optional[int] = None
    new_patient_name: Optional[str] = None
    new_patient_phone: Optional[str] = None
    new_patient_email: Optional[EmailStr] = None

    @field_validator("reason")
    @classmethod
    def reason_max(cls, v: Optional[str]) -> Optional[str]:
        if v and len(v) > 500:
            raise ValueError("Reason must be at most 500 characters")
        return v

    @field_validator("new_patient_name")
    @classmethod
    def name_check(cls, v: Optional[str]) -> Optional[str]:
        if v:
            v = v.strip()
            if not 2 <= len(v) <= 100:
                raise ValueError("Name must be 2–100 characters")
        return v


class AppointmentStatusUpdate(BaseModel):
    status: AppointmentStatus


class AppointmentReschedule(BaseModel):
    appointment_date: date
    start_time: time
    reason: Optional[str] = None


class AppointmentOut(BaseModel):
    id: int
    appointment_date: date
    start_time: time
    reason: Optional[str] = None
    status: AppointmentStatus
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    patient: UserOut
    doctor: DoctorOut

    model_config = {"from_attributes": True}


class PaginatedAppointments(BaseModel):
    items: List[AppointmentOut]
    total: int
    page: int
    page_size: int
    pages: int


# ── Patient health ────────────────────────────────────────────────────────────

BLOOD_GROUPS = {"A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"}

# field -> (min, max); values outside are rejected
HEALTH_RANGES = {
    "weight_kg": (1, 400),
    "height_cm": (30, 250),
    "systolic_bp": (50, 260),
    "diastolic_bp": (30, 180),
    "heart_rate": (25, 250),
    "blood_glucose": (20, 800),
    "spo2": (50, 100),
    "temperature_c": (30, 45),
    "heart_function": (0, 100),
}

HEALTH_FIELDS = [
    "date_of_birth", "gender", "blood_group", "weight_kg", "height_cm",
    "systolic_bp", "diastolic_bp", "heart_rate", "blood_glucose", "spo2",
    "temperature_c", "heart_function", "allergies", "current_medications",
    "medical_conditions", "emergency_contact_name", "emergency_contact_phone",
]


class PatientHealthUpdate(BaseModel):
    """Partial update: only fields present in the request body are changed."""
    date_of_birth: Optional[date] = None
    gender: Optional[str] = None
    blood_group: Optional[str] = None
    weight_kg: Optional[float] = None
    height_cm: Optional[float] = None
    systolic_bp: Optional[int] = None
    diastolic_bp: Optional[int] = None
    heart_rate: Optional[int] = None
    blood_glucose: Optional[int] = None
    spo2: Optional[int] = None
    temperature_c: Optional[float] = None
    heart_function: Optional[int] = None
    allergies: Optional[str] = None
    current_medications: Optional[str] = None
    medical_conditions: Optional[str] = None
    emergency_contact_name: Optional[str] = None
    emergency_contact_phone: Optional[str] = None

    @model_validator(mode="before")
    @classmethod
    def blank_to_none(cls, data):
        if isinstance(data, dict):
            return {k: (None if isinstance(v, str) and not v.strip() else v) for k, v in data.items()}
        return data

    @model_validator(mode="after")
    def check_values(self) -> "PatientHealthUpdate":
        for field, (lo, hi) in HEALTH_RANGES.items():
            v = getattr(self, field)
            if v is not None and not lo <= v <= hi:
                label = field.replace("_", " ")
                raise ValueError(f"{label} must be between {lo} and {hi}")
        if self.blood_group is not None:
            bg = self.blood_group.strip().upper()
            if bg not in BLOOD_GROUPS:
                raise ValueError("blood group must be one of " + ", ".join(sorted(BLOOD_GROUPS)))
            self.blood_group = bg
        if self.date_of_birth is not None and self.date_of_birth > date.today():
            raise ValueError("date of birth cannot be in the future")
        if (self.systolic_bp is not None and self.diastolic_bp is not None
                and self.diastolic_bp >= self.systolic_bp):
            raise ValueError("diastolic BP must be lower than systolic BP")
        if self.emergency_contact_phone is not None:
            p = self.emergency_contact_phone.strip()
            if not p.isdigit() or not 10 <= len(p) <= 13:
                raise ValueError("emergency contact phone must be 10–13 digits")
            self.emergency_contact_phone = p
        for f in ("allergies", "current_medications", "medical_conditions"):
            v = getattr(self, f)
            if v is not None and len(v) > 1000:
                raise ValueError(f"{f.replace('_', ' ')} must be at most 1000 characters")
        if self.gender is not None and len(self.gender) > 20:
            raise ValueError("gender must be at most 20 characters")
        if self.emergency_contact_name is not None and len(self.emergency_contact_name) > 100:
            raise ValueError("emergency contact name must be at most 100 characters")
        return self


class PatientHealthOut(BaseModel):
    patient_id: int
    patient_name: str
    patient_phone: str
    patient_email: str
    date_of_birth: Optional[date] = None
    gender: Optional[str] = None
    blood_group: Optional[str] = None
    weight_kg: Optional[float] = None
    height_cm: Optional[float] = None
    systolic_bp: Optional[int] = None
    diastolic_bp: Optional[int] = None
    heart_rate: Optional[int] = None
    blood_glucose: Optional[int] = None
    spo2: Optional[int] = None
    temperature_c: Optional[float] = None
    heart_function: Optional[int] = None
    allergies: Optional[str] = None
    current_medications: Optional[str] = None
    medical_conditions: Optional[str] = None
    emergency_contact_name: Optional[str] = None
    emergency_contact_phone: Optional[str] = None
    updated_at: Optional[datetime] = None
    updated_by_name: Optional[str] = None


DoctorRegister.model_rebuild()
