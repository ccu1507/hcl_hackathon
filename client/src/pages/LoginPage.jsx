import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const next = location.state?.from || '/app';

  async function onSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    try {
      await login(email, password);
      showToast('Login successful', 'success');
      navigate(next, { replace: true });
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-shell">
      <div className="panel auth-card">
        <h2>Login</h2>
        <form className="auth-form" onSubmit={onSubmit}>
          <label>
            Email
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
          <label>
            Password
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </label>
          <button className="btn" type="submit" disabled={submitting}>
            {submitting ? 'Signing In...' : 'Login'}
          </button>
        </form>
        <p className="small">
          No account? <Link to="/signup">Create one</Link>
        </p>
        <p className="small">Demo: admin@example.com / Admin@123</p>
      </div>
    </div>
  );
}
