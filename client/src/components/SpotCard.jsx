import { Link } from 'react-router-dom';
import { BikeIcon, BoltIcon, CarIcon, PinIcon, ShieldCheckIcon, StarIcon } from './Icons';
import { formatCoords, formatCurrency, formatDistanceKm, formatRating } from '../utils/format';

const renderVehicleTagIcon = (type) => {
  if (type === '2-wheeler') return <BikeIcon size={12} />;
  if (type === 'ev') return <BoltIcon size={12} />;
  return <CarIcon size={12} />;
};

export default function SpotCard({ spot, start, end }) {
  const queryParams = new URLSearchParams();
  if (start) queryParams.set('start', start);
  if (end) queryParams.set('end', end);
  const queryString = queryParams.toString();
  const detailUrl = `/spots/${spot._id}${queryString ? `?${queryString}` : ''}`;

  const photoUrl = spot.photos?.[0];
  const totalSlots = Math.max(1, spot.totalSlots || 1);
  const available = spot.availableSlots ?? totalSlots;
  const isLow = available === 1 && totalSlots > 1;
  const segments = Array.from({ length: Math.min(totalSlots, 12) }, (_, i) => i < available);
  const coords = spot.location?.coordinates;

  return (
    <article className="spot-card">
      <div className="spot-media">
        {photoUrl ? (
          <img
            src={photoUrl}
            alt={spot.title ? `${spot.title} parking bay` : 'Parking bay photo'}
            width={400}
            height={150}
            loading="lazy"
          />
        ) : (
          <div className="spot-schematic">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="signal-badge signal-neutral">
                <PinIcon size={11} />
                <span>
                  {spot.distanceKm !== undefined
                    ? formatDistanceKm(spot.distanceKm)
                    : 'Bay Grid'}
                </span>
              </span>
              {spot.isVerified && (
                <span className="signal-badge signal-emerald">
                  <ShieldCheckIcon size={12} />
                  <span>Verified</span>
                </span>
              )}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
              <span className="mono" style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                {coords
                  ? formatCoords(coords[1], coords[0])
                  : 'GEO LOCKED'}
              </span>
              <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                {spot.operatingHours?.open && spot.operatingHours?.close
                  ? `${spot.operatingHours.open}–${spot.operatingHours.close}`
                  : '24H'}
              </span>
            </div>
          </div>
        )}
      </div>

      <div className="spot-card-body">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
          <h3 className="line-clamp-2 min-w-0" style={{ margin: 0, fontSize: '1.08rem', lineHeight: 1.25 }}>
            {spot.title}
          </h3>
          <span className="signal-badge signal-amber" style={{ flexShrink: 0 }}>
            <StarIcon size={12} filled />
            {spot.averageRating ? (
              <>
                <span className="sr-only">Rated </span>
                <span>{formatRating(spot.averageRating)}</span>
              </>
            ) : (
              <span>NEW</span>
            )}
          </span>
        </div>

        <p className="muted line-clamp-2" style={{ margin: 0, fontSize: '0.84rem' }}>
          {spot.address}
        </p>

        <div className="bay-meter">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="micro-label">Bay Capacity</span>
            <span
              className="mono"
              style={{
                fontSize: '0.78rem',
                fontWeight: 600,
                color: available === 0 ? 'var(--signal-crimson)' : isLow ? 'var(--signal-amber)' : 'var(--signal-emerald)',
              }}
            >
              {available}/{totalSlots} OPEN
            </span>
          </div>
          <div
            className="bay-segments"
            role="meter"
            aria-label="Open parking bays"
            aria-valuemin={0}
            aria-valuemax={totalSlots}
            aria-valuenow={available}
            aria-valuetext={`${available} of ${totalSlots} bays open`}
          >
            {segments.map((isFree, idx) => (
              <span
                key={idx}
                aria-hidden="true"
                className={`bay-seg ${isFree ? (isLow ? 'low' : 'free') : ''}`}
              />
            ))}
          </div>
        </div>

        {spot.vehicleTypes?.length > 0 && (
          <div className="badge-row">
            {spot.vehicleTypes.map((type) => (
              <span key={type} className="signal-badge signal-neutral" translate="no">
                {renderVehicleTagIcon(type)}
                <span>{type}</span>
              </span>
            ))}
          </div>
        )}

        <div
          style={{
            marginTop: 'auto',
            paddingTop: '0.75rem',
            borderTop: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
          }}
        >
          <div>
            <span className="mono" style={{ fontSize: '1.2rem', fontWeight: 700 }}>
              {formatCurrency(spot.hourlyRate)}
            </span>
            <span className="muted" style={{ fontSize: '0.8rem' }}> / hr</span>
          </div>
          <Link to={detailUrl} className="btn btn-sm btn-primary" aria-label={`Reserve Bay at ${spot.title}`}>
            Reserve Bay
          </Link>
        </div>
      </div>
    </article>
  );
}
