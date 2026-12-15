import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getRoleHomePath } from '../components/ProtectedRoute';
import { Reveal } from '../hooks/useReveal';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { formatCurrency } from '../utils/format';
import {
  BikeIcon,
  BoltIcon,
  CarIcon,
  QrViewfinderIcon,
  SearchIcon,
  ShieldCheckIcon,
} from '../components/Icons';

const SAMPLE_BAYS = [
  { id: 'A-01', type: 'ev', rate: 60, open: true },
  { id: 'A-02', type: 'sedan', rate: 50, open: false },
  { id: 'A-03', type: 'sedan', rate: 50, open: true },
  { id: 'A-04', type: '2-wheeler', rate: 25, open: true },
  { id: 'B-01', type: 'suv', rate: 55, open: false },
  { id: 'B-02', type: 'ev', rate: 60, open: true },
  { id: 'B-03', type: 'hatchback', rate: 40, open: false },
  { id: 'B-04', type: 'sedan', rate: 50, open: true },
];

export default function Landing() {
  useDocumentMeta({
    description:
      'Find and book verified private driveways and commercial parking spots nearby with instant QR gate entry.',
  });
  const { user, loading } = useAuth();
  const [bays, setBays] = useState(SAMPLE_BAYS);
  const [hours, setHours] = useState(2);

  if (!loading && user) {
    return <Navigate to={getRoleHomePath(user.role)} replace />;
  }

  const toggleBay = (bayId) => {
    setBays((prev) =>
      prev.map((bay) => (bay.id === bayId ? { ...bay, open: !bay.open } : bay))
    );
  };

  const openBays = bays.filter((b) => b.open);
  const lowestRate = openBays.length > 0 ? Math.min(...openBays.map((b) => b.rate)) : 0;
  const occupancyPct = Math.round(((bays.length - openBays.length) / bays.length) * 100);

  const renderBayIcon = (type) => {
    if (type === 'ev') return <BoltIcon size={15} />;
    if (type === '2-wheeler') return <BikeIcon size={15} />;
    return <CarIcon size={15} />;
  };

  return (
    <div className="landing-shell">
      <Reveal delay={0}>
        <section>
          <div className="signal-badge signal-emerald">
            <span className="pulse-dot" aria-hidden="true" />
            <span>Citywide Parking Network &middot; Real-Time Slots</span>
          </div>

          <h1 className="landing-title">
            Verified parking spots, reserved before you drive.
          </h1>

          <p className="landing-copy">
            Browse private driveways and commercial parking lots near your destination.
            Lock in your hourly slot ahead of time, scan your QR pass at entry, and pay
            only for the duration you book.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.75rem' }}>
            <Link to="/search" className="btn btn-lg btn-primary">
              <SearchIcon size={17} />
              <span>Find &amp; Book a Spot</span>
            </Link>
            <Link to="/register?role=owner" className="muted" style={{ fontSize: '0.86rem' }}>
              Have an unused driveway or lot? List your space &rarr;
            </Link>
          </div>

          <div className="landing-metrics">
            <div>
              <div className="metric-val">Nearby</div>
              <div className="micro-label">Location Search</div>
            </div>
            <div>
              <div className="metric-val">Locked</div>
              <div className="micro-label">Confirmed Slot Hold</div>
            </div>
            <div>
              <div className="metric-val">Instant</div>
              <div className="micro-label">QR Gate Check-In</div>
            </div>
          </div>
        </section>
      </Reveal>

      <Reveal delay={120}>
        <section className="sim-board" aria-label="Live Lot Availability Preview">
          <div className="panel-header" style={{ marginBottom: '0.5rem' }}>
            <div>
              <div className="micro-label">Sample Lot Status</div>
              <h2 className="panel-title" style={{ marginTop: '0.2rem' }}>
                <QrViewfinderIcon size={17} />
                <span>Lot Availability &mdash; Block A &amp; B</span>
              </h2>
            </div>
            <span className={`signal-badge ${openBays.length > 2 ? 'signal-emerald' : openBays.length > 0 ? 'signal-amber' : 'signal-crimson'}`}>
              {openBays.length}/{bays.length} Available
            </span>
          </div>

          <p className="muted" style={{ margin: '0 0 0.75rem', fontSize: '0.84rem' }}>
            Select any bay below to preview live availability and hourly rate estimates.
          </p>

          <div className="sim-grid">
            {bays.map((bay) => (
              <button
                key={bay.id}
                type="button"
                aria-pressed={bay.open}
                aria-label={`Bay ${bay.id}, ${bay.type}, ${formatCurrency(bay.rate)} per hour, ${bay.open ? 'open' : 'in use'}`}
                onClick={() => toggleBay(bay.id)}
                className={`sim-bay ${bay.open ? 'open' : 'occupied'}`}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                  <span className="sim-bay-id" translate="no">{bay.id}</span>
                  {renderBayIcon(bay.type)}
                </div>
                <div>
                  <div className="mono" style={{ fontSize: '0.78rem', fontWeight: 600 }}>
                    {formatCurrency(bay.rate)}/hr
                  </div>
                  <div className="micro-label" style={{ fontSize: '0.64rem', color: bay.open ? '#34d399' : '#f87171' }}>
                    {bay.open ? 'OPEN' : 'IN USE'}
                  </div>
                </div>
              </button>
            ))}
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gap: '0.65rem',
              padding: '0.8rem',
              borderRadius: '8px',
              background: 'var(--bg-asphalt)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div>
              <div className="micro-label">Occupancy</div>
              <div className="mono" style={{ fontSize: '1.05rem', fontWeight: 700 }}>
                {occupancyPct}%
              </div>
            </div>
            <div>
              <div className="micro-label">Starting At</div>
              <div className="mono" style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--signal-emerald)' }}>
                {lowestRate ? `${formatCurrency(lowestRate)}/hr` : 'FULL'}
              </div>
            </div>
            <div>
              <div className="micro-label" style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <span>Est. ({hours}h)</span>
                <button
                  type="button"
                  className="inline-hit-btn"
                  aria-label="Increase estimated parking duration by 1 hour"
                  onClick={() => setHours((h) => (h >= 6 ? 1 : h + 1))}
                  style={{
                    color: 'var(--signal-amber)',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '0.72rem',
                    textDecoration: 'underline',
                  }}
                >
                  +1h
                </button>
              </div>
              <div className="mono" style={{ fontSize: '1.05rem', fontWeight: 700 }}>
                {lowestRate ? formatCurrency(lowestRate * hours) : '--'}
              </div>
            </div>
          </div>

          <div style={{ marginTop: '0.9rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <span className="muted" style={{ fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <ShieldCheckIcon size={14} />
              <span>Verified host spaces</span>
            </span>
            <span className="micro-label">Live Rate Calculator</span>
          </div>
        </section>
      </Reveal>
    </div>
  );
}