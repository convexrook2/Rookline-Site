const featureFind = document.getElementById('feature-find');
if (featureFind) {
  featureFind.closest('.guide-search').hidden = false;
  const searchFeatures = () => {
    const query = featureFind.value.trim().toLowerCase();
    let count = 0;
    for (const topic of document.querySelectorAll('.topic')) {
      let matches = 0;
      const title = topic.querySelector('h2').textContent.toLowerCase();
      for (const row of topic.querySelectorAll('.topic-row')) {
        const hit = (title + ' ' + row.textContent.toLowerCase()).includes(query);
        row.hidden = !hit;
        if (hit) matches++;
      }
      topic.hidden = !matches;
      document.querySelector('.topic-nav a[href="#' + topic.id + '"]').hidden = !matches;
      count += matches;
    }
    document.getElementById('feature-count').textContent = query ? count + (count === 1 ? ' match' : ' matches') : '';
    document.getElementById('empty-features').hidden = count > 0;
  };
  featureFind.addEventListener('input', searchFeatures);
  searchFeatures();
}

// Both guides share this player. Help imports its topic links after page load.
function filmWindow(hash, selector, title, content, prepare) {
  const first = document.querySelector(selector);
  const dialog = document.createElement('dialog');
  dialog.className = 'film-window';
  dialog.setAttribute('aria-label', title);
  const bar = document.createElement('div');
  bar.className = 'film-bar';
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'close-demo';
  close.textContent = 'Close';
  bar.append(title, close);
  dialog.append(bar, content);
  document.body.append(dialog);
  const video = dialog.querySelector('video');
  let opener;

  function open(link, play) {
    if (dialog.open) return;
    opener = link;
    prepare?.(video);
    dialog.showModal();
    document.dispatchEvent(new Event('backdropchange'));
    if (play) video.play().catch(() => { /* Keep native playback controls available. */ });
  }

  document.addEventListener('click', event => {
    const link = event.target.closest(selector);
    if (!link || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    open(link, true);
  });
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => {
    video.pause();
    if (location.hash === hash) {
      history.replaceState(history.state, '', location.pathname + location.search);
      opener.focus();
    } else {
      opener.focus({ preventScroll: true });
    }
    document.dispatchEvent(new Event('backdropchange'));
  });
  function followLink() {
    if (location.hash === hash) open(first, hash === '#cockpit-demo');
    else if (dialog.open) dialog.close();
  }
  window.addEventListener('hashchange', followLink);
  followLink();
}

if (typeof HTMLDialogElement !== 'undefined') {
  const demo = document.querySelector('#cockpit-demo .demo-player');
  if (demo) {
    document.querySelector('[data-watch-demo]').setAttribute('aria-haspopup', 'dialog');
    filmWindow('#cockpit-demo', '[data-watch-demo]', 'Drive in SteamVR', demo);
  }

  const filmLink = document.querySelector('[data-cockpit-film]');
  if (filmLink) {
    const film = document.createElement('video');
    film.controls = true;
    film.playsInline = true;
    film.preload = 'none';
    film.setAttribute('aria-label', 'Rookline Drive cockpit film, earlier BMW session');
    filmWindow('#cockpit-film', '[data-cockpit-film]', 'Cockpit film · Earlier BMW session', film, video => {
      if (video.src) return;
      const portrait = matchMedia('(max-width: 700px) and (orientation: portrait)').matches;
      video.width = portrait ? 1080 : 1920;
      video.height = portrait ? 1350 : 816;
      video.poster = portrait ? 'assets/one-sector-cover-portrait.jpg' : 'assets/one-sector-cover.jpg';
      video.src = portrait ? 'assets/drive-hud-continuous-phone.mp4' : 'assets/drive-hud-continuous.mp4';
    });
  }
}
