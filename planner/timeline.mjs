import {racePhoto, circuitCountry} from './race-art.mjs?v=17';
import {futureStarts} from './weather.mjs?v=9';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

function dayStart(at, utc) {
  const day = new Date(at);
  return utc ? day.setUTCHours(0, 0, 0, 0) : day.setHours(0, 0, 0, 0);
}

export function raceDays(races, now, utc) {
  const days = new Set([dayStart(now, utc)]);
  for (const race of races) {
    for (const start of futureStarts(race.starts, now)) days.add(dayStart(Date.parse(start), utc));
  }
  return [...days].sort((a, b) => a - b);
}

export function startsForDay(races, day, now, utc) {
  const byTime = new Map();
  for (const race of races) {
    for (const start of futureStarts(race.starts, now)) {
      const at = Date.parse(start);
      if (dayStart(at, utc) !== day) continue;
      if (!byTime.has(at)) byTime.set(at, new Map());
      byTime.get(at).set(race.id, {race, start});
    }
  }
  return [...byTime].sort(([a], [b]) => a - b).map(([at, entries]) => ({
    at, entries: [...entries.values()]
  }));
}

function element(tag, cssClass, text) {
  const node = document.createElement(tag);
  node.className = cssClass;
  if (text != null) node.textContent = text;
  return node;
}

export function groupLanes(slots, groups) {
  const byRace = new Map();
  const knownTypes = new Set(groups.map(([type]) => type));
  for (const {at, entries} of slots) {
    for (const {race, start} of entries) {
      if (!byRace.has(race.id)) {
        const ranked = race.type === 'daily' && ['beginner','intermediate','advanced'].includes(race.tier);
        const type = ranked ? race.tier : knownTypes.has(race.type) ? race.type : 'other';
        byRace.set(race.id, {race, type, starts: []});
      }
      byRace.get(race.id).starts.push({at, start});
    }
  }
  return [...byRace.values()].sort((a,b) =>
    (a.race.firstSlot || '').localeCompare(b.race.firstSlot || '') || a.race.name.localeCompare(b.race.name));
}

