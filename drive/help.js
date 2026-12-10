// The indexed HUD reference owns the instrument descriptions and images.
// Its direct link stays available if the inline guide cannot be loaded.
const input = document.querySelector('#find');
const guide = document.querySelector('#hud-help');
const fallback = document.querySelector('#guide-link');
const sections = [...document.querySelectorAll('.manual section')];
input.parentElement.hidden = false;

function filter() {
  const terms = input.value.trim().toLowerCase().split(/\s+/);
  const matches = text => terms.every(word => text.toLowerCase().includes(word));
  for (const section of sections) {
    for (const topic of section.querySelectorAll('details')) {
      const title = topic.querySelector('summary').textContent;
      const rows = [...topic.querySelectorAll('.topic-row, .setup-lookup>div')];
      for (const row of rows) row.hidden = !matches(title + ' ' + row.textContent);
      topic.hidden = rows.length ? rows.every(row => row.hidden) : !matches(topic.textContent);
    }
    section.hidden = !section.querySelector('details:not([hidden]), #guide-link');
  }
  document.querySelector('#empty').hidden = sections.some(section => !section.hidden);
}

function jump() {
  const target = document.getElementById(location.hash.slice(1));
  if (!target) return;
  input.value = '';
  filter();
  if (target.matches('details')) target.open = true;
  target.scrollIntoView({block:'start'});
}

async function loadTopics() {
  const response = await fetch(fallback.querySelector('a').href);
  if (!response.ok) return;
  const reference = new DOMParser().parseFromString(await response.text(), 'text/html');
  const topics = document.createDocumentFragment();
  for (const source of reference.querySelectorAll('.topic')) {
    const title = source.querySelector('h2');
    const topic = document.createElement('details');
    topic.id = source.id;
    const summary = document.createElement('summary');
    summary.textContent = title.textContent;
    title.remove();
    const answer = document.createElement('div');
    answer.className = 'answer';
    answer.append(...source.childNodes);
    for (const link of answer.querySelectorAll('a[href="tour.html"]')) link.href = '#setup';
    topic.append(summary, answer);
    topics.append(topic);
  }
  if (!topics.childElementCount) return;
  fallback.replaceWith(topics);
  for (const link of document.querySelectorAll('.manual a[href^="features.html#"]')) {
    if (document.getElementById(link.hash.slice(1))) link.href = link.hash;
  }
  filter();
  if (guide.contains(document.getElementById(location.hash.slice(1))) && !input.value) jump();
}

input.addEventListener('input', filter);
window.addEventListener('hashchange', jump);
jump();
loadTopics().catch(() => { /* Keep the standalone guide link. */ });
