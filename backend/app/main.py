"""FastAPI application entry point — wires up CORS, routers, and DB init."""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .database import engine, Base
from .routers import auth, departments, doctors, appointments, availability, patients

# Create all tables on startup if they do not exist yet
Base.metadata.create_all(bind=engine)

# Swagger UI under /api so it also opens through the frontend's /api proxy
app = FastAPI(
    title="CityCare Hospital API",
    version="1.0.0",
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json",
)

# Allow requests from the React dev server (any local port)
app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"http://(localhost|127\.0\.0\.1)(:\d+)?",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register all route groups under /api
app.include_router(auth.router, prefix="/api/auth", tags=["Auth"])
app.include_router(departments.router, prefix="/api/departments", tags=["Departments"])
app.include_router(doctors.router, prefix="/api/doctors", tags=["Doctors"])
app.include_router(appointments.router, prefix="/api/appointments", tags=["Appointments"])
app.include_router(availability.router, prefix="/api/availability", tags=["Availability"])
app.include_router(patients.router, prefix="/api/patients", tags=["Patient health"])


@app.get("/", include_in_schema=False)
@app.get("/api/health", tags=["Health"])
def health():
    return {"status": "ok", "app": "CityCare Hospital API"}
