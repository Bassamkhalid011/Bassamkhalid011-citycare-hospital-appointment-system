import { Navigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

/** Redirect to /login if not authenticated, or to role home if wrong role. */
export default function ProtectedRoute({ role, children }) {
  const { user } = useAuth();

  if (!user) return <Navigate to="/login" replace />;

  if (role && user.role !== role) {
    // Send user to their actual home page
    const homes = { patient: '/patient/book', doctor: '/doctor', receptionist: '/reception' };
    return <Navigate to={homes[user.role] || '/login'} replace />;
  }

  return children;
}
