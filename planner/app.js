import {clockKey, preferredClock, formatScheduleTime} from './clock.mjs';
import { number, sky, wind, periods, timing, offset, outlookSummary, futureStarts, nextStart, startLabel, forecastPhoto } from './weather.mjs?v=9';
import { loadSchedule } from './hosted-client.mjs';
import { racePhoto } from './race-art.mjs?v=16';
import { displayClasses } from './race-classes.mjs?v=13';
import { createTimeline } from './timeline.mjs?v=7';
const $ = id => document.getElementById(id);
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };

function icon(name) {
  const namespace = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(namespace, 'svg');
  const glyph = document.createElementNS(namespace, 'use');
  svg.setAttribute('class', 'planner-icon');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  glyph.setAttribute('href', `./assets/planner-icons.svg#${name}`);
  svg.append(glyph);
  return svg;
}

// Presentation-only mappings. Preserve the exact schedule identities in source.mjs.
// Rating colours follow Portal; class colours follow LMU's existing Broadcast palette.
function ratingFamily(raw) {
  if(typeof raw!=='string')return '';
  for(const [family,pattern] of [['bronze',/^(?:Bronze|B\d+)$/i],['silver',/^(?:Silver|S\d+)$/i],['gold',/^(?:Gold|G\d+)$/i],['platinum',/^(?:Platinum|P\d+)$/i],['alien',/^(?:Alien|A\d+)$/i]])if(pattern.test(raw))return family;
  return '';
}
const RACE_GROUPS = [
  ['daily', 'Daily races'],
  ['weekly', 'Weekly races'],
  ['special', 'Special events'],
  ['championship', 'Championships']
];
const CLASS_PRESENTATION = Object.freeze({
  Hypercar:['hypercar','Hypercar'], Hyper:['hypercar','Hypercar'],
  LMP2:['lmp2','LMP2'], LMP2_ELMS:['lmp2-elms','LMP2 (ELMS)'], 'LMP2 (ELMS)':['lmp2-elms','LMP2 (ELMS)'],
  LMP3:['lmp3','LMP3'], LMGT3:['lmgt3','LMGT3'], GT3:['lmgt3','LMGT3'], GTE:['gte','GTE'],
  Innovative:['innovative','Innovative']
});
function classBadges(classes) {
  const group=el('span',null,'class-badges');group.setAttribute('aria-label','Allowed car classes');
  for(const raw of classes){const presentation=CLASS_PRESENTATION[raw];const badge=el('span',presentation?.[1]??raw,'class-badge');if(presentation)badge.dataset.carClass=presentation[0];badge.dataset.classRaw=raw;group.append(badge);}
  if(!classes.length)group.append(el('span','Not published','quiet-label'));
  return group;
}
function ratingBadge(raw) {
  const badge=el('span',raw==null?'SR not published':`SR ${raw}`,'rating-badge');badge.dataset.rating=ratingFamily(raw);badge.setAttribute('aria-label',raw==null?'Safety rating not published':`Safety rating requirement: ${raw}`);return badge;
}
function eventTypeBadge(raw) {
  const badge=el('span',cap(raw),'event-type');if(['daily','weekly','championship','special'].includes(raw))badge.dataset.eventType=raw;return badge;
}
function applyTheme(theme) {
  document.documentElement.dataset.theme=theme;
  document.querySelectorAll('[data-theme-choice]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.themeChoice===theme)));
}
let savedTheme;try{savedTheme=localStorage.getItem('lmu-theme');}catch{}
applyTheme(['light','dark'].includes(savedTheme)?savedTheme:'dark');
document.querySelectorAll('[data-theme-choice]').forEach(button=>button.addEventListener('click',()=>{const theme=button.dataset.themeChoice;applyTheme(theme);try{localStorage.setItem('lmu-theme',theme);}catch{}}));
let snapshot, selectedId = new URLSearchParams(location.search).get('race') || undefined, activeSession = 'practice';
const timezoneSelect = $('timezone');
try { if (localStorage.getItem('lmu-timezone') === 'UTC') timezoneSelect.value = 'UTC'; } catch {}
const isUtc = () => timezoneSelect.value === 'UTC';
// Native selects can match :focus-visible even when opened with a mouse.
const desk = document.querySelector('.race-desk');
desk.addEventListener('pointerdown', event => {
  event.target.closest('select')?.classList.add('pointer-focus');
});
for (const type of ['keydown', 'focusout']) {
  desk.addEventListener(type, event => event.target.classList.remove('pointer-focus'));
}

const clockSelect = $('clock-format');
clockSelect.value = preferredClock();
const fmt = (t, opts) => formatScheduleTime(t, opts, isUtc(), clockSelect.value);
const time = t => fmt(t, { hour: 'numeric', minute: '2-digit' });
const cap = s => s ? s.charAt(0).toUpperCase()+s.slice(1) : '';
const duration = n => number(n) == null ? 'Length not published' : n >= 60 ? `${Math.floor(n/60)} hr${n%60 ? ` ${n%60} min` : ''}` : `${n} min`;
const nextStarts = race => futureStarts(race.starts);
const relative = t => startLabel(t);
function weatherImage(value, cls='weather-icon') {
  const s = sky(value);
  if (!s.asset) { const missing=el('span','—',`${cls} no-weather`); missing.setAttribute('aria-label',s.label); return missing; }
  const image = el('img',null,cls); image.src=s.asset; image.alt=s.label; image.width=96; image.height=96; return image;
}
function windText(row) {
  const w=wind(row?.wind_direction,row?.wind_speed);
  if(w.compass==null&&w.kph==null)return 'Not published';
  return `${w.compass ?? '—'} · ${w.kph == null ? 'Speed not published' : `${w.kph} km/h`}`;
}
const percent = v => { const n=number(v); return n != null && n>=0 && n<=100 ? `${n}%` : '—'; };
const temp = v => {const n=number(v);return n==null?'—':`${n}°`;};
function className(raw) {
  return CLASS_PRESENTATION[raw]?.[1] ?? raw;
}

function entryRatingFamily(raw) {
  const grade = typeof raw === 'string' && /^(Bronze|Silver|Gold|Platinum|Alien) \d+ SR$/i.exec(raw);
  return ratingFamily(grade ? grade[1] : raw);
}

function entryRating(raw) {
  const badge = ratingBadge(raw);
  const family = entryRatingFamily(raw);
  badge.dataset.rating = family;
  const abbreviated = typeof raw === 'string' && /^[BSGPA](\d+)$/i.exec(raw);
  if (family && abbreviated) {
    badge.textContent = `SR ${cap(family)} ${abbreviated[1]}`;
    badge.setAttribute('aria-label',`Safety rating requirement: ${cap(family)} ${abbreviated[1]}`);
  }
  if (typeof raw === 'string' && /\bSR\b/i.test(raw)) badge.textContent = raw;
  if (family) badge.prepend(icon('shield'));
  return badge;
}

let followNextRace = !selectedId;
let selectedStart;
let showForecastTimings = true;
const timeline = createTimeline({
  format: fmt, isUtc, choose: chooseRace, groups: RACE_GROUPS, icon, entryRating,
  classesFor: race => displayClasses(race).map(className),
  raceLength: race => number(race.duration) == null ? '' : duration(race.duration)
});
document.querySelector('.filter-jump').href = location.pathname + location.search + '#events';

function filteredRaces() {
  const query = $('search').value.trim().toLowerCase();
  const type = $('type').value, tier = $('tier').value, car = $('car-class').value;
  const now = Date.now();
  return (snapshot?.races || [])
    .map(race => ({ race, start: nextStart(race.starts, now), classes: displayClasses(race) }))
    .filter(({race, start, classes}) => start && (type === 'all' || race.type === type)
      && (tier === 'all' || race.tier === tier) && (!car || classes.some(raw => className(raw) === car))
      && [race.track, race.name, race.layout, ...classes, ...classes.map(className)].join(' ').toLowerCase().includes(query))
    .sort((a,b) => Date.parse(a.start) - Date.parse(b.start) || a.race.name.localeCompare(b.race.name))
    .map(entry => entry.race);
}

function chooseRace(id, start) {
  followNextRace = false;
  selectedId = id;
  selectedStart = start;
  activeSession = 'practice';
  render();
  $('race-lead').querySelector('h2')?.focus();
}
$('car-class').addEventListener('input', render);

function syncClasses() {
  const select = $('car-class'), selected = select.value;
  const names = new Set((snapshot?.races ?? []).flatMap(race => displayClasses(race).map(className)));
  if (selected) names.add(selected);
  const list = [...names].sort((a,b) => a.localeCompare(b));
  if (list.length === select.options.length - 1 && list.every((name,i) => name === select.options[i+1].value)) return;
  select.replaceChildren(new Option('Car class',''), ...list.map(name => new Option(name,name)));
  select.value = selected;
}

function raceCard(race, classes, photo) {
  const next = nextStart(race.starts);
  const card = el('button',null,'race-option');
  card.type = 'button';
  card.dataset.raceId = race.id;
  card.dataset.rating = entryRatingFamily(race.sr);
  card.dataset.nextStart = next || '';
  card.setAttribute('aria-pressed',String(race.id === selectedId));
  card.setAttribute('aria-controls','race-lead outlook');

  const identity = el('span',null,'entry-identity');
  const circuit = el('span',race.track || 'Circuit to be announced','icon-label');
  circuit.prepend(icon('circuit'));
  identity.append(el('strong',race.name),circuit);
  const main = el('span',null,'entry-main');
  main.append(identity);
  if (photo) {
    const image = el('img',null,'race-photo');
    image.src = `assets/${photo}`;
    image.alt = '';
    image.loading = 'lazy';
    image.decoding = 'async';
    card.classList.add('has-photo');
    card.append(image);
  }
  const entry = el('span',null,'entry-bottom');
  if (classes.length) entry.append(classBadges(classes));
  const details = el('span',null,'entry-details');
  if (race.sr != null) details.append(entryRating(race.sr));
  if (number(race.duration) != null) {
    const stint = el('span',duration(race.duration),'entry-duration icon-label');
    stint.prepend(icon('stint'));
    details.append(stint);
  }
  if (details.childElementCount) entry.append(details);
  const clock = el('span',null,'entry-clock');
  const start = el('time',fmt(next,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}),'entry-start icon-label');
  start.dateTime = next;
  start.prepend(icon('calendar'));
  const timing = el('span',null,'entry-timing');
  timing.append(el('span',relative(next),'option-relative'),icon('details'));
  clock.append(start,timing);
  card.append(main,entry,clock);
  card.addEventListener('click',()=>chooseRace(race.id));
  const slot = el('div',null,'race-slot');
  slot.append(card);
  return slot;
}

