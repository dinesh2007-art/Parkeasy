import { Link } from 'react-router-dom';
import { useDocumentMeta } from '../../hooks/useDocumentMeta';
import { ArrowLeftIcon } from '../../components/Icons';

export default function PrivacyPolicy() {
  useDocumentMeta({
    title: 'Privacy Policy',
    description: 'How ParkEasy collects, stores, and protects account, vehicle plate, location, and booking data.',
  });

  return (
    <div className="container">
      <div className="page-header">
        <div>
          <Link to="/" className="muted" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <ArrowLeftIcon size={14} />
            <span>Back to Home</span>
          </Link>
          <h1 className="page-title">Privacy Policy</h1>
          <p className="page-subtitle">Last updated: December 15, 2026</p>
        </div>
      </div>

      <article className="panel form-stack" style={{ maxWidth: '820px' }}>
        <section>
          <h2 className="panel-title">1. Information We Collect</h2>
          <p className="muted">
            When you register or reserve a parking bay on <span translate="no">ParkEasy</span>, we collect your name,
            email address, phone number, role (<span translate="no">driver</span> or <span translate="no">owner</span>),
            vehicle registration plate, booking timestamps, and optional device coordinates used to search nearby bays.
          </p>
        </section>

        <section>
          <h2 className="panel-title">2. How We Use Your Data</h2>
          <p className="muted">
            Your data is used strictly to authenticate your session, prevent double-booking of slots, issue 16-character
            QR gate verification passes, share check-in details with the bay owner, and moderate dispute reports.
          </p>
        </section>

        <section>
          <h2 className="panel-title">3. Cookies &amp; Local Storage</h2>
          <p className="muted">
            We store an essential authentication token and your cookie preference in browser storage so you remain signed
            in and do not see repeated consent prompts. Optional analytics events only run if you choose{' '}
            <strong>Accept All</strong> in the cookie consent banner.
          </p>
        </section>

        <section>
          <h2 className="panel-title">4. Data Retention &amp; Security</h2>
          <p className="muted">
            Passwords are salted and hashed before storage, and production traffic is served over HTTPS. You may request
            account deletion or dispute record review through platform support or your dashboard administrator.
          </p>
        </section>
      </article>
    </div>
  );
}
