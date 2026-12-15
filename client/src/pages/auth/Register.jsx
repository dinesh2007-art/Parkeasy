import { useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useDocumentMeta } from '../../hooks/useDocumentMeta';
import { getRoleHomePath } from '../../components/ProtectedRoute';
import { trackEvent } from '../../utils/analytics';
import { AlertIcon, CarIcon, PinIcon, ShieldCheckIcon } from '../../components/Icons';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\+?[0-9\s-]{8,16}$/;

export default function Register() {
  useDocumentMeta({
    title: 'Create Account',
    description: 'Register as a ParkEasy driver to reserve parking bays or as a host to list your space.',
  });

  const { register } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialRole = searchParams.get('role') === 'owner' ? 'owner' : 'driver';

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    role: initialRole,
    website: '',
  });
  const mountedAtRef = useRef(Date.now());
  const nameRef = useRef(null);
  const emailRef = useRef(null);
  const phoneRef = useRef(null);
  const passwordRef = useRef(null);

  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (form.website || Date.now() - mountedAtRef.current < 800) {
      setError('Submission blocked by spam protection. Please try again.');
      return;
    }

    const nextErrors = {};
    if (form.name.trim().length < 2) {
      nextErrors.name = 'Enter your full name (at least 2 characters).';
    }
    if (!EMAIL_PATTERN.test(form.email.trim())) {
      nextErrors.email = 'Enter a valid email address.';
    }
    if (!PHONE_PATTERN.test(form.phone.trim())) {
      nextErrors.phone = 'Enter a valid phone number (8–16 digits).';
    }
    if (form.password.length < 6) {
      nextErrors.password = 'Password must be at least 6 characters.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      if (nextErrors.name) nameRef.current?.focus();
      else if (nextErrors.email) emailRef.current?.focus();
      else if (nextErrors.phone) phoneRef.current?.focus();
      else if (nextErrors.password) passwordRef.current?.focus();
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const createdUser = await register(form);
      trackEvent('register_account', { role: createdUser.role });
      navigate(getRoleHomePath(createdUser.role), { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed.');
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
            <span>{form.role === 'owner' ? 'Space Host Onboarding' : 'Driver Onboarding'}</span>
          </span>
          <h1 style={{ fontSize: '1.9rem', margin: '1rem 0 0.75rem' }}>
            {form.role === 'owner'
              ? 'Turn idle bays into predictable hourly yield.'
              : 'Book verified bays with zero gate friction.'}
          </h1>
          <p className="muted" style={{ margin: 0 }}>
            {form.role === 'owner'
              ? 'Set your hourly pricing, block blackout dates, and verify arriving drivers in seconds using their QR pass token.'
              : 'Search live slot capacity by radius and vehicle class, reserve instantly, and receive an instant digital pass.'}
          </p>
        </div>

        <div className="panel" style={{ background: 'var(--bg-asphalt)', marginTop: '2rem' }}>
          <div className="micro-label" style={{ marginBottom: '0.4rem' }}>Account Protections</div>
          <div className="muted" style={{ fontSize: '0.84rem' }}>
            Passwords hashed with bcryptjs · Role-scoped JWT authorization · Dispute moderation
          </div>
        </div>
      </aside>

      <section className="panel" style={{ padding: '2rem' }}>
        <span className="micro-label">Create Profile</span>
        <h2 style={{ margin: '0.25rem 0 1.25rem', fontSize: '1.45rem' }}>Register on ParkEasy</h2>

        {error && (
          <div className="alert alert-error" role="alert" aria-live="polite">
            <AlertIcon size={16} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="form-stack" noValidate>
          <div className="hp-field" aria-hidden="true">
            <label htmlFor="reg-website">Company Website</label>
            <input
              id="reg-website"
              name="website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={form.website}
              onChange={handleChange}
            />
          </div>

          <div className="form-group">
            <span id="role-group-label" className="form-label">Select Role</span>
            <div className="segmented" role="group" aria-labelledby="role-group-label">
              <button
                type="button"
                aria-pressed={form.role === 'driver'}
                className={`segmented-btn ${form.role === 'driver' ? 'active' : ''}`}
                onClick={() => setForm((prev) => ({ ...prev, role: 'driver' }))}
              >
                <CarIcon size={15} />
                <span>Driver</span>
              </button>
              <button
                type="button"
                aria-pressed={form.role === 'owner'}
                className={`segmented-btn ${form.role === 'owner' ? 'active' : ''}`}
                onClick={() => setForm((prev) => ({ ...prev, role: 'owner' }))}
              >
                <PinIcon size={15} />
                <span>Owner</span>
              </button>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="reg-name">Full Name</label>
            <input
              ref={nameRef}
              id="reg-name"
              name="name"
              type="text"
              className="input"
              value={form.name}
              onChange={handleChange}
              placeholder="Ananya Sharma…"
              autoComplete="name"
              aria-invalid={Boolean(fieldErrors.name)}
              aria-describedby={fieldErrors.name ? 'reg-name-err' : undefined}
              required
            />
            {fieldErrors.name && (
              <span id="reg-name-err" className="field-error">
                {fieldErrors.name}
              </span>
            )}
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label" htmlFor="reg-email">Email</label>
              <input
                ref={emailRef}
                id="reg-email"
                name="email"
                type="email"
                className="input"
                value={form.email}
                onChange={handleChange}
                placeholder="you@example.com…"
                autoComplete="email"
                spellCheck={false}
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? 'reg-email-err' : undefined}
                required
              />
              {fieldErrors.email && (
                <span id="reg-email-err" className="field-error">
                  {fieldErrors.email}
                </span>
              )}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="reg-phone">Phone</label>
              <input
                ref={phoneRef}
                id="reg-phone"
                name="phone"
                type="tel"
                className="input"
                value={form.phone}
                onChange={handleChange}
                placeholder="+919876543210…"
                autoComplete="tel"
                inputMode="tel"
                aria-invalid={Boolean(fieldErrors.phone)}
                aria-describedby={fieldErrors.phone ? 'reg-phone-err' : undefined}
                required
              />
              {fieldErrors.phone && (
                <span id="reg-phone-err" className="field-error">
                  {fieldErrors.phone}
                </span>
              )}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="reg-password">Password</label>
            <input
              ref={passwordRef}
              id="reg-password"
              name="password"
              type="password"
              className="input"
              value={form.password}
              onChange={handleChange}
              placeholder="Minimum 6 characters…"
              autoComplete="new-password"
              minLength={6}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? 'reg-password-err' : undefined}
              required
            />
            {fieldErrors.password && (
              <span id="reg-password-err" className="field-error">
                {fieldErrors.password}
              </span>
            )}
          </div>

          <p className="muted" style={{ margin: 0, fontSize: '0.8rem' }}>
            By creating an account, you agree to our <Link to="/terms">Terms &amp; Conditions</Link> and{' '}
            <Link to="/privacy">Privacy Policy</Link>.
          </p>

          <button type="submit" className="btn btn-primary btn-lg" disabled={submitting}>
            {submitting
              ? 'Provisioning Account…'
              : `Create ${form.role === 'owner' ? 'Owner' : 'Driver'} Account`}
          </button>
        </form>

        <hr className="divider" />
        <p className="muted" style={{ margin: 0, fontSize: '0.88rem' }}>
          Already registered? <Link to="/login">Sign in here</Link>
        </p>
      </section>
    </div>
  );
}
