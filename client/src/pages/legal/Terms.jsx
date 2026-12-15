import { Link } from 'react-router-dom';
import { useDocumentMeta } from '../../hooks/useDocumentMeta';
import { ArrowLeftIcon } from '../../components/Icons';

export default function Terms() {
  useDocumentMeta({
    title: 'Terms & Conditions',
    description: 'Terms of service governing ParkEasy bay reservations, host listings, gate check-in, and disputes.',
  });

  return (
    <div className="container">
      <div className="page-header">
        <div>
          <Link to="/" className="muted" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <ArrowLeftIcon size={14} />
            <span>Back to Home</span>
          </Link>
          <h1 className="page-title">Terms &amp; Conditions</h1>
          <p className="page-subtitle">Last updated: December 15, 2026</p>
        </div>
      </div>

      <article className="panel form-stack" style={{ maxWidth: '820px' }}>
        <section>
          <h2 className="panel-title">1. Platform Role</h2>
          <p className="muted">
            <span translate="no">ParkEasy</span> provides a marketplace connecting drivers seeking temporary parking bays
            with space owners listing private residential or commercial slots.
          </p>
        </section>

        <section>
          <h2 className="panel-title">2. Reservations &amp; Gate Verification</h2>
          <p className="muted">
            Bookings are billed hourly (rounded up to the nearest hour) for the selected entry and exit window. Drivers
            must enter an accurate vehicle registration plate and present the issued QR gate pass token at check-in and
            check-out.
          </p>
        </section>

        <section>
          <h2 className="panel-title">3. Host Responsibilities</h2>
          <p className="muted">
            Space owners must maintain accurate slot counts, operating hours, blackout dates, and unobstructed bay
            access for confirmed reservations.
          </p>
        </section>

        <section>
          <h2 className="panel-title">4. Cancellations &amp; Disputes</h2>
          <p className="muted">
            Confirmed passes may be cancelled prior to check-in to release the bay slot. Access issues, occupied slots,
            or billing disputes can be filed from your pass wallet for administrator review.
          </p>
        </section>
      </article>
    </div>
  );
}