function renderLineup(items) {
  syncClasses();
  for (const select of $('race-filters').querySelectorAll('select')) {
    select.parentElement.classList.toggle('active', select.selectedIndex > 0);
  }
  $('count').textContent = items.length ? `${items.length} events` : '';
  const list = $('race-list');
  list.replaceChildren();
  if (!items.length) {
    list.append(el('p','No events match these filters.','empty'));
    return;
  }
  const groups = new Map(RACE_GROUPS.map(([type]) => [type, []]));
  const other = [];
  for (const race of items) (groups.get(race.type) ?? other).push(race);
  const usedImages = new Set();
  for (const [type, title] of [...RACE_GROUPS, ['other', 'Other events']]) {
    const races = groups.get(type) ?? other;
    if (!races.length) continue;
    const section = el('section',null,'race-group');
    const grid = el('div',null,'race-grid');
    grid.append(...races.map(race => {
      const classes = displayClasses(race);
      return raceCard(race,classes,racePhoto(race.track,classes.map(className),usedImages));
    }));
    const heading = el('h3',title,'icon-label');
    heading.prepend(icon('grid'));
    section.append(heading,grid);
    list.append(section);
  }
}

function fact(label, value) {
  const field = el('div',null,'fact');
  field.append(el('dt',label),el('dd'));
  field.lastElementChild.append(value);
  return field;
}

