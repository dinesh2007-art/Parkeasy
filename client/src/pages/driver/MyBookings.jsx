import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getDriverBookings, cancelBooking, submitReview, submitReport } from '../../services/bookingService';
import { Reveal } from '../../hooks/useReveal';
import { useDocumentMeta } from '../../hooks/useDocumentMeta';
import ConfirmModal from '../../components/ConfirmModal';
import { formatCurrency, formatDateTime } from '../../utils/format';
import {
  AlertIcon,
  CheckIcon,
  ClockIcon,
  CloseIcon,
  PinIcon,
  QrViewfinderIcon,
  SearchIcon,
  StarIcon,
} from '../../components/Icons';

const STATUS_SIGNAL = {
  confirmed: 'signal-emerald',
  checked_in: 'signal-amber',
  completed: 'signal-emerald',
  cancelled: 'signal-neutral',
  overstay: 'signal-crimson',
};

function BookingTimeline({ status }) {
  if (status === 'cancelled') {
    return (
      <div className="timeline">
        <span className="timeline-step danger">Cancelled</span>
      </div>
    );
  }

  const checkedInReached = ['checked_in', 'completed', 'overstay'].includes(status);
  const completedReached = status === 'completed';
  const isOverstay = status === 'overstay';

  return (
    <div className="timeline">
      <span className="timeline-step done">
        <CheckIcon size={12} />
        <span>Confirmed</span>
      </span>
      <span className={`timeline-connector ${checkedInReached ? 'done' : ''}`} />
      <span className={`timeline-step ${isOverstay ? 'danger' : checkedInReached ? 'done' : ''}`}>
        <ClockIcon size={12} />
        <span>{isOverstay ? 'Overstay' : 'Checked In'}</span>
      </span>
      <span className={`timeline-connector ${completedReached ? 'done' : ''}`} />
      <span className={`timeline-step ${completedReached ? 'done' : ''}`}>
        <CheckIcon size={12} />
        <span>Completed</span>
      </span>
    </div>
  );
}

