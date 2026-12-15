import { Fragment, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getAdminStats, getAdminUsers, getAdminSpots, getAdminReports, verifyAdminUser, verifyAdminSpot, updateAdminReport } from '../../services/adminService';
import { useDocumentMeta } from '../../hooks/useDocumentMeta';
import ConfirmModal from '../../components/ConfirmModal';
import { formatCurrency, formatRating } from '../../utils/format';
import {
  AlertIcon,
  CheckIcon,
  ChevronDownIcon,
  ShieldCheckIcon,
  StarIcon,
} from '../../components/Icons';

const PAGE_SIZE = 25;
const TAB_KEYS = ['stats', 'users', 'spots', 'reports'];

const REPORT_STATUSES = ['open', 'investigating', 'resolved', 'dismissed'];

const REPORT_SIGNAL = {
  open: 'signal-crimson',
  investigating: 'signal-amber',
  resolved: 'signal-emerald',
  dismissed: 'signal-neutral',
};

export default function AdminDashboard() {
  useDocumentMeta({
    title: 'Operations Console',
    description: 'Admin verification, bay audit, platform KPIs, and dispute moderation console.',
  });
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const activeTab = TAB_KEYS.includes(tabParam) ? tabParam : 'stats';
  const expandedReportId = searchParams.get('reportId') || null;

  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [spots, setSpots] = useState([]);
  const [reports, setReports] = useState([]);
  const [reportEdits, setReportEdits] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyActionId, setBusyActionId] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null);
  const [visibleCounts, setVisibleCounts] = useState({
    users: PAGE_SIZE,
    spots: PAGE_SIZE,
    reports: PAGE_SIZE,
  });

  const setActiveTab = (nextTab) => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', nextTab);
    if (nextTab !== 'reports') next.delete('reportId');
    setSearchParams(next, { replace: true });
  };

  const setExpandedReportId = (nextId) => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', 'reports');
    if (nextId) {
      next.set('reportId', nextId);
    } else {
      next.delete('reportId');
    }
    setSearchParams(next, { replace: true });
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [statsRes, usersRes, spotsRes, reportsRes] = await Promise.all([
        getAdminStats(),
        getAdminUsers(),
        getAdminSpots(),
        getAdminReports(),
      ]);
      setStats(statsRes.data.stats);
      setUsers(usersRes.data.users || []);
      setSpots(spotsRes.data.spots || []);
      const loadedReports = reportsRes.data.reports || [];
      setReports(loadedReports);

      const initialEdits = {};
      loadedReports.forEach((r) => {
        initialEdits[r._id] = { status: r.status, adminNotes: r.adminNotes || '' };
      });
      setReportEdits(initialEdits);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load platform metrics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const executeVerifyUser = async (user) => {
    setBusyActionId(user._id);
    setError('');
    setNotice('');
    try {
      const { data } = await verifyAdminUser(user._id, {
        isVerified: !user.isVerified,
      });
      setUsers((prev) => prev.map((u) => (u._id === user._id ? data.user : u)));
      setNotice(`${user.name} verification set to ${data.user.isVerified ? 'verified' : 'unverified'}.`);
      setConfirmAction(null);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update user verification.');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleVerifyUser = (user) => {
    if (user.isVerified) {
      setConfirmAction({ type: 'user', target: user });
      return;
    }
    executeVerifyUser(user);
  };

  const executeVerifySpot = async (spot) => {
    setBusyActionId(spot._id);
    setError('');
    setNotice('');
    try {
      const { data } = await verifyAdminSpot(spot._id, {
        isVerified: !spot.isVerified,
      });
      setSpots((prev) =>
        prev.map((s) => (s._id === spot._id ? { ...s, isVerified: data.spot.isVerified } : s))
      );
      setNotice(`"${spot.title}" verification set to ${data.spot.isVerified ? 'verified' : 'unverified'}.`);
      setConfirmAction(null);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update bay verification.');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleVerifySpot = (spot) => {
    if (spot.isVerified) {
      setConfirmAction({ type: 'spot', target: spot });
      return;
    }
    executeVerifySpot(spot);
  };

  const handleSaveReport = async (reportId) => {
    const edit = reportEdits[reportId];
    if (!edit) return;
    setError('');
    setNotice('');
    try {
      const { data } = await updateAdminReport(reportId, {
        status: edit.status,
        adminNotes: edit.adminNotes,
      });
      setReports((prev) =>
        prev.map((r) =>
          r._id === reportId
            ? { ...r, status: data.report.status, adminNotes: data.report.adminNotes }
            : r
        )
      );
      const statsRes = await getAdminStats();
      setStats(statsRes.data.stats);
      setNotice('Dispute resolution saved.');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update report.');
    }
  };

  return (
    <div className="container">
      <div className="page-header">
        <div>
          <div className="micro-label">Platform Operations</div>
          <h1 className="page-title">Admin Control Center</h1>
          <p className="page-subtitle">High-density verification, bay audit, and dispute resolution console.</p>
        </div>
        <button type="button" className="btn btn-outline" onClick={loadAll} disabled={loading}>
          Refresh Data
        </button>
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

      <div className="tabs" role="tablist" aria-label="Operations sections">
        {[
          { key: 'stats', label: 'KPI Overview' },
          { key: 'users', label: `Users (${users.length})` },
          { key: 'spots', label: `Bays (${spots.length})` },
          { key: 'reports', label: `Disputes (${reports.length})` },
        ].map((tab, index, list) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            id={`admin-tab-${tab.key}`}
            aria-selected={activeTab === tab.key}
            aria-controls={`admin-panel-${tab.key}`}
            tabIndex={activeTab === tab.key ? 0 : -1}
            className={`tab ${activeTab === tab.key ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.key)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight') {
                const next = list[(index + 1) % list.length];
                setActiveTab(next.key);
                document.getElementById(`admin-tab-${next.key}`)?.focus();
              } else if (e.key === 'ArrowLeft') {
                const prev = list[(index - 1 + list.length) % list.length];
                setActiveTab(prev.key);
                document.getElementById(`admin-tab-${prev.key}`)?.focus();
              }
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading && !stats ? (
        <div className="panel mono muted" role="status" aria-live="polite">
          Loading operations data…
        </div>
      ) : (
        <>
          {activeTab === 'stats' && stats && (
            <section
              id="admin-panel-stats"
              role="tabpanel"
              aria-labelledby="admin-tab-stats"
              className="kpi-strip"
            >
              <div className="kpi-card">
                <div className="micro-label">Registered Accounts</div>
                <div className="kpi-value">{stats.totalUsers}</div>
              </div>
              <div className="kpi-card">
                <div className="micro-label">Listed Parking Bays</div>
                <div className="kpi-value">{stats.totalSpots}</div>
              </div>
              <div className="kpi-card">
                <div className="micro-label">Active Reservations</div>
                <div className="kpi-value" style={{ color: 'var(--signal-emerald)' }}>{stats.activeBookings}</div>
              </div>
              <div className="kpi-card">
                <div className="micro-label">Open Disputes</div>
                <div className="kpi-value" style={{ color: stats.openReports > 0 ? 'var(--signal-crimson)' : 'var(--text-primary)' }}>
                  {stats.openReports}
                </div>
              </div>
            </section>
          )}

          {activeTab === 'users' && (
            <div id="admin-panel-users" role="tabpanel" aria-labelledby="admin-tab-users">
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Operator</th>
                      <th>Contact</th>
                      <th>Role</th>
                      <th>Trust</th>
                      <th>Verification</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.slice(0, visibleCounts.users).map((u) => (
                      <tr key={u._id}>
                        <td><strong>{u.name}</strong></td>
                        <td>
                          <div>{u.email}</div>
                          <div className="mono muted" style={{ fontSize: '0.78rem' }}>{u.phone}</div>
                        </td>
                        <td><span className="signal-badge signal-neutral" translate="no">{u.role}</span></td>
                        <td className="mono">
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                            <StarIcon size={12} filled />
                            <span>{formatRating(u.trustScore ?? 5)} ({u.totalRatings || 0})</span>
                          </span>
                        </td>
                        <td>
                          <span className={`signal-badge ${u.isVerified ? 'signal-emerald' : 'signal-amber'}`}>
                            <ShieldCheckIcon size={12} />
                            <span>{u.isVerified ? 'Verified' : 'Unverified'}</span>
                          </span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className={`btn btn-sm ${u.isVerified ? 'btn-outline' : 'btn-primary'}`}
                            disabled={busyActionId === u._id}
                            onClick={() => handleVerifyUser(u)}
                          >
                            {busyActionId === u._id ? 'Updating…' : u.isVerified ? 'Revoke' : 'Verify'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {users.length > visibleCounts.users && (
                <div style={{ marginTop: '1rem', display: 'flex', justifyContent: 'center' }}>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline"
                    onClick={() =>
                      setVisibleCounts((prev) => ({ ...prev, users: prev.users + PAGE_SIZE }))
                    }
                  >
                    Show {Math.min(PAGE_SIZE, users.length - visibleCounts.users)} More
                  </button>
                </div>
              )}
            </div>
          )}

          {activeTab === 'spots' && (
            <div id="admin-panel-spots" role="tabpanel" aria-labelledby="admin-tab-spots">
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Bay Listing</th>
                      <th>Host</th>
                      <th>Tariff & Slots</th>
                      <th>Online</th>
                      <th>Audit Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {spots.slice(0, visibleCounts.spots).map((s) => (
                      <tr key={s._id}>
                        <td>
                          <strong>{s.title}</strong>
                          <div className="muted" style={{ fontSize: '0.78rem' }}>{s.address}</div>
                        </td>
                        <td>
                          <div>{s.ownerId?.name || 'Owner'}</div>
                          <div className="muted" style={{ fontSize: '0.78rem' }}>{s.ownerId?.email}</div>
                        </td>
                        <td className="mono">{formatCurrency(s.hourlyRate)}/hr · {s.totalSlots}</td>
                        <td>
                          <span className={`signal-badge ${s.isActive ? 'signal-emerald' : 'signal-neutral'}`}>
                            {s.isActive ? 'Online' : 'Offline'}
                          </span>
                        </td>
                        <td>
                          <span className={`signal-badge ${s.isVerified ? 'signal-emerald' : 'signal-amber'}`}>
                            <ShieldCheckIcon size={12} />
                            <span>{s.isVerified ? 'Verified' : 'Pending'}</span>
                          </span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className={`btn btn-sm ${s.isVerified ? 'btn-outline' : 'btn-primary'}`}
                            disabled={busyActionId === s._id}
                            onClick={() => handleVerifySpot(s)}
                          >
                            {busyActionId === s._id ? 'Updating…' : s.isVerified ? 'Unverify' : 'Verify Bay'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {spots.length > visibleCounts.spots && (
                <div style={{ marginTop: '1rem', display: 'flex', justifyContent: 'center' }}>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline"
                    onClick={() =>
                      setVisibleCounts((prev) => ({ ...prev, spots: prev.spots + PAGE_SIZE }))
                    }
                  >
                    Show {Math.min(PAGE_SIZE, spots.length - visibleCounts.spots)} More
                  </button>
                </div>
              )}
            </div>
          )}

          {activeTab === 'reports' && (
            <div id="admin-panel-reports" role="tabpanel" aria-labelledby="admin-tab-reports">
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Status</th>
                      <th>Reason</th>
                      <th>Reporter</th>
                      <th>Context</th>
                      <th>Drawer</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reports.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="muted">No dispute reports filed.</td>
                      </tr>
                    ) : (
                      reports.slice(0, visibleCounts.reports).map((r) => {
                        const isOpen = expandedReportId === r._id;
                        const edit = reportEdits[r._id] || { status: r.status, adminNotes: r.adminNotes || '' };
                        return (
                          <Fragment key={r._id}>
                            <tr>
                              <td>
                                <span className={`signal-badge ${REPORT_SIGNAL[r.status] || 'signal-neutral'}`}>
                                  {r.status}
                                </span>
                              </td>
                              <td>
                                <strong>{r.reason}</strong>
                                <div className="muted" style={{ fontSize: '0.8rem' }}>{r.description}</div>
                              </td>
                              <td>
                                <div>{r.reporterId?.name || 'User'}</div>
                                <div className="muted" style={{ fontSize: '0.78rem' }}>{r.reporterId?.email}</div>
                              </td>
                              <td className="mono" style={{ fontSize: '0.78rem' }}>
                                {r.spotId?.title || '—'}
                                {r.bookingId?.qrCodeToken ? (
                                  <>
                                    {' · '}
                                    <span translate="no">{r.bookingId.qrCodeToken}</span>
                                  </>
                                ) : null}
                              </td>
                              <td>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline"
                                  aria-expanded={isOpen}
                                  onClick={() => setExpandedReportId(isOpen ? null : r._id)}
                                >
                                  <span>{isOpen ? 'Close' : 'Resolve'}</span>
                                  <ChevronDownIcon size={14} />
                                </button>
                              </td>
                            </tr>
                            {isOpen && (
                              <tr>
                                <td colSpan={5} style={{ background: 'var(--bg-asphalt)' }}>
                                  <div className="form-row" style={{ alignItems: 'end', padding: '0.5rem 0' }}>
                                    <div className="form-group">
                                      <label className="form-label" htmlFor={`rep-status-${r._id}`}>
                                        Resolution Status
                                      </label>
                                      <select
                                        id={`rep-status-${r._id}`}
                                        name="status"
                                        className="select"
                                        value={edit.status}
                                        onChange={(e) =>
                                          setReportEdits((prev) => ({
                                            ...prev,
                                            [r._id]: { ...edit, status: e.target.value },
                                          }))
                                        }
                                      >
                                        {REPORT_STATUSES.map((st) => (
                                          <option key={st} value={st}>{st}</option>
                                        ))}
                                      </select>
                                    </div>

                                    <div className="form-group">
                                      <label className="form-label" htmlFor={`rep-notes-${r._id}`}>
                                        Admin Notes
                                      </label>
                                      <input
                                        id={`rep-notes-${r._id}`}
                                        name="adminNotes"
                                        type="text"
                                        className="input"
                                        value={edit.adminNotes}
                                        onChange={(e) =>
                                          setReportEdits((prev) => ({
                                            ...prev,
                                            [r._id]: { ...edit, adminNotes: e.target.value },
                                          }))
                                        }
                                        placeholder="Document resolution action…"
                                      />
                                    </div>

                                    <div className="form-group">
                                      <button
                                        type="button"
                                        className="btn btn-primary"
                                        onClick={() => handleSaveReport(r._id)}
                                      >
                                        Save Resolution
                                      </button>
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </Fragment>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              {reports.length > visibleCounts.reports && (
                <div style={{ marginTop: '1rem', display: 'flex', justifyContent: 'center' }}>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline"
                    onClick={() =>
                      setVisibleCounts((prev) => ({ ...prev, reports: prev.reports + PAGE_SIZE }))
                    }
                  >
                    Show {Math.min(PAGE_SIZE, reports.length - visibleCounts.reports)} More
                  </button>
                </div>
              )}
            </div>
          )}
        </>
      )}

      <ConfirmModal
        open={Boolean(confirmAction)}
        title={
          confirmAction?.type === 'user'
            ? 'Revoke Account Verification?'
            : 'Unverify Parking Bay?'
        }
        message={
          confirmAction?.type === 'user'
            ? `Revoke verified status for ${confirmAction.target.name}?`
            : confirmAction?.type === 'spot'
            ? `Remove verified badge from "${confirmAction.target.title}"?`
            : ''
        }
        confirmLabel={confirmAction?.type === 'user' ? 'Revoke Verification' : 'Unverify Bay'}
        busy={Boolean(confirmAction && busyActionId === confirmAction.target._id)}
        onConfirm={() => {
          if (!confirmAction) return;
          if (confirmAction.type === 'user') executeVerifyUser(confirmAction.target);
          else executeVerifySpot(confirmAction.target);
        }}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
}
