"""Departments — public read-only endpoint."""
from typing import List
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from .. import models, schemas
from ..database import get_db

router = APIRouter()


@router.get("", response_model=List[schemas.DepartmentOut])
def list_departments(db: Session = Depends(get_db)):
    """Return all departments (no auth required)."""
    return db.query(models.Department).order_by(models.Department.name).all()
