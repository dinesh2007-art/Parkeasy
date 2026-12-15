import { Link } from 'react-router-dom';

export default function Footer({ onManageCookies }) {
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="muted" style={{ fontSize: '0.82rem' }}>
          <span translate="no">ParkEasy</span> · Verified Urban Parking Reservations
        </div>
        <nav className="footer-links" aria-label="Footer">
          <Link to="/search" className="footer-link">Find Bays</Link>
          <Link to="/privacy" className="footer-link">Privacy Policy</Link>
          <Link to="/terms" className="footer-link">Terms &amp; Conditions</Link>
          <button type="button" className="footer-link footer-link-btn" onClick={onManageCookies}>
            Cookie Settings
          </button>
        </nav>
      </div>
    </footer>
  );
}
