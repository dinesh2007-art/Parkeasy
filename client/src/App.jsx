import { Suspense, lazy, useEffect, useState } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import CookieConsent from './components/CookieConsent';
import ProtectedRoute from './components/ProtectedRoute';
import { getCookieConsent, initAnalytics, setCookieConsent, trackPageView } from './utils/analytics';

const Landing = lazy(() => import('./pages/Landing'));
const Login = lazy(() => import('./pages/auth/Login'));
const Register = lazy(() => import('./pages/auth/Register'));
const SearchSpots = lazy(() => import('./pages/driver/SearchSpots'));
const BookSpot = lazy(() => import('./pages/driver/BookSpot'));
const MyBookings = lazy(() => import('./pages/driver/MyBookings'));
const OwnerDashboard = lazy(() => import('./pages/owner/OwnerDashboard'));
const AddSpot = lazy(() => import('./pages/owner/AddSpot'));
const SpotBookings = lazy(() => import('./pages/owner/SpotBookings'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const PrivacyPolicy = lazy(() => import('./pages/legal/PrivacyPolicy'));
const Terms = lazy(() => import('./pages/legal/Terms'));
const NotFound = lazy(() => import('./pages/NotFound'));

export default function App() {
  const location = useLocation();
  const [consentOpen, setConsentOpen] = useState(() => !getCookieConsent());

  useEffect(() => {
    initAnalytics();
  }, []);

  useEffect(() => {
    trackPageView(`${location.pathname}${location.search}`);
  }, [location.pathname, location.search]);

  const handleAcceptAll = () => {
    setCookieConsent('all');
    setConsentOpen(false);
  };

  const handleEssentialOnly = () => {
    setCookieConsent('essential');
    setConsentOpen(false);
  };

  return (
    <div className="app-shell">
      <Navbar />
      <main id="main-content" className="app-main" tabIndex={-1}>
        <Suspense
          fallback={
            <div className="container">
              <div className="panel mono muted" role="status" aria-live="polite">
                Loading view…
              </div>
            </div>
          }
        >
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/search" element={<SearchSpots />} />
            <Route path="/spots/:id" element={<BookSpot />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/privacy" element={<PrivacyPolicy />} />
            <Route path="/terms" element={<Terms />} />

            <Route
              path="/driver/bookings"
              element={
                <ProtectedRoute roles={['driver']}>
                  <MyBookings />
                </ProtectedRoute>
              }
            />

            <Route
              path="/owner"
              element={
                <ProtectedRoute roles={['owner']}>
                  <OwnerDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/owner/add"
              element={
                <ProtectedRoute roles={['owner']}>
                  <AddSpot />
                </ProtectedRoute>
              }
            />
            <Route
              path="/owner/bookings"
              element={
                <ProtectedRoute roles={['owner']}>
                  <SpotBookings />
                </ProtectedRoute>
              }
            />

            <Route
              path="/admin"
              element={
                <ProtectedRoute roles={['admin']}>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
      <Footer onManageCookies={() => setConsentOpen(true)} />
      <CookieConsent
        open={consentOpen}
        onAcceptAll={handleAcceptAll}
        onEssentialOnly={handleEssentialOnly}
      />
    </div>
  );
}
