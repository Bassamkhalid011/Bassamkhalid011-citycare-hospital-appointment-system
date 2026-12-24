"""SQLAlchemy ORM models — one class per database table."""
import enum
from sqlalchemy import (
    Column, Integer, String, Text, Date, Time, DateTime, Numeric,
    ForeignKey, Enum, UniqueConstraint, CheckConstraint, Index, text,
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from .database import Base


class UserRole(str, enum.Enum):
    patient = "patient"
    doctor = "doctor"
    receptionist = "receptionist"


class AppointmentStatus(str, enum.Enum):
    pending = "pending"
    confirmed = "confirmed"
    checked_in = "checked_in"
    completed = "completed"
    cancelled = "cancelled"
    no_show = "no_show"


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(100), nullable=False)
    email = Column(String(255), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    phone = Column(String(20), nullable=False)
    role = Column(Enum(UserRole), nullable=False, default=UserRole.patient)
    created_at = Column(DateTime, server_default=func.now())

    # Relationships
    doctor_profile = relationship("Doctor", back_populates="user", uselist=False)
    appointments_as_patient = relationship(
        "Appointment", foreign_keys="Appointment.patient_id", back_populates="patient"
    )


class Department(Base):
    __tablename__ = "departments"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), unique=True, nullable=False)
    description = Column(Text, nullable=True)

    doctors = relationship("Doctor", back_populates="department")


class Doctor(Base):
    __tablename__ = "doctors"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), unique=True, nullable=False)
    department_id = Column(Integer, ForeignKey("departments.id"), nullable=False)
    specialization = Column(String(200), nullable=False)
    experience_years = Column(Integer, nullable=False, default=0)
    # fee stored as numeric; >= 0 enforced by check constraint
    consultation_fee = Column(Numeric(10, 2), nullable=False, default=0,
                               info={"check": "consultation_fee >= 0"})
    slot_minutes = Column(Integer, nullable=False, default=30)

    user = relationship("User", back_populates="doctor_profile")
    department = relationship("Department", back_populates="doctors")
    availabilities = relationship("DoctorAvailability", back_populates="doctor",
                                  cascade="all, delete-orphan",
                                  order_by="DoctorAvailability.weekday")
    appointments = relationship("Appointment", back_populates="doctor")

    __table_args__ = (
        CheckConstraint("consultation_fee >= 0", name="ck_fee_positive"),
    )


class DoctorAvailability(Base):
    __tablename__ = "doctor_availability"

    id = Column(Integer, primary_key=True, index=True)
    doctor_id = Column(Integer, ForeignKey("doctors.id", ondelete="CASCADE"), nullable=False)
    # 0=Monday … 6=Sunday (Python weekday convention)
    weekday = Column(Integer, nullable=False)
    start_time = Column(Time, nullable=False)
    end_time = Column(Time, nullable=False)

    doctor = relationship("Doctor", back_populates="availabilities")

    __table_args__ = (
        CheckConstraint("start_time < end_time", name="ck_avail_time_order"),
        UniqueConstraint("doctor_id", "weekday", name="uq_doctor_weekday"),
    )


class Appointment(Base):
    __tablename__ = "appointments"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    doctor_id = Column(Integer, ForeignKey("doctors.id"), nullable=False)
    appointment_date = Column(Date, nullable=False)
    start_time = Column(Time, nullable=False)
    reason = Column(Text, nullable=True)
    status = Column(Enum(AppointmentStatus), nullable=False, default=AppointmentStatus.pending)
    # tracks who created the booking (patient or receptionist)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=False)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())

    patient = relationship("User", foreign_keys=[patient_id], back_populates="appointments_as_patient")
    doctor = relationship("Doctor", back_populates="appointments")
    creator = relationship("User", foreign_keys=[created_by])

    # Prevents double-booking at the DB level; cancelled/no-show rows free the slot
    __table_args__ = (
        Index("uq_doctor_slot_active", "doctor_id", "appointment_date", "start_time",
              unique=True,
              postgresql_where=text("status NOT IN ('cancelled', 'no_show')")),
    )


class PatientHealth(Base):
    """One optional health record per patient; every health field may be empty."""
    __tablename__ = "patient_health"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("users.id"), unique=True, nullable=False)
    date_of_birth = Column(Date, nullable=True)
    gender = Column(String(20), nullable=True)
    blood_group = Column(String(3), nullable=True)
    weight_kg = Column(Numeric(5, 1), nullable=True)
    height_cm = Column(Numeric(5, 1), nullable=True)
    systolic_bp = Column(Integer, nullable=True)
    diastolic_bp = Column(Integer, nullable=True)
    heart_rate = Column(Integer, nullable=True)
    blood_glucose = Column(Integer, nullable=True)
    spo2 = Column(Integer, nullable=True)
    temperature_c = Column(Numeric(4, 1), nullable=True)
    heart_function = Column(Integer, nullable=True)
    allergies = Column(Text, nullable=True)
    current_medications = Column(Text, nullable=True)
    medical_conditions = Column(Text, nullable=True)
    emergency_contact_name = Column(String(100), nullable=True)
    emergency_contact_phone = Column(String(20), nullable=True)
    updated_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())

    patient = relationship("User", foreign_keys=[patient_id])
    editor = relationship("User", foreign_keys=[updated_by])
