import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import Navbar from '../components/Navbar';
import DepartmentPills from '../components/DepartmentPills';
import DoctorCard from '../components/DoctorCard';
import DatePicker from '../components/DatePicker';
import SlotGrid from '../components/SlotGrid';
import Toast from '../components/Toast';
import { useDoctorSlots } from '../hooks/useDoctorSlots';
import client from '../api/client';
import { workDaySet } from '../utils/schedule';

export default function ReceptionNewPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const reschedule = location.state?.reschedule ?? null;

  // Patient form (new booking only)
  const [patientMode, setPatientMode] = useState('existing');
  const [patientSearch, setPatientSearch] = useState('');
  const [patientResults, setPatientResults] = useState([]);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [newPatient, setNewPatient] = useState({ full_name: '', phone: '', email: '' });

  // Booking form
  const [departments, setDepartments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [selectedDept, setSelectedDept] = useState(null);
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedTime, setSelectedTime] = useState('');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState({ msg: '', type: 'info' });

  const { slots, loading: slotsLoading } = useDoctorSlots(
    reschedule ? reschedule.doctor?.id : selectedDoctor?.id,
    selectedDate
  );

  const [rescheduleAvail, setRescheduleAvail] = useState(null);

  useEffect(() => {
    client.get('/departments').then(({ data }) => setDepartments(data));
    if (reschedule) {
      setReason(reschedule.reason || '');
      if (reschedule.doctor?.id) {
        client.get(`/availability/doctor/${reschedule.doctor.id}`)
          .then(({ data }) => setRescheduleAvail(data))
          .catch(() => {});
      }
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!selectedDept) return;
    client.get('/doctors', { params: { department_id: selectedDept } })
      .then(({ data }) => setDoctors(data));
  }, [selectedDept]);

  const searchPatients = async (q) => {
    setPatientSearch(q);
    if (q.length < 2) { setPatientResults([]); return; }
    try {
      const { data } = await client.get('/appointments', { params: { q, page_size: 5 } });
      const seen = new Set();
      const pts = data.items.map(a => a.patient).filter(p => {
        if (seen.has(p.id)) return false;
        seen.add(p.id);
        return true;
      });
      setPatientResults(pts);
    } catch { setPatientResults([]); }
  };

  const handleSubmit = async () => {
    // For reschedule: only need date + time
    if (reschedule) {
      if (!selectedDate || !selectedTime) {
        setToast({ msg: 'Please pick a new date and time.', type: 'error' });
        return;
      }
    } else {
      if (!selectedDoctor || !selectedDate || !selectedTime) {
        setToast({ msg: 'Please complete all booking steps.', type: 'error' });
        return;
      }
      if (patientMode === 'existing' && !selectedPatient) {
        setToast({ msg: 'Please select a patient.', type: 'error' });
        return;
      }
      if (patientMode === 'new' && (!newPatient.full_name || !newPatient.phone)) {
        setToast({ msg: 'Patient name and phone are required.', type: 'error' });
        return;
      }
    }

    setLoading(true);
    try {
      if (reschedule) {
        await client.put(`/appointments/${reschedule.id}/reschedule`, {
          appointment_date: selectedDate,
          start_time: selectedTime,
          reason: reason || null,
        });
        setToast({ msg: 'Appointment rescheduled!', type: 'success' });
      } else {
        const payload = {
          doctor_id: selectedDoctor.id,
          appointment_date: selectedDate,
          start_time: selectedTime,
          reason: reason || null,
        };
        if (patientMode === 'existing') {
          payload.patient_id = selectedPatient.id;
        } else {
          payload.new_patient_name = newPatient.full_name;
          payload.new_patient_phone = newPatient.phone;
          if (newPatient.email) payload.new_patient_email = newPatient.email;
        }
        await client.post('/appointments', payload);
        setToast({ msg: 'Walk-in appointment booked!', type: 'success' });
      }
      setTimeout(() => navigate('/reception'), 1200);
    } catch (err) {
      setToast({ msg: err.response?.data?.detail ?? 'Booking failed', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  let stepNum = 0;
  const nextStep = () => { stepNum++; return stepNum; };

  return (
    <>
      <Navbar />
      <div className="page">
        <Toast message={toast.msg} type={toast.type} onClose={() => setToast({ msg: '' })} />

        <div className="page-head">
          <div>
            <h1 className="page-title">{reschedule ? 'Reschedule appointment' : 'Walk-in booking'}</h1>
            {reschedule && (
              <p className="page-subtitle">
                Pick a new date and time for{' '}
                <strong>{reschedule.patient?.full_name}</strong> with{' '}
                <strong>Dr. {reschedule.doctor?.user?.full_name ?? reschedule.doctor?.full_name}</strong>
              </p>
            )}
          </div>
          <button className="btn btn-ghost" onClick={() => navigate('/reception')}>← Back</button>
        </div>

        <div className="card">
          {/* ── Patient section (new bookings only) ── */}
          {!reschedule && (
            <section className="step-section">
              <div className="step-head">
                <span className="step-num">{nextStep()}</span> Patient
              </div>
              <div className="tab-toggle" style={{ marginBottom: 12 }}>
                <button className={`tab-btn${patientMode === 'existing' ? ' tab-active' : ''}`}
                  onClick={() => setPatientMode('existing')}>Existing patient</button>
                <button className={`tab-btn${patientMode === 'new' ? ' tab-active' : ''}`}
                  onClick={() => setPatientMode('new')}>New walk-in</button>
              </div>

              {patientMode === 'existing' ? (
                <div style={{ position: 'relative' }}>
                  <input className="form-control" placeholder="Search by name or phone…"
                    value={patientSearch} onChange={(e) => searchPatients(e.target.value)} />
                  {patientResults.length > 0 && (
                    <div className="dropdown-results">
                      {patientResults.map(p => (
                        <button key={p.id} className="dropdown-item"
                          onClick={() => { setSelectedPatient(p); setPatientResults([]); setPatientSearch(p.full_name); }}>
                          {p.full_name} — {p.phone}
                        </button>
                      ))}
                    </div>
                  )}
                  {selectedPatient && (
                    <p className="selected-hint">✓ {selectedPatient.full_name} ({selectedPatient.phone})</p>
                  )}
                </div>
              ) : (
                <div className="new-pt-form">
                  <div className="form-row">
                    <div className="form-group">
                      <label>Full name *</label>
                      <input className="form-control" value={newPatient.full_name}
                        onChange={e => setNewPatient(p => ({ ...p, full_name: e.target.value }))} />
                    </div>
                    <div className="form-group">
                      <label>Phone * (10–13 digits)</label>
                      <input className="form-control" value={newPatient.phone}
                        onChange={e => setNewPatient(p => ({ ...p, phone: e.target.value }))} />
                    </div>
                  </div>
                  <div className="form-group" style={{ marginTop: 10 }}>
                    <label>Email (optional)</label>
                    <input className="form-control" type="email" value={newPatient.email}
                      onChange={e => setNewPatient(p => ({ ...p, email: e.target.value }))} />
                  </div>
                </div>
              )}
            </section>
          )}

          {/* ── Department (new bookings only) ── */}
          {!reschedule && (
            <section className="step-section">
              <div className="step-head"><span className="step-num">{nextStep()}</span> Department</div>
              <DepartmentPills departments={departments} selected={selectedDept} onSelect={d => { setSelectedDept(d); setSelectedDoctor(null); setSelectedDate(''); setSelectedTime(''); }} />
            </section>
          )}

          {/* ── Doctor (new bookings only) ── */}
          {!reschedule && selectedDept && (
            <section className="step-section">
              <div className="step-head"><span className="step-num">{nextStep()}</span> Doctor</div>
              <div className="doctor-grid">
                {doctors.map(d => (
                  <DoctorCard key={d.id} doctor={d}
                    selected={selectedDoctor?.id === d.id}
                    onSelect={doc => { setSelectedDoctor(doc); setSelectedDate(''); setSelectedTime(''); }} />
                ))}
              </div>
            </section>
          )}

          {/* ── Date ── */}
          {(reschedule || selectedDoctor) && (
            <section className="step-section">
              <div className="step-head">
                <span className="step-num">{nextStep()}</span> {reschedule ? 'New date' : 'Date'}
              </div>
              <DatePicker selected={selectedDate} onSelect={(d) => { setSelectedDate(d); setSelectedTime(''); }}
                workDays={workDaySet(reschedule ? rescheduleAvail : selectedDoctor?.availabilities)} />
            </section>
          )}

          {/* ── Slots ── */}
          {selectedDate && (
            <section className="step-section">
              <div className="step-head"><span className="step-num">{nextStep()}</span> Time slot</div>
              <SlotGrid slots={slots} selected={selectedTime} onSelect={setSelectedTime} loading={slotsLoading} />
            </section>
          )}

          {/* ── Reason ── */}
          <section className="step-section">
            <div className="step-head">Reason (optional)</div>
            <textarea className="form-control" rows={3} maxLength={500}
              placeholder="Symptoms or visit reason…" value={reason}
              onChange={e => setReason(e.target.value)} />
          </section>

          <button className="btn btn-primary" onClick={handleSubmit} disabled={loading}>
            {loading ? 'Saving…' : reschedule ? 'Confirm reschedule' : 'Book appointment'}
          </button>
        </div>
      </div>
    </>
  );
}
