import { Link } from 'react-router-dom';

export default function CookieConsent({ open, onAcceptAll, onEssentialOnly }) {
  if (!open) return null;

  return (
    <aside className="cookie-banner" role="region" aria-label="Cookie consent">
      <div className="cookie-banner-inner">
        <div className="min-w-0">
          <div className="micro-label" style={{ marginBottom: '0.25rem' }}>
            Privacy &amp; Cookies
          </div>
          <p className="muted" style={{ margin: 0, fontSize: '0.84rem' }}>
            We use essential browser storage for sign-in sessions and optional analytics to improve bay discovery.{' '}
            <Link to="/privacy">Read Privacy Policy</Link>.
          </p>
        </div>

        <div className="badge-row" style={{ flexShrink: 0 }}>
          <button type="button" className="btn btn-sm btn-outline" onClick={onEssentialOnly}>
            Essential Only
          </button>
          <button type="button" className="btn btn-sm btn-primary" onClick={onAcceptAll}>
            Accept All
          </button>
        </div>
      </div>
    </aside>
  );
}