function panelBackdrop(panel, photo) {
  if (!photo) return;
  const image = el('img',null,'panel-backdrop');
  image.src = `assets/${photo}`;
  image.alt = '';
  image.decoding = 'async';
  panel.classList.add('has-backdrop');
  panel.prepend(image);
}

function raceBrief(race, next, firstRaceId) {
  const header = el('header',null,'brief-heading');
  const identity = el('div',null,'brief-identity'), tags = el('div',null,'brief-tags');
  tags.append(eventTypeBadge(race.type));
  if (race.tier && race.tier !== race.type) tags.append(el('span',cap(race.tier)));
  const isNext = race.id === firstRaceId && next === nextStart(race.starts);
  const designation = el('div',null,'brief-designation');
  designation.append(el('span',isNext ? 'Next race' : 'Selected race'));
  if (!isNext) {
    const button = el('button','Show next race','show-next-race');
    button.type = 'button';
    button.id = 'show-next-race';
    button.addEventListener('click',()=>{
      followNextRace = true;
      selectedStart = undefined;
      render();
      $('race-lead').querySelector('h2')?.focus();
    });
    designation.append(button);
  }
  const circuit = el('h2',race.track || 'Circuit to be announced','circuit-name');
  circuit.tabIndex = -1;
  identity.append(designation,circuit,el('p',race.name,'series-name'),tags);
  if (race.layout && race.layout.toLowerCase() !== race.track?.toLowerCase()) identity.append(el('p',race.layout.replaceAll('-',' '),'layout-name'));
  const clock = el('div',null,'brief-clock');
  const countdown = el('time',relative(next),'start-relative');
  countdown.dateTime = next;
  clock.append(el('span','Race starts'),countdown,el('strong',time(next)),
    el('span',fmt(next,{weekday:'short',month:'short',day:'numeric',timeZoneName:'short'}),'brief-date'));
  header.append(identity,clock);
  const facts = el('dl',null,'entry-facts');
  const classes = displayClasses(race);
  facts.append(fact('Allowed classes',classBadges(classes)),fact('Safety rating',entryRating(race.sr)),
    fact('Race length',duration(race.duration)),fact('Setup',race.setup ? cap(race.setup) : 'Not published'));
  const brief = el('article',null,'race-brief');
  brief.dataset.rating = entryRatingFamily(race.sr);
  const details = el('div',null,'brief-details');
  details.append(facts,weatherOverview('Race start forecast',periods(race.sessions.race)[0]));
  brief.append(header,details);
  panelBackdrop(brief,racePhoto(race.track,classes.map(className)));
  return brief;
}

