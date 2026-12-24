"""Doctor availability — weekly schedule per doctor.

Doctors edit their own schedule; receptionists can edit any doctor's;
anyone can read a doctor's schedule (patients need it to pick a date).
"""
from datetime import time
from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from .. import models, schemas
from ..database import get_db
from ..auth import require_role

router = APIRouter()

DEFAULT_SCHEDULE = [
    schemas.AvailabilityItem(weekday=wd, start_time=time(9, 0), end_time=time(17, 0))
    for wd in range(5)
]


def replace_schedule(db: Session, doctor: models.Doctor, items: List[schemas.AvailabilityItem]) -> None:
    """Replace a doctor's weekly schedule (caller commits)."""
    weekdays = [item.weekday for item in items]
    if len(weekdays) != len(set(weekdays)):
        raise HTTPException(400, "Duplicate weekdays in the submitted schedule")

    db.query(models.DoctorAvailability).filter(
        models.DoctorAvailability.doctor_id == doctor.id
    ).delete()
    db.add_all([
        models.DoctorAvailability(
            doctor_id=doctor.id,
            weekday=item.weekday,
            start_time=item.start_time,
            end_time=item.end_time,
        )
        for item in items
    ])


def _schedule_of(db: Session, doctor_id: int):
    return db.query(models.DoctorAvailability).filter(
        models.DoctorAvailability.doctor_id == doctor_id
    ).order_by(models.DoctorAvailability.weekday).all()


def _own_doctor(db: Session, user: models.User) -> models.Doctor:
    doctor = db.query(models.Doctor).filter(models.Doctor.user_id == user.id).first()
    if not doctor:
        raise HTTPException(404, "Doctor profile not found")
    return doctor


def _doctor_by_id(db: Session, doctor_id: int) -> models.Doctor:
    doctor = db.query(models.Doctor).filter(models.Doctor.id == doctor_id).first()
    if not doctor:
        raise HTTPException(404, "Doctor not found")
    return doctor


@router.get("/me", response_model=List[schemas.AvailabilityOut])
def get_my_availability(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_role("doctor")),
):
    """Return the authenticated doctor's weekly availability."""
    return _schedule_of(db, _own_doctor(db, current_user).id)


@router.put("/me", response_model=List[schemas.AvailabilityOut])
def set_my_availability(
    body: List[schemas.AvailabilityItem],
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_role("doctor")),
):
    """Replace the authenticated doctor's entire weekly schedule."""
    doctor = _own_doctor(db, current_user)
    replace_schedule(db, doctor, body)
    db.commit()
    return _schedule_of(db, doctor.id)


@router.get("/doctor/{doctor_id}", response_model=List[schemas.AvailabilityOut])
def get_doctor_availability(doctor_id: int, db: Session = Depends(get_db)):
    """Public: a doctor's weekly schedule."""
    return _schedule_of(db, _doctor_by_id(db, doctor_id).id)


@router.put("/doctor/{doctor_id}", response_model=List[schemas.AvailabilityOut])
def set_doctor_availability(
    doctor_id: int,
    body: List[schemas.AvailabilityItem],
    db: Session = Depends(get_db),
    _: models.User = Depends(require_role("receptionist")),
):
    """Receptionist: replace any doctor's weekly schedule."""
    doctor = _doctor_by_id(db, doctor_id)
    replace_schedule(db, doctor, body)
    db.commit()
    return _schedule_of(db, doctor.id)
