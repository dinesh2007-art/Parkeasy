import { Link } from 'react-router-dom';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { ArrowLeftIcon, SearchIcon } from '../components/Icons';

export default function NotFound() {
  useDocumentMeta({
    title: 'Page Not Found',
    description: 'The requested ParkEasy page could not be found.',
  });

  return (
    <div className="container">
      <section className="panel form-stack" style={{ maxWidth: '620px', margin: '2rem auto', textAlign: 'left' }}>
        <span className="signal-badge signal-amber" style={{ alignSelf: 'flex-start' }}>
          404 · Route Not Found
        </span>
        <h1 className="page-title" style={{ marginTop: 0 }}>
          This parking bay does not exist.
        </h1>
        <p className="muted" style={{ margin: 0 }}>
          The link you followed may have moved or been mistyped. Return to the main grid or search live parking bays.
        </p>
        <div className="badge-row" style={{ marginTop: '0.5rem' }}>
          <Link to="/search" className="btn btn-primary">
            <SearchIcon size={15} />
            <span>Find Available Bays</span>
          </Link>
          <Link to="/" className="btn btn-outline">
            <ArrowLeftIcon size={15} />
            <span>Back to Home</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
