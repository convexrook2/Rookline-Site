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
const header = document.querySelector('#rooksuite-header');
let queued = false, activeScene = -1;

function paint() {
  queued = false;
  if (!reel.classList.contains('is-film')) return;
  // Each scene occupies the viewport below the pinned navigation.
  const height = scenes[0].getBoundingClientRect().height;
  const distance = header.getBoundingClientRect().bottom - reel.getBoundingClientRect().top;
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