export default function MyBookings() {
  useDocumentMeta({
    title: 'My Parking Passes',
    description: 'View your active QR parking passes, check-in/check-out status, and trip history.',
  });
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [reviewTarget, setReviewTarget] = useState(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [reviewedIds, setReviewedIds] = useState(() => new Set());

  const [reportTarget, setReportTarget] = useState(null);
  const [reason, setReason] = useState('Access Issue');
  const [description, setDescription] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [submittingModal, setSubmittingModal] = useState(false);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await getDriverBookings();
      setBookings(data.bookings || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load parking passes.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  useEffect(() => {
    if (!reviewTarget && !reportTarget) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !submittingModal) {
        setReviewTarget(null);
        setReportTarget(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [reviewTarget, reportTarget, submittingModal]);

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    setError('');
    setNotice('');
    try {
      await cancelBooking(cancelTarget._id);
      setNotice('Reservation cancelled and slot released.');
      setCancelTarget(null);
      loadBookings();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to cancel reservation.');
    } finally {
      setCancelling(false);
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!reviewTarget) return;
    if (honeypot) {
      setError('Submission blocked by spam protection.');
      return;
    }
    setSubmittingModal(true);
    setError('');
    try {
      await submitReview( {
        bookingId: reviewTarget._id,
        rating: Number(rating),
        comment,
        website: honeypot,
      });
      setReviewedIds((prev) => new Set(prev).add(reviewTarget._id));
      setNotice('Review submitted. Spot and host trust scores updated.');
      setReviewTarget(null);
      setComment('');
      setRating(5);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to submit review.');
    } finally {
      setSubmittingModal(false);
    }
  };

  const handleSubmitReport = async (e) => {
    e.preventDefault();
    if (!reportTarget) return;
    if (honeypot || description.trim().length < 10) {
      setError(
        honeypot
          ? 'Submission blocked by spam protection.'
          : 'Please enter at least 10 characters describing the incident.'
      );
      return;
    }
    setSubmittingModal(true);
    setError('');
    try {
      await submitReport( {
        bookingId: reportTarget._id,
        spotId: reportTarget.spotId?._id || reportTarget.spotId,
        reason,
        description,
        website: honeypot,
      });
      setNotice('Dispute report filed for admin review.');
      setReportTarget(null);
      setDescription('');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to file report.');
    } finally {
      setSubmittingModal(false);
    }
  };

  return (
    <div className="container">
      <div className="page-header">
        <div>
          <div className="micro-label">Driver Pass Wallet</div>
          <h1 className="page-title">Digital Parking Passes</h1>
          <p className="page-subtitle">Present your 16-character gate token to the host upon arrival and exit.</p>
        </div>
        <Link to="/search" className="btn btn-primary">
          <SearchIcon size={15} />
          <span>Find Another Bay</span>
        </Link>
      </div>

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
          Loading your digital passes…
        </div>
      ) : bookings.length === 0 ? (
        <div className="panel">
          <p className="muted" style={{ margin: 0 }}>
            No passes issued yet. <Link to="/search">Scan nearby bays</Link> to reserve a slot.
          </p>
        </div>
      ) : (
        <div className="form-stack" style={{ gap: '1.15rem' }}>
          {bookings.map((b, idx) => (
            <Reveal key={b._id} delay={Math.min(idx * 50, 250)}>
              <article className="ticket-pass">
                <div className="ticket-main">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <div className="badge-row">
                      <span className={`signal-badge ${STATUS_SIGNAL[b.status] || 'signal-neutral'}`}>
                        {b.status.replace('_', ' ')}
                      </span>
                      <span className="signal-badge signal-neutral" translate="no">{b.vehicleNumber}</span>
                    </div>
                    <span className="mono" style={{ fontSize: '1.1rem', fontWeight: 700 }}>
                      {formatCurrency(b.totalAmount)}
                    </span>
                  </div>

                  <div>
                    <h2 className="line-clamp-2" style={{ margin: '0 0 0.2rem', fontSize: '1.2rem' }}>
                      {b.spotId?.title || 'Reserved Bay'}
                    </h2>
                    <p className="muted" style={{ margin: 0, fontSize: '0.86rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                      <PinIcon size={13} />
                      <span>{b.spotId?.address}</span>
                    </p>
                  </div>

                  <div className="mono" style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    {formatDateTime(b.startTime)} → {formatDateTime(b.endTime)}
                  </div>

                  <BookingTimeline status={b.status} />

                  {(b.entryLog?.checkedInAt || b.entryLog?.checkedOutAt) && (
                    <div className="mono" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      {b.entryLog?.checkedInAt && `Gate In: ${formatDateTime(b.entryLog.checkedInAt)} `}
                      {b.entryLog?.checkedOutAt && `· Gate Out: ${formatDateTime(b.entryLog.checkedOutAt)}`}
                    </div>
                  )}
                </div>

                <div className="ticket-perforation" aria-hidden="true" />

                <div className="ticket-stub">
                  <div>
                    <div className="micro-label" style={{ marginBottom: '0.4rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <QrViewfinderIcon size={13} />
                      <span>Gate Verification Pass</span>
                    </div>
                    <div className="qr-scanner-box">
                      {['confirmed', 'checked_in', 'overstay'].includes(b.status) && (
                        <div className="qr-scan-beam" aria-hidden="true" />
                      )}
                      <div className="qr-token-text" translate="no">{b.qrCodeToken}</div>
                    </div>
                  </div>

                  <div className="badge-row" style={{ justifyContent: 'flex-end' }}>
                    {b.status === 'confirmed' && (
                      <button type="button" className="btn btn-sm btn-crimson" onClick={() => setCancelTarget(b)}>
                        Cancel Pass
                      </button>
                    )}
                    {b.status === 'completed' && !reviewedIds.has(b._id) && (
                      <button type="button" className="btn btn-sm btn-primary" onClick={() => setReviewTarget(b)}>
                        <StarIcon size={13} />
                        <span>Rate Stay</span>
                      </button>
                    )}
                    <button type="button" className="btn btn-sm btn-outline" onClick={() => setReportTarget(b)}>
                      <AlertIcon size={13} />
                      <span>Report</span>
                    </button>
                  </div>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      )}

      <ConfirmModal
        open={Boolean(cancelTarget)}
        title="Cancel Parking Pass?"
        message={
          cancelTarget
            ? `Release your reserved bay at ${cancelTarget.spotId?.title || 'this space'} (${cancelTarget.vehicleNumber})? This action cannot be undone.`
            : ''
        }
        confirmLabel="Cancel Pass"
        busy={cancelling}
        onConfirm={handleConfirmCancel}
        onCancel={() => setCancelTarget(null)}
      />

      {reviewTarget && (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget && !submittingModal) setReviewTarget(null);
          }}
        >
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="review-modal-title">
            <div className="modal-header">
              <h2 id="review-modal-title" className="panel-title">Rate {reviewTarget.spotId?.title}</h2>
              <button
                type="button"
                className="btn btn-sm btn-outline modal-close-btn"
                aria-label="Close review modal"
                onClick={() => setReviewTarget(null)}
              >
                <CloseIcon size={14} />
              </button>
            </div>
            <form onSubmit={handleSubmitReview} className="form-stack">
              <div className="hp-field" aria-hidden="true">
                <label htmlFor="rev-website">Website</label>
                <input
                  id="rev-website"
                  name="website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="rev-score">Score (1–5)</label>
                <select
                  id="rev-score"
                  name="rating"
                  className="select mono"
                  value={rating}
                  onChange={(e) => setRating(Number(e.target.value))}
                >
                  {[5, 4, 3, 2, 1].map((v) => (
                    <option key={v} value={v}>{v}.0 Stars</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="rev-note">Feedback</label>
                <textarea
                  id="rev-note"
                  name="comment"
                  rows={3}
                  className="textarea"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Comment on bay access, lighting, and host check-in…"
                />
              </div>
              <button type="submit" className="btn btn-primary" disabled={submittingModal}>
                {submittingModal ? 'Publishing…' : 'Submit Review'}
              </button>
            </form>
          </div>
        </div>
      )}

      {reportTarget && (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget && !submittingModal) setReportTarget(null);
          }}
        >
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="report-modal-title">
            <div className="modal-header">
              <h2 id="report-modal-title" className="panel-title">File Dispute Report</h2>
              <button
                type="button"
                className="btn btn-sm btn-outline modal-close-btn"
                aria-label="Close dispute report modal"
                onClick={() => setReportTarget(null)}
              >
                <CloseIcon size={14} />
              </button>
            </div>
            <form onSubmit={handleSubmitReport} className="form-stack">
              <div className="hp-field" aria-hidden="true">
                <label htmlFor="rep-website">Website</label>
                <input
                  id="rep-website"
                  name="website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="rep-reason">Category</label>
                <select
                  id="rep-reason"
                  name="reason"
                  className="select"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                >
                  <option value="Access Issue">Access Issue</option>
                  <option value="Slot Occupied">Slot Already Occupied</option>
                  <option value="Safety Concern">Safety Concern</option>
                  <option value="Billing Dispute">Billing Dispute</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="rep-desc">Incident Details</label>
                <textarea
                  id="rep-desc"
                  name="description"
                  rows={3}
                  className="textarea"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Provide specific details for operations review…"
                  required
                />
              </div>
              <button type="submit" className="btn btn-crimson" disabled={submittingModal}>
                {submittingModal ? 'Submitting…' : 'Submit Report'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