function weatherOverview(title,row) {
  const summary = el('div',null,'weather-overview');
  summary.append(el('span',title,'weather-overview-label'));
  if (!row) {
    summary.append(el('span','Forecast unavailable','weather-overview-empty'));
    return summary;
  }
  const conditions = el('div',null,'weather-overview-conditions'), icon = weatherImage(row.sky);
  icon.setAttribute('aria-hidden','true');
  const readings = [number(row.temperature) == null ? null : `${row.temperature} °C`, sky(row.sky).label];
  const rain = percentValue(row.rain_change);
  if (rain !== null) readings.push(`${rain} rain chance`);
  const winds = publishedWind(row);
  if (winds) readings.push(`Wind ${winds}`);
  conditions.append(icon,el('span',readings.filter(Boolean).join(' · ')));
  summary.append(conditions);
  return summary;
}

function forecastTime(minutes) {
  if (minutes == null || minutes === 0 || Number.isInteger(minutes)) return offset(minutes);
  const seconds = Math.round(minutes * 60);
  const mins = Math.floor(seconds / 60), rest = seconds % 60;
  return mins ? `+${mins}m ${rest}s` : `+${rest}s`;
}

function sessionTabs(race) {
  const tabs = el('div',null,'session-tabs'), keys = ['practice','qualifying','race'];
  tabs.setAttribute('role','tablist'); tabs.setAttribute('aria-label','Forecast session');
  function select(key) {
    activeSession = key;
    renderOutlook(race);
    $(`tab-${key}`).focus();
  }
  keys.forEach((key,i) => {
    const tab = el('button',null);
    tab.type = 'button'; tab.id = `tab-${key}`; tab.tabIndex = key === activeSession ? 0 : -1;
    tab.setAttribute('role','tab'); tab.setAttribute('aria-selected',String(key === activeSession)); tab.setAttribute('aria-controls','session-forecast');
    tab.append(el('strong',cap(key)),el('small',number(race.sessions[key]?.duration) == null ? '—' : duration(race.sessions[key].duration)));
    tab.addEventListener('click',()=>select(key));
    tab.addEventListener('keydown',event=>{
      const dest = {Home:0,End:2,ArrowRight:(i+1)%3,ArrowLeft:(i+2)%3}[event.key];
      if (dest === undefined) return;
      event.preventDefault(); select(keys[dest]);
    });
    tabs.append(tab);
  });
  return tabs;
}

