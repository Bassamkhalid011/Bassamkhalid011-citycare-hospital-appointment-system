import { NavLink, useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

const NAV = {
  patient: [
    { to: '/patient/book',         label: 'Book appointment' },
    { to: '/patient/appointments', label: 'My appointments'  },
    { to: '/patient/profile',      label: 'Profile'          },
  ],
  doctor: [
    { to: '/doctor',              label: 'Today'        },
    { to: '/doctor/schedule',     label: 'Schedule'     },
    { to: '/doctor/availability', label: 'Availability' },
    { to: '/doctor/patients',     label: 'Patients'     },
  ],
  receptionist: [
    { to: '/reception',          label: 'Appointments' },
    { to: '/reception/doctors',  label: 'Doctors'      },
    { to: '/reception/patients', label: 'Patients'     },
    { to: '/reception/new',      label: 'Walk-in'      },
  ],
};

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  if (!user) return null;

  const initials = user.full_name
    .split(' ')
    .map(w => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const links = NAV[user.role] || [];

  const roleLabel = user.role === 'doctor' && user.department
    ? `Doctor · ${user.department}`
    : user.role.charAt(0).toUpperCase() + user.role.slice(1);

  const handleLogout = () => { logout(); navigate('/login'); };

  return (
    <header className="hdr">
      <div className="hdr-inner">
        {/* Brand */}
        <div className="hdr-brand">
          <div className="hdr-logo">
            <Plus size={18} color="#fff" strokeWidth={2.5} />
          </div>
          <span className="hdr-name">CityCare Hospital</span>
        </div>

        {/* Nav tabs */}
        <nav className="hdr-nav">
          {links.map(l => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.to === '/doctor' || l.to === '/reception'}
              className={({ isActive }) => `hdr-tab${isActive ? ' hdr-tab-active' : ''}`}
            >
              {l.label}
            </NavLink>
          ))}
        </nav>

        {/* User + logout */}
        <div className="hdr-user">
          <div className="hdr-user-info">
            <span className="hdr-user-name">{user.full_name}</span>
            <span className="hdr-user-role">{roleLabel}</span>
          </div>
          <div className="hdr-avatar">{initials}</div>
          <button
            className="btn btn-ghost btn-sm"
            onClick={handleLogout}
            style={{ marginLeft: 4 }}
          >
            Logout
          </button>
        </div>
      </div>
    </header>
  );
}
