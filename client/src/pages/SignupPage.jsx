import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';

export default function SignupPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { signup } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  async function onSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    try {
      await signup(name, email, password);
      showToast('Account created', 'success');
      navigate('/app', { replace: true });
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-shell">
      <div className="panel auth-card">
        <h2>Create Account</h2>
        <form className="auth-form" onSubmit={onSubmit}>
          <label>
            Full Name
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
          <label>
            Email
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={6}
              required
            />
          </label>
          <button className="btn" type="submit" disabled={submitting}>
            {submitting ? 'Creating...' : 'Sign Up'}
          </button>
        </form>
        <p className="small">
          Already have account? <Link to="/login">Login</Link>
        </p>
      </div>
    </div>
  );
}