function publishedWind(row) {
  const value = wind(row.wind_direction,row.wind_speed);
  if (value.kph == null && !value.compass) return null;
  return [value.kph == null ? 'Speed unpublished' : `${value.kph} km/h`,value.compass ?? 'direction unpublished'].join(' ');
}
function percentValue(raw) {
  const value = percent(raw);
  return value === '—' ? null : value;
}
// Summarize only a complete five-point forecast with identical published readings.
function throughout(values) {
  return values.length === 5 && values[0] != null && values.every(value => value === values[0]);
}

function forecast(race) {
  const session = race.sessions[activeSession] ?? {}, rows = periods(session);
  const area = el('section',null,'weather-panel'), heading = el('div',null,'forecast-heading');
  heading.append(el('h3','Session forecast'),sessionTabs(race));
  panelBackdrop(area,forecastPhoto(rows));
  const panel = el('div',null); panel.id = 'session-forecast';
  panel.setAttribute('role','tabpanel'); panel.setAttribute('aria-labelledby',`tab-${activeSession}`);
  area.append(heading,panel);
  if (!rows.length) {
    panel.append(el('p','No forecast published for this session.','weather-unavailable'));
    return area;
  }
  const metrics = [
    {label:'Rain chance',values:rows.map(r => percentValue(r.rain_change))},
    {label:'Wind',values:rows.map(publishedWind)},
    {label:'Humidity',values:rows.map(r => percentValue(r.humidity))}
  ];
  const steady = metrics.filter(m=>throughout(m.values) &&
    (m.label !== 'Wind' || rows.every(row => {
      const value = wind(row.wind_direction,row.wind_speed);
      return value.compass != null && value.kph != null;
    })));
  const varying = metrics.filter(m=>!steady.includes(m));
  const uniform = steady.length === metrics.length && throughout(rows.map(r=>number(r.temperature))) &&
    throughout(rows.map(r=>sky(r.sky).asset));
  panel.append(weatherOverview(uniform ? 'Same forecast at all five points' : 'At the start',rows[0]));
  const details = el('details',null,'forecast-timings');
  const disclosure = el('summary','Forecast timings');
  disclosure.id = 'forecast-timings';
  details.open = showForecastTimings;
  details.append(disclosure);
  const phases = el('div',null,'forecast-grid');
  for (const [i,row] of rows.entries()) {
    const phase = el('article',null,'forecast-period');
    const label = sky(row.sky).label;
    const at = forecastTime(timing(session.duration,i));
    phase.setAttribute('aria-label',`${at} · ${label}`);
    phase.append(el('span',at,'phase-time'),weatherImage(row.sky),el('strong',number(row.temperature)==null ? '—' : `${row.temperature} °C`,'phase-temp'),el('span',label,'phase-sky'));
    if (varying.length) {
      const detail = el('dl',null,'phase-detail');
      for (const m of varying) detail.append(fact(m.label,m.values[i] ?? 'Unpublished'));
      phase.append(detail);
    }
    phases.append(phase);
  }
  details.append(phases);
  if (steady.length) {
    const summary = el('div',null,'constant-weather');
    const facts = el('dl');
    for (const m of steady) facts.append(fact(m.label,m.values[0]));
    summary.append(el('span','All five forecast points'),facts);
    details.append(summary);
  }
  const notes = [];
  if (!isUtc() && session.config?.time_of_day) notes.push(`In-game start ${session.config.time_of_day}`);
  if (session.config?.real_road === 'natural') notes.push('Natural track evolution');
  notes.push('Forecast times are relative to session start.');
  details.append(el('p',notes.join(' · '),'session-facts'));
  panel.append(details);
  return area;
}

