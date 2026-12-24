"""Appointment CRUD with role-based filtering and business-rule enforcement."""
from datetime import date, time, datetime, timedelta
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload
from .. import models, schemas
from ..database import get_db
from ..auth import get_current_user, hash_password

router = APIRouter()

# ── Allowed status transitions ────────────────────────────────────────────────
# Maps (current_status, new_status) -> list of roles that may perform it
TRANSITIONS: dict[tuple, list] = {
    ("pending", "confirmed"): ["doctor"],
    ("pending", "cancelled"): ["patient", "doctor", "receptionist"],
    ("confirmed", "checked_in"): ["receptionist"],
    ("confirmed", "cancelled"): ["patient", "doctor", "receptionist"],
    ("confirmed", "no_show"): ["doctor", "receptionist"],
    ("checked_in", "completed"): ["doctor"],
}
FINAL_STATUSES = {"completed", "cancelled", "no_show"}


# ── Helper: validate booking constraints ─────────────────────────────────────

def _validate_slot(
    patient_id: int,
    doctor_id: int,
    appt_date: date,
    start: time,
    db: Session,
    exclude_id: int = None,
) -> models.Doctor:
    today = datetime.now().date()
    now_time = datetime.now().time()

    if appt_date < today:
        raise HTTPException(400, "Cannot book an appointment in the past")
    if appt_date == today and start <= now_time:
        raise HTTPException(400, "Cannot book a time that has already passed today")

    doctor = db.query(models.Doctor).filter(models.Doctor.id == doctor_id).first()
    if not doctor:
        raise HTTPException(404, "Doctor not found")

    # Check weekly availability
    weekday = appt_date.weekday()
    avail = db.query(models.DoctorAvailability).filter(
        models.DoctorAvailability.doctor_id == doctor_id,
        models.DoctorAvailability.weekday == weekday,
    ).first()
    if not avail:
        raise HTTPException(400, "Doctor is not available on this day of the week")

    # Slot alignment check
    avail_start_mins = avail.start_time.hour * 60 + avail.start_time.minute
    slot_start_mins = start.hour * 60 + start.minute
    if (slot_start_mins - avail_start_mins) % doctor.slot_minutes != 0:
        raise HTTPException(400, "Time slot does not align with the doctor's schedule grid")

    # Slot within window
    slot_end = (datetime.combine(appt_date, start) + timedelta(minutes=doctor.slot_minutes)).time()
    if start < avail.start_time or slot_end > avail.end_time:
        raise HTTPException(400, "Time slot is outside the doctor's availability hours")

    # Doctor double-booking check (409 to match unique constraint)
    q = db.query(models.Appointment).filter(
        models.Appointment.doctor_id == doctor_id,
        models.Appointment.appointment_date == appt_date,
        models.Appointment.start_time == start,
        models.Appointment.status.notin_(
            [models.AppointmentStatus.cancelled, models.AppointmentStatus.no_show]
        ),
    )
    if exclude_id:
        q = q.filter(models.Appointment.id != exclude_id)
    if q.first():
        raise HTTPException(409, "This time slot is already booked for the doctor")

    # Patient same-time conflict
    q2 = db.query(models.Appointment).filter(
        models.Appointment.patient_id == patient_id,
        models.Appointment.appointment_date == appt_date,
        models.Appointment.start_time == start,
        models.Appointment.status.notin_(
            [models.AppointmentStatus.cancelled, models.AppointmentStatus.no_show]
        ),
    )
    if exclude_id:
        q2 = q2.filter(models.Appointment.id != exclude_id)
    if q2.first():
        raise HTTPException(400, "This patient already has an appointment at that time")

    # Max 3 active appointments per patient
    active_q = db.query(models.Appointment).filter(
        models.Appointment.patient_id == patient_id,
        models.Appointment.status.in_(
            [models.AppointmentStatus.pending, models.AppointmentStatus.confirmed]
        ),
    )
    if exclude_id:
        active_q = active_q.filter(models.Appointment.id != exclude_id)
    if active_q.count() >= 3:
        raise HTTPException(400, "Patient already has 3 active appointments (pending/confirmed)")

    return doctor


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.get("", response_model=schemas.PaginatedAppointments)
def list_appointments(
    # Filters
    appt_date: Optional[date] = Query(None, alias="date"),
    doctor_id: Optional[int] = None,
    department_id: Optional[int] = None,
    appt_status: Optional[str] = Query(None, alias="status"),
    q: Optional[str] = None,          # patient name/phone search (receptionist)
    # Pagination
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """Return appointments filtered by role; supports date/doctor/status/name filters."""
    base = db.query(models.Appointment).options(
        joinedload(models.Appointment.patient),
        joinedload(models.Appointment.doctor).joinedload(models.Doctor.user),
        joinedload(models.Appointment.doctor).joinedload(models.Doctor.department),
    )

    role = current_user.role.value

    # Role-based scope
    if role == "patient":
        base = base.filter(models.Appointment.patient_id == current_user.id)
    elif role == "doctor":
        doc = db.query(models.Doctor).filter(
            models.Doctor.user_id == current_user.id
        ).first()
        if not doc:
            return schemas.PaginatedAppointments(items=[], total=0, page=page, page_size=page_size, pages=0)
        base = base.filter(models.Appointment.doctor_id == doc.id)
    # receptionist sees all

    # Optional filters
    if appt_date:
        base = base.filter(models.Appointment.appointment_date == appt_date)
    if doctor_id:
        base = base.filter(models.Appointment.doctor_id == doctor_id)
    if department_id:
        base = base.join(models.Doctor).filter(
            models.Doctor.department_id == department_id
        )
    if appt_status:
        try:
            s = models.AppointmentStatus(appt_status)
        except ValueError:
            raise HTTPException(400, f"Invalid status '{appt_status}'")
        base = base.filter(models.Appointment.status == s)
    if q and role == "receptionist":
        base = base.join(models.User, models.Appointment.patient_id == models.User.id).filter(
            models.User.full_name.ilike(f"%{q}%") | models.User.phone.ilike(f"%{q}%")
        )

    total = base.count()
    items = (
        base.order_by(
            models.Appointment.appointment_date.desc(),
            models.Appointment.start_time.desc(),
        )
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )
    pages = (total + page_size - 1) // page_size if total else 0
    return schemas.PaginatedAppointments(
        items=items, total=total, page=page, page_size=page_size, pages=pages
    )


@router.post("", response_model=schemas.AppointmentOut, status_code=201)
def create_appointment(
    body: schemas.AppointmentCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """Patients book for themselves; receptionists may specify/create a patient."""
    role = current_user.role.value

    if role not in ("patient", "receptionist"):
        raise HTTPException(403, "Only patients and receptionists can create appointments")

    if role == "patient":
        patient_id = current_user.id
    else:
        # Receptionist: resolve or create the patient
        if body.patient_id:
            patient = db.query(models.User).filter(
                models.User.id == body.patient_id,
                models.User.role == models.UserRole.patient,
            ).first()
            if not patient:
                raise HTTPException(404, "Patient not found")
            patient_id = patient.id
        elif body.new_patient_name and body.new_patient_phone:
            # Create a minimal walk-in patient record
            email = body.new_patient_email or f"{body.new_patient_phone}@walkin.citycare.com"
            existing = db.query(models.User).filter(models.User.email == email).first()
            if existing:
                patient_id = existing.id
            else:
                walk_in = models.User(
                    full_name=body.new_patient_name,
                    email=email,
                    phone=body.new_patient_phone,
                    password_hash=hash_password("walkin@123"),  # placeholder
                    role=models.UserRole.patient,
                )
                db.add(walk_in)
                db.flush()
                patient_id = walk_in.id
        else:
            raise HTTPException(400, "Provide patient_id or new_patient_name + new_patient_phone")

    _validate_slot(patient_id, body.doctor_id, body.appointment_date, body.start_time, db)

    appt = models.Appointment(
        patient_id=patient_id,
        doctor_id=body.doctor_id,
        appointment_date=body.appointment_date,
        start_time=body.start_time,
        reason=body.reason,
        status=models.AppointmentStatus.pending,
        created_by=current_user.id,
    )
    db.add(appt)
    try:
        db.commit()
    except Exception:
        db.rollback()
        raise HTTPException(409, "Slot was just taken — please choose another time")

    db.refresh(appt)
    # Eagerly load relationships for the response
    return db.query(models.Appointment).options(
        joinedload(models.Appointment.patient),
        joinedload(models.Appointment.doctor).joinedload(models.Doctor.user),
        joinedload(models.Appointment.doctor).joinedload(models.Doctor.department),
    ).filter(models.Appointment.id == appt.id).first()


@router.patch("/{appt_id}/status", response_model=schemas.AppointmentOut)
def update_status(
    appt_id: int,
    body: schemas.AppointmentStatusUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """Change appointment status following the allowed transition matrix."""
    appt = db.query(models.Appointment).filter(models.Appointment.id == appt_id).first()
    if not appt:
        raise HTTPException(404, "Appointment not found")

    role = current_user.role.value
    curr = appt.status.value
    new = body.status.value

    if curr in FINAL_STATUSES:
        raise HTTPException(400, f"Cannot change a {curr} appointment")

    key = (curr, new)
    if key not in TRANSITIONS:
        raise HTTPException(400, f"Invalid transition: {curr} → {new}")

    if role not in TRANSITIONS[key]:
        raise HTTPException(403, f"Role '{role}' cannot perform this transition")

    # Ownership checks
    if role == "patient" and appt.patient_id != current_user.id:
        raise HTTPException(403, "You can only change status of your own appointments")
    if role == "doctor":
        doc = db.query(models.Doctor).filter(models.Doctor.user_id == current_user.id).first()
        if not doc or appt.doctor_id != doc.id:
            raise HTTPException(403, "You can only change status of your own appointments")

    appt.status = body.status
    db.commit()
    db.refresh(appt)
    return db.query(models.Appointment).options(
        joinedload(models.Appointment.patient),
        joinedload(models.Appointment.doctor).joinedload(models.Doctor.user),
        joinedload(models.Appointment.doctor).joinedload(models.Doctor.department),
    ).filter(models.Appointment.id == appt.id).first()


@router.put("/{appt_id}/reschedule", response_model=schemas.AppointmentOut)
def reschedule(
    appt_id: int,
    body: schemas.AppointmentReschedule,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """Receptionist (any), or patient (own pending/confirmed appointments only)."""
    appt = db.query(models.Appointment).filter(models.Appointment.id == appt_id).first()
    if not appt:
        raise HTTPException(404, "Appointment not found")

    role = current_user.role.value
    if role == "patient":
        if appt.patient_id != current_user.id:
            raise HTTPException(403, "Cannot reschedule another patient's appointment")
        if appt.status.value not in ("pending", "confirmed"):
            raise HTTPException(400, "Only pending or confirmed appointments can be rescheduled")
    elif role == "doctor":
        raise HTTPException(403, "Doctors cannot reschedule appointments")

    _validate_slot(
        appt.patient_id,
        appt.doctor_id,
        body.appointment_date,
        body.start_time,
        db,
        exclude_id=appt_id,
    )

    appt.appointment_date = body.appointment_date
    appt.start_time = body.start_time
    if body.reason is not None:
        appt.reason = body.reason

    try:
        db.commit()
    except Exception:
        db.rollback()
        raise HTTPException(409, "Slot was just taken — please choose another time")

    db.refresh(appt)
    return db.query(models.Appointment).options(
        joinedload(models.Appointment.patient),
        joinedload(models.Appointment.doctor).joinedload(models.Doctor.user),
        joinedload(models.Appointment.doctor).joinedload(models.Doctor.department),
    ).filter(models.Appointment.id == appt.id).first()
