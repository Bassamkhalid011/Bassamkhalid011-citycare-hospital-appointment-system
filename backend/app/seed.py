"""Seed initial data: departments, doctors, receptionist, patients, appointments.
Run with:  python -m app.seed
"""
from datetime import date, time, timedelta
from sqlalchemy.orm import Session
from .database import SessionLocal, engine, Base
from .models import (
    User, UserRole, Department, Doctor, DoctorAvailability,
    Appointment, AppointmentStatus, PatientHealth,
)
from .auth import hash_password


def get_or_create(db: Session, model, defaults: dict = None, **kwargs):
    instance = db.query(model).filter_by(**kwargs).first()
    if instance:
        return instance, False
    params = {**kwargs, **(defaults or {})}
    instance = model(**params)
    db.add(instance)
    db.flush()
    return instance, True


def seed():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        # ── Departments ───────────────────────────────────────────────────────
        depts = [
            ("Cardiology", "Heart and cardiovascular disease management"),
            ("Neurology", "Brain, spinal cord, and nervous system disorders"),
            ("Orthopedics", "Bone, joint, and musculoskeletal conditions"),
            ("Pediatrics", "Comprehensive healthcare for infants and children"),
            ("General Medicine", "Primary care and general health consultations"),
        ]
        dept_objs = {}
        for name, desc in depts:
            d, _ = get_or_create(db, Department, {"description": desc}, name=name)
            dept_objs[name] = d

        # ── Doctor users ──────────────────────────────────────────────────────
        # Each department has 3 doctors on different days so a patient always
        # has someone to see; weekday 0=Mon … 6=Sun.
        MON, TUE, WED, THU, FRI, SAT, SUN = range(7)
        doctors_data = [
            # Cardiology
            ("Dr. Sarah Ahmed",    "dr.ahmed@citycare.com",    "03001234567", "Cardiology",       "Interventional Cardiologist", 10, 2000, 30,
             [MON, WED, FRI], time(9, 0),  time(14, 0)),
            ("Dr. Bilal Siddiqui", "dr.siddiqui@citycare.com", "03001234568", "Cardiology",       "Consultant Cardiologist",     14, 2500, 30,
             [TUE, THU],      time(10, 0), time(16, 0)),
            ("Dr. Ayesha Tariq",   "dr.tariq@citycare.com",    "03001234569", "Cardiology",       "Cardiac Electrophysiologist", 7,  1800, 30,
             [SAT, SUN],      time(9, 0),  time(13, 0)),
            # Neurology
            ("Dr. Hamza Khan",     "dr.khan@citycare.com",     "03009876543", "Neurology",        "Senior Neurologist",          8,  1500, 30,
             [MON, TUE, WED], time(9, 0),  time(13, 0)),
            ("Dr. Sana Javed",     "dr.javed@citycare.com",    "03009876544", "Neurology",        "Neurophysiologist",           6,  1400, 30,
             [THU, FRI],      time(14, 0), time(19, 0)),
            ("Dr. Usman Farooq",   "dr.farooq@citycare.com",   "03009876545", "Neurology",        "Stroke Specialist",           11, 2200, 45,
             [SAT],           time(10, 0), time(15, 0)),
            # Orthopedics
            ("Dr. Fatima Ali",     "dr.ali@citycare.com",      "03007654321", "Orthopedics",      "Orthopedic Surgeon",          12, 1800, 45,
             [MON, THU],      time(9, 0),  time(15, 0)),
            ("Dr. Kamran Shah",    "dr.shah@citycare.com",     "03007654322", "Orthopedics",      "Sports Injury Specialist",    9,  1600, 30,
             [TUE, FRI],      time(11, 0), time(17, 0)),
            ("Dr. Mehwish Iqbal",  "dr.iqbal@citycare.com",    "03007654323", "Orthopedics",      "Spine Specialist",            8,  1900, 30,
             [WED, SAT],      time(9, 0),  time(14, 0)),
            # Pediatrics
            ("Dr. Omar Malik",     "dr.malik@citycare.com",    "03005551234", "Pediatrics",       "Consultant Pediatrician",     6,  1200, 30,
             [MON, WED, FRI], time(10, 0), time(16, 0)),
            ("Dr. Hina Baig",      "dr.baig@citycare.com",     "03005551235", "Pediatrics",       "Neonatologist",               10, 1500, 30,
             [TUE, THU, SAT], time(9, 0),  time(13, 0)),
            ("Dr. Faisal Qureshi", "dr.qureshi@citycare.com",  "03005551236", "Pediatrics",       "Child Allergy Specialist",    5,  1000, 30,
             [SUN],           time(10, 0), time(14, 0)),
            # General Medicine
            ("Dr. Nida Raza",      "dr.raza@citycare.com",     "03003334455", "General Medicine", "General Physician",           5,  800,  30,
             [MON, WED],      time(9, 0),  time(15, 0)),
            ("Dr. Asad Mehmood",   "dr.mehmood@citycare.com",  "03003334456", "General Medicine", "Family Physician",            12, 1000, 15,
             [TUE, THU],      time(14, 0), time(20, 0)),
            ("Dr. Rabia Noor",     "dr.noor@citycare.com",     "03003334457", "General Medicine", "Internal Medicine",           7,  900,  30,
             [FRI, SAT, SUN], time(9, 0),  time(17, 0)),
        ]
        doctor_objs = []
        for (full_name, email, phone, dept_name, spec, exp, fee, slot,
             work_days, start_t, end_t) in doctors_data:
            user, _ = get_or_create(
                db, User,
                {"password_hash": hash_password("Doctor123!"), "phone": phone, "role": UserRole.doctor},
                email=email, full_name=full_name,
            )
            doc, _ = get_or_create(
                db, Doctor,
                {
                    "department_id": dept_objs[dept_name].id,
                    "specialization": spec,
                    "experience_years": exp,
                    "consultation_fee": fee,
                    "slot_minutes": slot,
                },
                user_id=user.id,
            )
            doctor_objs.append(doc)

            # Seeded doctors always get their demo schedule (resets edits on re-seed)
            db.query(DoctorAvailability).filter(DoctorAvailability.doctor_id == doc.id).delete()
            for wd in work_days:
                db.add(DoctorAvailability(doctor_id=doc.id, weekday=wd,
                                          start_time=start_t, end_time=end_t))
            db.flush()

        # ── Receptionist ──────────────────────────────────────────────────────
        get_or_create(
            db, User,
            {"password_hash": hash_password("Recept123!"), "phone": "03001112233", "role": UserRole.receptionist},
            email="reception@citycare.com", full_name="Zara Qureshi",
        )

        # ── Patients ──────────────────────────────────────────────────────────
        patient1, _ = get_or_create(
            db, User,
            {"password_hash": hash_password("Patient123!"), "phone": "03211234567", "role": UserRole.patient},
            email="patient1@test.com", full_name="Ali Hassan",
        )
        patient2, _ = get_or_create(
            db, User,
            {"password_hash": hash_password("Patient123!"), "phone": "03219876543", "role": UserRole.patient},
            email="patient2@test.com", full_name="Sara Khan",
        )

        # ── Sample appointments ───────────────────────────────────────────────
        def next_working_day(doctor, after=None):
            """First date after `after` (default today) that the doctor works."""
            days = {a.weekday for a in doctor.availabilities}
            d = (after or date.today()) + timedelta(days=1)
            while d.weekday() not in days:
                d += timedelta(days=1)
            return d

        def first_slot(doctor):
            return min(a.start_time for a in doctor.availabilities)

        for doc in doctor_objs:
            db.refresh(doc)

        def book(patient, doctor, appt_date, t, reason, status=AppointmentStatus.pending):
            existing = db.query(Appointment).filter(
                Appointment.doctor_id == doctor.id,
                Appointment.appointment_date == appt_date,
                Appointment.start_time == t,
            ).first()
            if not existing:
                a = Appointment(
                    patient_id=patient.id, doctor_id=doctor.id,
                    appointment_date=appt_date, start_time=t,
                    reason=reason, status=status, created_by=patient.id,
                )
                db.add(a)

        ahmed, khan, ali = doctor_objs[0], doctor_objs[3], doctor_objs[6]
        book(patient1, ahmed, next_working_day(ahmed), first_slot(ahmed), "Routine cardiac checkup")
        book(patient2, khan,  next_working_day(khan),  first_slot(khan),  "Persistent headaches")
        book(patient1, ali,   next_working_day(ali),   first_slot(ali),   "Knee pain evaluation")
        later = next_working_day(ahmed, next_working_day(ahmed))
        book(patient2, ahmed, later, first_slot(ahmed), "Follow-up ECG review",
             AppointmentStatus.confirmed)

        # ── Demo health records (never overwrite an existing record) ─────────
        demo_health = {
            patient1.id: dict(date_of_birth=date(1994, 3, 12), gender="Male", blood_group="B+",
                              weight_kg=74, height_cm=175, systolic_bp=118, diastolic_bp=76,
                              heart_rate=72, blood_glucose=96, spo2=98, temperature_c=36.8,
                              heart_function=88, allergies="Penicillin",
                              current_medications="None", medical_conditions="Mild seasonal asthma",
                              emergency_contact_name="Hina Hassan", emergency_contact_phone="03211112222"),
            patient2.id: dict(date_of_birth=date(1998, 9, 4), gender="Female", blood_group="O+",
                              weight_kg=58, height_cm=162, systolic_bp=112, diastolic_bp=72,
                              heart_rate=80, blood_glucose=102, spo2=99, temperature_c=36.6,
                              heart_function=91, allergies=None,
                              current_medications="Vitamin D (weekly)", medical_conditions=None,
                              emergency_contact_name="Imran Khan", emergency_contact_phone="03213334444"),
        }
        for pid, values in demo_health.items():
            if not db.query(PatientHealth).filter(PatientHealth.patient_id == pid).first():
                db.add(PatientHealth(patient_id=pid, updated_by=pid, **values))

        db.commit()
        print("✓ Seed complete.")
        print("\nSeeded accounts:")
        print("  Patients:      patient1@test.com / Patient123!")
        print("                 patient2@test.com / Patient123!")
        print("  Doctors (all use password Doctor123!):")
        for full_name, email, _p, dept_name, *_rest in doctors_data:
            print(f"                 {email:<28} {full_name} ({dept_name})")
        print("  Receptionist:  reception@citycare.com / Recept123!")
    finally:
        db.close()


if __name__ == "__main__":
    seed()
