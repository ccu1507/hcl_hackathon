import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export default function PublicOnlyRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return <div className="loading-screen">Loading session...</div>;
  }

  if (isAuthenticated) {
    return <Navigate to="/app" replace />;
  }

  return children;
}
