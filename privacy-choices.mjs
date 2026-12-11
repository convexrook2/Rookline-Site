import { choiceKey, readChoice, saveChoice, syncStorage } from './privacy-storage.mjs';
import { report, syncAnalytics } from './analytics.mjs';

const site = 'rookline.ca';
const root = new URL('./', import.meta.url);

const films = new Map([
  ['drive-3d-speedo.mp4', '3D Speedo'],
  ['drive-hud-continuous.mp4', 'Drive cockpit'],
  ['drive-hud-continuous-phone.mp4', 'Drive cockpit portrait'],
  ['drive-vr-demo.mp4', 'SteamVR demo'],
  ['wheel-response-owner.mp4', 'RookForce steering wheel'],
]);

function pageURL() {
  const canonical = document.querySelector('link[rel="canonical"]');
  const url = new URL(canonical.href);
  url.search = '';
  url.hash = '';
  const input = new URLSearchParams(location.search);
  for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term']) {
    const value = input.get(key);
    if (value && /^[\w .-]{1,80}$/.test(value)) url.searchParams.set(key, value);
  }
  return url.href;
}

function externalReferrer() {
  try {
    const url = new URL(document.referrer);
    if (/^https?:$/.test(url.protocol) && ![location.hostname, site].includes(url.hostname)) return url.origin;
  } catch {}
  return undefined;
}

function downloadType(anchor) {
  const url = new URL(anchor.href);
  if (url.protocol === 'blob:' && url.origin === root.origin && anchor.download === 'RookForce-Selected-Profiles.zip') return 'Selected wheelbase presets';
  if (url.origin === 'https://github.com') {
    if (/^\/convexrook2\/Rookline-Drive-Releases\/releases\/(?:download\/[^/]+|latest\/download)\/Rookline-Drive-Setup\.exe$/i.test(url.pathname)) return 'Drive installer';
    if (/^\/convexrook2\/RookForce-Releases\/releases\/download\/[^/]+\/RookForce-Setup-[\d.]+\.exe$/i.test(url.pathname)) return 'RookForce installer';
  }
  if (url.origin !== root.origin || !url.pathname.startsWith(new URL('rookforce/profiles/', root).pathname)) return null;
  if (/\.xml$/i.test(url.pathname)) return 'Wheelbase preset';
  if (/\.zip$/i.test(url.pathname)) return 'Wheelbase preset library';
  return null;
}

