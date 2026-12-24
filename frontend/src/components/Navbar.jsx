import { useState, useEffect, useRef, useMemo } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import {
  Search, Bell, LayoutGrid, CalendarPlus, CalendarDays, User, Clock, Users,
  Stethoscope, UserPlus, LogOut, X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import Logo from './Logo';
import client from '../api/client';
import { initials, withDr, fmtShortDate, todayYMD, UPCOMING } from '../utils/health';

const NAV = {
  patient: [
    { to: '/patient',              label: 'Overview',         icon: LayoutGrid },
    { to: '/patient/book',         label: 'Book Appointment', icon: CalendarPlus },
    { to: '/patient/appointments', label: 'My Appointments',  icon: CalendarDays },
    { to: '/patient/profile',      label: 'Profile',          icon: User },
  ],
  doctor: [
    { to: '/doctor',              label: 'Today',        icon: LayoutGrid },
    { to: '/doctor/schedule',     label: 'Schedule',     icon: CalendarDays },
    { to: '/doctor/availability', label: 'Availability', icon: Clock },
    { to: '/doctor/patients',     label: 'Patients',     icon: Users },
  ],
  receptionist: [
    { to: '/reception',          label: 'Appointments', icon: LayoutGrid },
    { to: '/reception/doctors',  label: 'Doctors',      icon: Stethoscope },
    { to: '/reception/patients', label: 'Patients',     icon: Users },
    { to: '/reception/new',      label: 'Walk-in',      icon: UserPlus },
  ],
};

const SEARCH_HINT = {
  patient: 'Search doctors or departments…',
  doctor: 'Search your patients…',
  receptionist: 'Search patients by name or phone…',
};

function useOutside(ref, onOutside) {
  useEffect(() => {
    const fn = (e) => { if (ref.current && !ref.current.contains(e.target)) onOutside(); };
    const key = (e) => { if (e.key === 'Escape') onOutside(); };
    document.addEventListener('mousedown', fn);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', fn); document.removeEventListener('keydown', key); };
  }, [ref, onOutside]);
}

const uniquePatients = (items) => {
  const seen = new Set();
  return items.map(a => a.patient).filter(p => p && !seen.has(p.id) && seen.add(p.id));
};

function SearchBox({ role, onClose }) {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [pool, setPool] = useState(null);
  const [remote, setRemote] = useState([]);

  // Patients and doctors search a list loaded once; reception queries the server as they type
  useEffect(() => {
    if (role === 'patient') client.get('/doctors').then(({ data }) => setPool(data)).catch(() => setPool([]));
    if (role === 'doctor') client.get('/appointments', { params: { page_size: 100 } })
      .then(({ data }) => setPool(uniquePatients(data.items))).catch(() => setPool([]));
  }, [role]);

  useEffect(() => {
    if (role !== 'receptionist' || q.trim().length < 2) return undefined;
    const t = setTimeout(() => {
      client.get('/appointments', { params: { q: q.trim(), page_size: 30 } })
        .then(({ data }) => setRemote(uniquePatients(data.items))).catch(() => setRemote([]));
    }, 250);
    return () => clearTimeout(t);
  }, [q, role]);

  const term = q.trim().toLowerCase();
  const results = useMemo(() => {
    if (!term) return [];
    if (role === 'receptionist') return term.length < 2 ? [] : remote;
    return (pool ?? []).filter(x => (role === 'patient'
      ? [x.user?.full_name, x.specialization, x.department?.name]
      : [x.full_name, x.phone]).some(s => s?.toLowerCase().includes(term))).slice(0, 8);
  }, [term, role, pool, remote]);

  const pick = (x) => {
    onClose();
    if (role === 'patient') navigate(`/patient/book?dept=${x.department?.id}&doctor=${x.id}`);
    else if (role === 'doctor') navigate(`/doctor/patients?patient=${x.id}`);
    else navigate(`/reception/patients?patient=${x.id}`);
  };

  return (
    <div className="pop pop-search">
      <div className="pop-search-field">
        <Search size={16} className="muted" />
        <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder={SEARCH_HINT[role]} aria-label="Search" />
        <button type="button" className="pop-x" onClick={onClose} aria-label="Close search"><X size={16} /></button>
      </div>
      {term && (
        <div className="pop-list">
          {results.length === 0 ? (
            <div className="pop-empty">{role === 'receptionist' && term.length < 2 ? 'Type at least 2 letters.' : 'No matches.'}</div>
          ) : results.map(x => (
            <button key={x.id} type="button" className="pop-item" onClick={() => pick(x)}>
              <span className="avatar avatar-sm">{initials(x.user?.full_name ?? x.full_name)}</span>
              <span className="pop-item-text">
                <strong>{role === 'patient' ? withDr(x.user?.full_name) : x.full_name}</strong>
                <small>{role === 'patient' ? `${x.specialization} · ${x.department?.name}` : x.phone}</small>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function useNotifications(role) {
  const [items, setItems] = useState([]);
  useEffect(() => {
    if (!role) return undefined;
    let alive = true;
    const today = todayYMD();
    const params = role === 'receptionist' ? { date: today, page_size: 100 }
      : role === 'doctor' ? { status: 'pending', page_size: 100 } : { page_size: 100 };
    client.get('/appointments', { params })
      .then(({ data }) => {
        if (!alive) return;
        let list = data.items;
        if (role === 'patient') list = list.filter(a => UPCOMING.includes(a.status) && a.appointment_date >= today);
        if (role === 'doctor') list = list.filter(a => a.appointment_date >= today);
        list.sort((a, b) => (a.appointment_date + a.start_time).localeCompare(b.appointment_date + b.start_time));
        setItems(list);
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [role]);
  return items;
}

const BELL_TITLE = { patient: 'Upcoming appointments', doctor: 'Pending requests', receptionist: "Today's appointments" };
const BELL_LINK = { patient: '/patient/appointments', doctor: '/doctor/schedule', receptionist: '/reception' };

function BellList({ role, items, onClose }) {
  return (
    <div className="pop pop-bell">
      <div className="pop-title">{BELL_TITLE[role]}</div>
      {items.length === 0 ? <div className="pop-empty">Nothing new.</div> : (
        <div className="pop-list">
          {items.slice(0, 6).map(a => (
            <div key={a.id} className="pop-note">
              <strong>{role === 'patient' ? withDr(a.doctor?.user?.full_name ?? '') : a.patient.full_name}</strong>
              <small>{fmtShortDate(a.appointment_date)} · {a.start_time?.slice(0, 5)}{role === 'receptionist' ? ` · ${withDr(a.doctor?.user?.full_name ?? '')}` : ''}</small>
            </div>
          ))}
        </div>
      )}
      <Link to={BELL_LINK[role]} className="pop-more" onClick={onClose}>View all</Link>
    </div>
  );
}

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(null); // 'search' | 'bell' | 'menu'
  const wrapRef = useRef(null);
  const close = useMemo(() => () => setOpen(null), []);
  useOutside(wrapRef, close);
  const notes = useNotifications(user?.role);

  if (!user) return null;

  const links = NAV[user.role] || [];
  const roleLabel = user.role === 'doctor' && user.department
    ? `Doctor · ${user.department}`
    : user.role.charAt(0).toUpperCase() + user.role.slice(1);
  const toggle = (k) => setOpen(o => (o === k ? null : k));
  const handleLogout = () => { logout(); navigate('/login'); };

  return (
    <header className="hdr">
      <div className="hdr-inner">
        <Link to={links[0]?.to ?? '/'} className="hdr-brand">
          <Logo size={40} />
          <span className="hdr-name">CityCare Hospital</span>
        </Link>

        <nav className="hdr-nav" aria-label="Main">
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end
              className={({ isActive }) => `hdr-tab${isActive ? ' hdr-tab-active' : ''}`}>
              {({ isActive }) => <>{isActive && <Icon size={16} />}{label}</>}
            </NavLink>
          ))}
        </nav>

        <div className="hdr-tools" ref={wrapRef}>
          <button type="button" className="icon-btn" onClick={() => toggle('search')} aria-label="Search" aria-expanded={open === 'search'}>
            <Search size={18} />
          </button>
          <button type="button" className="icon-btn hdr-bell" onClick={() => toggle('bell')} aria-label={`Notifications${notes.length ? ` (${notes.length})` : ''}`} aria-expanded={open === 'bell'}>
            <Bell size={18} />
            {notes.length > 0 && <span className="hdr-dot" />}
          </button>
          <button type="button" className="avatar avatar-nav" onClick={() => toggle('menu')} aria-label="Account menu" aria-expanded={open === 'menu'}>
            {initials(user.full_name)}
          </button>

          {open === 'search' && <SearchBox role={user.role} onClose={close} />}
          {open === 'bell' && <BellList role={user.role} items={notes} onClose={close} />}
          {open === 'menu' && (
            <div className="pop pop-menu">
              <div className="pop-user">
                <span className="avatar">{initials(user.full_name)}</span>
                <span className="pop-item-text">
                  <strong>{user.full_name}</strong>
                  <small>{roleLabel}</small>
                </span>
              </div>
              {user.role === 'patient' && (
                <Link to="/patient/profile" className="pop-item" onClick={close}><User size={16} /> Profile</Link>
              )}
              <button type="button" className="pop-item" onClick={handleLogout}><LogOut size={16} /> Logout</button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
