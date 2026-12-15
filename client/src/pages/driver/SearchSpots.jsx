import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getNearbySpots } from '../../services/spotService';
import SpotCard from '../../components/SpotCard';
import { Reveal } from '../../hooks/useReveal';
import { useDocumentMeta } from '../../hooks/useDocumentMeta';
import { trackEvent } from '../../utils/analytics';
import { formatDistanceKm, formatTime } from '../../utils/format';
import { AlertIcon, ClockIcon, PinIcon, RadarIcon, SearchIcon } from '../../components/Icons';

const HYDERABAD_ZONES = [
  { label: 'Hitech City', lat: '17.4435', lng: '78.3772' },
  { label: 'Gachibowli', lat: '17.4401', lng: '78.3489' },
  { label: 'Banjara Hills', lat: '17.4156', lng: '78.4347' },
];

const VEHICLE_TYPES = ['2-wheeler', 'hatchback', 'sedan', 'suv', 'ev'];

const toLocalDatetimeInput = (date) => {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
};

export default function SearchSpots() {
  useDocumentMeta({
    title: 'Find Parking Bays',
    description: 'Search live parking bay availability by location, radius, vehicle class, and booking window.',
  });
  const [searchParams, setSearchParams] = useSearchParams();
  const [defaultWindow] = useState(() => {
    const startDate = new Date(Date.now() + 15 * 60 * 1000);
    const endDate = new Date(startDate.getTime() + 2 * 60 * 60 * 1000);
    return {
      start: toLocalDatetimeInput(startDate),
      end: toLocalDatetimeInput(endDate),
    };
  });

  const [lat, setLat] = useState(() => searchParams.get('lat') || '17.4435');
  const [lng, setLng] = useState(() => searchParams.get('lng') || '78.3772');
  const [radiusKm, setRadiusKm] = useState(() => {
    const parsed = Number(searchParams.get('radiusKm'));
    return parsed >= 1 && parsed <= 25 ? parsed : 10;
  });
  const [start, setStart] = useState(() => searchParams.get('start') || defaultWindow.start);
  const [end, setEnd] = useState(() => searchParams.get('end') || defaultWindow.end);
  const [vehicleType, setVehicleType] = useState(() => searchParams.get('vehicleType') || '');

  const [spots, setSpots] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState(null);

  useEffect(() => {
    const next = new URLSearchParams();
    if (lat) next.set('lat', lat);
    if (lng) next.set('lng', lng);
    next.set('radiusKm', String(radiusKm));
    if (start) next.set('start', start);
    if (end) next.set('end', end);
    if (vehicleType) next.set('vehicleType', vehicleType);
    if (next.toString() !== searchParams.toString()) {
      setSearchParams(next, { replace: true });
    }
  }, [lat, lng, radiusKm, start, end, vehicleType, searchParams, setSearchParams]);

  const fetchSpots = useCallback(async () => {
    const latNum = Number(lat);
    const lngNum = Number(lng);
    if (!Number.isFinite(latNum) || latNum < -90 || latNum > 90) {
      setError('Latitude must be between -90 and 90.');
      return;
    }
    if (!Number.isFinite(lngNum) || lngNum < -180 || lngNum > 180) {
      setError('Longitude must be between -180 and 180.');
      return;
    }
    if (start && end && new Date(start) >= new Date(end)) {
      setError('Exit window must be later than entry window.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const params = { lat, lng, radiusKm };
      if (start && end) {
        params.start = new Date(start).toISOString();
        params.end = new Date(end).toISOString();
      }
      if (vehicleType) {
        params.vehicleType = vehicleType;
      }

      const { data } = await getNearbySpots(params);
      setSpots(data.spots || []);
      setLastUpdated(new Date());
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to query nearby parking bays.');
    } finally {
      setLoading(false);
    }
  }, [lat, lng, radiusKm, start, end, vehicleType]);

  useEffect(() => {
    fetchSpots();
    const timer = setInterval(fetchSpots, 15000);
    return () => clearInterval(timer);
  }, [fetchSpots]);

  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      setError('Browser geolocation is unavailable.');
      return;
    }
    setError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(6));
        setLng(pos.coords.longitude.toFixed(6));
      },
      () => {
        setError('Location permission denied. Select a Hyderabad zone or enter coordinates.');
      }
    );
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    trackEvent('search_bays', { radiusKm, vehicleType: vehicleType || 'all' });
    fetchSpots();
  };

  return (
    <div className="container">
      <div className="page-header">
        <div>
          <div className="micro-label">Geospatial Bay Discovery</div>
          <h1 className="page-title">Available Parking Bays</h1>
          <p className="page-subtitle">
            Live capacity filtered by coordinates, radius, time window, and vehicle class.
          </p>
        </div>

        <div className="signal-badge signal-emerald">
          <span className="pulse-dot" aria-hidden="true" />
          <ClockIcon size={13} />
          <span>
            15s Live Sync{lastUpdated ? ` · ${formatTime(lastUpdated)}` : ''}
          </span>
        </div>
      </div>

      <section className="command-bar">
        <form onSubmit={handleSubmit} className="form-stack">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center', justifyContent: 'space-between' }}>
            <div className="badge-row">
              <button type="button" className="btn btn-sm btn-outline" onClick={handleDetectLocation}>
                <RadarIcon size={14} />
                <span>Detect My Location</span>
              </button>
              <span className="micro-label" style={{ marginLeft: '0.35rem' }}>Hyderabad Zones:</span>
              {HYDERABAD_ZONES.map((zone) => {
                const active = lat === zone.lat && lng === zone.lng;
                return (
                  <button
                    key={zone.label}
                    type="button"
                    aria-pressed={active}
                    className={`pill-btn ${active ? 'active' : ''}`}
                    onClick={() => {
                      setLat(zone.lat);
                      setLng(zone.lng);
                    }}
                  >
                    <PinIcon size={12} />
                    <span>{zone.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="mono" style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
              Radius: <strong style={{ color: 'var(--signal-emerald)' }}>{formatDistanceKm(radiusKm)}</strong>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label" htmlFor="cmd-lat">Latitude</label>
              <input
                id="cmd-lat"
                name="lat"
                type="number"
                step="any"
                inputMode="decimal"
                className="input mono"
                value={lat}
                onChange={(e) => setLat(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="cmd-lng">Longitude</label>
              <input
                id="cmd-lng"
                name="lng"
                type="number"
                step="any"
                inputMode="decimal"
                className="input mono"
                value={lng}
                onChange={(e) => setLng(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="cmd-radius">Search Radius ({formatDistanceKm(radiusKm)})</label>
              <input
                id="cmd-radius"
                type="range"
                min="1"
                max="25"
                step="1"
                value={radiusKm}
                onChange={(e) => setRadiusKm(Number(e.target.value))}
                style={{ accentColor: 'var(--signal-emerald)', marginTop: '0.55rem' }}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="cmd-vehicle">Vehicle Class</label>
              <select
                id="cmd-vehicle"
                className="select"
                value={vehicleType}
                onChange={(e) => setVehicleType(e.target.value)}
              >
                <option value="">All Classes</option>
                {VEHICLE_TYPES.map((type) => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-row" style={{ alignItems: 'end' }}>
            <div className="form-group">
              <label className="form-label" htmlFor="cmd-start">Entry Window</label>
              <input
                id="cmd-start"
                name="start"
                type="datetime-local"
                className="input mono"
                value={start}
                onChange={(e) => setStart(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="cmd-end">Exit Window</label>
              <input
                id="cmd-end"
                name="end"
                type="datetime-local"
                className="input mono"
                value={end}
                onChange={(e) => setEnd(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <button type="submit" className="btn btn-primary" disabled={loading}>
                <SearchIcon size={15} />
                <span>{loading ? 'Scanning Grid…' : 'Scan Bays'}</span>
              </button>
            </div>
          </div>
        </form>
      </section>

      {error && (
        <div className="alert alert-error" role="alert" aria-live="polite">
          <AlertIcon size={16} />
          <span>{error}</span>
        </div>
      )}

      {loading && spots.length === 0 ? (
        <div className="panel mono muted" role="status" aria-live="polite">
          Scanning nearby parking bays…
        </div>
      ) : !loading && spots.length === 0 ? (
        <div className="panel">
          <p className="muted" style={{ margin: 0 }}>
            No open parking bays match your query within {formatDistanceKm(radiusKm)}. Try expanding the radius
            or switching to a Hyderabad preset zone.
          </p>
        </div>
      ) : (
        <div className="spot-grid">
          {spots.map((spot, idx) => (
            <Reveal key={spot._id} delay={Math.min(idx * 55, 280)}>
              <SpotCard spot={spot} start={start} end={end} />
            </Reveal>
          ))}
        </div>
      )}
    </div>
  );
}
