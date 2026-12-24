"""Auth endpoints: register (patients/doctors/receptionists), login, /me."""
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import func
from sqlalchemy.orm import Session
from .. import models, schemas
from ..database import get_db
from ..auth import hash_password, verify_password, create_access_token, get_current_user
from .availability import replace_schedule, DEFAULT_SCHEDULE

router = APIRouter()


@router.post("/register", response_model=schemas.TokenResponse, status_code=201)
def register_patient(body: schemas.UserRegister, db: Session = Depends(get_db)):
    """Self-registration for patients."""
    if db.query(models.User).filter(models.User.email == body.email).first():
        raise HTTPException(status.HTTP_409_CONFLICT, "Email already registered")

    user = models.User(
        full_name=body.full_name,
        email=body.email,
        phone=body.phone,
        password_hash=hash_password(body.password),
        role=models.UserRole.patient,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id)
    return {"access_token": token, "user": user}


@router.post("/register/doctor", response_model=schemas.TokenResponse, status_code=201)
def register_doctor(body: schemas.DoctorRegister, db: Session = Depends(get_db)):
    """Self-registration for doctors — creates User + Doctor profile."""
    if db.query(models.User).filter(models.User.email == body.email).first():
        raise HTTPException(status.HTTP_409_CONFLICT, "Email already registered")

    dept = db.query(models.Department).filter(models.Department.id == body.department_id).first()
    if not dept:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Department not found")

    user = models.User(
        full_name=body.full_name,
        email=body.email,
        phone=body.phone,
        password_hash=hash_password(body.password),
        role=models.UserRole.doctor,
    )
    db.add(user)
    db.flush()

    doctor = models.Doctor(
        user_id=user.id,
        department_id=body.department_id,
        specialization=body.specialization or dept.name,
        experience_years=body.experience_years or 0,
        consultation_fee=body.consultation_fee or 0,
        slot_minutes=body.slot_minutes,
    )
    db.add(doctor)
    db.flush()
    replace_schedule(db, doctor, body.availability or DEFAULT_SCHEDULE)
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id)
    return {"access_token": token, "user": user}


@router.post("/register/receptionist", response_model=schemas.TokenResponse, status_code=201)
def register_receptionist(body: schemas.UserRegister, db: Session = Depends(get_db)):
    """Self-registration for receptionists."""
    if db.query(models.User).filter(models.User.email == body.email).first():
        raise HTTPException(status.HTTP_409_CONFLICT, "Email already registered")

    user = models.User(
        full_name=body.full_name,
        email=body.email,
        phone=body.phone,
        password_hash=hash_password(body.password),
        role=models.UserRole.receptionist,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id)
    return {"access_token": token, "user": user}


@router.post("/login", response_model=schemas.TokenResponse)
def login(body: schemas.UserLogin, db: Session = Depends(get_db)):
    """Return JWT + user info on success."""
    user = db.query(models.User).filter(models.User.email == body.email).first()
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid email or password")

    token = create_access_token(user.id)
    return {"access_token": token, "user": user}


@router.post("/token", include_in_schema=False)
def token_for_swagger(form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    """Form-based login used by Swagger UI's Authorize dialog (username = email)."""
    user = db.query(models.User).filter(
        func.lower(models.User.email) == form.username.strip().lower()
    ).first()
    if not user or not verify_password(form.password, user.password_hash):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid email or password")
    return {"access_token": create_access_token(user.id), "token_type": "bearer"}


@router.get("/me", response_model=schemas.UserOut)
def me(current_user: models.User = Depends(get_current_user)):
    """Return the authenticated user's profile."""
    return current_user
