import { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import UpcomingCard from '../components/UpcomingCard';
import Navbar from '../components/Navbar';
import SiteFooter from '../components/SiteFooter';
import HeartHero from '../components/HeartHero';
import HealthCards from '../components/HealthCards';
import HealthEditDialog from '../components/HealthEditDialog';
import { useAuth } from '../hooks/useAuth';
import { useAppointments } from '../hooks/useAppointments';
import { usePatientHealth } from '../hooks/usePatientHealth';
import client from '../api/client';
import { firstName, deptIcon } from '../utils/health';

function DeptScroller({ departments }) {
  const navigate = useNavigate();
  const track = useRef(null);
  const scroll = (dir) => track.current?.scrollBy({ left: dir * 240, behavior: 'smooth' });
  // Cardiology is highlighted first because the hero shows a heart
  const sorted = useMemo(() => [...departments].sort((a, b) =>
    (b.name === 'Cardiology') - (a.name === 'Cardiology') || a.name.localeCompare(b.name)), [departments]);

  return (
    <div className="dept-scroll">
      <button type="button" className="dept-arrow" onClick={() => scroll(-1)} aria-label="Scroll departments left"><ChevronLeft size={18} /></button>
      <div className="dept-track" ref={track}>
        {sorted.map((d, i) => {
          const Icon = deptIcon(d.name);
          return (
            <button key={d.id} type="button" className={`dept-pill${i === 0 ? ' dept-pill-active' : ''}`}
              onClick={() => navigate(`/patient/book?dept=${d.id}`)}>
              <Icon size={16} /> {d.name}
            </button>
          );
        })}
      </div>
      <button type="button" className="dept-arrow" onClick={() => scroll(1)} aria-label="Scroll departments right"><ChevronRight size={18} /></button>
    </div>
  );
}

export default function PatientOverviewPage() {
  const { user } = useAuth();
  const { health, loading: healthLoading, save } = usePatientHealth('me');
  const { appointments, loading } = useAppointments({ page_size: 100 });
  const [departments, setDepartments] = useState([]);
  const [editOpen, setEditOpen] = useState(false);

  useEffect(() => {
    client.get('/departments').then(({ data }) => setDepartments(data)).catch(() => {});
  }, []);

  const openEdit = () => setEditOpen(true);

  return (
    <div className="site-wrapper fit">
      <Navbar />
      <main className="site-main">
        <div className="page">
          <div className="hero">
            <section className="hero-left">
              <div className="greet">
                <h1>Hi, {firstName(user?.full_name)}!</h1>
                <p>Let&apos;s monitor your health!</p>
              </div>
              <HeartHero health={health} onEdit={openEdit} />
              <DeptScroller departments={departments} />
            </section>

            <section className="hero-right">
              <HealthCards health={health} loading={healthLoading} onEdit={openEdit}
                title="Your health" subtitle={health?.updated_at ? `Updated ${new Date(health.updated_at).toLocaleDateString()}${health.updated_by_name ? ` by ${health.updated_by_name}` : ''}` : 'Add your details to see them here'} />
              <UpcomingCard appointments={appointments} loading={loading} />
            </section>
          </div>
        </div>
      </main>
      <SiteFooter />
      {editOpen && (
        <HealthEditDialog open health={health} save={save} onClose={() => setEditOpen(false)} />
      )}
    </div>
  );
}