function init() {
  let choice = syncStorage();
  let pageCounted = false;
  const countedPlayers = new WeakSet();

  function track(name, details) {
    report(name, { page_location: pageURL(), page_referrer: externalReferrer() ?? '' }, details);
  }

  function countPage() {
    if (!readChoice()?.analytics || pageCounted) return;
    pageCounted = true;
    track('page_view');
  }

  const stylesheet = document.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = new URL('privacy-choices.css?v=appearance1', root).href;
  document.head.append(stylesheet);

  const banner = document.createElement('section');
  banner.className = 'rl-privacy-banner';
  banner.hidden = true;
  banner.setAttribute('aria-labelledby', 'rl-privacy-heading');
  banner.innerHTML = `
    <div>
      <h2 id="rl-privacy-heading">Cookies and privacy</h2>
      <p>We remember your privacy choices for up to 180 days. With your permission, we can save display preferences and use Google Analytics cookies to see where visitors come from, which downloads they click and which videos they play. Both options are off by default. <a>Privacy notice</a></p>
    </div>
    <div class="rl-privacy-actions">
      <button type="button" data-choice="accept">Accept all</button>
      <button type="button" data-customize aria-haspopup="dialog">Customize</button>
      <button type="button" data-choice="reject">Reject all</button>
    </div>`;
  banner.querySelector('a').href = new URL('privacy.html', root).href;
  document.body.append(banner);

  const dialog = document.createElement('dialog');
  dialog.className = 'rl-privacy-dialog';
  dialog.setAttribute('aria-labelledby', 'rl-choices-title');
  dialog.innerHTML = `
    <div class="rl-choices-body">
      <button type="button" class="rl-choices-close" aria-label="Close without saving" autofocus>×</button>
      <h2 id="rl-choices-title">Privacy choices</h2>
      <p>Choose what Rookline can remember and measure. You can change this in the footer at any time.</p>
      <div class="rl-choice-row">
        <div><strong>Essential</strong><span class="rl-always">Always on</span></div>
        <p>Stores your decision in this browser for up to 180 days, including when you reject everything optional.</p>
      </div>
      <div class="rl-choice-row">
        <label>Functional <input type="checkbox" role="switch" name="functional" aria-describedby="rl-functional"></label>
        <p id="rl-functional">Remembers your theme, time zone and clock format where those settings are available. With this off, you can still change settings for the current page.</p>
      </div>
      <div class="rl-choice-row">
        <label>Analytics <input type="checkbox" role="switch" name="analytics" aria-describedby="rl-analytics"></label>
        <p id="rl-analytics">Google Analytics uses cookies for up to 180 days to measure visits, traffic sources, download clicks and video plays. Advertising is off. Switching this off removes our analytics cookies and reloads the page if tracking was active.</p>
      </div>
      <a>Privacy notice</a>
    </div>
    <div class="rl-privacy-actions">
      <button type="button" data-choice="accept">Accept all</button>
      <button type="button" data-choice="save">Save choices</button>
      <button type="button" data-choice="reject">Reject all</button>
    </div>`;
  dialog.querySelector('a').href = banner.querySelector('a').href;
  document.body.append(dialog);
  const functional = dialog.querySelector('[name="functional"]');
  const analytics = dialog.querySelector('[name="analytics"]');

  let settings = document.querySelector('[data-footer-privacy]');
  if (!settings) {
    // The private planner uses its own footer.
    settings = document.createElement('button');
    settings.type = 'button';
    settings.textContent = 'Privacy choices';
    settings.setAttribute('aria-haspopup', 'dialog');
    const controls = document.createElement('div');
    controls.className = 'rl-privacy-links';
    controls.append(settings);
    document.querySelector('footer')?.append(controls);
  }
  settings.hidden = false;

  function customize() {
    choice = readChoice();
    functional.checked = !!choice?.functional;
    analytics.checked = !!choice?.analytics;
    dialog.showModal();
    dialog.querySelector('.rl-choices-body').scrollTop = 0;
  }

  function refreshChoices() {
    choice = syncStorage();
    if (dialog.open) dialog.close();
    if (choice && banner.contains(document.activeElement)) {
      const main = document.querySelector('main');
      if (main) main.tabIndex = -1;
      (main ?? settings).focus({ preventScroll: true });
    }
    banner.hidden = !!choice;
    document.dispatchEvent(new Event('rookline:privacy-change'));
    syncAnalytics(choice, refreshChoices);
    countPage();
  }

  dialog.querySelector('.rl-choices-close').addEventListener('click', () => dialog.close());
  document.addEventListener('click', event => {
    if (event.target.closest('button[data-open-privacy],button[data-customize]') || event.target === settings) {
      customize();
      return;
    }
    if (!dialog.contains(event.target) && !banner.contains(event.target)) return;
    const value = event.target.closest('button[data-choice]')?.dataset.choice;
    if (!value) return;
    const remember = value === 'save' ? functional.checked : value === 'accept';
    saveChoice(remember, value === 'save' ? analytics.checked : value === 'accept');
    if (remember) {
      document.dispatchEvent(new Event('rookline:remember-schedule'));
      document.dispatchEvent(new Event('rookline:remember-appearance'));
    }
    refreshChoices();
  });
  window.addEventListener('storage', event => {
    if (event.key !== choiceKey && event.key !== null) return;
    refreshChoices();
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) refreshChoices();
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && choice?.expires <= Date.now()) refreshChoices();
  });

  const countDownload = event => {
    if (event.type === 'auxclick' && event.button !== 1) return;
    const anchor = event.target.closest('a[href]');
    if (!anchor) return;
    const download = downloadType(anchor);
    if (download) track('file_download', { item_label: download, link_text: download });
  };
  document.addEventListener('click', countDownload);
  document.addEventListener('auxclick', countDownload);
  document.addEventListener('playing', event => {
    const video = event.target;
    if (!readChoice()?.analytics) return;
    if (!(video instanceof HTMLVideoElement) || !video.controls || video.loop || video.autoplay || countedPlayers.has(video)) return;
    if (!video.currentSrc) return;
    const url = new URL(video.currentSrc);
    const film = url.origin === root.origin && films.get(url.pathname.split('/').at(-1));
    if (!film) return;
    countedPlayers.add(video);
    track('video_start', { item_label: film, video_title: film, video_provider: 'Rookline' });
  }, true);
  document.addEventListener('ended', event => countedPlayers.delete(event.target), true);

  refreshChoices();
}

if (window.top === window && document.querySelector('link[rel="canonical"]')) init();
