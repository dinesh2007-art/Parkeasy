import { useCallback, useEffect, useState } from 'react';
import { getOwnerBookings, verifyBookingQr, cancelBooking } from '../../services/bookingService';
import { useDocumentMeta } from '../../hooks/useDocumentMeta';
import ConfirmModal from '../../components/ConfirmModal';
import { formatCurrency, formatDateTime, formatTime } from '../../utils/format';
import {
  AlertIcon,
  CheckIcon,
  ClockIcon,
  QrViewfinderIcon,
} from '../../components/Icons';

const PAGE_SIZE = 25;

const STATUS_SIGNAL = {
  confirmed: 'signal-emerald',
  checked_in: 'signal-amber',
  completed: 'signal-emerald',
  cancelled: 'signal-neutral',
  overstay: 'signal-crimson',
};

export default function SpotBookings() {
  useDocumentMeta({
    title: 'Gate Scanner',
    description: 'Verify arriving and departing vehicles at the gate using QR pass tokens.',
  });
  const [bookings, setBookings] = useState([]);
  const [qrCodeToken, setQrCodeToken] = useState('');
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');
  const [verifiedEvent, setVerifiedEvent] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await getOwnerBookings();
      setBookings(data.bookings || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load gate bookings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleVerify = async (action, tokenOverride) => {
    const token = (tokenOverride ?? qrCodeToken).trim().toUpperCase();
    if (!token) {
      setError('Enter or paste a 16-character QR pass token.');
      return;
    }

    setVerifying(true);
    setError('');
    setVerifiedEvent(null);
    try {
      const { data } = await verifyBookingQr( {
        qrCodeToken: token,
        action,
      });
      setVerifiedEvent({
        action,
        booking: data.booking,
        timestamp: formatTime(new Date()),
      });
      if (!tokenOverride) {
        setQrCodeToken('');
      }
      loadBookings();
    } catch (err) {
      setError(err.response?.data?.message || 'QR verification failed.');
    } finally {
      setVerifying(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    setError('');
    setVerifiedEvent(null);
    try {
      await cancelBooking(cancelTarget._id);
      setCancelTarget(null);
      loadBookings();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to cancel booking.');
    } finally {
      setCancelling(false);
    }
  };

  const visibleBookings = bookings.slice(0, visibleCount);

  return (
    <div className="container">
      <div className="page-header">
        <div>
          <div className="micro-label">Access Control</div>
          <h1 className="page-title">Gate Scanner & Entry Logs</h1>
          <p className="page-subtitle">Verify arriving and departing vehicles via QR pass tokens.</p>
        </div>
      </div>

      <section className="scanner-console">
        <div className="panel-header" style={{ marginBottom: '0.6rem' }}>
          <h2 className="panel-title">
            <QrViewfinderIcon size={18} />
            <span>Gate Scanner Console</span>
          </h2>
          <span className="signal-badge signal-emerald">
            <span className="pulse-dot" aria-hidden="true" />
            <span>Ready</span>
          </span>
        </div>

        <p className="muted" style={{ margin: '0 0 1rem', fontSize: '0.86rem' }}>
          Paste or enter the driver&apos;s 16-character QR pass token to record gate arrival or departure.
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
          <label htmlFor="qr-token-input" className="sr-only">
            16-character QR pass token
          </label>
          <input
            id="qr-token-input"
            name="qrCodeToken"
            type="text"
            className="input plate-input"
            style={{ maxWidth: '320px', textAlign: 'left', padding: '0.62rem 0.9rem', fontSize: '1rem' }}
            value={qrCodeToken}
            onChange={(e) => setQrCodeToken(e.target.value.toUpperCase())}
            placeholder="A1B2C3D4E5F60718…"
            autoComplete="off"
            spellCheck={false}
          />
          <button
            type="button"
            className="btn btn-primary"
            disabled={verifying}
            onClick={() => handleVerify('checkin')}
          >
            <CheckIcon size={15} />
            <span>Verify Check-In</span>
          </button>
          <button
            type="button"
            className="btn btn-amber"
            disabled={verifying}
            onClick={() => handleVerify('checkout')}
          >
            <ClockIcon size={15} />
            <span>Verify Check-Out</span>
          </button>
        </div>

        {verifiedEvent && (
          <div
            className="alert alert-success"
            role="status"
            aria-live="polite"
            style={{ marginTop: '1rem', marginBottom: 0, justifyContent: 'space-between', flexWrap: 'wrap' }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
              <CheckIcon size={16} />
              <span>
                <strong>{verifiedEvent.action === 'checkin' ? 'GATE CHECK-IN' : 'GATE CHECK-OUT'}</strong>
                {' · '}
                <span className="mono" translate="no">{verifiedEvent.booking.vehicleNumber}</span>
                {' · '}
                {verifiedEvent.booking.driverId?.name || 'Driver'}
              </span>
            </span>
            <span className="mono" style={{ fontSize: '0.78rem' }}>
              {verifiedEvent.booking.status.toUpperCase()} @ {verifiedEvent.timestamp}
            </span>
          </div>
        )}
      </section>

      {error && (
        <div className="alert alert-error" role="alert" aria-live="polite">
          <AlertIcon size={16} />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="panel mono muted" role="status" aria-live="polite">
          Loading entry/exit logs…
        </div>
      ) : bookings.length === 0 ? (
        <div className="panel">
          <p className="muted" style={{ margin: 0 }}>No bookings logged across your spaces yet.</p>
        </div>
      ) : (
        <>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Bay</th>
                  <th>Driver & Plate</th>
                  <th>Reserved Window</th>
                  <th>Pass Token</th>
                  <th>Entry / Exit Log</th>
                  <th>Fare</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleBookings.map((b) => (
                  <tr key={b._id}>
                    <td>
                      <strong>{b.spotId?.title || 'Bay'}</strong>
                      <div className="muted" style={{ fontSize: '0.78rem' }}>{b.spotId?.address}</div>
                    </td>
                    <td>
                      <div>{b.driverId?.name || 'Driver'}</div>
                      <div className="mono muted" style={{ fontSize: '0.78rem' }}>
                        <span translate="no">{b.vehicleNumber}</span> · {b.driverId?.phone}
                      </div>
                    </td>
                    <td className="mono" style={{ fontSize: '0.78rem' }}>
                      <div>{formatDateTime(b.startTime)}</div>
                      <div className="muted">→ {formatDateTime(b.endTime)}</div>
                    </td>
                    <td>
                      <code className="mono" translate="no" style={{ fontWeight: 700, color: 'var(--signal-emerald)' }}>
                        {b.qrCodeToken}
                      </code>
                    </td>
                    <td>
                      <span className={`signal-badge ${STATUS_SIGNAL[b.status] || 'signal-neutral'}`}>
                        {b.status.replace('_', ' ')}
                      </span>
                      {b.entryLog?.checkedInAt && (
                        <div className="mono muted" style={{ fontSize: '0.74rem', marginTop: '0.25rem' }}>
                          IN {formatTime(b.entryLog.checkedInAt)}
                        </div>
                      )}
                      {b.entryLog?.checkedOutAt && (
                        <div className="mono muted" style={{ fontSize: '0.74rem' }}>
                          OUT {formatTime(b.entryLog.checkedOutAt)}
                        </div>
                      )}
                    </td>
                    <td className="mono"><strong>{formatCurrency(b.totalAmount)}</strong></td>
                    <td>
                      <div className="badge-row">
                        {b.status === 'confirmed' && (
                          <>
                            <button
                              type="button"
                              className="btn btn-sm btn-primary"
                              disabled={verifying}
                              onClick={() => handleVerify('checkin', b.qrCodeToken)}
                            >
                              Check-In
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-crimson"
                              onClick={() => setCancelTarget(b)}
                            >
                              Cancel
                            </button>
                          </>
                        )}
                        {['checked_in', 'overstay'].includes(b.status) && (
                          <button
                            type="button"
                            className="btn btn-sm btn-amber"
                            disabled={verifying}
                            onClick={() => handleVerify('checkout', b.qrCodeToken)}
                          >
                            Check-Out
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {bookings.length > visibleCount && (
            <div style={{ marginTop: '1rem', display: 'flex', justifyContent: 'center' }}>
              <button
                type="button"
                className="btn btn-sm btn-outline"
                onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
              >
                Show {Math.min(PAGE_SIZE, bookings.length - visibleCount)} More ({bookings.length - visibleCount} remaining)
              </button>
            </div>
          )}
        </>
      )}

      <ConfirmModal
        open={Boolean(cancelTarget)}
        title="Cancel Driver Booking?"
        message={
          cancelTarget
            ? `Cancel reservation ${cancelTarget.qrCodeToken} for ${cancelTarget.vehicleNumber}? The bay slot will be released immediately.`
            : ''
        }
        confirmLabel="Cancel Booking"
        busy={cancelling}
        onConfirm={handleConfirmCancel}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}
