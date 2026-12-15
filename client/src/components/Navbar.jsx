import { NavLink, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  CarIcon,
  PlusIcon,
  QrViewfinderIcon,
  SearchIcon,
  ShieldCheckIcon,
} from './Icons';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="navbar">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <div className="navbar-inner">
        <Link to={user ? (user.role === 'owner' ? '/owner' : user.role === 'admin' ? '/admin' : '/search') : '/'} className="brand">
          <span className="brand-plate" aria-hidden="true">P</span>
          <span translate="no">ParkEasy</span>
        </Link>

        <nav className="nav-track" aria-label="Primary">
          {(!user || user.role === 'driver') && (
            <NavLink to="/search" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <SearchIcon size={15} />
              <span>Find Bays</span>
            </NavLink>
          )}

          {user?.role === 'driver' && (
            <NavLink to="/driver/bookings" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <QrViewfinderIcon size={15} />
              <span>My Passes</span>
            </NavLink>
          )}

          {user?.role === 'owner' && (
            <>
              <NavLink to="/owner" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                <CarIcon size={15} />
                <span>My Spaces</span>
              </NavLink>
              <NavLink to="/owner/add" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                <PlusIcon size={15} />
                <span>Add Bay</span>
              </NavLink>
              <NavLink to="/owner/bookings" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                <QrViewfinderIcon size={15} />
                <span>Gate Scanner</span>
              </NavLink>
            </>
          )}

          {user?.role === 'admin' && (
            <NavLink to="/admin" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <ShieldCheckIcon size={15} />
              <span>Operations</span>
            </NavLink>
          )}
        </nav>

        <div className="nav-right">
          {user ? (
            <>
              <div className="user-chip">
                <span className="pulse-dot" aria-hidden="true" />
                <span className="truncate">{user.name}</span>
                <span className="signal-badge signal-neutral" translate="no">{user.role}</span>
              </div>
              <button type="button" className="btn btn-sm btn-outline" onClick={handleLogout}>
                Sign Out
              </button>
            </>
          ) : (
            <>
              <NavLink to="/login" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                Sign In
              </NavLink>
              <Link to="/register" className="btn btn-sm btn-primary">
                Get Started
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
