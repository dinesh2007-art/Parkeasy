const CONSENT_KEY = 'parkeasy_cookie_consent';
let initialized = false;

export function getCookieConsent() {
  try {
    return localStorage.getItem(CONSENT_KEY);
  } catch {
    return null;
  }
}

export function setCookieConsent(value) {
  try {
    localStorage.setItem(CONSENT_KEY, value);
  } catch {
    // Ignore storage quota / privacy mode errors
  }
  if (value === 'all') {
    initAnalytics();
  }
}

export function initAnalytics() {
  if (initialized || getCookieConsent() !== 'all') return;
  initialized = true;

  const gaId = import.meta.env.VITE_GA_MEASUREMENT_ID;
  if (gaId && typeof document !== 'undefined') {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() {
      window.dataLayer.push(arguments);
    };
    window.gtag('js', new Date());
    window.gtag('config', gaId, { anonymize_ip: true });

    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`;
    document.head.appendChild(script);
  }

  const plausibleDomain = import.meta.env.VITE_PLAUSIBLE_DOMAIN;
  if (plausibleDomain && typeof document !== 'undefined') {
    const script = document.createElement('script');
    script.defer = true;
    script.setAttribute('data-domain', plausibleDomain);
    script.src = 'https://plausible.io/js/script.js';
    document.head.appendChild(script);
  }
}

export function trackPageView(pathname) {
  if (getCookieConsent() !== 'all') return;
  initAnalytics();

  if (typeof window.gtag === 'function' && import.meta.env.VITE_GA_MEASUREMENT_ID) {
    window.gtag('event', 'page_view', { page_path: pathname });
  }
  if (typeof window.plausible === 'function') {
    window.plausible('pageview');
  }
}

export function trackEvent(name, params = {}) {
  if (getCookieConsent() !== 'all') return;
  initAnalytics();

  if (typeof window.gtag === 'function') {
    window.gtag('event', name, params);
  }
  if (typeof window.plausible === 'function') {
    window.plausible(name, { props: params });
  }
}
