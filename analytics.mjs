import { readChoice } from './privacy-storage.mjs';

const id = 'G-H7DJTKPC8K';
const production = location.origin === 'https://rookline.ca';
const preview = ['127.0.0.1', 'localhost'].includes(location.hostname);
const disabled = 'ga-disable-' + id;
const denied = {
  analytics_storage: 'denied', ad_storage: 'denied',
  ad_user_data: 'denied', ad_personalization: 'denied'
};
let started = false;
let expiryTimer;

function gtag() { window.dataLayer.push(arguments); }

function clearCookies() {
  for (const name of ['_ga', '_ga_' + id.slice(2)]) {
    for (const domain of ['', '; Domain=rookline.ca']) {
      document.cookie = name + '=; Max-Age=0; Path=/; Secure; SameSite=Lax' + domain;
    }
  }
}

function start(context) {
  window[disabled] = false;
  window.dataLayer = window.dataLayer || [];
  // The tag is loaded only after opt-in. Set limits before even its initialization event.
  gtag('consent', 'default', { ...denied, analytics_storage: 'granted' });
  const config = {
    ...context, send_page_view: false, allow_google_signals: false,
    allow_ad_personalization_signals: false, cookie_domain: 'rookline.ca',
    cookie_expires: 180 * 86400, cookie_update: false, cookie_flags: 'SameSite=Lax;Secure'
  };
  gtag('set', config);
  gtag('js', new Date());
  gtag('config', id, config);
  const script = document.createElement('script');
  script.async = true;
  script.referrerPolicy = 'no-referrer';
  script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
  document.head.append(script);
}

export function syncAnalytics(choice, onExpiry) {
  clearTimeout(expiryTimer);
  if (choice) {
    // Long browser timers overflow after about 24 days.
    const check = () => {
      const remaining = choice.expires - Date.now();
      if (remaining <= 0) onExpiry();
      else expiryTimer = setTimeout(check, Math.min(remaining, 2147483647));
    };
    check();
  }
  if (!production || choice?.analytics) return;
  window[disabled] = true;
  clearCookies();
  // Unload the tag and its automatic session listeners on withdrawal.
  if (started) location.reload();
}

export function report(name, context, details = {}) {
  if (!readChoice()?.analytics) return;
  const params = { ...context, ...details };
  if (preview) {
    document.dispatchEvent(new CustomEvent('rookline:analytics-preview', { detail: { name, params } }));
    return;
  }
  if (!production) return;
  if (!started) {
    started = true;
    start(context);
  }
  gtag('event', name, { ...params, send_to: id });
}