function renderLead(race, firstRaceId) {
  const lead = $('race-lead');
  const next = selectedStart ?? nextStart(race?.starts);
  if (!race || !next) {
    const text = !snapshot ? 'Schedule unavailable' : 'No upcoming race matches these filters.';
    lead.replaceChildren(el('p',text,'empty-stage'));
    return;
  }
  lead.replaceChildren(raceBrief(race,next,firstRaceId));
}

function renderOutlook(race) {
  const previousTimings = $('forecast-timings')?.parentElement;
  if (previousTimings) showForecastTimings = previousTimings.open;
  if (!race) {
    $('outlook').replaceChildren(el('p','No upcoming event matches. Change a filter or clear your search.','empty-stage'));
    return;
  }
  const starts = nextStarts(race);
  if (!starts.length) { $('outlook').replaceChildren(el('p','No upcoming start.','empty-stage')); return; }
  const content = document.createDocumentFragment();
  if (race.scheduleNote || (race.scheduleStatus && race.scheduleStatus !== 'active')) content.append(el('p',race.scheduleNote || race.scheduleStatus,'warning'));
  content.append(forecast(race));
  const section = el('section',null,'starts-panel');
  section.append(el('h3','Upcoming starts'));
  const grid = el('div',null,'start-grid');
  for (const start of starts.slice(0,6)) {
    const item = el('div',null,'start-time');
    const startTime = el('time',time(start));
    startTime.dateTime = start;
    item.append(el('span',fmt(start,{weekday:'short',month:'short',day:'numeric'})),startTime);
    grid.append(item);
  }
  section.append(grid);
  content.append(section);
  if (!race.sourceUpdatedAt || Date.now()-Date.parse(race.sourceUpdatedAt)>86400000) {
    content.append(el('p','Event details may be out of date.','provenance'));
  }
  $('outlook').replaceChildren(content);
}

function render() {
  const focused = document.activeElement, focusId = focused?.id, focusRace = focused?.dataset?.raceId;
  const list = $('race-list');
  const items = filteredRaces();
  const first = items[0];
  const previous = selectedId;
  if (!items.some(race=>race.id===selectedId)) followNextRace = true;
  if (followNextRace) {
    selectedId = first?.id;
    selectedStart = undefined;
  }
  if (previous !== selectedId) activeSession = 'practice';
  const selected = items.find(race=>race.id===selectedId);
  if (selectedStart && (!selected?.starts?.includes(selectedStart) || Date.parse(selectedStart) <= Date.now())) {
    selectedStart = undefined;
  }
  renderLead(selected,first?.id);
  renderLineup(items);
  renderOutlook(selected);
  if (snapshot) timeline.render({
    all: snapshot.races, visible: items,
    selected: {id: selectedId, start: selectedStart ?? nextStart(selected?.starts)}
  });
  if (focusId && $(focusId) && $(focusId)!==focused) $(focusId).focus({preventScroll:true});
  else if (focusRace) {
    const cards = [...list.querySelectorAll('button')];
    (cards.find(card=>card.dataset.raceId===focusRace) || cards.find(card=>card.dataset.raceId===selectedId))?.focus({preventScroll:true});
  }
}


