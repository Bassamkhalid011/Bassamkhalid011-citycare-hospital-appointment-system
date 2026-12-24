import { useState, useEffect } from 'react';
import axios from 'axios';

const API_URL = 'http://localhost:5000/api/appointments';

const AppointmentRegister = () => {
  const [appointments, setAppointments] = useState([]);
  const [formData, setFormData] = useState({
    PatientName: '',
    DoctorName: '',
    Department: '',
    AppointmentDate: '',
    AppointmentTime: '',
    ContactNumber: ''
  });
  const [editId, setEditId] = useState(null);
  const [message, setMessage] = useState({ type: '', text: '' });

  // Fetch appointments on load
  useEffect(() => {
    fetchAppointments();
  }, []);

  const fetchAppointments = async () => {
    try {
      const response = await axios.get(API_URL);
      setAppointments(response.data);
    } catch (error) {
      console.error('Error fetching appointments:', error);
      showMessage('error', 'Failed to load appointments.');
    }
  };

  const showMessage = (type, text) => {
    setMessage({ type, text });
    setTimeout(() => setMessage({ type: '', text: '' }), 5000);
  };

  const validateForm = () => {
    const { PatientName, DoctorName, Department, AppointmentDate, AppointmentTime, ContactNumber } = formData;

    if (!PatientName || !DoctorName || !Department || !AppointmentDate || !AppointmentTime || !ContactNumber) {
      showMessage('error', 'All fields are required.');
      return false;
    }

    const phoneRegex = /^[0-9]{10,}$/;
    if (!phoneRegex.test(ContactNumber)) {
      showMessage('error', 'Contact number must contain only numbers and be at least 10 digits long.');
      return false;
    }

    const selectedDate = new Date(AppointmentDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (selectedDate < today) {
      showMessage('error', 'Appointment date cannot be in the past.');
      return false;
    }

    return true;
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) return;

    try {
      if (editId) {
        // Update
        await axios.put(`${API_URL}/${editId}`, formData);
        showMessage('success', 'Appointment updated successfully!');
        setEditId(null);
      } else {
        // Create
        await axios.post(API_URL, formData);
        showMessage('success', 'Appointment created successfully!');
      }

      // Reset form and refresh list
      setFormData({
        PatientName: '',
        DoctorName: '',
        Department: '',
        AppointmentDate: '',
        AppointmentTime: '',
        ContactNumber: ''
      });
      fetchAppointments();
    } catch (error) {
      const errorMsg = error.response?.data?.error || 'Failed to save appointment.';
      showMessage('error', errorMsg);
    }
  };

  const handleEdit = (appointment) => {
    setEditId(appointment.id);
    // Format date for input type="date"
    const dateObj = new Date(appointment.AppointmentDate);
    const formattedDate = dateObj.toISOString().split('T')[0];

    setFormData({
      PatientName: appointment.PatientName,
      DoctorName: appointment.DoctorName,
      Department: appointment.Department,
      AppointmentDate: formattedDate,
      AppointmentTime: appointment.AppointmentTime,
      ContactNumber: appointment.ContactNumber
    });
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this appointment?')) return;

    try {
      await axios.delete(`${API_URL}/${id}`);
      showMessage('success', 'Appointment deleted successfully!');
      fetchAppointments();
    } catch (error) {
      console.error('Error deleting appointment:', error);
      showMessage('error', 'Failed to delete appointment.');
    }
  };

  return (
    <div className="main-content">
      {/* Registration Form */}
      <div className="card">
        <h2 className="card-title">
          {editId ? 'Edit Appointment' : 'Book Appointment'}
        </h2>

        {message.text && (
          <div className={`alert alert-${message.type}`}>
            {message.text}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="PatientName">Patient Name</label>
            <input
              type="text"
              id="PatientName"
              name="PatientName"
              className="form-control"
              value={formData.PatientName}
              onChange={handleInputChange}
              placeholder="John Doe"
            />
          </div>

          <div className="form-group">
            <label htmlFor="DoctorName">Doctor Name</label>
            <input
              type="text"
              id="DoctorName"
              name="DoctorName"
              className="form-control"
              value={formData.DoctorName}
              onChange={handleInputChange}
              placeholder="Dr. Smith"
            />
          </div>

          <div className="form-group">
            <label htmlFor="Department">Department</label>
            <select
              id="Department"
              name="Department"
              className="form-control"
              value={formData.Department}
              onChange={handleInputChange}
            >
              <option value="">Select Department</option>
              <option value="Cardiology">Cardiology</option>
              <option value="Neurology">Neurology</option>
              <option value="Orthopedics">Orthopedics</option>
              <option value="Pediatrics">Pediatrics</option>
              <option value="General Medicine">General Medicine</option>
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="AppointmentDate">Appointment Date</label>
            <input
              type="date"
              id="AppointmentDate"
              name="AppointmentDate"
              className="form-control"
              value={formData.AppointmentDate}
              onChange={handleInputChange}
            />
          </div>

          <div className="form-group">
            <label htmlFor="AppointmentTime">Appointment Time</label>
            <input
              type="time"
              id="AppointmentTime"
              name="AppointmentTime"
              className="form-control"
              value={formData.AppointmentTime}
              onChange={handleInputChange}
            />
          </div>

          <div className="form-group">
            <label htmlFor="ContactNumber">Contact Number</label>
            <input
              type="tel"
              id="ContactNumber"
              name="ContactNumber"
              className="form-control"
              value={formData.ContactNumber}
              onChange={handleInputChange}
              placeholder="0123456789"
            />
          </div>

          <button type="submit" className="btn btn-primary">
            {editId ? 'Update Appointment' : 'Submit Appointment'}
          </button>

          {editId && (
            <button
              type="button"
              className="btn btn-delete"
              style={{ marginTop: '10px', width: '100%' }}
              onClick={() => {
                setEditId(null);
                setFormData({
                  PatientName: '',
                  DoctorName: '',
                  Department: '',
                  AppointmentDate: '',
                  AppointmentTime: '',
                  ContactNumber: ''
                });
              }}
            >
              Cancel Edit
            </button>
          )}
        </form>
      </div>

      {/* Appointments List */}
      <div className="card">
        <h2 className="card-title">Registered Appointments</h2>
        <div className="table-responsive">
          {appointments.length > 0 ? (
            <table>
              <thead>
                <tr>
                  <th>Patient</th>
                  <th>Doctor & Dept</th>
                  <th>Date & Time</th>
                  <th>Contact</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {appointments.map((appt) => (
                  <tr key={appt.id}>
                    <td><strong>{appt.PatientName}</strong></td>
                    <td>
                      <div>{appt.DoctorName}</div>
                      <div style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>{appt.Department}</div>
                    </td>
                    <td>
                      <div>{new Date(appt.AppointmentDate).toLocaleDateString()}</div>
                      <div style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>{appt.AppointmentTime}</div>
                    </td>
                    <td>{appt.ContactNumber}</td>
                    <td>
                      <button
                        className="btn btn-edit"
                        onClick={() => handleEdit(appt)}
                      >
                        Edit
                      </button>
                      <button
                        className="btn btn-delete"
                        onClick={() => handleDelete(appt.id)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="empty-state">
              <p>No appointments registered yet.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AppointmentRegister;