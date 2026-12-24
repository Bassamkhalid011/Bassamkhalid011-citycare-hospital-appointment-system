"""Doctor listing and time-slot computation."""
from datetime import date, datetime, timedelta
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload
from .. import models, schemas
from ..auth import get_current_user, require_role
from ..database import get_db

router = APIRouter()


def _doctor_query(db: Session):
    return db.query(models.Doctor).options(
        joinedload(models.Doctor.user),
        joinedload(models.Doctor.department),
        joinedload(models.Doctor.availabilities),
    )


@router.get("/me", response_model=schemas.DoctorWithScheduleOut)
def get_my_doctor_profile(
    current_user: models.User = Depends(require_role("doctor")),
    db: Session = Depends(get_db),
):
    """Return the authenticated doctor's own profile including department."""
    doctor = _doctor_query(db).filter(models.Doctor.user_id == current_user.id).first()
    if not doctor:
        raise HTTPException(404, "Doctor profile not found")
    return doctor


@router.get("", response_model=List[schemas.DoctorWithScheduleOut])
def list_doctors(
    department_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
):
    """List all doctors, optionally filtered by department."""
    q = _doctor_query(db)
    if department_id:
        q = q.filter(models.Doctor.department_id == department_id)
    return q.join(models.Doctor.user).order_by(models.User.full_name).all()


@router.get("/{doctor_id}", response_model=schemas.DoctorWithScheduleOut)
def get_doctor(doctor_id: int, db: Session = Depends(get_db)):
    doctor = _doctor_query(db).filter(models.Doctor.id == doctor_id).first()
    if not doctor:
        raise HTTPException(404, "Doctor not found")
    return doctor


@router.get("/{doctor_id}/slots", response_model=List[schemas.SlotOut])
def get_slots(
    doctor_id: int,
    date: date = Query(..., description="YYYY-MM-DD"),
    db: Session = Depends(get_db),
):
    """Return all slots for a doctor on a given date, marking each available/booked."""
    doctor = db.query(models.Doctor).filter(models.Doctor.id == doctor_id).first()
    if not doctor:
        raise HTTPException(404, "Doctor not found")

    if date < datetime.now().date():
        raise HTTPException(400, "Cannot query slots for a past date")

    # 0=Monday … 6=Sunday
    weekday = date.weekday()
    avail = db.query(models.DoctorAvailability).filter(
        models.DoctorAvailability.doctor_id == doctor_id,
        models.DoctorAvailability.weekday == weekday,
    ).first()

    if not avail:
        return []

    # Collect already-booked (non-cancelled) times
    booked_rows = db.query(models.Appointment.start_time).filter(
        models.Appointment.doctor_id == doctor_id,
        models.Appointment.appointment_date == date,
        models.Appointment.status.notin_(
            [models.AppointmentStatus.cancelled, models.AppointmentStatus.no_show]
        ),
    ).all()
    booked_times = {r.start_time for r in booked_rows}

    # Build slot list aligned to slot_minutes
    slots: list[schemas.SlotOut] = []
    slot_dur = timedelta(minutes=doctor.slot_minutes)
    current = datetime.combine(date, avail.start_time)
    end = datetime.combine(date, avail.end_time)
    now = datetime.now()

    while current + slot_dur <= end:
        t = current.time()
        is_past = (date == datetime.now().date() and current <= now)
        is_booked = t in booked_times
        slots.append(schemas.SlotOut(
            time=t.strftime("%H:%M"),
            available=not is_past and not is_booked,
            booked=is_booked,
        ))
        current += slot_dur

    return slots
