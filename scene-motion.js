// Run just the visible backdrop. A manual pause follows the visitor down the page.
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let enabled = !reduced.matches && !navigator.connection?.saveData;
const frames = [...document.querySelectorAll('[data-backdrop]')];
const visible = new Map();
const pending = new WeakSet();

function label(frame) {
  const video = frame.querySelector('video');
  const playing = video ? !video.paused : frame.classList.contains('moving');
  const button = frame.querySelector('[data-motion]');
  button.hidden = false;
  button.dataset.playing = String(playing);
  button.textContent = playing ? 'Pause motion' : 'Play motion';
  button.title = button.textContent;
}

function update() {
  const active = document.querySelector('.lap-reel.is-film .is-current [data-backdrop]');
  const shown = active ? (visible.get(active) ? active : null)
    : frames.filter(f => visible.get(f)).sort((a,b) => visible.get(b) - visible.get(a))[0];
  for (const frame of frames) {
    const run = enabled && !document.hidden && !document.querySelector('dialog[open]') && frame === shown;
    frame.classList.toggle('moving', run);
    const video = frame.querySelector('video');
    if (video && !run && (!video.paused || pending.has(video))) video.pause();
    if (video && run && video.paused && !pending.has(video)) {
      if (!video.hasAttribute('src')) video.src = video.dataset.src;
      pending.add(video);
      video.play().catch(() => { /* Leave the poster and manual play available. */ })
        .finally(() => { pending.delete(video); label(frame); });
    }
    label(frame);
  }
}

const observer = new IntersectionObserver(entries => {
  for (const entry of entries) visible.set(entry.target, entry.intersectionRect.height);
  update();
}, {threshold: [0, .1, .25, .4, .5, .6, .75, .9, 1]});
for (const frame of frames) {
  const video = frame.querySelector('video');
  for (const event of ['play','pause','error']) video?.addEventListener(event, () => label(frame));
  const button = frame.querySelector('[data-motion]');
  button.addEventListener('click', () => {
    enabled = button.dataset.playing !== 'true';
    update();
  });
  observer.observe(frame);
}
document.addEventListener('visibilitychange', update);
document.addEventListener('backdropchange', update);
reduced.addEventListener('change', () => { enabled = !reduced.matches && !navigator.connection?.saveData; update(); });
