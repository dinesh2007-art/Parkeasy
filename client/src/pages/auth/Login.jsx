import { useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useDocumentMeta } from '../../hooks/useDocumentMeta';
import { getRoleHomePath } from '../../components/ProtectedRoute';
import { AlertIcon, QrViewfinderIcon, ShieldCheckIcon } from '../../components/Icons';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Login() {
  useDocumentMeta({
    title: 'Sign In',
    description: 'Sign in to your ParkEasy driver, host, or operations account.',
  });

  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const emailRef = useRef(null);
  const passwordRef = useRef(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    const nextErrors = {};

    if (!EMAIL_PATTERN.test(email.trim())) {
      nextErrors.email = 'Enter a valid email address.';
    }
    if (!password) {
      nextErrors.password = 'Enter your password.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      if (nextErrors.email) emailRef.current?.focus();
      else if (nextErrors.password) passwordRef.current?.focus();
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const loggedInUser = await login(email.trim(), password);
      const destination = location.state?.from?.pathname || getRoleHomePath(loggedInUser.role);
      navigate(destination, { replace: true });
    } catch (err) {
      setFormError(err.response?.data?.message || 'Invalid email or password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-split">
      <aside className="auth-aside">
        <div>
          <span className="signal-badge signal-emerald">
            <ShieldCheckIcon size={13} />
            <span>ParkEasy Operator Access</span>
          </span>
          <h1 style={{ fontSize: '1.9rem', margin: '1rem 0 0.75rem' }}>
            Sign in to your mobility console.
          </h1>
          <p className="muted" style={{ margin: 0 }}>
            Drivers access live bay reservations and QR gate passes. Space owners verify
            arrivals and control bay calendars.
          </p>
        </div>

        <div className="panel" style={{ background: 'var(--bg-asphalt)', marginTop: '2rem' }}>
          <div className="micro-label" style={{ marginBottom: '0.5rem' }}>Role-Scoped Security</div>
          <p className="muted" style={{ fontSize: '0.84rem', margin: 0 }}>
            Sessions use signed bearer tokens over HTTPS. New drivers and space owners can create an
            account anytime on the registration page.
          </p>
        </div>
      </aside>

      <section className="panel" style={{ padding: '2rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
          <QrViewfinderIcon size={18} />
          <span className="micro-label">Authentication</span>
        </div>
        <h2 style={{ margin: '0 0 1.25rem', fontSize: '1.45rem' }}>Account Sign In</h2>

        {formError && (
          <div className="alert alert-error" role="alert" aria-live="polite">
            <AlertIcon size={16} />
            <span>{formError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="form-stack" noValidate>
          <div className="form-group">
            <label className="form-label" htmlFor="login-email">Email Address</label>
            <input
              ref={emailRef}
              id="login-email"
              name="email"
              type="email"
              className="input"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: '' }));
              }}
              placeholder="driver@example.com…"
              autoComplete="email"
              spellCheck={false}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? 'login-email-err' : undefined}
              required
            />
            {fieldErrors.email && (
              <span id="login-email-err" className="field-error">
                {fieldErrors.email}
              </span>
            )}
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="login-password">Password</label>
            <input
              ref={passwordRef}
              id="login-password"
              name="password"
              type="password"
              className="input"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: '' }));
              }}
              placeholder="Enter password…"
              autoComplete="current-password"
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? 'login-password-err' : undefined}
              required
            />
            {fieldErrors.password && (
              <span id="login-password-err" className="field-error">
                {fieldErrors.password}
              </span>
            )}
          </div>

          <button type="submit" className="btn btn-primary btn-lg" disabled={submitting}>
            {submitting ? 'Authenticating…' : 'Sign In'}
          </button>
        </form>

        <hr className="divider" />
        <p className="muted" style={{ margin: 0, fontSize: '0.88rem' }}>
          Need an account? <Link to="/register">Register as Driver or Owner</Link>
        </p>
      </section>
    </div>
  );
}
