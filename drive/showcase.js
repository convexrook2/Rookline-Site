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
const choices = document.querySelector('.dash-choices');
if (choices) {
  const examples = [...document.querySelectorAll('.dash-example')];
  const buttons = examples.map(example => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = example.dataset.name;
    button.setAttribute('aria-controls', example.id);
    button.addEventListener('click', () => select(example));
    choices.append(button);
    return button;
  });
  function select(current) {
    examples.forEach((example, i) => {
      example.hidden = example !== current;
      buttons[i].setAttribute('aria-pressed', String(example === current));
    });
  }
  select(examples[0]);
  document.querySelector('.drive-chapters a[href="#drive-release"]')?.addEventListener('click', () => select(examples[0]));
  choices.hidden = false;
}

const demo = document.getElementById('cockpit-demo');
if (demo && typeof HTMLDialogElement !== 'undefined') {
  const link = document.querySelector('[data-watch-demo]');
  const player = demo.querySelector('video');
  const close = demo.querySelector('.close-demo');
  const dialog = document.createElement('dialog');
  dialog.setAttribute('aria-label', 'Drive in SteamVR');
  dialog.append(demo.querySelector('.demo-player'));
  demo.append(dialog);
  link.setAttribute('aria-haspopup', 'dialog');
  close.hidden = false;
  function showDemo() {
    if (dialog.open) return;
    dialog.showModal();
    document.dispatchEvent(new Event('backdropchange'));
    player.play().catch(() => { /* Native controls stay available. */ });
  }
  link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    showDemo();
  });
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => {
    player.pause();
    if (location.hash === '#cockpit-demo') {
      history.replaceState(history.state, '', location.pathname + location.search);
      link.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
    document.dispatchEvent(new Event('backdropchange'));
  });
  function followDemoLink() {
    if (location.hash === '#cockpit-demo') showDemo();
    else if (dialog.open) dialog.close();
  }
  window.addEventListener('hashchange', followDemoLink);
  followDemoLink();
}
const speedoLink = document.querySelector('a[href="#speedo-film-title"]');
speedoLink?.addEventListener('click', () => {
  document.querySelector('.speedo-film').open = true;
});
