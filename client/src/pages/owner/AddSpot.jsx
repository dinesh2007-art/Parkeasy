import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { createSpot } from '../../services/spotService';
import { useDocumentMeta } from '../../hooks/useDocumentMeta';
import { AlertIcon, ArrowLeftIcon, PlusIcon, RadarIcon } from '../../components/Icons';

const VEHICLE_OPTIONS = ['2-wheeler', 'hatchback', 'sedan', 'suv', 'ev'];

export default function AddSpot() {
  useDocumentMeta({
    title: 'Add Parking Bay',
    description: 'List a new parking bay with coordinates, slot capacity, hourly rate, and vehicle compatibility.',
  });
  const navigate = useNavigate();

  const [form, setForm] = useState({
    title: '',
    description: '',
    address: '',
    lat: '17.4435',
    lng: '78.3772',
    hourlyRate: '50',
    totalSlots: '2',
    open: '06:00',
    close: '23:00',
    photoUrl: '',
  });
  const [vehicleTypes, setVehicleTypes] = useState(['hatchback', 'sedan']);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isDirty =
    Boolean(form.title || form.description || form.address || form.photoUrl) && !submitting;

  useEffect(() => {
    if (!isDirty) return undefined;
    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const toggleVehicleType = (type) => {
    setVehicleTypes((prev) => {
      const next = prev.includes(type) ? prev.filter((item) => item !== type) : [...prev, type];
      if (next.length > 0 && fieldErrors.vehicleTypes) {
        setFieldErrors((fe) => ({ ...fe, vehicleTypes: '' }));
      }
      return next;
    });
  };

  const handleUseLocation = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is unavailable in this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((prev) => ({
          ...prev,
          lat: pos.coords.latitude.toFixed(6),
          lng: pos.coords.longitude.toFixed(6),
        }));
      },
      () => setError('Unable to retrieve device coordinates.')
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const nextErrors = {};
    if (form.title.trim().length < 3) {
      nextErrors.title = 'Enter a bay title of at least 3 characters.';
    }
    if (form.address.trim().length < 5) {
      nextErrors.address = 'Enter a full street address.';
    }
    const latNum = Number(form.lat);
    const lngNum = Number(form.lng);
    if (!Number.isFinite(latNum) || latNum < -90 || latNum > 90) {
      nextErrors.lat = 'Latitude must be between -90 and 90.';
    }
    if (!Number.isFinite(lngNum) || lngNum < -180 || lngNum > 180) {
      nextErrors.lng = 'Longitude must be between -180 and 180.';
    }
    if (!Number.isFinite(Number(form.hourlyRate)) || Number(form.hourlyRate) < 0) {
      nextErrors.hourlyRate = 'Hourly rate cannot be negative.';
    }
    if (!Number.isInteger(Number(form.totalSlots)) || Number(form.totalSlots) < 1) {
      nextErrors.totalSlots = 'Total bays must be at least 1.';
    }
    if (form.photoUrl.trim()) {
      try {
        const parsed = new URL(form.photoUrl.trim());
        if (!['http:', 'https:'].includes(parsed.protocol)) {
          nextErrors.photoUrl = 'Photo URL must start with http:// or https://.';
        }
      } catch {
        nextErrors.photoUrl = 'Enter a valid URL.';
      }
    }
    if (vehicleTypes.length === 0) {
      nextErrors.vehicleTypes = 'Select at least one supported vehicle class.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setError('Please correct the highlighted fields below.');
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      await createSpot( {
        title: form.title,
        description: form.description,
        address: form.address,
        location: {
          type: 'Point',
          coordinates: [Number(form.lng), Number(form.lat)],
        },
        vehicleTypes,
        hourlyRate: Number(form.hourlyRate),
        totalSlots: Number(form.totalSlots),
        operatingHours: {
          open: form.open,
          close: form.close,
        },
        photos: form.photoUrl.trim() ? [form.photoUrl.trim()] : [],
      });
      navigate('/owner');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to publish bay.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container">
      <div className="page-header">
        <div>
          <Link to="/owner" className="muted" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <ArrowLeftIcon size={14} />
            <span>Back to Owner Console</span>
          </Link>
          <h1 className="page-title">Register Parking Bay</h1>
          <p className="page-subtitle">Provision coordinates, capacity, tariffs, and supported vehicle classes.</p>
        </div>
      </div>

      <section className="panel" style={{ maxWidth: '780px' }}>
        {error && (
          <div className="alert alert-error" role="alert" aria-live="polite">
            <AlertIcon size={16} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="form-stack" noValidate>
          <div className="form-group">
            <label className="form-label" htmlFor="add-title">Bay Name / Title</label>
            <input
              id="add-title"
              name="title"
              type="text"
              className="input"
              value={form.title}
              onChange={handleChange}
              placeholder="Cyber Towers Shaded Stilt Bay…"
              autoComplete="off"
              aria-invalid={Boolean(fieldErrors.title)}
              aria-describedby={fieldErrors.title ? 'add-title-err' : undefined}
              required
            />
            {fieldErrors.title && (
              <span id="add-title-err" className="field-error">{fieldErrors.title}</span>
            )}
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="add-address">Street Address</label>
            <input
              id="add-address"
              name="address"
              type="text"
              className="input"
              value={form.address}
              onChange={handleChange}
              placeholder="Plot 14, Madhapur Main Road, HITEC City, Hyderabad…"
              autoComplete="street-address"
              aria-invalid={Boolean(fieldErrors.address)}
              aria-describedby={fieldErrors.address ? 'add-address-err' : undefined}
              required
            />
            {fieldErrors.address && (
              <span id="add-address-err" className="field-error">{fieldErrors.address}</span>
            )}
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="add-desc">Access Notes & Security</label>
            <textarea
              id="add-desc"
              name="description"
              rows={3}
              className="textarea"
              value={form.description}
              onChange={handleChange}
              placeholder="CCTV coverage, security gate clearance, EV charger availability…"
            />
          </div>

          <div className="form-row" style={{ alignItems: 'end' }}>
            <div className="form-group">
              <label className="form-label" htmlFor="add-lat">Latitude</label>
              <input
                id="add-lat"
                name="lat"
                type="number"
                step="any"
                inputMode="decimal"
                className="input mono"
                value={form.lat}
                onChange={handleChange}
                aria-invalid={Boolean(fieldErrors.lat)}
                aria-describedby={fieldErrors.lat ? 'add-lat-err' : undefined}
                required
              />
              {fieldErrors.lat && (
                <span id="add-lat-err" className="field-error">{fieldErrors.lat}</span>
              )}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="add-lng">Longitude</label>
              <input
                id="add-lng"
                name="lng"
                type="number"
                step="any"
                inputMode="decimal"
                className="input mono"
                value={form.lng}
                onChange={handleChange}
                aria-invalid={Boolean(fieldErrors.lng)}
                aria-describedby={fieldErrors.lng ? 'add-lng-err' : undefined}
                required
              />
              {fieldErrors.lng && (
                <span id="add-lng-err" className="field-error">{fieldErrors.lng}</span>
              )}
            </div>

            <div className="form-group">
              <button type="button" className="btn btn-outline" onClick={handleUseLocation}>
                <RadarIcon size={15} />
                <span>Detect Coordinates</span>
              </button>
            </div>
          </div>

          <fieldset className="form-group" style={{ border: 'none', margin: 0, padding: 0 }}>
            <legend className="form-label" style={{ marginBottom: '0.38rem' }}>Supported Vehicle Classes</legend>
            <div className="checkbox-group">
              {VEHICLE_OPTIONS.map((type) => {
                const selected = vehicleTypes.includes(type);
                return (
                  <label key={type} className={`checkbox-pill ${selected ? 'selected' : ''}`} translate="no">
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={() => toggleVehicleType(type)}
                      style={{ accentColor: 'var(--signal-emerald)' }}
                    />
                    <span>{type}</span>
                  </label>
                );
              })}
            </div>
            {fieldErrors.vehicleTypes && (
              <span className="field-error">{fieldErrors.vehicleTypes}</span>
            )}
          </fieldset>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label" htmlFor="add-rate">Hourly Rate (₹)</label>
              <input
                id="add-rate"
                name="hourlyRate"
                type="number"
                min="0"
                inputMode="numeric"
                className="input mono"
                value={form.hourlyRate}
                onChange={handleChange}
                aria-invalid={Boolean(fieldErrors.hourlyRate)}
                aria-describedby={fieldErrors.hourlyRate ? 'add-rate-err' : undefined}
                required
              />
              {fieldErrors.hourlyRate && (
                <span id="add-rate-err" className="field-error">{fieldErrors.hourlyRate}</span>
              )}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="add-slots">Total Bays</label>
              <input
                id="add-slots"
                name="totalSlots"
                type="number"
                min="1"
                inputMode="numeric"
                className="input mono"
                value={form.totalSlots}
                onChange={handleChange}
                aria-invalid={Boolean(fieldErrors.totalSlots)}
                aria-describedby={fieldErrors.totalSlots ? 'add-slots-err' : undefined}
                required
              />
              {fieldErrors.totalSlots && (
                <span id="add-slots-err" className="field-error">{fieldErrors.totalSlots}</span>
              )}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="add-open">Gate Opens</label>
              <input
                id="add-open"
                name="open"
                type="time"
                className="input mono"
                value={form.open}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="add-close">Gate Closes</label>
              <input
                id="add-close"
                name="close"
                type="time"
                className="input mono"
                value={form.close}
                onChange={handleChange}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="add-photo">Bay Photo URL (optional)</label>
            <input
              id="add-photo"
              name="photoUrl"
              type="url"
              className="input"
              value={form.photoUrl}
              onChange={handleChange}
              placeholder="https://example.com/bay-photo.jpg…"
              autoComplete="off"
              spellCheck={false}
              aria-invalid={Boolean(fieldErrors.photoUrl)}
              aria-describedby={fieldErrors.photoUrl ? 'add-photo-err' : undefined}
            />
            {fieldErrors.photoUrl && (
              <span id="add-photo-err" className="field-error">{fieldErrors.photoUrl}</span>
            )}
          </div>

          <div className="badge-row">
            <button type="submit" className="btn btn-primary btn-lg" disabled={submitting}>
              <PlusIcon size={15} />
              <span>{submitting ? 'Provisioning Bay…' : 'Publish Bay'}</span>
            </button>
            <Link to="/owner" className="btn btn-outline btn-lg">Cancel</Link>
          </div>
        </form>
      </section>
    </div>
  );
}
