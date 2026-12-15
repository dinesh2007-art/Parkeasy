import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getOwnerSpots, updateSpot } from '../../services/spotService';
import { getOwnerBookings } from '../../services/bookingService';
import { Reveal } from '../../hooks/useReveal';
import { useDocumentMeta } from '../../hooks/useDocumentMeta';
import ConfirmModal from '../../components/ConfirmModal';
import { formatCurrency, formatRating } from '../../utils/format';
import {
  AlertIcon,
  CheckIcon,
  ClockIcon,
  CloseIcon,
  PinIcon,
  PlusIcon,
  QrViewfinderIcon,
  ShieldCheckIcon,
  StarIcon,
} from '../../components/Icons';

const formatDay = (dateVal) => {
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
};

export default function OwnerDashboard() {
  useDocumentMeta({
    title: 'Owner Console',
    description: 'Manage your listed parking bays, revenue KPIs, availability toggles, and blackout dates.',
  });
  const [spots, setSpots] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [dateInputs, setDateInputs] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [togglingSpotId, setTogglingSpotId] = useState(null);
  const [offlineTarget, setOfflineTarget] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [spotsRes, bookingsRes] = await Promise.all([
        getOwnerSpots(),
        getOwnerBookings(),
      ]);
      setSpots(spotsRes.data.spots || []);
      setBookings(bookingsRes.data.bookings || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load owner console.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const executeToggleActive = async (spot) => {
    setTogglingSpotId(spot._id);
    setError('');
    setNotice('');
    try {
      const { data } = await updateSpot(spot._id, { isActive: !spot.isActive });
      setSpots((prev) => prev.map((s) => (s._id === spot._id ? data.spot : s)));
      setNotice(`"${spot.title}" switched to ${data.spot.isActive ? 'Online' : 'Offline'}.`);
      setOfflineTarget(null);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update bay status.');
    } finally {
      setTogglingSpotId(null);
    }
  };

  const handleToggleActive = (spot) => {
    if (spot.isActive) {
      setOfflineTarget(spot);
      return;
    }
    executeToggleActive(spot);
  };

  const handleBlockDate = async (spot) => {
    const newDate = dateInputs[spot._id];
    if (!newDate) return;
    setError('');
    setNotice('');

    const existingDays = (spot.blockedDates || []).map(formatDay);
    if (existingDays.includes(newDate)) {
      setError(`${newDate} is already blocked for "${spot.title}".`);
      return;
    }

    const updatedDates = [...(spot.blockedDates || []), new Date(`${newDate}T00:00:00.000Z`).toISOString()];
    try {
      const { data } = await updateSpot(spot._id, { blockedDates: updatedDates });
      setSpots((prev) => prev.map((s) => (s._id === spot._id ? data.spot : s)));
      setDateInputs((prev) => ({ ...prev, [spot._id]: '' }));
      setNotice(`Blocked ${newDate} on "${spot.title}".`);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to block date.');
    }
  };

  const handleUnblockDate = async (spot, dayToRemove) => {
    setError('');
    setNotice('');
    const updatedDates = (spot.blockedDates || []).filter((d) => formatDay(d) !== dayToRemove);
    try {
      const { data } = await updateSpot(spot._id, { blockedDates: updatedDates });
      setSpots((prev) => prev.map((s) => (s._id === spot._id ? data.spot : s)));
      setNotice(`Unblocked ${dayToRemove} on "${spot.title}".`);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to unblock date.');
    }
  };

  const totalSlots = spots.reduce((sum, s) => sum + (s.totalSlots || 0), 0);
  const activeSpaces = spots.filter((s) => s.isActive).length;
  const activeBookings = bookings.filter((b) =>
    ['confirmed', 'checked_in', 'overstay'].includes(b.status)
  );
  const totalRevenue = bookings
    .filter((b) => b.status !== 'cancelled')
    .reduce((sum, b) => sum + (b.totalAmount || 0), 0);

  return (
    <div className="container">
      <div className="page-header">
        <div>
          <div className="micro-label">Host Operations</div>
          <h1 className="page-title">Owner Bay Console</h1>
          <p className="page-subtitle">Track revenue, toggle bay availability, and manage blackout dates.</p>
        </div>
        <div className="badge-row">
          <Link to="/owner/bookings" className="btn btn-outline">
            <QrViewfinderIcon size={15} />
            <span>Gate Scanner</span>
          </Link>
          <Link to="/owner/add" className="btn btn-primary">
            <PlusIcon size={15} />
            <span>Add Bay</span>
          </Link>
        </div>
      </div>

      <section className="kpi-strip">
        <div className="kpi-card">
          <div className="micro-label">Total Revenue</div>
          <div className="kpi-value" style={{ color: 'var(--signal-emerald)' }}>{formatCurrency(totalRevenue)}</div>
        </div>
        <div className="kpi-card">
          <div className="micro-label">Online Spaces</div>
          <div className="kpi-value">{activeSpaces}/{spots.length}</div>
        </div>
        <div className="kpi-card">
          <div className="micro-label">Total Bay Capacity</div>
          <div className="kpi-value">{totalSlots}</div>
        </div>
        <div className="kpi-card">
          <div className="micro-label">Active / Upcoming Passes</div>
          <div className="kpi-value" style={{ color: 'var(--signal-amber)' }}>{activeBookings.length}</div>
        </div>
      </section>

      {error && (
        <div className="alert alert-error" role="alert" aria-live="polite">
          <AlertIcon size={16} />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="alert alert-success" role="status" aria-live="polite">
          <CheckIcon size={16} />
          <span>{notice}</span>
        </div>
      )}

      {loading ? (
        <div className="panel mono muted" role="status" aria-live="polite">
          Loading host inventory…
        </div>
      ) : spots.length === 0 ? (
        <div className="panel">
          <p className="muted" style={{ margin: 0 }}>
            No spaces listed yet. <Link to="/owner/add">Publish your first parking bay</Link>.
          </p>
        </div>
      ) : (
        <div className="form-stack">
          {spots.map((spot, idx) => {
            const spotActiveCount = activeBookings.filter(
              (b) => (b.spotId?._id || b.spotId) === spot._id
            ).length;
            const openCount = Math.max(0, (spot.totalSlots || 1) - spotActiveCount);
            const blocks = Array.from({ length: Math.max(1, spot.totalSlots || 1) }, (_, i) => i < openCount);

            return (
              <Reveal key={spot._id} delay={Math.min(idx * 50, 220)}>
                <article className="panel">
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', alignItems: 'flex-start' }}>
                    <div style={{ flex: '1 1 320px' }}>
                      <div className="badge-row" style={{ marginBottom: '0.5rem' }}>
                        <span className={`signal-badge ${spot.isActive ? 'signal-emerald' : 'signal-neutral'}`}>
                          <span
                            className={`pulse-dot ${spot.isActive ? '' : 'amber'}`}
                            aria-hidden="true"
                            style={{ animation: spot.isActive ? undefined : 'none', opacity: spot.isActive ? 1 : 0.4 }}
                          />
                          <span>{spot.isActive ? 'Online' : 'Offline'}</span>
                        </span>
                        <span className={`signal-badge ${spot.isVerified ? 'signal-emerald' : 'signal-amber'}`}>
                          <ShieldCheckIcon size={12} />
                          <span>{spot.isVerified ? 'Verified' : 'Pending Verification'}</span>
                        </span>
                        <span className="signal-badge signal-neutral">{formatCurrency(spot.hourlyRate)}/hr</span>
                        <span className="signal-badge signal-amber">
                          <StarIcon size={11} filled />
                          <span>{spot.averageRating ? formatRating(spot.averageRating) : 'NEW'}</span>
                        </span>
                      </div>

                      <h2 style={{ margin: '0 0 0.25rem', fontSize: '1.22rem', overflowWrap: 'anywhere' }}>{spot.title}</h2>
                      <p className="muted" style={{ margin: '0 0 0.75rem', fontSize: '0.86rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                        <PinIcon size={13} />
                        <span>{spot.address}</span>
                      </p>

                      <div className="bay-meter" style={{ maxWidth: '340px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span className="micro-label">Live Bay Occupancy</span>
                          <span className="mono" style={{ fontSize: '0.75rem' }}>
                            {spotActiveCount} active · {openCount} free
                          </span>
                        </div>
                        <div
                          className="bay-segments"
                          role="meter"
                          aria-label={`Open bays at ${spot.title}`}
                          aria-valuemin={0}
                          aria-valuemax={Math.max(1, spot.totalSlots || 1)}
                          aria-valuenow={openCount}
                          aria-valuetext={`${openCount} of ${Math.max(1, spot.totalSlots || 1)} bays free`}
                        >
                          {blocks.map((isFree, i) => (
                            <span key={i} aria-hidden="true" className={`bay-seg ${isFree ? 'free' : ''}`} />
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="badge-row">
                      <button
                        type="button"
                        className={`btn btn-sm ${spot.isActive ? 'btn-crimson' : 'btn-primary'}`}
                        disabled={togglingSpotId === spot._id}
                        onClick={() => handleToggleActive(spot)}
                      >
                        {togglingSpotId === spot._id
                          ? 'Updating…'
                          : spot.isActive
                          ? 'Set Offline'
                          : 'Set Online'}
                      </button>
                    </div>
                  </div>

                  <hr className="divider" />

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.85rem', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div className="badge-row">
                      <span className="micro-label" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                        <ClockIcon size={12} />
                        <span>Blocked Dates:</span>
                      </span>
                      {(spot.blockedDates || []).length === 0 ? (
                        <span className="muted" style={{ fontSize: '0.82rem' }}>Open all days</span>
                      ) : (
                        spot.blockedDates.map((d) => {
                          const day = formatDay(d);
                          return (
                            <span key={day} className="signal-badge signal-crimson">
                              <span>{day}</span>
                              <button
                                type="button"
                                className="inline-hit-btn"
                                onClick={() => handleUnblockDate(spot, day)}
                                aria-label={`Unblock ${day}`}
                              >
                                <CloseIcon size={12} />
                              </button>
                            </span>
                          );
                        })
                      )}
                    </div>

                    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                      <input
                        type="date"
                        className="input mono"
                        aria-label={`Blackout date for ${spot.title}`}
                        style={{ width: 'auto', padding: '0.4rem 0.65rem' }}
                        value={dateInputs[spot._id] || ''}
                        onChange={(e) => setDateInputs((prev) => ({ ...prev, [spot._id]: e.target.value }))}
                      />
                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        onClick={() => handleBlockDate(spot)}
                        disabled={!dateInputs[spot._id]}
                      >
                        Block Date
                      </button>
                    </div>
                  </div>
                </article>
              </Reveal>
            );
          })}
        </div>
      )}

      <ConfirmModal
        open={Boolean(offlineTarget)}
        title="Take Parking Space Offline?"
        message={
          offlineTarget
            ? `Taking "${offlineTarget.title}" offline hides it from new driver searches until you switch it back online.`
            : ''
        }
        confirmLabel="Set Offline"
        busy={Boolean(offlineTarget && togglingSpotId === offlineTarget._id)}
        onConfirm={() => offlineTarget && executeToggleActive(offlineTarget)}
        onCancel={() => setOfflineTarget(null)}
      />
    </div>
  );
}
