# CityCare Hospital — Appointment Management System
### CSC336 Web Technologies Lab — Semester Project Report

---

## 1. Business Overview

**Business Name:** CityCare Hospital  
**Purpose:** An online appointment management portal that allows patients to discover specialists, book time slots, and track their appointments in real time — removing the need for phone calls and walk-in queues.  
**Services Offered:**
- Appointment booking with specialist doctors
- Department-based doctor discovery
- Appointment status tracking (pending → confirmed → check-in → completed)
- Walk-in registration managed by the receptionist
- Doctor schedule management and patient queue visibility

---

## 2. Scope Statement

### In Scope

| Actor | Functionalities |
|-------|----------------|
| **Patient** | Self-register, login, browse departments and doctors, view available time slots, book appointment (max 3 active), view/cancel own appointments |
| **Doctor** | Login, view today's schedule, confirm/decline pending appointments, mark patients no-show or completed, manage weekly availability |
| **Receptionist** | Login, view all appointments with filters, check patients in, reschedule or cancel any appointment, create walk-in bookings for new or existing patients |

### Out of Scope
- Admin panel / super-user management
- Chat or messaging between actors
- Billing and payment processing
- Medical records management
- Mobile application
- Multi-branch / multi-hospital support

---

## 3. REST API Design

**Base URL:** `http://localhost:8000/api`  
All requests/responses use `application/json`.  
Protected endpoints require `Authorization: Bearer <JWT>` header.

### Auth

| Method | Path | Role | Request Body | Response | Codes |
|--------|------|------|-------------|----------|-------|
| POST | `/auth/register` | Public | `{full_name, email, phone, password}` | `{access_token, user}` | 201, 409, 422 |
| POST | `/auth/login` | Public | `{email, password}` | `{access_token, user}` | 200, 401 |
| GET | `/auth/me` | Any auth | — | `UserOut` | 200, 401 |

### Departments

| Method | Path | Role | Description | Codes |
|--------|------|------|------------|-------|
| GET | `/departments` | Public | List all departments | 200 |

### Doctors

| Method | Path | Role | Description | Codes |
|--------|------|------|------------|-------|
| GET | `/doctors` | Public | List doctors; `?department_id=` filter | 200 |
| GET | `/doctors/{id}` | Public | Single doctor | 200, 404 |
| GET | `/doctors/{id}/slots` | Public | `?date=YYYY-MM-DD` → available slots | 200, 400, 404 |

### Availability (Doctor only)

| Method | Path | Role | Description | Codes |
|--------|------|------|------------|-------|
| GET | `/availability/me` | Doctor | Own weekly schedule | 200, 403 |
| PUT | `/availability/me` | Doctor | Replace schedule `[{weekday,start_time,end_time}]` | 200, 400, 403 |

### Appointments

| Method | Path | Role | Request Body | Description | Codes |
|--------|------|------|-------------|-------------|-------|
| GET | `/appointments` | Any auth | — | Filtered list (role-scoped); `?date,doctor_id,department_id,status,q,page,page_size` | 200, 401 |
| POST | `/appointments` | Patient / Receptionist | `{doctor_id, appointment_date, start_time, reason?, patient_id?, new_patient_name?, …}` | Create appointment | 201, 400, 401, 403, 409, 422 |
| PATCH | `/appointments/{id}/status` | Any auth | `{status}` | Change status | 200, 400, 403, 404 |
| PUT | `/appointments/{id}/reschedule` | Patient / Receptionist | `{appointment_date, start_time, reason?}` | Reschedule | 200, 400, 403, 404, 409 |

---

## 4. Data Design

### ER Diagram (Mermaid)

```mermaid
erDiagram
    users {
        int id PK
        string full_name
        string email UK
        string password_hash
        string phone
        enum role
        datetime created_at
    }
    departments {
        int id PK
        string name UK
        string description
    }
    doctors {
        int id PK
        int user_id FK
        int department_id FK
        string specialization
        int experience_years
        decimal consultation_fee
        int slot_minutes
    }
    doctor_availability {
        int id PK
        int doctor_id FK
        int weekday
        time start_time
        time end_time
    }
    appointments {
        int id PK
        int patient_id FK
        int doctor_id FK
        date appointment_date
        time start_time
        text reason
        enum status
        int created_by FK
        datetime created_at
        datetime updated_at
    }

    users ||--o{ doctors : "has profile"
    departments ||--o{ doctors : "employs"
    doctors ||--o{ doctor_availability : "has schedule"
    users ||--o{ appointments : "books (patient)"
    doctors ||--o{ appointments : "attends"
    users ||--o{ appointments : "creates (receptionist)"
```

### Table Descriptions

**users** — All actors (patients, doctors, receptionists). `role` ENUM determines access. Email is unique.

**departments** — Hospital departments (Cardiology, Neurology…). Name is unique.

**doctors** — Doctor profile linked to a user. `slot_minutes` controls the booking grid. `consultation_fee >= 0` enforced by CHECK constraint.

**doctor_availability** — Weekly recurring schedule. `(doctor_id, weekday)` is UNIQUE. `start_time < end_time` enforced by CHECK. 0=Monday … 6=Sunday.

**appointments** — Core entity. `(doctor_id, appointment_date, start_time)` is UNIQUE (prevents double-booking at DB level). `status` follows a strict transition graph.

---

## 5. Business Rules

1. Appointment date must not be in the past.
2. Time slot must not have already passed (if booking for today).
3. Requested slot must fall inside the doctor's weekly availability for that weekday.
4. Requested slot must align to the doctor's `slot_minutes` grid starting from availability `start_time`.
5. No two active appointments may occupy the same `(doctor, date, start_time)` — 409 on conflict.
6. A patient may not have two active appointments at the same date and time.
7. A patient may hold at most **3 active** (pending or confirmed) appointments at any time.
8. Allowed status transitions:
   - `pending → confirmed` (doctor only)
   - `pending → cancelled` (patient, doctor, receptionist)
   - `confirmed → checked_in` (receptionist only)
   - `confirmed → cancelled` (patient, doctor, receptionist)
   - `confirmed → no_show` (doctor, receptionist)
   - `checked_in → completed` (doctor only)
   - `completed`, `cancelled`, `no_show` are **final** — no further transitions.
9. Patients can only view or modify their own appointments.
10. Doctors can only confirm/update appointments assigned to them.

---

## 6. UI Screenshots

> Add actual screenshots to `docs/screenshots/` and update the paths below.

| Page | Screenshot |
|------|-----------|
| Login | ![Login](screenshots/login.png) |
| Register | ![Register](screenshots/register.png) |
| Patient — Book Appointment | ![Patient Book](screenshots/patient_book.png) |
| Doctor — Dashboard | ![Doctor Dashboard](screenshots/doctor_dashboard.png) |
| Doctor — Availability | ![Doctor Availability](screenshots/doctor_availability.png) |
| Receptionist — All Appointments | ![Reception](screenshots/reception.png) |
| Receptionist — Walk-in Booking | ![Walk-in](screenshots/reception_new.png) |

---

## 7. GitHub Repository

[GITHUB_LINK]
