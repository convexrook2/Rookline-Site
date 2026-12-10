import {preferredClock, formatScheduleTime} from './planner/clock.mjs';
import {loadSchedule} from './planner/hosted-client.mjs';
import {nextStart, startLabel} from './planner/weather.mjs';
import {racePhoto} from './planner/race-art.mjs';
import {displayClasses} from './planner/race-classes.mjs';

const circuit = document.querySelector('#planner .lap-circuit');
const track = document.querySelector('#race-track');
const series = document.querySelector('#race-series');
const startRow = document.querySelector('#planner .race-start');
const clock = startRow.querySelector('time');
const countdown = startRow.querySelector('span');
const scheduleLink = document.querySelector('#planner .lap-primary');
let snapshot, signature, utc = false, clockFormat;

function timePreference() {
  clockFormat = preferredClock();
  try { utc = localStorage.getItem('lmu-timezone') === 'UTC'; } catch {}
  render();
}

// Show the same next published start as the ticker, including at a race change.
function render() {
  if (!snapshot) return;
  const now = Date.now();
  let race, start;
  for (const candidate of snapshot.races) {
    const next = nextStart(candidate.starts, now);
    if (next && (!start || Date.parse(next) < Date.parse(start))) {
      race = candidate;
      start = next;
    }
  }
  const classes = race ? displayClasses(race) : [];
  const key = JSON.stringify([race?.id, race?.track, race?.name, classes, start, utc, clockFormat]);
  if (signature !== key) {
    signature = key;
    const photo = race && racePhoto(race.track, classes);
    circuit.style.backgroundImage = photo ? 'url("planner/assets/' + photo + '")' : '';
    track.textContent = race?.track ? race.track + ' · ' : '';
    series.textContent = race?.name || 'Race starts and session forecasts for Le Mans Ultimate.';
    startRow.hidden = !start;
    const url = new URL('planner/', location.href);
    if (start) {
      url.searchParams.set('race', race.id);
      clock.dateTime = start;
      clock.textContent = formatScheduleTime(start, {
        weekday:'short', hour:'numeric', minute:'2-digit', timeZoneName:'short'
      }, utc, clockFormat, navigator.language);
    }
    scheduleLink.href = url;
  }
  if (start) countdown.textContent = startLabel(start, now);
}
async function refresh() {
  try {
    snapshot = await loadSchedule();
  } catch {
    // The general schedule link and copy also work without a feed.
    return;
  }
  render();
}
timePreference();
window.addEventListener('storage', timePreference);
window.addEventListener('pageshow', timePreference);
void refresh();
setInterval(refresh,30000);
setInterval(render,1000);

// Existing bookmarks for the former homepage demo open the same example on Drive.
function followWeatherLink() {
  if (location.hash === '#weather') location.replace('drive/#imola-drying');
}
followWeatherLink();
window.addEventListener('hashchange', followWeatherLink);

const reel = document.querySelector('.lap-reel');
const scenes = [...reel.querySelectorAll('.lap-scene')];
const links = [...reel.querySelectorAll('.lap-index a')];
const wide = matchMedia('(min-width: 861px) and (min-height: 600px) and (prefers-reduced-motion: no-preference)');
const ticker = document.querySelector('#rs-race-ticker');
let queued = false, activeScene = -1;

function paint() {
  queued = false;
  if (!reel.classList.contains('is-film')) return;
  // Each scene occupies the viewport below the pinned navigation.
  const height = scenes[0].getBoundingClientRect().height;
  const distance = ticker.getBoundingClientRect().bottom - reel.getBoundingClientRect().top;
  const position = Math.max(0, Math.min(scenes.length - 1, distance / height));
  const current = Math.round(position);
  reel.style.setProperty('--approach', 1 + Math.min(position, .65) * .09);
  scenes.forEach((scene, i) => {
    // Keep neighbouring frames registered while CSS finishes the dissolve.
    const shift = Math.abs(position - i) <= 1 ? (position - i) * height : 0;
    scene.style.setProperty('--shift', shift + 'px');
    if (scene.classList.contains('is-current') === (i === current)) return;
    scene.classList.toggle('is-current', i === current);
    if (i === current) links[i].setAttribute('aria-current','location');
    else links[i].removeAttribute('aria-current');
  });
  if (current !== activeScene) {
    activeScene = current;
    document.dispatchEvent(new Event('backdropchange'));
  }
}
function layout() {
  reel.classList.toggle('is-film',wide.matches);
  // Larger text or browser zoom must never push actions outside a pinned frame.
  // Ignore deliberate overscan on the moving backgrounds when measuring content.
  const overflows = scene => {
    const frame = scene.firstElementChild;
    const bounds = frame.getBoundingClientRect();
    return [...frame.querySelectorAll('.banner-copy,.lap-heading')].some(item => {
      const box = item.getBoundingClientRect();
      return box.top < bounds.top - 1 || box.bottom > bounds.bottom + 1;
    });
  };
  if (wide.matches && scenes.some(overflows)) {
    reel.classList.remove('is-film');
  }
  paint();
  document.dispatchEvent(new Event('backdropchange'));
}
const size = new ResizeObserver(layout);
size.observe(reel);
for (const heading of reel.querySelectorAll('.lap-heading')) size.observe(heading);
wide.addEventListener('change',layout);
window.addEventListener('resize',layout);
document.fonts.ready.then(layout);
layout();
window.addEventListener('scroll', () => {
  if (queued || !wide.matches) return;
  queued = true;
  requestAnimationFrame(paint);
}, {passive:true});
reel.addEventListener('focusin', event => {
  const scene = event.target.closest('.lap-scene');
  if (scene && reel.classList.contains('is-film') && !scene.classList.contains('is-current')) {
    scene.scrollIntoView({behavior:'instant'});
    paint();
  }
});
