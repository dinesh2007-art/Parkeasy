import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { getSpotById } from '../../services/spotService';
import { createBooking } from '../../services/bookingService';
import { useAuth } from '../../context/AuthContext';
import { useDocumentMeta } from '../../hooks/useDocumentMeta';
import { trackEvent } from '../../utils/analytics';
import { formatCurrency, formatRating } from '../../utils/format';
import {
  AlertIcon,
  ArrowLeftIcon,
  ClockIcon,
  PinIcon,
  QrViewfinderIcon,
  ShieldCheckIcon,
  StarIcon,
} from '../../components/Icons';

const toLocalDatetimeInput = (date) => {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
};

export default function BookSpot() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const plateInputRef = useRef(null);
  const [defaultWindow] = useState(() => {
    const startDate = new Date(Date.now() + 15 * 60 * 1000);
    const endDate = new Date(startDate.getTime() + 2 * 60 * 60 * 1000);
    return {
      start: toLocalDatetimeInput(startDate),
      end: toLocalDatetimeInput(endDate),
    };
  });

  const [startTime, setStartTime] = useState(
    searchParams.get('start') || defaultWindow.start
  );
  const [endTime, setEndTime] = useState(
    searchParams.get('end') || defaultWindow.end
  );
  const [vehicleNumber, setVehicleNumber] = useState('');

  const [spot, setSpot] = useState(null);

  useDocumentMeta({
    title: spot?.title || 'Reserve Bay',
    description: spot?.address
      ? `Reserve a parking bay at ${spot.title} (${spot.address}) with instant confirmation.`
      : 'Reserve a verified ParkEasy parking bay and receive an instant QR gate pass.',
  });
  const [availableSlots, setAvailableSlots] = useState(0);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [bookingError, setBookingError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadSpot = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (startTime && endTime) {
        const s = new Date(startTime);
        const e = new Date(endTime);
        if (!Number.isNaN(s.getTime()) && !Number.isNaN(e.getTime()) && s < e) {
          params.start = s.toISOString();
          params.end = e.toISOString();
        }
      }
      const { data } = await getSpotById(id, params);
      setSpot(data.spot);
      setAvailableSlots(data.availableSlots);
      setReviews(data.reviews || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load bay details.');
    } finally {
      setLoading(false);
    }
  }, [id, startTime, endTime]);

  useEffect(() => {
    loadSpot();
  }, [loadSpot]);

  const computeReceipt = () => {
    if (!spot || !startTime || !endTime) return null;
    const s = new Date(startTime);
    const e = new Date(endTime);
    if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || s >= e) return null;
    const hours = Math.ceil((e.getTime() - s.getTime()) / 3600000);
    return { hours, total: hours * spot.hourlyRate };
  };

  const receipt = computeReceipt();

  const handleBook = async (e) => {
    e.preventDefault();
    setBookingError('');

    if (!user) {
      navigate('/login');
      return;
    }

    const cleanedPlate = vehicleNumber.replace(/\s+/g, '').toUpperCase();
    if (cleanedPlate.length < 4) {
      setBookingError('Enter a valid vehicle registration plate (e.g. TS 09 AB 1234).');
      plateInputRef.current?.focus();
      return;
    }

    if (!receipt) {
      setBookingError('Select a check-out time later than check-in.');
      return;
    }

    setSubmitting(true);
    try {
      await createBooking( {
        spotId: id,
        vehicleNumber: cleanedPlate,
        startTime: new Date(startTime).toISOString(),
        endTime: new Date(endTime).toISOString(),
      });
      trackEvent('create_booking', { spotId: id, hours: receipt.hours });
      navigate('/driver/bookings');
    } catch (err) {
      setBookingError(err.response?.data?.message || 'Reservation failed.');
      loadSpot();
    } finally {
      setSubmitting(false);
    }
  };

  if (loading && !spot) {
    return (
      <div className="container">
        <div className="panel mono muted" role="status" aria-live="polite">
          Loading parking spot details...
        </div>
      </div>
    );
  }

  if (error || !spot) {
    return (
      <div className="container">
        <div className="alert alert-error" role="alert" aria-live="polite">
          <AlertIcon size={16} />
          <span>{error || 'Parking spot not found'}</span>
        </div>
        <Link to="/search" className="btn btn-outline">
          <ArrowLeftIcon size={15} />
          <span>Back to Search</span>
        </Link>
      </div>
    );
  }

  const totalSlots = Math.max(1, spot.totalSlots || 1);
  const bayBlocks = Array.from({ length: totalSlots }, (_, idx) => idx < availableSlots);

  return (
    <div className="container">
      <div className="page-header">
        <div>
          <Link to="/search" className="muted" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <ArrowLeftIcon size={14} />
            <span>Back to nearby bays</span>
          </Link>
          <h1 className="page-title" style={{ overflowWrap: 'anywhere' }}>{spot.title}</h1>
          <p className="page-subtitle" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', overflowWrap: 'anywhere' }}>
            <PinIcon size={14} />
            <span>{spot.address}</span>
          </p>
        </div>

        <div className="badge-row">
          {spot.isVerified && (
            <span className="signal-badge signal-emerald">
              <ShieldCheckIcon size={13} />
              <span>Verified Bay</span>
            </span>
          )}
          <span className={`signal-badge ${availableSlots > 0 ? 'signal-emerald' : 'signal-crimson'}`}>
            {availableSlots} / {totalSlots} Open
          </span>
        </div>
      </div>

      <div className="checkout-split">
        <div className="form-stack">
          <section className="panel">
            {spot.photos?.[0] && (
              <img
                src={spot.photos[0]}
                alt={spot.title ? `${spot.title} parking bay` : 'Parking bay photo'}
                width={720}
                height={230}
                fetchPriority="high"
                style={{
                  width: '100%',
                  height: '230px',
                  objectFit: 'cover',
                  borderRadius: '8px',
                  marginBottom: '1rem',
                  border: '1px solid var(--border-subtle)',
                }}
              />
            )}

            <div className="panel-header">
              <h2 className="panel-title">Bay Specifications & Live Capacity</h2>
              <span className="mono" style={{ fontSize: '0.85rem', color: 'var(--signal-emerald)' }}>
                {formatCurrency(spot.hourlyRate)}/hr
              </span>
            </div>

            <p className="muted" style={{ marginTop: 0 }}>
              {spot.description || 'Verified private parking bay with QR gate verification.'}
            </p>

            <div className="bay-meter" style={{ marginBottom: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="micro-label">Slot Allocation for Selected Window</span>
                <span className="mono" style={{ fontSize: '0.78rem' }}>
                  {availableSlots} free · {totalSlots - availableSlots} reserved
                </span>
              </div>
              <div
                className="bay-segments"
                role="meter"
                aria-label="Open parking bays"
                aria-valuemin={0}
                aria-valuemax={totalSlots}
                aria-valuenow={availableSlots}
                aria-valuetext={`${availableSlots} of ${totalSlots} bays open`}
              >
                {bayBlocks.map((isFree, idx) => (
                  <span
                    key={idx}
                    aria-hidden="true"
                    className={`bay-seg ${isFree ? (availableSlots === 1 && totalSlots > 1 ? 'low' : 'free') : ''}`}
                  />
                ))}
              </div>
            </div>

            <div className="badge-row" style={{ marginBottom: '0.85rem' }}>
              {spot.operatingHours?.open && spot.operatingHours?.close && (
                <span className="signal-badge signal-neutral">
                  <ClockIcon size={12} />
                  <span>{spot.operatingHours.open} – {spot.operatingHours.close}</span>
                </span>
              )}
              {(spot.vehicleTypes || []).map((v) => (
                <span key={v} className="signal-badge signal-neutral" translate="no">{v}</span>
              ))}
            </div>

            {spot.ownerId && (
              <div
                className="panel"
                style={{
                  background: 'var(--bg-asphalt)',
                  padding: '0.85rem 1rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '0.5rem',
                }}
              >
                <div>
                  <div className="micro-label">Space Host</div>
                  <strong>{spot.ownerId.name}</strong>
                </div>
                <span className="signal-badge signal-amber">
                  <StarIcon size={12} filled />
                  <span>Trust {formatRating(spot.ownerId.trustScore ?? 5)} / 5</span>
                </span>
              </div>
            )}
          </section>

          <section className="panel">
            <div className="panel-header">
              <h2 className="panel-title">Verified Driver Reviews ({reviews.length})</h2>
              <span className="signal-badge signal-amber">
                <StarIcon size={12} filled />
                <span>{spot.averageRating ? formatRating(spot.averageRating) : 'NEW'}</span>
              </span>
            </div>

            {reviews.length === 0 ? (
              <p className="muted" style={{ margin: 0 }}>
                No completed trip reviews yet for this bay.
              </p>
            ) : (
              <div className="form-stack">
                {reviews.map((rev) => (
                  <div
                    key={rev._id}
                    style={{
                      paddingBottom: '0.8rem',
                      borderBottom: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                      <strong>{rev.reviewerId?.name || 'Verified Driver'}</strong>
                      <span className="signal-badge signal-amber">
                        <StarIcon size={11} filled />
                        <span>{rev.rating}.0</span>
                      </span>
                    </div>
                    {rev.comment && <p className="muted" style={{ margin: 0 }}>{rev.comment}</p>}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <aside className="panel sticky-receipt">
          <div className="panel-header">
            <h2 className="panel-title">
              <QrViewfinderIcon size={17} />
              <span>Fare Receipt & Reservation</span>
            </h2>
          </div>

          {bookingError && (
            <div className="alert alert-error" role="alert" aria-live="polite">
              <AlertIcon size={16} />
              <span>{bookingError}</span>
            </div>
          )}

          {user && user.role !== 'driver' && (
            <div className="alert alert-amber" role="status">
              <AlertIcon size={16} />
              <span>Signed in as {user.role}. Switch to a driver account to reserve.</span>
            </div>
          )}

          <form onSubmit={handleBook} className="form-stack">
            <div className="form-group">
              <label className="form-label" htmlFor="plate-number">Vehicle Registration Plate</label>
              <input
                ref={plateInputRef}
                id="plate-number"
                name="vehicleNumber"
                type="text"
                className="input plate-input"
                value={vehicleNumber}
                onChange={(e) => setVehicleNumber(e.target.value.toUpperCase())}
                placeholder="TS 09 AB 1234…"
                autoComplete="off"
                spellCheck={false}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="checkout-start">Check-In</label>
              <input
                id="checkout-start"
                name="startTime"
                type="datetime-local"
                className="input mono"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="checkout-end">Check-Out</label>
              <input
                id="checkout-end"
                name="endTime"
                type="datetime-local"
                className="input mono"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                aria-invalid={!receipt}
                aria-describedby={!receipt ? 'checkout-window-err' : undefined}
                required
              />
              {!receipt && (
                <span id="checkout-window-err" className="field-error">
                  Check-out must be after check-in.
                </span>
              )}
            </div>

            <div
              className="panel"
              style={{
                background: 'var(--bg-asphalt)',
                padding: '0.9rem 1rem',
              }}
            >
              <div className="micro-label" style={{ marginBottom: '0.4rem' }}>Fare Breakdown</div>
              {receipt ? (
                <>
                  <div className="receipt-line muted">
                    <span>Hourly Tariff</span>
                    <span className="mono">{formatCurrency(spot.hourlyRate)}</span>
                  </div>
                  <div className="receipt-line muted">
                    <span>Duration (rounded up)</span>
                    <span className="mono">{receipt.hours} hr{receipt.hours > 1 ? 's' : ''}</span>
                  </div>
                  <hr className="divider" style={{ margin: '0.5rem 0' }} />
                  <div className="receipt-line">
                    <strong>Total Due</strong>
                    <strong className="mono" style={{ fontSize: '1.35rem', color: 'var(--signal-emerald)' }}>
                      {formatCurrency(receipt.total)}
                    </strong>
                  </div>
                </>
              ) : (
                <span className="muted">Select a valid check-in and check-out range.</span>
              )}
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-lg"
              disabled={
                submitting ||
                availableSlots <= 0 ||
                !receipt ||
                (user && user.role !== 'driver')
              }
            >
              {submitting
                ? 'Confirming Reservation...'
                : availableSlots <= 0
                ? 'Bay Full for Window'
                : user
                ? 'Lock Bay & Issue QR Pass'
                : 'Sign In to Reserve'}
            </button>
          </form>
        </aside>
      </div>
    </div>
  );
}
