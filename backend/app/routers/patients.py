"""Patient health information — one record per patient.

Patients read/edit their own record; receptionists read/edit any patient;
doctors may only read patients who have an appointment with them.
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from .. import models, schemas
from ..database import get_db
from ..auth import get_current_user, require_role

router = APIRouter()


def _patient_or_404(db: Session, patient_id: int) -> models.User:
    patient = db.query(models.User).filter(
        models.User.id == patient_id, models.User.role == models.UserRole.patient
    ).first()
    if not patient:
        raise HTTPException(404, "Patient not found")
    return patient


def _record(db: Session, patient_id: int):
    return db.query(models.PatientHealth).filter(
        models.PatientHealth.patient_id == patient_id
    ).first()


def _to_out(patient: models.User, rec) -> schemas.PatientHealthOut:
    data = {
        "patient_id": patient.id,
        "patient_name": patient.full_name,
        "patient_phone": patient.phone,
        "patient_email": patient.email,
    }
    if rec:
        for f in schemas.HEALTH_FIELDS:
            v = getattr(rec, f)
            data[f] = float(v) if f in ("weight_kg", "height_cm", "temperature_c") and v is not None else v
        data["updated_at"] = rec.updated_at
        data["updated_by_name"] = rec.editor.full_name if rec.editor else None
    return schemas.PatientHealthOut(**data)


def _save(db: Session, patient: models.User, body: schemas.PatientHealthUpdate, editor: models.User):
    changes = body.model_dump(exclude_unset=True)
    rec = _record(db, patient.id)

    # Diastolic must stay below systolic, also when only one of them is sent
    sys_bp = changes.get("systolic_bp", rec.systolic_bp if rec else None)
    dia_bp = changes.get("diastolic_bp", rec.diastolic_bp if rec else None)
    if sys_bp is not None and dia_bp is not None and dia_bp >= sys_bp:
        raise HTTPException(422, "diastolic BP must be lower than systolic BP")

    if not rec:
        rec = models.PatientHealth(patient_id=patient.id)
        db.add(rec)
    for field, value in changes.items():
        setattr(rec, field, value)
    rec.updated_by = editor.id
    db.commit()
    db.refresh(rec)
    return _to_out(patient, rec)


def _doctor_can_view(db: Session, doctor_user: models.User, patient_id: int) -> bool:
    doctor = db.query(models.Doctor).filter(models.Doctor.user_id == doctor_user.id).first()
    if not doctor:
        return False
    return db.query(models.Appointment).filter(
        models.Appointment.doctor_id == doctor.id,
        models.Appointment.patient_id == patient_id,
    ).first() is not None


@router.get("/me/health", response_model=schemas.PatientHealthOut)
def get_my_health(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_role("patient")),
):
    return _to_out(current_user, _record(db, current_user.id))


@router.put("/me/health", response_model=schemas.PatientHealthOut)
def update_my_health(
    body: schemas.PatientHealthUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_role("patient")),
):
    return _save(db, current_user, body, current_user)


@router.get("/{patient_id}/health", response_model=schemas.PatientHealthOut)
def get_patient_health(
    patient_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    role = current_user.role.value
    if role == "patient":
        if patient_id != current_user.id:
            raise HTTPException(403, "You can only view your own health information")
    elif role == "doctor":
        patient = _patient_or_404(db, patient_id)
        if not _doctor_can_view(db, current_user, patient_id):
            raise HTTPException(403, "You can only view patients who have an appointment with you")
        return _to_out(patient, _record(db, patient_id))
    patient = _patient_or_404(db, patient_id)
    return _to_out(patient, _record(db, patient_id))


@router.put("/{patient_id}/health", response_model=schemas.PatientHealthOut)
def update_patient_health(
    patient_id: int,
    body: schemas.PatientHealthUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_role("receptionist")),
):
    patient = _patient_or_404(db, patient_id)
    return _save(db, patient, body, current_user)
