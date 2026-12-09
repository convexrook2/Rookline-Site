import {loadSchedule} from './planner/hosted-client.mjs';
import {nextStart, startLabel} from './planner/weather.mjs';
import {racePhoto} from './planner/race-art.mjs';
import {displayClasses} from './planner/race-classes.mjs';

const list = document.querySelector('#home-races');
const circuit = document.querySelector('#planner .lap-circuit');
let snapshot, signature;

function render() {
  if (!snapshot) return;
  const races = snapshot.races.map(race => ({race, start: nextStart(race.starts)}))
    .filter(item => item.start).sort((a,b) => Date.parse(a.start) - Date.parse(b.start)).slice(0,4);
  const key = JSON.stringify(races.map(({race,start}) => [race.id,race.track,race.name,displayClasses(race),start]));
  if (key !== signature) {
    signature = key;
    const first = races[0]?.race;
    const photo = first && racePhoto(first.track, displayClasses(first));
    circuit.style.backgroundImage = photo ? 'url("planner/assets/' + photo + '")' : 'none';
    const rows = races.map(({race,start}) => {
      const link = document.createElement('a');
      const url = new URL('planner/', location.href);
      url.searchParams.set('race', race.id);
      link.href = url;
      link.className = 'p-board-race';
      const name = document.createElement('div');
      const track = document.createElement('strong');
      const series = document.createElement('small');
      const time = document.createElement('time');
      track.textContent = race.track;
      series.textContent = race.name;
      time.dateTime = start;
      name.append(track,series);
      link.append(name,time);
      return link;
    });
    list.replaceChildren(...rows);
    if (!rows.length) list.textContent = 'No upcoming starts in the current schedule.';
  }
  for (const time of list.querySelectorAll('time')) time.textContent = startLabel(time.dateTime) ?? '';
}
async function refresh() {
  try {
    snapshot = await loadSchedule();
    render();
  } catch {
    if (!snapshot) list.textContent = 'Race times are temporarily unavailable.';
  }
}
void refresh();
setInterval(refresh,30000);
setInterval(render,1000);

const reel = document.querySelector('.lap-reel');
const scenes = [...reel.querySelectorAll('.lap-scene')];
const links = [...reel.querySelectorAll('.lap-index a')];
const wide = matchMedia('(min-width: 861px) and (min-height: 600px) and (prefers-reduced-motion: no-preference)');
const header = document.querySelector('#rooksuite-header');
const ticker = document.querySelector('#rs-race-ticker');
let queued = false, activeScene = -1;

function paint() {
  queued = false;
  if (!reel.classList.contains('is-film')) return;
  const height = scenes[0].offsetHeight;
  const position = Math.max(0, Math.min(scenes.length - 1, -reel.getBoundingClientRect().top / height));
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
  reel.style.setProperty('--chrome', header.offsetHeight + ticker.offsetHeight + 'px');
  reel.classList.toggle('is-film',wide.matches);
  // Larger text or browser zoom must never push actions outside a pinned frame.
  // Ignore deliberate overscan on the moving backgrounds when measuring content.
  const overflows = scene => {
    const frame = scene.firstElementChild;
    const bounds = frame.getBoundingClientRect();
    return [...frame.querySelectorAll('.banner-copy,.lap-heading,.lap-note,.lap-object,.lap-board')].some(item => {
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
size.observe(header);
size.observe(ticker);
size.observe(list);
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
