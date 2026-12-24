-- PostgreSQL DDL equivalent of the SQLAlchemy models
-- For documentation / manual setup purposes.

CREATE TYPE user_role AS ENUM ('patient', 'doctor', 'receptionist');
CREATE TYPE appointment_status AS ENUM (
  'pending', 'confirmed', 'checked_in', 'completed', 'cancelled', 'no_show'
);

CREATE TABLE users (
  id           SERIAL PRIMARY KEY,
  full_name    VARCHAR(100)  NOT NULL,
  email        VARCHAR(255)  NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  phone        VARCHAR(20)   NOT NULL,
  role         user_role     NOT NULL DEFAULT 'patient',
  created_at   TIMESTAMPTZ   DEFAULT NOW()
);

CREATE TABLE departments (
  id          SERIAL PRIMARY KEY,
  name        VARCHAR(100) NOT NULL UNIQUE,
  description TEXT
);

CREATE TABLE doctors (
  id               SERIAL PRIMARY KEY,
  user_id          INTEGER NOT NULL UNIQUE REFERENCES users(id),
  department_id    INTEGER NOT NULL REFERENCES departments(id),
  specialization   VARCHAR(200) NOT NULL,
  experience_years INTEGER NOT NULL DEFAULT 0,
  consultation_fee NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (consultation_fee >= 0),
  slot_minutes     INTEGER NOT NULL DEFAULT 30
);

CREATE TABLE doctor_availability (
  id         SERIAL PRIMARY KEY,
  doctor_id  INTEGER NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
  weekday    SMALLINT NOT NULL,   -- 0=Monday, 6=Sunday
  start_time TIME NOT NULL,
  end_time   TIME NOT NULL,
  CONSTRAINT ck_avail_time_order CHECK (start_time < end_time),
  CONSTRAINT uq_doctor_weekday   UNIQUE (doctor_id, weekday)
);

CREATE TABLE appointments (
  id               SERIAL PRIMARY KEY,
  patient_id       INTEGER NOT NULL REFERENCES users(id),
  doctor_id        INTEGER NOT NULL REFERENCES doctors(id),
  appointment_date DATE    NOT NULL,
  start_time       TIME    NOT NULL,
  reason           TEXT,
  status           appointment_status NOT NULL DEFAULT 'pending',
  created_by       INTEGER NOT NULL REFERENCES users(id),
  created_at       TIMESTAMPTZ DEFAULT NOW(),
  updated_at       TIMESTAMPTZ DEFAULT NOW()
);

-- Only active bookings hold a slot; cancelled/no-show rows free it for rebooking
CREATE UNIQUE INDEX uq_doctor_slot_active
  ON appointments (doctor_id, appointment_date, start_time)
  WHERE status NOT IN ('cancelled', 'no_show');

-- One optional health record per patient (all health fields nullable)
CREATE TABLE patient_health (
  id                      SERIAL PRIMARY KEY,
  patient_id              INTEGER NOT NULL UNIQUE REFERENCES users(id),
  date_of_birth           DATE,
  gender                  VARCHAR(20),
  blood_group             VARCHAR(3),
  weight_kg               NUMERIC(5,1),
  height_cm               NUMERIC(5,1),
  systolic_bp             INTEGER,
  diastolic_bp            INTEGER,
  heart_rate              INTEGER,
  blood_glucose           INTEGER,
  spo2                    INTEGER,
  temperature_c           NUMERIC(4,1),
  heart_function          INTEGER,
  allergies               TEXT,
  current_medications     TEXT,
  medical_conditions      TEXT,
  emergency_contact_name  VARCHAR(100),
  emergency_contact_phone VARCHAR(20),
  updated_by              INTEGER REFERENCES users(id),
  updated_at              TIMESTAMPTZ DEFAULT NOW()
);
