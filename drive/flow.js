// Keep controls next to the thing they change. No timer and no scroll interception.
function gallery(group, items, copy, apply) {
  const buttons = [...group.querySelectorAll('button')];
  function select(index) {
    const current = items[index];
    buttons.forEach((button, i) => {
      button.setAttribute('aria-pressed', String(i === index));
      items[i].hidden = i !== index;
    });
    const data = apply(current, buttons[index]);
    copy.querySelector('.make').textContent = data.name;
    copy.querySelector('h2').textContent = data.title;
    copy.querySelector('.deck').textContent = data.copy;
  }
  buttons.forEach((button, index) => {
    button.addEventListener('click', () => select(index));
    button.addEventListener('keydown', event => {
      const next = {ArrowRight:(index+1)%buttons.length, ArrowLeft:(index+buttons.length-1)%buttons.length, Home:0, End:buttons.length-1}[event.key];
      if (next === undefined) return;
      event.preventDefault();
      buttons[next].focus({preventScroll:true});
      select(next);
    });
  });
  return select;
}
const $ = s => document.querySelector(s);
const showDash = gallery($('.thumbs'), document.querySelectorAll('.face'), $('#instrument-copy'), face => {
  $('.instrument').style.setProperty('--glow',face.dataset.glow);
  $('#instrument-source').textContent = face.dataset.source || 'Drive 0.6.84 · Offline stereo surface render, sample telemetry';
  return face.dataset;
});
const showTrack = gallery($('.map-controls'), document.querySelectorAll('#track-examples > figure'), $('#track-copy'), (_,button) => {
  const data = button.dataset;
  $('.circuits').dataset.track = data.track;
  const link = $('#map-guide');
  link.href = data.track === 'imola' ? '../research/' : 'features.html#map';
  link.textContent = data.track === 'imola' ? 'Wetness research' : 'Track map guide';
  return data;
});
function oldLink() {
  const key = location.hash.slice(1);
  const dash = new Map([['dash-speedo',0],['dash-spin',2],['dash-lock',3],['dash-pit',4],['dash-lift',5],['cockpit-lamps',0],['cockpit-release-title',0]]);
  if (dash.has(key)) { showDash(dash.get(key)); $('#drive-release').scrollIntoView(); }
  if (['imola-drying','imola-title','interlagos-yellow','interlagos-title'].includes(key)) {
    showTrack(key.startsWith('imola') ? 1 : 2);
    $('#track-wetness').scrollIntoView();
  }
  if (key === 'cockpit-damage-title') $('#damage').scrollIntoView();
  if (key === 'road-car-speedos-title') $('#road-car-speedos').scrollIntoView();
  if (key === 'instruments') location.replace('tour.html#instruments');
  const anchor = document.getElementById(key);
  if (anchor?.closest('.archive')) {
    $('.archive').hidden=false;
    $('.archive details').open=true;
    anchor.scrollIntoView();
  }
}
window.addEventListener('hashchange',oldLink);
oldLink();

const cockpit = $('.amg-viewer');
const openCockpit = $('.amg-open');
if (cockpit?.showModal && openCockpit) {
  openCockpit.setAttribute('aria-haspopup', 'dialog');
  openCockpit.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    cockpit.showModal();
  });
  cockpit.querySelector('button').addEventListener('click', () => cockpit.close());
  cockpit.addEventListener('click', event => {
    if (event.target === cockpit) cockpit.close();
  });
}