export function createTimeline({format, isUtc, raceLength, groups, choose, classesFor, entryRating, icon}) {
  const section = document.getElementById('race-timeline');
  const viewport = document.getElementById('timeline-starts');
  const select = document.getElementById('timeline-day');
  const previous = document.getElementById('timeline-previous');
  const next = document.getElementById('timeline-next');
  const zone = document.getElementById('timeline-zone');
  let state;
  let day;
  let renderedToday;
  let axisStart;
  let expiresAt;
  let nowLine;
  let nowTag;
  const scales = [3.4, 4, 5, 6];
  let scale = 1;
  const zoom = element('div', 'timeline-zoom');
  const out = element('button', '', '−');
  const closer = element('button', '', '+');
  for (const [button, direction, title] of [[out,-1,'Zoom out'], [closer,1,'Zoom in']]) {
    button.type = 'button';
    button.title = title;
    button.setAttribute('aria-label', title);
    button.addEventListener('click', () => {
      const minute = viewport.scrollLeft / scales[scale];
      scale += direction;
      viewport.style.setProperty('--minute-size', scales[scale] + 'px');
      viewport.scrollLeft = minute * scales[scale];
      alignHours();
      out.disabled = scale === 0;
      closer.disabled = scale === scales.length - 1;
    });
    zoom.append(button);
  }

  const clock = at => format(at, {hour: 'numeric', minute: '2-digit'});
  // Keep fragments of hour labels from peeking out behind the pinned series column.
  function alignHours() {
    const leftMinute = viewport.scrollLeft / scales[scale];
    viewport.querySelectorAll('.timeline-hour').forEach((stamp, index) => {
      stamp.hidden = index * 60 < leftMinute;
    });
  }
  viewport.addEventListener('scroll', alignHours, {passive: true});

  const filters = document.getElementById('timeline-filters');
  const rating = race => race.sr ? [entryRating(race.sr).textContent.replace(/^SR | SR$/g, '')] : [];
  const controls = [
    ['Race length', 'stint', race => [raceLength(race)]],
    ['Safety rating', 'shield', rating],
    ['Class', 'gt', classesFor, 'car-class'],
    ['Type', 'calendar', null, 'type'],
    ['Drivers', 'drivers', race => [race.drivers]]
  ].map(([title, glyph, values, shared]) => {
    const label = element('label', 'timeline-filter');
    const select = element('select', '');
    select.setAttribute('aria-label', 'Timeline ' + title.toLowerCase());
    const source = shared && document.getElementById(shared);
    select.addEventListener('change', () => {
      if (source) {
        source.value = select.value || (shared === 'type' ? 'all' : '');
        source.dispatchEvent(new Event('input'));
      } else render(state);
    });
    label.append(icon(glyph), select);
    filters.append(label);
    return {title, select, source, values};
  });
  const clear = element('button', 'timeline-clear', 'Reset');
  clear.type = 'button';
  clear.addEventListener('click', () => {
    for (const {select} of controls) select.value = '';
    document.getElementById('type').value = 'all';
    document.getElementById('tier').value = 'all';
    document.getElementById('search').value = '';
    const car = document.getElementById('car-class');
    car.value = '';
    car.dispatchEvent(new Event('input'));
  });
  filters.append(clear, zoom);

  function filterRows(data) {
    let rows = data.visible;
    let active = !!document.getElementById('search').value || document.getElementById('tier').value !== 'all';
    for (const {title, select, source, values} of controls) {
      const order = title === 'Race length' ? [...new Map(data.all.filter(r => raceLength(r))
        .sort((a,b) => a.duration - b.duration).map(r => [raceLength(r), raceLength(r)]))] : null;
      const options = order ?? (source ? [...source.options].slice(1).map(o => [o.value, o.text])
        : [...new Set(data.all.flatMap(values).filter(Boolean))]
          .sort((a,b) => a.localeCompare(b, 'en', {numeric:true})).map(v => [v,v]));
      const value = source ? source.value : select.value;
      const choices = [['', title], ...options];
      if (select.length !== choices.length || choices.some(([v,t],i) => select.options[i].value !== v || select.options[i].text !== t)) {
        select.replaceChildren(...choices.map(([v,t]) => new Option(t,v)));
      }
      select.value = options.some(([v]) => v === value) ? value : '';
      select.parentElement.classList.toggle('active', !!select.value);
      if (!select.value) continue;
      active = true;
      if (!source) rows = rows.filter(race => values(race).includes(select.value));
    }
    clear.hidden = !active;
    return rows;
  }

  function drawLane({race, starts}, selected) {
    const row = element('li', 'timeline-row');
    const label = element('div', 'timeline-label');
    const classes = classesFor(race);
    const photo = racePhoto(race.track, classes);
    const country = circuitCountry(race.track);
    if (photo) {
      const image = element('img', 'timeline-photo');
      image.src = 'assets/' + photo;
      image.alt = '';
      label.append(image);
    }
    const circuit = element('span', 'timeline-circuit');
    if (country) {
      const flag = element('img', 'timeline-flag');
      flag.src = 'assets/flags/' + country + '.svg';
      flag.alt = new Intl.DisplayNames(['en'], {type:'region'}).of(country.toUpperCase());
      circuit.append(flag);
    }
    circuit.append([race.track, race.layout].filter(Boolean).join(' · '));
    const details = element('span', 'timeline-details');
    if (race.drivers) {
      const drivers = element('span', '', race.drivers);
      if (race.drivers === 'Team') drivers.title = 'Team event or driver swaps enabled';
      drivers.prepend(icon('drivers'));
      details.append(drivers);
    }
    if (raceLength(race)) details.append(element('span', '', raceLength(race)));
    if (race.sr) {
      const badge = entryRating(race.sr);
      row.dataset.rating = badge.dataset.rating;
      details.append(badge);
    }
    label.append(circuit, element('strong', 'timeline-name', race.name), details);
    const track = element('div', 'timeline-track');
    const bandEnds = [];
    for (const {at, start} of starts) {
      const minute = (at - axisStart) / MINUTE;
      let band = bandEnds.findIndex(end => end <= minute);
      if (band < 0) band = bandEnds.length;
      const length = Math.max(15, Number(race.duration) || 0);
      bandEnds[band] = minute + length;

      const label = format(start, {hour: 'numeric', minute: '2-digit', timeZoneName: 'short'});
      const button = element('button', 'timeline-start');
      const stamp = element('time', '', clock(start));
      stamp.dateTime = start;
      button.append(stamp);
      if (race.duration >= 30) button.append(element('span', 'timeline-length', raceLength(race)));
      button.title = [race.name, label, raceLength(race), ...classes, race.drivers].filter(Boolean).join(' · ');
      button.style.setProperty('--length', length);
      button.type = 'button';
      button.dataset.raceId = race.id;
      button.dataset.start = start;
      button.style.setProperty('--offset', minute);
      button.style.setProperty('--band', band);
      button.setAttribute('aria-label', [race.name, race.track, ...classes, race.drivers, raceLength(race), label].filter(Boolean).join(', '));
      button.setAttribute('aria-controls', 'race-lead outlook');
      button.setAttribute('aria-pressed', String(selected.id === race.id && selected.start === start));
      button.addEventListener('click', () => choose(race.id, start));
      track.append(button);
    }
    track.style.setProperty('--bands', bandEnds.length);
    row.append(label, track);
    return row;
  }

  function drawBoard(slots, today, now, selected, utc) {
    const reference = day === today ? now : slots[0].at;
    axisStart = day + Math.floor((reference - day) / HOUR) * HOUR;
    const axisEnd = axisStart + Math.max(4, Math.floor((slots.at(-1).at - axisStart) / HOUR) + 1) * HOUR;
    const board = element('div', 'timeline-board');
    board.style.setProperty('--minutes', (axisEnd - axisStart) / MINUTE);
    const axis = element('div', 'timeline-axis');
    axis.append(element('span', 'timeline-label timeline-axis-label', 'Series'));
    const ticks = element('div', 'timeline-ticks');
    const showZone = !utc && new Date(axisStart).getTimezoneOffset() !== new Date(axisEnd).getTimezoneOffset();
    for (let at = axisStart; at < axisEnd && dayStart(at, utc) === day; at += HOUR) {
      const label = showZone ? format(at, {hour: 'numeric', minute: '2-digit', timeZoneName: 'short'}) : clock(at);
      const stamp = element('time', 'timeline-hour', label);
      stamp.dateTime = new Date(at).toISOString();
      stamp.style.setProperty('--offset', (at - axisStart) / MINUTE);
      ticks.append(stamp);
    }
    axis.append(ticks);
    board.append(axis);

    const lanes = groupLanes(slots, groups);
    const lastEnd = Math.max(...lanes.map(({race,starts}) =>
      starts.at(-1).at + Math.max(15, Number(race.duration) || 0) * MINUTE));
    board.style.setProperty('--tail', 'calc(' + Math.max(0, (lastEnd - axisEnd) / MINUTE) + ' * var(--minute-size) + 8px)');
    const tiers = [['beginner','Beginner'], ['intermediate','Intermediate'], ['advanced','Advanced']];
    for (const [type, title] of [...tiers, ...groups, ['other', 'Other events']]) {
      const matching = lanes.filter(lane => lane.type === type);
      if (!matching.length) continue;
      const heading = element('div', 'timeline-group');
      heading.dataset.group = type;
      const headingLabel = element('h3', 'timeline-label', title);
      if (tiers.some(([tier]) => tier === type)) headingLabel.append(element('small', '', 'Daily'));
      heading.append(headingLabel);
      const list = element('ul', 'timeline-lanes');
      for (const lane of matching) list.append(drawLane(lane, selected));
      board.append(heading, list);
    }

    if (day === today) {
      nowLine = element('span', 'timeline-now');
      nowTag = element('span', 'timeline-now-label', 'Now · ' + clock(now));
      ticks.append(nowTag);
      board.style.setProperty('--now-minute', (now - axisStart) / MINUTE);
      board.append(nowLine);
    }
    return board;
  }

  function render(data, now = Date.now(), reset = false) {
    const openTimeline = !state && location.hash === '#race-timeline';
    state = data;
    section.hidden = false;
    const utc = isUtc();
    const days = raceDays(data.all, now, utc);
    const today = days[0];
    const oldDay = day;
    renderedToday = today;
    if (!days.includes(day)) day = today;
    const position = days.indexOf(day);
    previous.disabled = position === 0;
    next.disabled = position === days.length - 1;
    if (days.length !== select.options.length || days.some((at, i) => String(at) !== select.options[i].value)) {
      select.replaceChildren(...days.map(at => new Option(
        (at === today ? 'Today · ' : '') + format(at, {weekday: 'short', month: 'short', day: 'numeric'}),
        String(at)
      )));
    }
    select.value = String(day);
    zone.textContent = utc ? 'UTC' : 'Local time';

    const slots = startsForDay(filterRows(data), day, now, utc);
    expiresAt = slots[0]?.at;
    nowLine = undefined;
    const focused = document.activeElement;
    const oldScroll = viewport.scrollLeft;
    const oldTop = viewport.scrollTop;
    const oldAxis = viewport.querySelector('.timeline-board') && axisStart;
    viewport.replaceChildren(slots.length
      ? drawBoard(slots, today, now, data.selected, utc)
      : element('p', 'timeline-empty', 'No upcoming starts match this day.'));
    if (!reset && oldDay === day && oldAxis === axisStart) {
      viewport.scrollLeft = oldScroll;
      viewport.scrollTop = oldTop;
    } else {
      const firstVisible = day === today ? now : slots[0]?.at;
      viewport.scrollLeft = slots.length ? Math.max(0, (firstVisible - axisStart) / MINUTE * scales[scale] - 12) : 0;
    }
    alignHours();
    if (openTimeline) section.scrollIntoView({block: 'start', behavior: 'instant'});
    if (focused?.matches('.timeline-start')) {
      const replacement = [...viewport.querySelectorAll('.timeline-start')].find(button =>
        button.dataset.raceId === focused.dataset.raceId && button.dataset.start === focused.dataset.start);
      (replacement ?? viewport).focus({preventScroll: true});
    }
  }

  function changeDay() {
    day = Number(select.value);
    render(state, Date.now(), true);
  }

  function stepDay(direction) {
    select.selectedIndex += direction;
    changeDay();
    if ((direction < 0 ? previous : next).disabled) select.focus({preventScroll: true});
  }

  select.addEventListener('change', changeDay);
  previous.addEventListener('click', () => stepDay(-1));
  next.addEventListener('click', () => stepDay(1));
  return {
    render,
    tick(now) {
      if (!state) return;
      if (now >= expiresAt || renderedToday !== dayStart(now, isUtc())) render(state, now);
      else if (nowLine) {
        nowLine.parentElement.style.setProperty('--now-minute', (now - axisStart) / MINUTE);
        const label = 'Now · ' + clock(now);
        if (nowTag.textContent !== label) nowTag.textContent = label;
      }
    }
  };
}