let loadFailed = false;
function renderScheduleStatus() {
  if (loadFailed || !snapshot) return;
  $('status').textContent = `${snapshot.cached ? 'Saved' : 'Checked'} ${fmt(snapshot.fetchedAt, {hour:'numeric',minute:'2-digit',second:'2-digit'})}`;
}

async function load(manual=false){
  $('refresh').disabled=true;$('refresh').setAttribute('aria-busy','true');
  try{
    const data=await loadSchedule();
    if(!Array.isArray(data.races))throw new Error('The schedule is unavailable. Please try again shortly.');
    const changed=snapshot?.fetchedAt!==data.fetchedAt;snapshot=data;loadFailed=false;
    renderScheduleStatus();
    const warning = data.error ? `${data.error} Showing the last saved schedule.` : data.championshipError;
    $('warning').hidden=!warning;$('warning').textContent=warning ?? '';
    if(changed||manual)render();
  }catch(error){loadFailed=true;$('warning').hidden=false;$('warning').textContent=error.message;$('status').textContent=snapshot?'Using the last loaded schedule':'Schedule unavailable';if(!snapshot){renderLead();$('race-list').replaceChildren(el('p','Couldn’t load the schedule. Use Refresh schedule to try again.','empty'));$('outlook').replaceChildren(el('div','Your outlook will appear when the schedule is available.','empty-stage'));}}
  finally{$('refresh').disabled=false;$('refresh').removeAttribute('aria-busy');}
}
let clockMinute;
function tick(force=false){const now=Date.now(),minute=Math.floor(now/60000);if(!force&&minute===clockMinute)return;clockMinute=minute;$('clock').textContent=fmt(now,{hour:'numeric',minute:'2-digit'});$('edition-date').textContent=fmt(now,{weekday:'long',month:'long',day:'numeric'});}
function refreshTime(){
  tick();if(!snapshot)return;
  const now=Date.now(),races=new Map(snapshot.races.map(r=>[r.id,r]));
  if (selectedStart && Date.parse(selectedStart) <= now) { render(); return; }
  timeline.tick(now);
  for(const card of $('race-list').querySelectorAll('.race-option')){
    const race=races.get(card.dataset.raceId),next=nextStart(race?.starts,now);
    // Rebuild only when a start expires/advances, not on every clock tick.
    if((next || '')!==card.dataset.nextStart){render();return;}
    const label=startLabel(next,now),badge=card.querySelector('.option-relative');
    if(badge&&badge.textContent!==label)badge.textContent=label;
  }
  const selected=races.get(selectedId),next=selectedStart ?? nextStart(selected?.starts,now),badge=$('race-lead').querySelector('.start-relative');
  if(badge&&next){const label=startLabel(next,now);if(badge.textContent!==label)badge.textContent=label;}
}
for(const id of ['search','type','tier'])$(id).addEventListener('input',render);
function refreshClockDisplay() {
  tick(true);
  renderScheduleStatus();
  if (snapshot) render();
}
for (const [control, key] of [[timezoneSelect, 'lmu-timezone'], [clockSelect, clockKey]]) {
  control.addEventListener('change', () => {
    try { localStorage.setItem(key, control.value); } catch {}
    refreshClockDisplay();
  });
}
window.addEventListener('storage', event => {
  if (event.key !== clockKey) return;
  clockSelect.value = preferredClock();
  refreshClockDisplay();
});
$('refresh').addEventListener('click',()=>void load(true));
tick();void load();setInterval(refreshTime,1000);setInterval(()=>void load(),30000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshTime();});
window.addEventListener('focus',refreshTime);
window.addEventListener('pageshow',refreshTime);
