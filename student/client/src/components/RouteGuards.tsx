import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function RequireStudent() {
  const { isAuthenticated, role } = useAuth();
  if (!isAuthenticated || role !== 'student') {
    return <Navigate to="/" replace />;
  }
  return <Outlet />;
}

export function RequireAdmin() {
  const { isAuthenticated, role } = useAuth();
  if (!isAuthenticated || role !== 'admin') {
    return <Navigate to="/admin/login" replace />;
  }
  return <Outlet />;
}
