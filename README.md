# CityCare Hospital — Appointment Management System
> CSC336 Web Technologies Lab Project
> Stack: React 19 (Vite) + FastAPI + PostgreSQL

Patients book appointments with doctors, doctors confirm and manage their schedule,
and the reception desk handles walk-ins and check-ins.

---

## Screenshots

See the [`screenshots/`](screenshots) folder for every page of the app.

---

## Demo accounts

| Role | Email | Password |
|------|-------|----------|
| Patient | patient1@test.com | Patient123! |
| Patient | patient2@test.com | Patient123! |
| Receptionist | reception@citycare.com | Recept123! |

Doctors (password `Doctor123!` for all) — three per department, each working different days:

| Department | Doctor | Email | Days |
|---|---|---|---|
| Cardiology | Dr. Sarah Ahmed | dr.ahmed@citycare.com | Mon, Wed, Fri |
| Cardiology | Dr. Bilal Siddiqui | dr.siddiqui@citycare.com | Tue, Thu |
| Cardiology | Dr. Ayesha Tariq | dr.tariq@citycare.com | Sat, Sun |
| Neurology | Dr. Hamza Khan | dr.khan@citycare.com | Mon, Tue, Wed |
| Neurology | Dr. Sana Javed | dr.javed@citycare.com | Thu, Fri |
| Neurology | Dr. Usman Farooq | dr.farooq@citycare.com | Sat |
| Orthopedics | Dr. Fatima Ali | dr.ali@citycare.com | Mon, Thu |
| Orthopedics | Dr. Kamran Shah | dr.shah@citycare.com | Tue, Fri |
| Orthopedics | Dr. Mehwish Iqbal | dr.iqbal@citycare.com | Wed, Sat |
| Pediatrics | Dr. Omar Malik | dr.malik@citycare.com | Mon, Wed, Fri |
| Pediatrics | Dr. Hina Baig | dr.baig@citycare.com | Tue, Thu, Sat |
| Pediatrics | Dr. Faisal Qureshi | dr.qureshi@citycare.com | Sun |
| General Medicine | Dr. Nida Raza | dr.raza@citycare.com | Mon, Wed |
| General Medicine | Dr. Asad Mehmood | dr.mehmood@citycare.com | Tue, Thu |
| General Medicine | Dr. Rabia Noor | dr.noor@citycare.com | Fri, Sat, Sun |

Doctors can change their working days on the **Availability** page; the receptionist can
change any doctor's days from **Doctors → Edit days**.

---

## Features

- **Patients** — register, book an open slot (only on the doctor's working days),
  see and cancel their appointments (max 3 active bookings).
- **Doctors** — register with a department and working days, see today's schedule,
  confirm / check in / complete / decline appointments, edit weekly availability.
- **Receptionist** — all appointments with filters, walk-in booking for new or existing
  patients, reschedule, check-in, manage doctors' working days.
- A cancelled appointment frees its slot immediately so another patient can book it;
  the database prevents two active bookings in the same slot.

---

## Run locally (Windows)

Requirements: Python 3.11+, Node.js 18+, PostgreSQL 15+.

**1. Database** (once)
```powershell
psql -U postgres -c "CREATE DATABASE hospital_db;"
```

**2. Backend** — terminal 1
```powershell
cd backend
python -m venv venv
.\venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env        # then set your PostgreSQL password in .env
python -m app.seed            # creates tables + demo data
python -m uvicorn app.main:app --reload --port 8000
```

**3. Frontend** — terminal 2
```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:5173.

Next time, only `.\venv\Scripts\activate` + the `uvicorn` command (backend) and
`npm run dev` (frontend) are needed.

---

## API docs (Swagger UI)

With the backend running, open **http://localhost:8000/api/docs**. ReDoc is at `/api/redoc`.

To try protected endpoints: click **Authorize**, type an account's email in *username*
and its password, then **Authorize** → **Close**. Every request now runs as that user.

---

## Project structure

```
├── screenshots/             # Screenshots of every page (for the report)
├── backend/
│   ├── app/
│   │   ├── main.py          # FastAPI app, CORS, routers
│   │   ├── database.py      # SQLAlchemy engine & session
│   │   ├── models.py        # ORM models
│   │   ├── schemas.py       # Pydantic v2 schemas
│   │   ├── auth.py          # JWT + role checks
│   │   ├── seed.py          # Demo data (departments, doctors, schedules…)
│   │   └── routers/         # auth, departments, doctors, appointments, availability
│   ├── schema.sql           # PostgreSQL DDL (reference)
│   └── requirements.txt
├── frontend/
│   ├── vite.config.js       # Dev server; proxies /api → FastAPI on :8000
│   └── src/
│       ├── api/client.js    # Axios instance (JWT, error handling)
│       ├── components/      # Reusable UI (ScheduleEditor, DoctorCard, SlotGrid…)
│       ├── hooks/           # useAuth, useAppointments, useDoctorSlots
│       ├── pages/           # One file per screen
│       └── utils/           # Schedule helpers
├── docs/REPORT.md
└── tests/test_api.py
```
