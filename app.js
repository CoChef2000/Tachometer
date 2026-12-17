/* Tempo – GPS-Tachometer. Läuft komplett im Browser, Daten bleiben auf dem Gerät. */
'use strict';
(() => {
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ico = (id, st = '') => `<svg class="i"${st ? ` style="${st}"` : ''}><use href="#i-${id}"/></svg>`;
const NF = {}; const nf = (v, d = 0) => (NF[d] ||= new Intl.NumberFormat('de-AT', { minimumFractionDigits: d, maximumFractionDigits: d })).format(v);
const cssVar = n => getComputedStyle(document.body).getPropertyValue(n).trim();
const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = window.navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const params = new URLSearchParams(location.search);
const VERSION = '5.0';

/* ---------- Profile & Einheiten ---------- */
const PROFILES = {
  auto: { name: 'Auto', noun: 'Fahrt', verb: 'Fahrt starten', max: 200, unit: 'kmh', limit: true, minMove: .7, accMax: 11, tiles: ['dist', 'elapsed', 'avg', 'max'], fuel: true, desc: 'Tempolimit, Warnungen, HUD' },
  moto: { name: 'Motorrad', noun: 'Ausfahrt', verb: 'Fahrt starten', max: 240, unit: 'kmh', limit: true, minMove: .7, accMax: 13, tiles: ['dist', 'elapsed', 'avg', 'max'], fuel: true, desc: 'Tempolimit, Warnungen, G-Kräfte' },
  rad: { name: 'Rad', noun: 'Radtour', verb: 'Tour starten', max: 60, unit: 'kmh', limit: false, minMove: .6, accMax: 6, tiles: ['dist', 'elapsed', 'avg', 'up'], desc: 'Schnitt, Höhenmeter' },
  ski: { name: 'Ski', noun: 'Skitag', verb: 'Skitag starten', max: 120, unit: 'kmh', limit: false, minMove: .8, accMax: 7, tiles: ['max', 'runs', 'dist', 'elapsed'], desc: 'Höchsttempo, Abfahrten, Tiefenmeter' },
  lauf: { name: 'Laufen', noun: 'Lauf', verb: 'Lauf starten', max: 24, unit: 'pace', limit: false, minMove: .45, accMax: 4, tiles: ['dist', 'elapsed', 'pace', 'up'], desc: 'Pace in min/km' },
  boot: { name: 'Boot', noun: 'Törn', verb: 'Törn starten', max: 40, unit: 'kn', limit: false, minMove: .3, accMax: 5, tiles: ['dist', 'elapsed', 'avg', 'max'], desc: 'Knoten, Kurs' },
};
const PICON = { auto: 'auto', moto: 'moto', rad: 'rad', ski: 'ski', lauf: 'lauf', boot: 'boot' };
const UNITS = {
  kmh: { f: 3.6, lbl: 'km/h', dist: 'km', df: 1 / 1000, say: 'Kilometer pro Stunde' },
  mph: { f: 2.236936, lbl: 'mph', dist: 'mi', df: 1 / 1609.344, say: 'Meilen pro Stunde' },
  kn: { f: 1.943844, lbl: 'kn', dist: 'sm', df: 1 / 1852, say: 'Knoten' },
  pace: { f: 3.6, lbl: 'min/km', dist: 'km', df: 1 / 1000, say: 'Kilometer pro Stunde' },
};
// Farbfamilien: [id, Name, dunkle Variante, helle Variante]
const THEMES = [
  ['natur', 'Natur', 'natur', 'natur-h'], ['titan', 'Titan', 'schwarz', 'weiss'],
  ['eis', 'Eis', 'eisnacht', 'eis'], ['blau', 'Blau', 'blau', 'blau-h'],
  ['indigo', 'Indigo', 'indigo', 'indigo-h'], ['smaragd', 'Smaragd', 'smaragd', 'smaragd-h'],
  ['wueste', 'Wüste', 'wueste', 'wueste-h'], ['kupfer', 'Kupfer', 'kupfer', 'kupfer-h'],
  ['bordeaux', 'Bordeaux', 'bordeaux', 'bordeaux-h'],
];
const SWATCH = Object.assign({ natur: ['#4a4640', '#d6bd8e'], schwarz: ['#1f1f22', '#c9ced6'], eisnacht: ['#26343d', '#bfe8f7'], blau: ['#323d49', '#a9cbed'], indigo: ['#38355a', '#bdb2f0'], wueste: ['#5c4f43', '#e4c08b'], kupfer: ['#4e3a30', '#e6935f'], bordeaux: ['#4a2c34', '#e3adaa'], smaragd: ['#2f4a40', '#a5d6bc'] }, {"natur-h": ["#e4e0d7", "#8a6a2e"], "blau-h": ["#d7dee4", "#215c97"], "indigo-h": ["#dad7e4", "#352098"], "wueste-h": ["#e4dfd7", "#946723"], "kupfer-h": ["#e4dcd7", "#9c4d1c"], "bordeaux-h": ["#e4d8d7", "#8c302b"], "smaragd-h": ["#d7e4dd", "#348359"], "weiss": ["#dcdde0", "#41464e"], "eis": ["#d8e8ee", "#2a7590"]});
const darkQ = matchMedia('(prefers-color-scheme: dark)');
const isDark = () => S.mode === 'dunkel' || (S.mode !== 'hell' && darkQ.matches);
const famOf = () => THEMES.find(x => x[0] === S.theme) || THEMES[0];
const variant = f => isDark() ? f[2] : f[3];
const thBtn = f => { const [c, a] = SWATCH[variant(f)]; return `<button class="th ${S.theme === f[0] ? 'on' : ''}" data-th="${f[0]}"><i style="--c:${c};--dot:${a}"></i>${f[1]}</button>`; };
function themesHtml() { return `<div class="swipe2 themes" data-cols="4.35">${THEMES.map(thBtn).join('')}</div>`; }

/* ---------- Einstellungen ---------- */
const DEF = {
  theme: 'natur', mode: 'dunkel', profile: 'auto', units: { auto: 'kmh', moto: 'kmh', rad: 'kmh', ski: 'kmh', lauf: 'pace', boot: 'kn' },
  style: 'zeiger', scale: {}, hand: 'rechts', limitShow: true, tolerance: 5, warnSound: true, warnVoice: true, voice: true,
  ownLimit: 0, cameras: false, hudMirror: true, fuelUse: 6.5, fuelPrice: 1.65, parking: null, autoPark: true,
  zeroTarget: 1, zeroResults: [], keepAwake: 'immer', autoNight: true, welcomed: false,
  autoStart: false, autoStop: true, pauseOn: true, slope3d: false, pauseMin: { ski: 10, auto: 10, moto: 10, rad: 5, lauf: 3, boot: 15 }, splitSay: true, ownLimits: {}, lastBackup: 0, backupNag: 0, statRange: 'w', badges: null,
};
let S;
try { S = Object.assign(structuredClone(DEF), JSON.parse(localStorage.getItem('tempo.s') || '{}')); } catch (e) { S = structuredClone(DEF); }
if (!/"mode"/.test(localStorage.getItem('tempo.s') || '')) { const o = S.theme; S.mode = o === 'weiss' || o === 'eis' ? (S.autoNight ? 'system' : 'hell') : 'dunkel'; if (o === 'schwarz' || o === 'weiss') S.theme = 'titan'; }
S.units = Object.assign({}, DEF.units, S.units);
if (S.ownLimit && !Object.keys(S.ownLimits).length) { S.ownLimits = { auto: S.ownLimit, moto: S.ownLimit }; S.ownLimit = 0; }
const ownLim = (k = S.profile) => S.ownLimits[k] || 0;
S.pauseMin = Object.assign({}, DEF.pauseMin, S.pauseMin);
const save = () => { try { localStorage.setItem('tempo.s', JSON.stringify(S)); } catch (e) {} };
const PROF = (k = S.profile) => PROFILES[k] || PROFILES.auto;
const unitKey = () => S.units[S.profile] || PROF().unit;
const U = () => UNITS[unitKey()];
const spdUnit = () => unitKey() === 'pace' ? UNITS.kmh : U();

/* ---------- Mathe ---------- */
const R = 6371008.8, rad = Math.PI / 180;
function hav(a, b) {
  const dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(x)));
}
function bearing(a, b) {
  const y = Math.sin((b.lon - a.lon) * rad) * Math.cos(b.lat * rad);
  const x = Math.cos(a.lat * rad) * Math.sin(b.lat * rad) - Math.sin(a.lat * rad) * Math.cos(b.lat * rad) * Math.cos((b.lon - a.lon) * rad);
  return (Math.atan2(y, x) / rad + 360) % 360;
}
const angDiff = (a, b) => { const d = Math.abs(((a - b) % 360 + 540) % 360 - 180); return d; };
const angDiff180 = (a, b) => { const d = angDiff(a, b); return Math.min(d, 180 - d); };
const CARD = ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'];
const cardinal = h => CARD[Math.round(((h % 360) + 360) % 360 / 45) % 8];
function sunElev(lat, lon, date = new Date()) {
  const d = (date - Date.UTC(2000, 0, 1, 12)) / 864e5;
  const g = (357.529 + .98560028 * d) % 360, q = (280.459 + .98564736 * d) % 360;
  const L = q + 1.915 * Math.sin(g * rad) + .02 * Math.sin(2 * g * rad), e = 23.439 - .00000036 * d;
  const RA = Math.atan2(Math.cos(e * rad) * Math.sin(L * rad), Math.cos(L * rad)) / rad;
  const dec = Math.asin(Math.sin(e * rad) * Math.sin(L * rad)) / rad;
  const H = ((18.697374558 + 24.06570982441908 * d) % 24) * 15 + lon - RA;
  return Math.asin(Math.sin(lat * rad) * Math.sin(dec * rad) + Math.cos(lat * rad) * Math.cos(dec * rad) * Math.cos(H * rad)) / rad;
}
const isNight = () => { const f = live.fix || { lat: 48.2, lon: 16.37 }; return sunElev(f.lat, f.lon) < -3; };

/* ---------- Formatierung ---------- */
function fSpd(ms, uk = unitKey()) {
  if (uk === 'pace') { if (ms < .4) return '–:––'; const s = Math.round(1000 / ms); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
  return nf(Math.round(ms * UNITS[uk].f));
}
const fSpdU = (ms, uk = unitKey()) => [fSpd(ms, uk), UNITS[uk].lbl];
function fDist(m, uk = unitKey()) { const x = m * UNITS[uk].df; return [nf(x, x < 10 ? 2 : x < 100 ? 1 : 0), UNITS[uk].dist]; }
function fDur(s) { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), ss = s % 60;
  return h ? [`${h}:${String(m).padStart(2, '0')}`, 'h'] : [`${m}:${String(ss).padStart(2, '0')}`, 'min']; }
function fDurLong(s) { s = Math.round(s / 60); const h = Math.floor(s / 60), m = s % 60; return h ? `${h} h ${m} min` : `${m} min`; }
function fAlt(m, uk = unitKey()) { return uk === 'mph' ? [nf(Math.round(m * 3.28084)), 'ft'] : [nf(Math.round(m)), 'm']; }
const fDate = t => new Date(t).toLocaleDateString('de-AT', { weekday: 'short', day: 'numeric', month: 'short' });
const fTime = t => new Date(t).toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' });
const vu = ([v, u]) => `${v}<small>${u}</small>`;

/* ---------- Speicher (IndexedDB) ---------- */
const DB = {
  open() { return this.p ||= new Promise((res, rej) => { const r = indexedDB.open('tempo', 1);
    r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('trips', { keyPath: 'id' }); d.createObjectStore('tracks', { keyPath: 'id' }); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); },
  async run(store, mode, fn) { const d = await this.open(); return new Promise((res, rej) => { const t = d.transaction(store, mode); const r = fn(t.objectStore(store));
    t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error); }); },
  all: s => DB.run(s, 'readonly', st => st.getAll()), get: (s, id) => DB.run(s, 'readonly', st => st.get(id)),
  put: (s, v) => DB.run(s, 'readwrite', st => st.put(v)), del: (s, id) => DB.run(s, 'readwrite', st => st.delete(id)), clear: s => DB.run(s, 'readwrite', st => st.clear()),
};
let tripsCache = null;
async function allTrips() { if (!tripsCache) { try { tripsCache = (await DB.all('trips')) || []; } catch (e) { tripsCache = []; } tripsCache.sort((a, b) => b.start - a.start); } return tripsCache; }

/* ---------- Ton & Sprache ---------- */
let ac = null, audioReady = false;
function unlockAudio() {
  if (audioReady) return; audioReady = true;
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch (e) {}
  try { if ('speechSynthesis' in window) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } } catch (e) {}
}
function beep(kind = 'warn') {
  if (!S.warnSound || !ac) return;
  try { if (ac.state === 'suspended') ac.resume(); const t = ac.currentTime;
    const notes = kind === 'cam' ? [1046, 784, 1046] : kind === 'ok' ? [660, 990] : [988, 740];
    notes.forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = f;
      const s = t + i * .17; g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(.32, s + .02); g.gain.exponentialRampToValueAtTime(.001, s + .3);
      o.connect(g).connect(ac.destination); o.start(s); o.stop(s + .32); });
  } catch (e) {}
}
function say(text) {
  if (replaying || !S.voice || !('speechSynthesis' in window)) return;
  try { const u = new SpeechSynthesisUtterance(text); u.lang = 'de-DE'; u.rate = 1.02;
    const v = speechSynthesis.getVoices().find(v => /^de/i.test(v.lang)); if (v) u.voice = v; speechSynthesis.speak(u); } catch (e) {}
}

/* ---------- Auswertungsseiten: Blöcke nebeneinander, senkrecht blättern ---------- */
function pagesHtml(blocks) {
  const COLS = 3, parts = [];
  blocks.forEach(([h, items]) => { for (let i = 0; i < items.length; i += COLS * 2) parts.push([i ? h + ' ·' : h, items.slice(i, i + COLS * 2)]); });
  const pages = [];
  parts.forEach(p => { const w = Math.ceil(p[1].length / 2); let pg = pages.find(x => x.w + w <= COLS); if (!pg) pages.push(pg = { w: 0, b: [] }); pg.b.push([...p, w]); pg.w += w; });
  // Seite mit nur einer schmalen Spalte: Blöcke auf volle Breite verteilen
  const html = pages.map(pg => { const extra = COLS - pg.w; return `<div class="pg">${pg.b.map(([h, it, w], i) => { const span = w + (i === pg.b.length - 1 ? extra : 0); return `<div class="blk" style="grid-column:span ${span}"><div class="bh">${h}</div><div class="bgr" style="grid-template-columns:repeat(${span},minmax(0,1fr))">${it.join('')}</div></div>`; }).join('')}</div>`; }).join('');
  const dots = pages.length > 1 ? `<div class="pdots">${pages.map((_, i) => `<i${i ? '' : ' class="on"'}></i>`).join('')}</div>` : '';
  return `<div class="pager-w"><div class="pager">${html}</div>${dots}</div>`;
}
function bindPager(root) {
  $$('.pager', root).forEach(el => { const dots = $$('.pdots i', el.parentNode); if (!dots.length) return;
    el.addEventListener('scroll', () => { const i = Math.round(el.scrollTop / el.clientHeight); dots.forEach((d, k) => d.classList.toggle('on', k === i)); }, { passive: true }); });
}

/* ---------- Zwei Reihen zum Wischen ---------- */
function bindSwipes(root, restore) {
  $$('.swipe2', root).forEach((el, i) => {
    el.style.setProperty('--cols', el.dataset.cols || 3.3);
    const upd = () => { const max = el.scrollWidth - el.clientWidth; el.classList.toggle('can-r', el.scrollLeft < max - 4); el.classList.toggle('can-l', el.scrollLeft > 4); };
    el.addEventListener('scroll', upd, { passive: true });
    if (restore && restore[i] != null) el.scrollLeft = restore[i]; else { const on = el.querySelector('.on'); if (on) { const x = on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2; el.scrollLeft = Math.max(0, x); } }
    upd(); requestAnimationFrame(upd);
  });
}

/* ---------- Toast ---------- */
let toastT;
function toast(msg, ms = 2600) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms); }

/* ---------- Tachometer-Zifferblatt ---------- */
let gKey = '', gMax = 200;
const polar = (r, deg) => [150 + r * Math.cos(deg * rad), 150 + r * Math.sin(deg * rad)];
function arc(r, a0, a1) { const [x0, y0] = polar(r, a0), [x1, y1] = polar(r, a1);
  return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`; }
function scaleMax() {
  const su = spdUnit(); const ov = S.scale[S.profile];
  const raw = ov ? ov : PROF().max * su.f / 3.6;
  const step = stepFor(raw); return Math.ceil(raw / step[0] - 1e-9) * step[0];
}
function stepFor(max) { for (const s of [[2, .5], [5, 1], [10, 2], [20, 5], [25, 5], [40, 10], [50, 10], [100, 20]]) if (max / s[0] <= 7) return s; return [100, 20]; }
function buildGauge(force) {
  const max = scaleMax(), key = max + '|' + unitKey();
  $('#gauge').classList.toggle('digital', S.style === 'digital');
  if (!force && key === gKey) return; gKey = key; gMax = max;
  const [step, minor] = stepFor(max); let ticks = '', labels = '';
  for (let v = 0; v <= max + 1e-6; v += minor) {
    const a = 135 + 270 * v / max, major = Math.abs(v / step - Math.round(v / step)) < 1e-6;
    const [x0, y0] = polar(major ? 118 : 122, a), [x1, y1] = polar(128, a);
    ticks += `<line x1="${x0.toFixed(2)}" y1="${y0.toFixed(2)}" x2="${x1.toFixed(2)}" y2="${y1.toFixed(2)}" stroke-width="${major ? 2.2 : 1.1}" style="stroke:var(${major ? '--ink-2' : '--ink-3'})" stroke-linecap="round"/>`;
    if (major) { const [lx, ly] = polar(103, a); labels += `<text x="${lx.toFixed(1)}" y="${(ly + 4.5).toFixed(1)}">${nf(v)}</text>`; }
  }
  $('#gsvg').innerHTML = `<defs>
<linearGradient id="gb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--bz-1)"/><stop offset=".27" style="stop-color:var(--bz-2)"/><stop offset=".5" style="stop-color:var(--bz-3)"/><stop offset=".74" style="stop-color:var(--bz-4)"/><stop offset="1" style="stop-color:var(--bz-3)"/></linearGradient>
<linearGradient id="gb2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--bz-3)"/><stop offset=".55" style="stop-color:var(--bz-2)"/><stop offset="1" style="stop-color:var(--bz-1)"/></linearGradient>
<radialGradient id="gf" cx=".42" cy=".34" r=".8"><stop offset="0" style="stop-color:var(--face-1)"/><stop offset="1" style="stop-color:var(--face-2)"/></radialGradient>
<linearGradient id="ga" x1="0" y1="1" x2="1" y2="0"><stop offset="0" style="stop-color:var(--accent-lo)"/><stop offset=".55" style="stop-color:var(--accent)"/><stop offset="1" style="stop-color:var(--accent-hi)"/></linearGradient>
<linearGradient id="gn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--accent-hi)"/><stop offset=".5" style="stop-color:var(--accent)"/><stop offset="1" style="stop-color:var(--accent-lo)"/></linearGradient>
<linearGradient id="gd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset=".6" stop-color="#fff" stop-opacity=".02"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<radialGradient id="gs"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<radialGradient id="gi" r=".5"><stop offset=".86" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>
<pattern id="gt" patternUnits="userSpaceOnUse" width="160" height="160"><image href="titan.png" width="160" height="160"/></pattern>
<clipPath id="gc"><circle cx="150" cy="150" r="133"/></clipPath></defs>
<circle cx="150" cy="150" r="147.5" fill="url(#gb)"/>
<circle cx="150" cy="150" r="147.5" fill="url(#gt)" opacity=".55" style="mix-blend-mode:overlay"/>
<circle cx="150" cy="150" r="141" fill="url(#gb2)"/>
<circle cx="150" cy="150" r="136.5" fill="#000" opacity=".55"/>
<circle cx="150" cy="150" r="134" fill="url(#gf)"/>
<circle cx="150" cy="150" r="134" fill="url(#gt)" opacity=".28" style="mix-blend-mode:overlay"/>
<circle cx="150" cy="150" r="134" fill="url(#gi)"/>
<path d="${arc(116, 135, 405)}" fill="none" style="stroke:var(--track)" stroke-width="6" stroke-linecap="round"/>
<path id="g-prog" d="${arc(116, 135, 405)}" fill="none" stroke="url(#ga)" stroke-width="6" stroke-linecap="round" pathLength="1000" stroke-dasharray="1000" stroke-dashoffset="1000" opacity="0"/>
<g class="g-ticks">${ticks}</g>
<g class="g-labels" style="fill:var(--ink-2)" font-size="12.5" text-anchor="middle" font-family="-apple-system,system-ui,sans-serif">${labels}</g>
<line id="g-lim" x1="0" y1="0" x2="0" y2="0" stroke="#e0574c" stroke-width="3.5" stroke-linecap="round" opacity="0"/>
<g id="needle" transform="rotate(135 150 150)"><polygon points="232,149.1 281,147.2 281,152.8 232,150.9" fill="url(#gn)"/><line x1="236" y1="149.4" x2="280" y2="148" stroke="#fff" stroke-opacity=".55" stroke-width=".6"/></g>
<g class="dome" id="dome" clip-path="url(#gc)"><ellipse cx="150" cy="58" rx="160" ry="92" fill="url(#gd)"/><circle cx="96" cy="74" r="70" fill="url(#gs)"/></g>`;
  renderSpeed(disp, true); renderLimit();
}

/* ---------- Live-GPS ---------- */
const live = { fix: null, hist: [], v: 0, hdg: null, alt: null, acc: null, q: 'none', lastT: 0, err: null };
let disp = 0, raf = 0, lastFrame = 0, watchId = null;
function startGPS() {
  healSoon();
  if (watchId != null || !('geolocation' in navigator)) { if (!('geolocation' in navigator)) setGps('bad', 'Kein GPS'); return; }
  watchId = navigator.geolocation.watchPosition(p => { if (!Demo.on) onPos(p); }, onGpsErr, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
}
let helpShown = false;
function onGpsErr(e) {
  live.err = e.code; live.errInfo = { code: e.code, msg: e.message || '', at: Date.now() };
  if (e.code !== 1 && !Demo.on) setTimeout(() => { if (!live.lastT || Date.now() - live.lastT > 15000) restartGPS(); }, 4000);
  if (e.code === 1) {
    setGps('bad', 'Standort aus'); if (!Demo.on) retryDenied();
    if (!helpShown && !Demo.on) { helpShown = true; setTimeout(() => { if (live.err === 1) openLocHelp(); }, 9000); }
  }
  else if (!live.fix) setGps('weak', 'Suche GPS');
}
/* Nach „Nicht erlauben“ oder während die iOS-Abfrage noch offen ist: leise weiter versuchen, bis die Erlaubnis da ist */
let retryT = null;
function retryDenied() {
  if (retryT) return;
  const tick = async () => {
    if (live.err !== 1 || Demo.on) { retryT = null; return; }
    let st = null; try { st = (await navigator.permissions.query({ name: 'geolocation' })).state; } catch (e) {}
    if (st === 'granted' || st === null) {
      /* erlaubt (oder nicht abfragbar): einmal neu starten, nicht mehrere Anfragen gleichzeitig */
      live.err = null; retryT = null; restartGPS(); retryT = setTimeout(() => { retryT = null; if (live.err === 1) retryDenied(); }, 6000); return;
    }
    retryT = setTimeout(tick, 2000);
  };
  retryT = setTimeout(tick, 1500);
}
try { navigator.permissions.query({ name: 'geolocation' }).then(r => { r.onchange = () => { if (r.state === 'granted') restartGPS(); }; }).catch(() => {}); } catch (e) {}
function restartGPS() {
  try { if (watchId != null) navigator.geolocation.clearWatch(watchId); } catch (e) {}
  watchId = null; live.err = null; setGps('weak', 'Suche GPS'); startGPS();
  try { navigator.geolocation.getCurrentPosition(p => { if (!Demo.on) onPos(p); }, onGpsErr, { enableHighAccuracy: true, timeout: 20000 }); } catch (e) {}
}
function openLocHelp() {
  const denied = live.err === 1;
  const sh = openSheet('Standort einrichten', `<p class="note" style="margin:-4px 4px 12px;font-size:15px">${denied ? 'iOS erlaubt Tempo gerade keinen Zugriff auf den Standort. Ohne Standort kann kein Tempo gemessen werden.' : 'Tempo wartet noch auf ein GPS-Signal. Halte das iPhone im Freien oder an ein Fenster.'}</p>
   <div class="list glass">
    <div class="row"><span class="ic" style="color:var(--accent)">1</span><span class="tx"><div class="t1" style="white-space:normal">Ortungsdienste einschalten</div><div class="t2" style="white-space:normal">Einstellungen › Datenschutz und Sicherheit › Ortungsdienste einschalten. Dort unten „Safari-Websites“ auf „Beim Verwenden der App“ stellen, „Genauer Standort“ an.</div></span></div>
    <div class="row"><span class="ic" style="color:var(--accent)">2</span><span class="tx"><div class="t1" style="white-space:normal">Safari: Standort erlauben</div><div class="t2" style="white-space:normal">Einstellungen › Apps › Safari › Standort (bei älterem iOS: Einstellungen › Safari › Standort) auf „Erlauben“ stellen, für ${esc(location.host)} oder „Andere Websites“. Dann fragt iOS nicht bei jedem Start neu.</div></span></div>
    <div class="row"><span class="ic" style="color:var(--accent)">3</span><span class="tx"><div class="t1" style="white-space:normal">Tempo neu starten</div><div class="t2" style="white-space:normal">Tempo durch Hochwischen schließen, neu öffnen und „Erneut versuchen“ tippen. Kommt die Frage „Standort erlauben“, „Beim Verwenden der App“ wählen.</div></span></div>
    <div class="row"><span class="ic" style="color:var(--accent)">4</span><span class="tx"><div class="t1" style="white-space:normal">Falls es nicht hilft</div><div class="t2" style="white-space:normal">Symbol löschen, Adresse in Safari öffnen, Teilen › Zum Home-Bildschirm und, falls vorhanden, „Als Web-App öffnen“ ausschalten. Dann läuft Tempo in Safari, wo die Standortfrage zuverlässig funktioniert.</div></span></div></div>
   <div class="btnrow"><button class="btn btn-acc press" id="loc-retry">Erneut versuchen</button></div>
   <div class="btnrow"><button class="btn glass press gl" id="loc-diag">Diagnose öffnen</button></div>`);
  $('#loc-retry', sh.body).onclick = () => { unlockAudio(); restartGPS(); sh.close(); toast('Suche Standort …'); };
  $('#loc-diag', sh.body).onclick = () => { sh.close(); openDiag(); };
}

/* Dauerhaftes Tageshöchsttempo (läuft auch ohne gestartete Fahrt, bleibt gespeichert) */
const dayKey = () => new Date().toISOString().slice(0, 10);
let maxBuf = [];
/* Spitzenwert: der mittlere von drei Messungen zählt, wenn beide Nachbarn ihn physikalisch stützen.
   Ein einzelner Ausreißer nach oben wird auf den Nachbarn plus Toleranz begrenzt statt die echte Spitze abzuschneiden. */
function peakOf(b, P) {
  if (b.length < 3) return 0;
  const [x, y, z] = b, dt1 = Math.max(.3, (y.t - x.t) / 1000), dt2 = Math.max(.3, (z.t - y.t) / 1000);
  const tol = Math.max(.8, P.accMax * .12), hi = Math.max(x.v, z.v), med = [x.v, y.v, z.v].sort((p, q) => p - q)[1];
  if (Math.abs(y.v - x.v) / dt1 > P.accMax && Math.abs(y.v - z.v) / dt2 > P.accMax) return med; // unmöglicher Sprung
  if (y.v > hi + tol) {
    // Echte Spitze, wenn sie physikalisch möglich ist und alle drei Fixes gut waren; sonst Ausreißer
    const phys = y.v - hi <= Math.min(P.accMax * .9 * Math.max(dt1, dt2), 2.2), good = (y.acc ?? 99) <= 12 && (x.acc ?? 99) <= 20 && (z.acc ?? 99) <= 20;
    return phys && good ? y.v : hi;
  }
  return y.v;
}
/* Tempo entlang der Piste: Höhenänderung mit einrechnen (Einstellung) */
function v3d(hist, f, v) {
  if (f.alt != null) { hist.push({ t: f.t, alt: f.alt }); while (hist.length > 1 && f.t - hist[0].t > 12000) hist.shift(); }
  if (!S.slope3d || v < 3 || f.alt == null) return v;
  for (let k = hist.length - 1; k >= 0; k--) if (f.t - hist[k].t >= 3000) { const vz = Math.abs(f.alt - hist[k].alt) / ((f.t - hist[k].t) / 1000); return Math.sqrt(v * v + Math.min(vz, v * .6) ** 2); }
  return v;
}
/* Straßen aus OpenStreetMap: Bei Ski zählt das Maximum nicht auf einer Straße (Skibus, Auto). Pisten und Skiwege sind ausgenommen. */
const Roads = {
  cells: new Map(), pend: new Set(), W: .008, H: .012,
  key(la, lo) { return Math.floor(la / this.W) + ':' + Math.floor(lo / this.H); },
  load(la, lo) {
    for (const [dy, dx] of [[0, 0], [.0016, 0], [-.0016, 0], [0, .0024], [0, -.0024]]) { const a = la + dy, o = lo + dx, k = this.key(a, o);
      if (this.cells.has(k) || this.pend.has(k) || this.pend.size > 1) continue; this.pend.add(k);
      const s0 = Math.floor(a / this.W) * this.W, w0 = Math.floor(o / this.H) * this.H, bb = [s0, w0, s0 + this.W, w0 + this.H].map(x => x.toFixed(5)).join(',');
      overpass(`[out:json][timeout:15];(way[highway~"^(motorway|motorway_link|trunk|trunk_link|primary|primary_link|secondary|secondary_link|tertiary|tertiary_link|unclassified|residential|living_street|service)$"](${bb});way["piste:type"](${bb}););out geom tags;`)
        .then(j => { this.cells.set(k, (j.elements || []).filter(w => w.geometry).map(w => ({ p: !!(w.tags && w.tags['piste:type']), g: w.geometry,
            b: [Math.min(...w.geometry.map(q => q.lat)), Math.min(...w.geometry.map(q => q.lon)), Math.max(...w.geometry.map(q => q.lat)), Math.max(...w.geometry.map(q => q.lon))] }))); })
        .catch(() => {}).finally(() => this.pend.delete(k)); }
  },
  /* true = Straße, false = keine Straße, null = unbekannt (kein Netz o. Ä.) */
  check(la, lo) {
    const c = this.cells.get(this.key(la, lo)); if (!c) return null; const f = { lat: la, lon: lo }, m = .00016; let road = false;
    for (const w of c) { if (la < w.b[0] - m || la > w.b[2] + m || lo < w.b[1] - m * 1.5 || lo > w.b[3] + m * 1.5) continue;
      const d = nearestOnWay(f, w.g).d; if (w.p && d <= 15) return false; if (!w.p && d <= 14) road = true; }
    return road;
  },
};
let altHist = [];
function trackMax(f) {
  if (S.profile === 'ski' && !f.calc) { Roads.load(f.lat, f.lon); if (f.acc <= 40 && (f.spd || 0) > 4 && Roads.check(f.lat, f.lon)) { maxBuf = []; return; } }
  if (f.acc > 20 || f.calc) { maxBuf = []; return; }
  maxBuf.push({ t: f.t, v: v3d(altHist, f, f.spd), acc: f.acc }); if (maxBuf.length > 3) maxBuf.shift();
  if (maxBuf.length < 3 || f.t - maxBuf[0].t > 6000) return;
  const P = PROF(), m = peakOf(maxBuf, P);
  if (m > P.max / 3.6 * 1.3) return;
  const key = dayKey(); if (!S.dayMax || S.dayMax.d !== key || typeof S.dayMax.v !== 'object') S.dayMax = { d: key, v: {} };
  if (m > (S.dayMax.v[S.profile] || 0)) { S.dayMax.v[S.profile] = m; save(); renderTiles(); }
}
function setGps(q, txt) { live.q = q; const d = $('#gps-dot'); d.className = 'gps-dot ' + q; $('#gps-txt').textContent = txt; }
function onPos(p) {
  const c = p.coords;
  const f = { t: p.timestamp || Date.now(), lat: c.latitude, lon: c.longitude, acc: c.accuracy || 999,
    alt: c.altitude == null || isNaN(c.altitude) ? null : c.altitude, altAcc: c.altitudeAccuracy ?? null,
    spd: c.speed == null || isNaN(c.speed) || c.speed < 0 ? null : c.speed, hdg: c.heading == null || isNaN(c.heading) || c.heading < 0 ? null : c.heading };
  const prev = live.fix;
  if (prev && f.t - prev.t < 50) return;
  if (f.spd == null) {
    // Ersatz: Tempo aus Positionen über ein Fenster, in dem die Bewegung größer als die Ungenauigkeit ist
    f.spd = 0; f.calc = true;
    for (let i = live.hist.length - 1; i >= 0; i--) {
      const h = live.hist[i], dt = (f.t - h.t) / 1000; if (dt > 12) break;
      const d = hav(h, f); if (d > Math.max(f.acc, h.acc) * .8 && dt > .5) { f.spd = d / dt; break; }
    }
  }
  if (prev && f.hdg == null) { const d = hav(prev, f); if (d > Math.max(4, f.acc * .5)) f.hdg = bearing(prev, f); }
  if (f.spd > 100) return; // unplausibler Sprung
  live.hist.push(f); if (live.hist.length > 15) live.hist.shift();
  live.fix = f; live.lastT = Date.now(); live.acc = f.acc; live.count = (live.count || 0) + 1;
  const P = PROF();
  let v = f.spd < P.minMove * .8 ? 0 : f.spd;
  if (f.calc) v = live.v * .45 + v * .55;
  live.v = v;
  trackMax(f); Grade.onFix(f); Laps.onFix(f);
  if (v > 0) lastMove = Date.now();
  if (f.hdg != null && f.spd > P.minMove) live.hdg = f.hdg;
  if (f.alt != null && (f.altAcc == null || f.altAcc < 40)) live.alt = live.alt == null ? f.alt : live.alt + (f.alt - live.alt) * .4;
  setGps(f.acc <= 15 ? 'good' : f.acc <= 40 ? 'weak' : 'bad', f.acc <= 40 ? `GPS ±${Math.round(f.acc)} m` : 'Schwach');
  kick();
  if (trip && trip.status === 'rec') recordFix(f);
  Limits.onFix(f); Cams.onFix(f); Zero.onFix(f); Lifts.onFix(f);
  updateMeta(); mapOnFix(f); warnCheck();
  if (!wxCache && f.acc < 200) loadWeather(true);
}
function kick() { if (!raf) { lastFrame = performance.now(); raf = requestAnimationFrame(frame); } }
function frame(ts) {
  const dt = Math.min(.1, (ts - lastFrame) / 1000); lastFrame = ts;
  disp += (live.v - disp) * (1 - Math.exp(-dt * 4.2)); if (Math.abs(live.v - disp) < .004) disp = live.v;
  renderSpeed(disp); raf = disp !== live.v ? requestAnimationFrame(frame) : 0;
}
let lastTxt = '';
function renderSpeed(ms, force) {
  const su = spdUnit(), val = ms * su.f, frac = clamp(val / gMax, 0, 1);
  const n = $('#needle'); if (n) n.setAttribute('transform', `rotate(${(135 + 270 * frac).toFixed(2)} 150 150)`);
  const pg = $('#g-prog'); if (pg) { pg.setAttribute('stroke-dashoffset', (1000 * (1 - frac)).toFixed(1)); pg.setAttribute('opacity', frac > .004 ? 1 : 0); }
  const txt = fSpd(ms);
  if (txt !== lastTxt || force) {
    lastTxt = txt; $('#g-speed').textContent = txt; $('#map-v').textContent = txt; $('#hud-speed').textContent = txt;
    const big = txt.length >= 4 ? (S.style === 'digital' ? '30cqw' : '24cqw') : ''; $('#g-speed').style.fontSize = big;
  }
}
function updateMeta() {
  const uk = unitKey(), gr = ['rad', 'lauf', 'ski'].includes(S.profile), mh = $('#m-head');
  mh.previousElementSibling.textContent = gr ? 'Steigung' : 'Richtung';
  mh.textContent = gr ? (live.grade != null ? `${live.grade > 0 ? '+' : ''}${nf(live.grade)} %` : '–') : live.hdg != null && live.v > 0 ? `${cardinal(live.hdg)} ${Math.round(live.hdg)}°` : '–';
  $('#m-alt').textContent = live.alt != null ? fAlt(live.alt, uk).join(' ') : '–';
}

/* ---------- Aufzeichnung ---------- */
let trip = null;
let replaying = false;
const newStats = () => ({ dist: 0, moving: 0, max: 0, up: 0, down: 0, runs: 0, runVert: 0, runList: [], buf: [], prev: null, altS: null, altRef: null, phase: 'up', peak: null, low: null, runTop: null, runMax: 0, lastPt: 0, lift: false, liftSrc: null, liftStart: 0, lifts: 0, lDist: 0, lMov: 0, lUp: 0, log: [], ah: [], maxAcc: null, pz: null, pause: false, pauseStart: 0, pzLast: 0, pauseT: 0, pauses: 0, splits: [] });
function startTrip() {
  unlockAudio(); lastMove = Date.now();
  trip = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), profile: S.profile, start: Date.now(), status: 'rec', paused: 0, pauseAt: null, pts: [], st: newStats() };
  if (routeL) routeL.setLatLngs([]);
  Lifts.reset();
  persistTrip(); renderCtrl(); renderTiles(); wake(); beep('ok');
  toast(`${PROF().noun} wird aufgezeichnet`);
}
/* ---------- Pausenerkennung ---------- */
function endPause(st) { st.pause = false; st.pauses = (st.pauses || 0) + 1; st.pz = null; }
function pauseStep(st, f, c, lift, prof) {
  if (S.pauseOn === false) return;
  const lim = (S.pauseMin[prof] || 10) * 60000, v = f.spd || 0;
  if (lift) { if (st.pause) endPause(st); st.pz = null; return; }
  const z = st.pz;
  if (!z) { if (v < .6) st.pz = { t: f.t, lat: f.lat, lon: f.lon, mov: 0, dist: 0 }; return; }
  if (hav(z, f) > 50) { if (st.pause) endPause(st); st.pz = v < .6 ? { t: f.t, lat: f.lat, lon: f.lon, mov: 0, dist: 0 } : null; return; }
  if (st.pause) { st.pauseT += (f.t - st.pzLast) / 1000; st.pzLast = f.t; c.mov = 0; c.dist = 0; return; }
  if (f.t - z.t >= lim) { st.pause = true; st.pauseStart = z.t; st.pauseT += (f.t - z.t) / 1000; st.pzLast = f.t; st.moving -= z.mov; st.dist -= z.dist; c.mov = 0; c.dist = 0; return; }
  z.mov += c.mov; z.dist += c.dist;
}
function pauseTrip() { if (!trip) return; trip.st.pz = null; if (trip.st.pause) endPause(trip.st); trip.status = 'pause'; trip.pauseAt = Date.now(); trip.st.prev = null; trip.st.buf = []; persistTrip(); renderCtrl(); }
function resumeTrip() { if (!trip) return; trip.paused += Date.now() - (trip.pauseAt || Date.now()); trip.pauseAt = null; trip.status = 'rec'; persistTrip(); renderCtrl(); unlockAudio(); }
const elapsed = t => (t.pauseAt || Date.now()) - t.start - t.paused;
function recordFix(f) {
  const st = trip.st, P = PROF(trip.profile), ski = trip.profile === 'ski';
  if (f.acc > 50) return;
  const v = f.spd || 0;
  const altOk = f.alt != null && (f.altAcc == null || f.altAcc <= 25);
  if (altOk) st.altS = st.altS == null ? f.alt : st.altS + (f.alt - st.altS) * .35;
  if (ski && !replaying) Lifts.update(f, st);
  if (replaying) st.lift = !!f.lift;
  const lift = ski && st.lift;
  if (ski) { if (replaying) f.road = !!f.road; else { Roads.load(f.lat, f.lon); f.road = v > 4 && f.acc <= 40 ? Roads.check(f.lat, f.lon) === true : false; } }
  const c = { t: f.t, dist: 0, mov: 0, up: 0, down: 0, lift: false };
  const p = st.prev;
  if (p) {
    const dt = (f.t - p.t) / 1000; if (dt <= 0) return;
    const d = hav(p, f), moving = v >= P.minMove;
    if (dt <= 30) { if (moving) { c.dist = d; c.mov = dt; } }
    else if (d > 50 && d / dt < P.max / 3.6 * 1.3) { c.dist = d; c.mov = dt; } // Lücke (z. B. Tunnel)
    // Höchsttempo erst nach drei stimmigen Messungen, nie im Lift
    if (f.acc <= 20 && dt <= 3 && !lift && !f.road) {
      st.buf.push({ t: f.t, v: v3d(st.ah, f, v), acc: f.acc }); if (st.buf.length > 3) st.buf.shift();
      if (st.buf.length === 3 && typeof st.buf[0] === 'object') {
        const m = Math.min(peakOf(st.buf, P), P.max / 3.6 * 1.3); if (m > st.max) { st.max = m; st.maxAcc = Math.round(f.acc); } if (st.phase === 'down' && m > st.runMax) st.runMax = m;
      }
    } else st.buf = [];
  }
  if (altOk) {
    const a = st.altS;
    if (st.altRef == null) st.altRef = a;
    else if (a - st.altRef >= 4) { c.up = a - st.altRef; st.altRef = a; }
    else if (st.altRef - a >= 4) { c.down = st.altRef - a; st.altRef = a; }
    if (st.peak == null) st.peak = a;
    if (lift) { if (st.phase === 'down' && st.runTop - st.low >= 25) endRun(); st.phase = 'up'; st.peak = a; }
    else if (st.phase !== 'down') { if (a > st.peak) st.peak = a; if (st.peak - a >= 25) { st.phase = 'down'; st.runTop = st.peak; st.low = a; st.runMax = 0; st.runT0 = f.t; } }
    else { if (a < st.low) st.low = a; if (a - st.low >= 25) { endRun(); st.phase = 'up'; st.peak = a; } }
  }
  pauseStep(st, f, c, lift, trip.profile);
  if (lift) { c.lift = true; st.lDist += c.dist; st.lMov += c.mov; st.lUp += c.up; }
  else { st.dist += c.dist; st.moving += c.mov; st.up += c.up; st.down += c.down; }
  if (ski) { st.log.push(c); while (st.log.length > 1 && f.t - st.log[0].t > 900000) st.log.shift(); }
  if (!st.lastPt || f.t - st.lastPt >= 900) {
    trip.pts.push([f.t, +f.lat.toFixed(6), +f.lon.toFixed(6), f.alt == null ? null : Math.round(f.alt * 10) / 10, Math.round(v * 100) / 100, Math.round(f.acc), lift ? 1 : 0, f.road ? 1 : 0]);
    st.lastPt = f.t; if (routeL && !replaying) routeL.addLatLng([f.lat, f.lon]);
  }
  const sp = trip.profile === 'lauf' ? 1000 : trip.profile === 'rad' ? 5000 : 0;
  if (sp && st.dist >= (st.splits.length + 1) * sp) {
    const n = st.splits.length + 1, prev = st.splits.length ? st.splits[st.splits.length - 1][1] : 0; st.splits.push([n * sp / 1000, Math.round(st.moving)]);
    if (S.splitSay && S.voice) { const dt = st.moving - prev, mn = Math.floor(dt / 60), sc = Math.round(dt % 60);
      say(trip.profile === 'lauf' ? `Kilometer ${n}. ${mn} Minuten ${sc}. Gesamt ${fDurSay(st.moving)}.` : `${n * sp / 1000} Kilometer. Schnitt ${nf(sp / dt * 3.6)} Kilometer pro Stunde. Gesamt ${fDurSay(st.moving)}.`); }
  }
  st.prev = { t: f.t, lat: f.lat, lon: f.lon };
}
const fDurSay = s => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return h ? `${h} Stunden ${m} Minuten` : `${m} Minuten ${s % 60} Sekunden`; };
function endRun() {
  const st = trip.st; st.runs++; st.runVert += st.runTop - st.low;
  st.runList.push({ top: Math.round(st.runTop), low: Math.round(st.low), max: st.runMax, t: Date.now(), d: st.runT0 ? Math.round((trip.pts.length ? trip.pts[trip.pts.length - 1][0] : st.runT0) - st.runT0) / 1000 : 0 });
  if (trip.profile === 'ski') say(`Abfahrt ${st.runs}. Höchsttempo ${fSpd(st.runMax)} ${U().say}.`);
}

/* ---------- Lifterkennung (Ski) ----------
   1) Karte: Lifte aus OpenStreetMap (aerialway), auch offline aus dem Zwischenspeicher.
      Wer mindestens 8 s auf einer Liftlinie in Liftrichtung und gleichmäßig unterwegs ist, fährt Lift.
   2) Höhe und Tempo: stetiger Anstieg bei gleichmäßigem Tempo über 40 s, auch ohne Karte.
   Sobald ein Lift erkannt ist, werden die Sekunden davor nachträglich aus der Skistatistik genommen. */
const LIFT_Q = '^(chair_lift|gondola|cable_car|mixed_lift|t-bar|j-bar|platter|rope_tow|drag_lift)$';
const Lifts = {
  ways: [], last: null, busy: false, cand: null, win: [],
  init() { try { const c = JSON.parse(localStorage.getItem('tempo.lifts') || 'null'); if (c && c.ways) { this.ways = c.ways.map(g => ({ geom: g.map(q => ({ lat: q[0], lon: q[1] })) })); this.last = c.at; } } catch (e) {} },
  reset() { this.cand = null; this.win = []; },
  async onFix(f) {
    if (S.profile !== 'ski' || Demo.on || this.busy || f.acc > 60) return;
    if (this.last && hav(this.last, f) < 2000) return;
    this.busy = true;
    try {
      const j = await overpass(`[out:json][timeout:20];way(around:4000,${f.lat.toFixed(5)},${f.lon.toFixed(5)})[aerialway~"${LIFT_Q}"];out geom;`);
      const ways = (j.elements || []).filter(w => w.geometry && w.geometry.length > 1).map(w => ({ geom: w.geometry.map(q => ({ lat: q.lat, lon: q.lon })) }));
      this.ways = ways; this.last = { lat: f.lat, lon: f.lon };
      try { localStorage.setItem('tempo.lifts', JSON.stringify({ at: this.last, ways: ways.map(w => w.geom.map(q => [+q.lat.toFixed(5), +q.lon.toFixed(5)])) })); } catch (e) {}
    } catch (e) { this.last = { lat: f.lat, lon: f.lon }; setTimeout(() => { if (this.last && this.last.lat === f.lat) this.last = null; }, 60000); }
    this.busy = false;
  },
  onLine(f) {
    if (!this.ways.length || f.hdg == null) return false;
    const lim = Math.max(22, Math.min(40, f.acc * 1.3));
    for (const w of this.ways) { const n = nearestOnWay(f, w.geom); if (n.d <= lim && angDiff180(n.b, f.hdg) <= 35) return true; }
    return false;
  },
  plausible(c) {
    const s = c.s, m = s.reduce((x, y) => x + y.v, 0) / s.length; if (m < 1.5 || m > 9) return false;
    const sd = Math.sqrt(s.reduce((x, y) => x + (y.v - m) ** 2, 0) / s.length), cv = sd / m;
    const a0 = s[0].a, a1 = s[s.length - 1].a, dA = a0 == null || a1 == null ? 0 : a1 - a0;
    return dA >= -2 ? cv < .6 : (cv < .2 && m <= 7); // bergab nur, wenn so gleichmäßig wie eine Gondel
  },
  update(f, st) {
    const v = f.spd || 0;
    if (v >= 1.5 && v <= 11 && this.onLine(f)) {
      if (!this.cand) this.cand = { t: f.t, s: [] };
      this.cand.last = f.t; this.cand.s.push({ v, a: st.altS });
      if (!st.lift && f.t - this.cand.t >= 8000 && this.plausible(this.cand)) this.begin(st, 'map', this.cand.t);
    } else if (this.cand && f.t - this.cand.last > 6000) {
      this.cand = null; if (st.lift && st.liftSrc === 'map') this.end(st, f.t);
    }
    if (st.lift && st.liftSrc === 'map' && v > 9) this.end(st, f.t);
    if (st.altS == null) return;
    const w = this.win; w.push({ t: f.t, a: st.altS, lat: f.lat, lon: f.lon, v }); while (f.t - w[0].t > 60000) w.shift();
    if (!st.lift) {
      if (w.length >= 10 && f.t - w[0].t >= 40000) {
        const m = w.reduce((x, y) => x + y.v, 0) / w.length, sd = Math.sqrt(w.reduce((x, y) => x + (y.v - m) ** 2, 0) / w.length);
        let path = 0; for (let i = 1; i < w.length; i++) path += hav(w[i - 1], w[i]);
        const disp = hav(w[0], w[w.length - 1]), dA = w[w.length - 1].a - w[0].a;
        if (dA >= 18 && m >= 1.8 && m <= 9 && sd / m < .4 && path > 0 && disp / path >= .85) this.begin(st, 'alt', w[0].t);
      }
    } else if (st.liftSrc === 'alt') {
      const r = w.filter(x => f.t - x.t <= 25000);
      if (v > 9 || (r.length > 5 && f.t - r[0].t >= 15000 && st.altS - r[0].a < 2)) this.end(st, f.t);
    }
  },
  begin(st, src, since) { st.lift = true; st.liftSrc = src; st.liftStart = since; this.reclass(st, since); },
  end(st, t) { st.lift = false; if (st.liftStart && t - st.liftStart >= 60000) st.lifts++; this.win = []; this.cand = null; },
  reclass(st, since) {
    for (const c of st.log) if (c.t >= since && !c.lift) { st.dist -= c.dist; st.moving -= c.mov; st.up -= c.up; st.down -= c.down; st.lDist += c.dist; st.lMov += c.mov; st.lUp += c.up; c.lift = true; }
    if (typeof trip !== 'undefined' && trip) for (let i = trip.pts.length - 1; i >= 0 && trip.pts[i][0] >= since; i--) trip.pts[i][6] = 1;
  },
};
Lifts.init();
/* Fahrt aus gespeicherten Punkten neu berechnen (für Zuschneiden) */
function replaySummary(pts, profile) {
  const saved = trip, tmp = { id: 'replay', profile, start: pts[0][0], status: 'rec', paused: 0, pauseAt: null, pts: [], st: newStats() };
  replaying = true; trip = tmp;
  try {
    let lastLift = 0, gaps = 0;
    pts.forEach((q, i) => { if (i && q[0] - pts[i - 1][0] > 120000) gaps += q[0] - pts[i - 1][0];
      if (q[6] && !lastLift) tmp.st.lifts++; lastLift = q[6];
      recordFix({ t: q[0], lat: q[1], lon: q[2], alt: q[3], spd: q[4], acc: q[5] || 5, altAcc: null, lift: q[6], road: q[7] }); });
    const st = tmp.st; let cut = tmp.pts.length;
    if (st.pause) { const k = tmp.pts.findIndex(p => p[0] > st.pauseStart + 5000); if (k > 2) { cut = k; st.pauseT = Math.max(0, st.pauseT - (st.pzLast - st.pauseStart) / 1000); } }
    const kept = tmp.pts.slice(0, cut), first = kept[0], last = kept[kept.length - 1];
    if (st.phase === 'down' && st.runTop - st.low >= 25) { st.runs++; st.runVert += st.runTop - st.low; st.runList.push({ top: Math.round(st.runTop), low: Math.round(st.low), max: st.runMax }); }
    return { pts: kept, sum: { start: first[0], end: last[0], dur: Math.max(0, (last[0] - first[0] - gaps) / 1000), pauseT: st.pauseT || 0, pauses: st.pauses || 0, splits: st.splits || [], moving: st.moving, dist: st.dist,
      maxAcc: st.maxAcc, max: Math.max(st.max, st.moving > 0 ? st.dist / st.moving : 0), avg: st.moving > 0 ? st.dist / st.moving : 0, up: st.up, down: st.down, runs: st.runs, runVert: st.runVert, runList: st.runList, lifts: st.lifts, liftDist: st.lDist, liftTime: st.lMov, liftUp: st.lUp,
      a: [first[1], first[2]], b: [last[1], last[2]], n: kept.length } };
  } finally { replaying = false; trip = saved; }
}
function persistTrip() { try { if (trip) { trip.savedAt = Date.now(); localStorage.setItem('tempo.cur', JSON.stringify(trip)); } else localStorage.removeItem('tempo.cur'); } catch (e) {} }
async function stopTrip() {
  if (!trip) return;
  const t = trip, st = t.st;
  if (st.lift) Lifts.end(st, Date.now());
  if (t.status === 'rec') { t.pauseAt = Date.now(); }
  let cutT = null;
  if (st.pause) { cutT = st.pauseStart; st.pauseT = Math.max(0, st.pauseT - (st.pzLast - st.pauseStart) / 1000); st.pause = false; }
  if (st.phase === 'down' && st.runTop - st.low >= 25) { st.runs++; st.runVert += st.runTop - st.low; st.runList.push({ top: Math.round(st.runTop), low: Math.round(st.low), max: st.runMax }); }
  trip = null; manualStopT = Date.now(); persistTrip(); renderCtrl(); renderTiles(); release();
  if (t.pts.length < 3 || st.dist < 30) { toast('Zu kurz – nicht gespeichert'); return; }
  if (cutT) { const k = t.pts.findIndex(p => p[0] > cutT + 5000); if (k > 2) t.pts.length = k; }
  const last = t.pts[t.pts.length - 1], first = t.pts[0];
  const sum = { id: t.id, profile: t.profile, name: `${PROF(t.profile).noun} am ${new Date(t.start).toLocaleDateString('de-AT', { day: 'numeric', month: 'long' })}`,
    start: t.start, end: last[0], dur: (cutT ? cutT - t.start - t.paused : elapsed(t)) / 1000, pauseT: st.pauseT || 0, pauses: st.pauses || 0, splits: st.splits || [], moving: st.moving, dist: st.dist, maxAcc: st.maxAcc, max: Math.max(st.max, st.moving > 0 ? st.dist / st.moving : 0), avg: st.moving > 0 ? st.dist / st.moving : 0,
    up: st.up, down: st.down, runs: st.runs, runVert: st.runVert, runList: st.runList, lifts: st.lifts, liftDist: st.lDist, liftTime: st.lMov, liftUp: st.lUp, a: [first[1], first[2]], b: [last[1], last[2]], n: t.pts.length };
  try { await DB.put('tracks', { id: t.id, pts: t.pts }); await DB.put('trips', sum); } catch (e) { toast('Speichern fehlgeschlagen'); return; }
  tripsCache = null; beep('ok');
  if (S.autoPark && (t.profile === 'auto' || t.profile === 'moto')) { S.parking = { lat: last[1], lon: last[2], t: Date.now() }; save(); updateParkMarker(); }
  toast(`Gespeichert · ${fDist(st.dist, S.units[t.profile]).join(' ')}`);
  if (curView === 'fahrten') renderTrips();
  nameTrip(sum); checkBadges();
}
async function placeName(lat, lon) {
  try { const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&zoom=12&accept-language=de`);
    const j = await r.json(); const a = j.address || {}; return a.city || a.town || a.village || a.municipality || a.suburb || a.county || null; } catch (e) { return null; }
}
async function nameTrip(sum) {
  const A = await placeName(sum.a[0], sum.a[1]); await new Promise(r => setTimeout(r, 1200));
  const B = await placeName(sum.b[0], sum.b[1]); if (!A && !B) return;
  sum.name = A && B && A !== B ? `${A} → ${B}` : (A || B); sum.auto = true;
  try { await DB.put('trips', sum); tripsCache = null; if (curView === 'fahrten') renderTrips(); } catch (e) {}
}

/* ---------- Tempolimit (OpenStreetMap) ---------- */
const OVP = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
async function overpass(q) {
  for (const u of OVP) { try { const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 12000);
    const r = await fetch(u, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: ctl.signal });
    clearTimeout(tm); if (r.ok) return await r.json(); } catch (e) {} }
  throw new Error('overpass');
}
const IMPLICIT = { urban: 50, rural: 100, motorway: 130, trunk: 100, living_street: 5, walk: 7, bicycle_road: 30 };
const IMPL_C = { DE: { rural: 100, motorway: null, living_street: 7 }, CH: { rural: 80, motorway: 120 }, IT: { rural: 90 }, FR: { rural: 80 }, CZ: { rural: 90 }, SI: { rural: 90 }, HU: { rural: 90 } };
function parseMax(tags) {
  for (const k of ['maxspeed', 'maxspeed:forward', 'zone:maxspeed', 'maxspeed:type', 'source:maxspeed']) {
    const v = (tags[k] || '').trim(); if (!v) continue;
    if (/^\d+$/.test(v)) return +v;
    let m = v.match(/^(\d+)\s*mph$/); if (m) return Math.round(+m[1] * 1.609344);
    if (v === 'none' || v === 'signals') return null;
    if (v === 'walk') return 7;
    m = v.match(/^([A-Z]{2}):(?:zone)?:?(\d+)$/); if (m) return +m[2];
    m = v.match(/^([A-Z]{2}):([a-z_]+)$/); if (m) { const c = IMPL_C[m[1]] || {}; const x = m[2] in c ? c[m[2]] : IMPLICIT[m[2]]; if (x !== undefined) return x; }
  }
  return undefined;
}
function nearestOnWay(f, geom) {
  const kx = Math.cos(f.lat * rad) * 111320, ky = 110540; let best = { d: 1e9, b: 0 };
  for (let i = 1; i < geom.length; i++) {
    const ax = (geom[i - 1].lon - f.lon) * kx, ay = (geom[i - 1].lat - f.lat) * ky, bx = (geom[i].lon - f.lon) * kx, by = (geom[i].lat - f.lat) * ky;
    const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1, t = clamp(-(ax * dx + ay * dy) / L2, 0, 1);
    const d = Math.hypot(ax + t * dx, ay + t * dy); if (d < best.d) best = { d, b: (Math.atan2(dx, dy) / rad + 360) % 360 };
  }
  return best;
}
const AT = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone === 'Europe/Vienna'; } catch (e) { return false; } })();
const Limits = {
  cur: null, est: false, last: null, ts: 0, busy: false, fails: 0,
  onFix(f) {
    if (!PROF().limit || !S.limitShow || Demo.on || this.busy || f.acc > 40) return;
    const now = Date.now(), moved = this.last ? hav(this.last, f) : 1e9;
    if (moved < 40) return;
    if (now - this.ts < 7000 && moved < 300) return;
    this.query(f);
  },
  async query(f) {
    this.busy = true; this.ts = Date.now(); this.last = { lat: f.lat, lon: f.lon };
    try {
      const j = await overpass(`[out:json][timeout:10];way(around:28,${f.lat.toFixed(6)},${f.lon.toFixed(6)})[highway~"^(motorway|motorway_link|trunk|trunk_link|primary|primary_link|secondary|secondary_link|tertiary|tertiary_link|unclassified|residential|living_street|service|road)$"];out tags geom;`);
      let best = null;
      for (const w of j.elements || []) { if (!w.geometry) continue;
        const n = nearestOnWay(f, w.geometry); let sc = n.d;
        if (f.hdg != null && live.v > 3) sc += angDiff180(n.b, f.hdg) > 35 ? 30 : 0;
        if (w.tags.highway === 'service') sc += 10;
        if (!best || sc < best.sc) best = { sc, w }; }
      this.fails = 0;
      if (best) { const lim = parseMax(best.w.tags), hw = best.w.tags.highway;
        if (lim !== undefined) { this.cur = lim; this.est = false; }
        else if (AT && hw === 'motorway') { this.cur = 130; this.est = true; }   // Österreich: Autobahn ohne Schild = 130
        else if (AT && (hw === 'residential' || hw === 'living_street')) { this.cur = hw === 'living_street' ? 5 : 50; this.est = true; }   // Wohnstraße / Ortsgebiet
        else if (best.sc < 20) { this.cur = null; this.est = false; } }
    } catch (e) { this.fails++; }
    this.busy = false; renderLimit(); warnCheck();
  },
};
function renderLimit() {
  const el = $('#limit'), P = PROF(), show = P.limit && S.limitShow;
  el.classList.toggle('hidden', !show);
  const lim = Limits.cur, su = spdUnit();
  const txt = lim ? nf(su === UNITS.kmh ? lim : Math.round(lim * su.f / 3.6 / 5) * 5) : '–';
  el.textContent = txt; el.classList.toggle('empty', !lim); el.classList.toggle('est', !!lim && Limits.est);
  const hl = $('#hud-limit'); hl.classList.toggle('est', Limits.est); hl.textContent = txt; hl.classList.toggle('hidden', !lim || !show);
  const gl = $('#g-lim');
  if (gl) { if (lim && show) { const v = lim * su.f / 3.6, a = 135 + 270 * clamp(v / gMax, 0, 1); const [x0, y0] = polar(110, a), [x1, y1] = polar(130, a);
    gl.setAttribute('x1', x0); gl.setAttribute('y1', y0); gl.setAttribute('x2', x1); gl.setAttribute('y2', y1); gl.setAttribute('opacity', .95); } else gl.setAttribute('opacity', 0); }
}
let wasOver = false, lastWarn = 0;
function warnCheck() {
  const P = PROF(), kmh = live.v * 3.6, lim = P.limit && S.limitShow ? Limits.cur : null;
  let thr = lim && !Limits.est ? lim + S.tolerance : null; const own = ownLim(); if (own > 0) thr = thr == null ? own : Math.min(thr, own);
  const over = thr != null && kmh > thr && kmh > 5, now = Date.now();
  document.body.classList.toggle('over', over); $('#hud').classList.toggle('over', over);
  if (over && !wasOver) { beep(); if (S.warnVoice) say(lim && kmh > lim + S.tolerance ? `Tempolimit ${$('#limit').textContent}` : `Achtung, ${fSpd(live.v)} ${U().say}`); lastWarn = now; }
  else if (over && now - lastWarn > 12000) { beep(); lastWarn = now; }
  wasOver = over;
}

/* ---------- Blitzer (OpenStreetMap, standardmäßig aus) ---------- */
const Cams = {
  list: [], last: null, busy: false, warned: {}, shown: false,
  onFix(f) {
    if (!S.cameras || !PROF().limit || Demo.on) { this.hide(); return; }
    if (!this.busy && (!this.last || hav(this.last, f) > 2500)) this.load(f);
    this.check(f);
  },
  async load(f) {
    this.busy = true; this.last = { lat: f.lat, lon: f.lon };
    try { const j = await overpass(`[out:json][timeout:10];node(around:7000,${f.lat.toFixed(5)},${f.lon.toFixed(5)})[highway=speed_camera];out;`);
      this.list = (j.elements || []).map(e => ({ id: e.id, lat: e.lat, lon: e.lon })); } catch (e) {}
    this.busy = false;
  },
  check(f) {
    let best = null;
    for (const c of this.list) { const d = hav(f, c); if (d > 900) { delete this.warned[c.id]; continue; }
      const ahead = f.hdg == null || angDiff(bearing(f, c), f.hdg) < 50; if (ahead && (!best || d < best.d)) best = { c, d }; }
    if (best && best.d < 650) {
      const m = Math.max(10, Math.round(best.d / 10) * 10);
      $('#alert-txt').textContent = `Blitzer · ${m} m`; $('#alert').classList.add('show'); this.shown = true;
      if (!this.warned[best.c.id] && best.d < 500) { this.warned[best.c.id] = 1; beep('cam'); say(`Blitzer in ${Math.round(best.d / 50) * 50} Metern`); }
    } else this.hide();
  },
  hide() { if (this.shown) { $('#alert').classList.remove('show'); this.shown = false; } },
};

/* ---------- Tacho-UI ---------- */
function renderProfileBtn() { const b = $('#btn-profile'); b.querySelector('use').setAttribute('href', '#i-' + PICON[S.profile]); b.querySelector('span').textContent = PROF().name; }
function renderUnit() { $('#g-unit').textContent = U().lbl; $('#hud-unit').textContent = U().lbl; $('#map-u').textContent = U().lbl; }
function renderCtrl() {
  const c = $('#ctrl'); const P = PROF();
  if (!trip) c.innerHTML = `<button class="btn btn-acc press" id="b-start">${ico('play')}${P.verb}</button>`;
  else if (trip.status === 'rec') c.innerHTML = `<button class="btn glass press" id="b-pause">${ico('pause')}Pause</button><button class="btn glass" id="b-stop"><span class="hold-fill"></span>${ico('stop')}Beenden</button>`;
  else c.innerHTML = `<button class="btn btn-acc press" id="b-resume">${ico('play')}Weiter</button><button class="btn glass" id="b-stop"><span class="hold-fill"></span>${ico('stop')}Beenden</button>`;
  const bs = $('#b-start');
  if (bs) {
    const left = ctrlLock - Date.now();
    if (left > 0) { bs.classList.add('locked'); setTimeout(() => bs.classList.remove('locked'), left); }
    let downHere = false;
    bs.addEventListener('pointerdown', () => { downHere = Date.now() > ctrlLock; });
    bs.onclick = e => { if (Date.now() < ctrlLock || (e.pointerType !== undefined && e.detail && !downHere)) return; downHere = false; startTrip(); };
  }
  $('#b-pause') && ($('#b-pause').onclick = pauseTrip);
  $('#b-resume') && ($('#b-resume').onclick = resumeTrip);
  const s = $('#b-stop'); if (s) holdButton(s, stopTrip, () => toast('Zum Beenden gedrückt halten'));
  const mr = $('#map-rec'); mr.style.display = trip ? '' : 'none';
}
let ctrlLock = 0;
function holdButton(el, done, tap) {
  let tm = null, t0 = 0;
  const down = e => { e.preventDefault(); t0 = Date.now(); el.classList.add('holding'); tm = setTimeout(() => { el.classList.remove('holding'); tm = null; ctrlLock = Date.now() + 1500; done(); }, 1100); };
  const up = () => { if (!tm) return; clearTimeout(tm); tm = null; el.classList.remove('holding'); if (Date.now() - t0 < 400 && tap) tap(); };
  el.addEventListener('pointerdown', down); ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => el.addEventListener(ev, up));
  el.addEventListener('contextmenu', e => e.preventDefault());
}
const TILES = {
  dist: { l: 'Strecke', v: (st, uk) => vu(fDist(st.dist, uk)) },
  time: { l: 'Fahrzeit', v: st => vu(fDur(st.moving)) },
  elapsed: { l: 'Zeit', v: () => vu(fDur(trip ? elapsed(trip) / 1000 : 0)) },
  avg: { l: 'Schnitt', v: (st, uk) => vu(fSpdU(st.moving > 0 ? st.dist / st.moving : 0, uk === 'pace' ? 'kmh' : uk)) },
  max: { get l() { return trip ? 'Maximum' : 'Maximum heute'; }, v: (st, uk) => vu(fSpdU((trip ? Math.max(st.max, st.moving > 0 ? st.dist / st.moving : 0) : S.dayMax && S.dayMax.d === dayKey() && S.dayMax.v && typeof S.dayMax.v === 'object' ? S.dayMax.v[S.profile] || 0 : 0), uk === 'pace' ? 'kmh' : uk)) },
  up: { l: 'Höhenmeter', v: (st, uk) => vu(fAlt(st.up, uk)) },
  down: { l: 'Tiefenmeter', v: (st, uk) => vu(fAlt(st.down, uk)) },
  runs: { l: 'Abfahrten', v: st => `${nf(st.runs)}` },
  pace: { l: 'Pace Ø', v: st => vu([fSpd(st.moving > 0 ? st.dist / st.moving : 0, 'pace'), '/km']) },
  course: { l: 'Kurs', v: () => live.hdg != null ? `${Math.round(live.hdg)}°<small>${cardinal(live.hdg)}</small>` : '–' },
};
function renderTiles() {
  const P = PROF(), st = trip ? trip.st : newStats(), uk = unitKey();
  const lbl = k => k === 'time' && (S.profile === 'ski' || S.profile === 'lauf') ? 'Zeit in Bewegung' : k === 'dist' && S.profile === 'ski' ? 'Skistrecke' : TILES[k].l;
  const why = trip ? (trip.status === 'pause' ? 'Pausiert' : st.lift ? 'Lift' : st.pause ? 'Pause' : '') : '';
  const html = P.tiles.map(k => { const dim = k === 'elapsed' && why; return `<div class="tile glass${dim ? ' dim' : ''}"><div class="l">${lbl(k)}${dim ? ` · ${why}` : ''}</div><div class="v">${TILES[k].v(st, uk)}</div></div>`; }).join('');
  const el = $('#tiles'); if (el._h !== html) { el.innerHTML = html; el._h = html; }
  const noSig = !live.lastT || Date.now() - live.lastT > 8000;
  $('#g-sub').textContent = trip ? (trip.status === 'pause' ? 'Pausiert' : `● ${fDur(elapsed(trip) / 1000).join(' ')}${noSig && !Demo.on ? ' · Kein Signal' : trip.st.lift ? ' · Im Lift' : trip.st.pause ? ' · Pause' : ''}`) : '';
  $('#g-sub').classList.toggle('dim', !!trip && (trip.status === 'pause' || trip.st.lift || trip.st.pause));
  if (trip) $('#map-rec-t').textContent = `${fDist(trip.st.dist).join(' ')} · ${fDur(elapsed(trip) / 1000).join(' ')}`;
}
function cycleUnit() {
  const order = S.profile === 'lauf' ? ['pace', 'kmh', 'mph'] : S.profile === 'boot' ? ['kn', 'kmh', 'mph'] : ['kmh', 'mph', 'kn'];
  const i = order.indexOf(unitKey()); S.units[S.profile] = order[(i + 1) % order.length]; save();
  renderUnit(); buildGauge(true); renderTiles(); updateMeta(); renderLimit();
}

/* ---------- Ansichten ---------- */
let curView = 'tacho';
const VIEWS = ['tacho', 'karte', 'fahrten', 'mehr'];
function showView(v) {
  curView = v;
  $$('.view').forEach(x => x.classList.toggle('active', x.id === 'v-' + v));
  $$('.tab').forEach(t => t.classList.toggle('on', t.dataset.v === v));
  $('#tab-ind').style.transform = `translateX(${VIEWS.indexOf(v) * 100}%)`;
  if (v === 'karte') initMap(); if (v === 'fahrten') renderTrips(); if (v === 'mehr') renderMore();
  setCalm(false);
}
let lastTouch = Date.now(), calm = false;
function setCalm(on) { if (on === calm) return; calm = on; document.body.classList.toggle('calm', on); }

/* ---------- Karte ---------- */
let map = null, tileL, posM, accC, routeL, parkM, follow = true;
const lightTheme = () => document.body.classList.contains('light');
const STYLE = 'https://tiles.openfreemap.org/styles/liberty';
/* Kartenstil: helle Positron-Karte; für dunkle Designs werden alle Farben des Stils selbst abgedunkelt (zuverlässiger als ein Filter) */
let styleRaw = null;
const emptyStyle = () => ({ version: 8, sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': lightTheme() ? '#e9e6df' : '#1c1b19' } }] });
function darken(str) {
  const m = /^#([0-9a-f]{3,8})$/i.exec(str) || null; let r, g, b, al = 1;
  if (m) { let h = m[1]; if (h.length < 6) h = h.split('').map(c => c + c).join(''); r = parseInt(h.slice(0, 2), 16); g = parseInt(h.slice(2, 4), 16); b = parseInt(h.slice(4, 6), 16); if (h.length === 8) al = parseInt(h.slice(6), 16) / 255; }
  else { const n = /^rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:[ ,/]+([\d.]+%?))?\s*\)$/i.exec(str); if (!n) { const hs = /^hsla?\(\s*([\d.]+)[ ,]+([\d.]+)%[ ,]+([\d.]+)%(?:[ ,/]+([\d.]+))?\s*\)$/i.exec(str); if (!hs) return str; const hh = +hs[1], ss = +hs[2] / 100, ll = +hs[3] / 100; const L2 = .1 + (1 - ll) * .5; return `hsla(${hh},${Math.round(ss * 35)}%,${Math.round(L2 * 100)}%,${hs[4] ?? 1})`; } r = +n[1]; g = +n[2]; b = +n[3]; if (n[4]) al = n[4].endsWith('%') ? parseFloat(n[4]) / 100 : +n[4]; }
  r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, sat = 0; const l = (mx + mn) / 2;
  if (mx !== mn) { const d = mx - mn; sat = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; }
  const L2 = .09 + (1 - l) * .52;
  return `hsla(${Math.round(h)},${Math.round(sat * 38)}%,${Math.round(L2 * 100)}%,${al})`;
}
function darkWalk(v) { if (typeof v === 'string') return darken(v); if (Array.isArray(v)) return v.map(darkWalk); if (v && typeof v === 'object') { const o = {}; for (const k in v) o[k] = darkWalk(v[k]); return o; } return v; }
function darkStyle(st) {
  const o = JSON.parse(JSON.stringify(st));
  for (const l of o.layers) if (l.paint) for (const k in l.paint) if (/color$/.test(k)) l.paint[k] = darkWalk(l.paint[k]);
  return o;
}
/* Hausnummern ausblenden, Orte, Hotels, Restaurants usw. bleiben */
function noNumbers(st) { const o = { ...st }; o.layers = st.layers.filter(l => !/house.?number|housenum/i.test(l.id + ' ' + (l['source-layer'] || ''))); return o; }
async function applyStyle(g) {
  try {
    const gm = g.getMaplibreMap && g.getMaplibreMap(); if (!gm) return;
    const base = noNumbers(await loadStyle()); gm.setStyle(viaCache(lightTheme() ? base : darkStyle(base)));
  } catch (e) { /* offline: Karte bleibt leer */ }
}
function baseLayer() {
  if (!L.maplibreGL) return L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: ATTR });
  const g = L.maplibreGL({ style: emptyStyle(), attribution: ATTR });
  g.once('add', () => applyStyle(g));
  return g;
}
const ATTR = '© <a href="https://openfreemap.org">OpenFreeMap</a> © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
function initMap() {
  if (map) { setTimeout(() => map.invalidateSize(), 60); if (follow && live.fix) map.setView([live.fix.lat, live.fix.lon], map.getZoom(), { animate: false }); return; }
  if (!window.L) { toast('Karte konnte nicht geladen werden'); return; }
  map = L.map('map', { zoomControl: false, attributionControl: true }).setView(live.fix ? [live.fix.lat, live.fix.lon] : [48.2082, 16.3738], live.fix ? 16 : 12);
  map.attributionControl.setPrefix(false);
  tileL = baseLayer().addTo(map);
  routeL = L.polyline(trip ? trip.pts.map(p => [p[1], p[2]]) : [], { color: cssVar('--accent'), weight: 5, opacity: .95, lineCap: 'round', lineJoin: 'round' }).addTo(map);
  accC = L.circle([0, 0], { radius: 1, stroke: false, fillColor: cssVar('--accent'), fillOpacity: .14, interactive: false });
  posM = L.marker([0, 0], { icon: L.divIcon({ className: '', html: '<div class="pos nohead"><b></b><i></i></div>', iconSize: [30, 30], iconAnchor: [15, 15] }), interactive: false, keyboard: false });
  map.on('dragstart', () => setFollow(false));
  updateParkMarker(); if (live.fix) mapOnFix(live.fix);
  setTimeout(() => map.invalidateSize(), 60);
}
function setFollow(on) { follow = on; $('#map-follow').classList.toggle('on', on); if (on && map && live.fix) map.setView([live.fix.lat, live.fix.lon], Math.max(map.getZoom(), 15)); }
function mapOnFix(f) {
  if (!map) return; const ll = [f.lat, f.lon];
  if (!map.hasLayer(posM)) { posM.addTo(map); accC.addTo(map); }
  posM.setLatLng(ll); accC.setLatLng(ll).setRadius(Math.min(f.acc, 300));
  const el = posM.getElement(); if (el) { const p = el.querySelector('.pos'); const h = live.hdg; p.classList.toggle('nohead', h == null || live.v < .5); if (h != null) p.querySelector('b').style.transform = `rotate(${h}deg)`; }
  if (follow && curView === 'karte') map.panTo(ll, { animate: true, duration: .8 });
}
function updateParkMarker() {
  if (!map) return; if (parkM) { parkM.remove(); parkM = null; }
  if (S.parking) parkM = L.marker([S.parking.lat, S.parking.lon], { icon: L.divIcon({ className: '', html: '<div class="pin">P</div>', iconSize: [30, 30], iconAnchor: [15, 15] }) }).addTo(map).on('click', openParking);
}
function restyleMap() {
  if (map) { routeL.setStyle({ color: cssVar('--accent') }); accC.setStyle({ fillColor: cssVar('--accent') }); if (tileL && tileL.getMaplibreMap) applyStyle(tileL); }
}

/* ---------- Sheets ---------- */
const sheets = [];
function openSheet(title, body, o = {}) {
  const w = document.createElement('div'); w.className = 'sheet-wrap'; w.style.zIndex = 100 + sheets.length * 2;
  w.innerHTML = `<div class="sheet-bd"></div><div class="sheet" role="dialog" aria-label="${esc(title)}"><div class="grab"></div><div class="sh-head"><h2>${esc(title)}</h2>${o.head || ''}<button class="round glass press sh-x" aria-label="Schließen">${ico('x')}</button></div><div class="sh-body"></div></div>`;
  const sh = { w, el: w.querySelector('.sheet'), body: w.querySelector('.sh-body'), onClose: o.onClose };
  sh.close = () => closeSheet(sh);
  if (typeof body === 'string') sh.body.innerHTML = body;
  document.body.append(w); sheets.push(sh);
  requestAnimationFrame(() => { bindSwipes(sh.body); bindPager(sh.body); });
  requestAnimationFrame(() => requestAnimationFrame(() => w.classList.add('open')));
  w.querySelector('.sheet-bd').onclick = sh.close; w.querySelector('.sh-x').onclick = sh.close;
  const grab = w.querySelector('.grab'), head = w.querySelector('.sh-head'); let y0 = null, dy = 0;
  const dn = e => { if (e.target.closest('button,input')) return; y0 = e.clientY; dy = 0; sh.el.style.transition = 'none'; e.currentTarget.setPointerCapture(e.pointerId); };
  const mv = e => { if (y0 == null) return; dy = Math.max(0, e.clientY - y0); sh.el.style.transform = `translateY(${dy}px)`; };
  const up = () => { if (y0 == null) return; y0 = null; sh.el.style.transition = ''; sh.el.style.transform = ''; if (dy > 110) sh.close(); };
  [grab, head].forEach(el => { el.addEventListener('pointerdown', dn); el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); });
  return sh;
}
function closeSheet(sh) { if (sh.closed) return; sh.closed = true; sh.w.classList.remove('open'); const i = sheets.indexOf(sh); if (i >= 0) sheets.splice(i, 1); sh.onClose && sh.onClose(); setTimeout(() => sh.w.remove(), 450); }

/* ---------- Profilwahl ---------- */
function openProfiles() {
  if (trip) { toast('Während der Aufzeichnung nicht möglich'); return; }
  const sh = openSheet('Profil', `<div class="list glass">${Object.entries(PROFILES).map(([k, p]) => `<button class="row" data-p="${k}"><span class="ic">${ico(PICON[k])}</span><span class="tx"><div class="t1">${p.name}</div><div class="t2">${p.desc}</div></span>${k === S.profile ? `<span class="rv" style="color:var(--accent)">✓</span>` : ''}</button>`).join('')}</div>
  <p class="note">Jedes Profil hat eigene Einheit, Skala, Datenfelder und Messfilter. Tippe auf die Einheit unter der Zahl, um sie zu wechseln.</p>`);
  $$('[data-p]', sh.body).forEach(b => b.onclick = () => { S.profile = b.dataset.p; save(); applyProfile(); sh.close(); });
}
function applyProfile() { renderProfileBtn(); renderUnit(); buildGauge(true); renderCtrl(); renderTiles(); renderLimit(); updateMeta(); warnCheck(); if (!PROF().limit) Cams.hide(); }

/* ---------- Fahrten ---------- */
const startOfWeek = (d = new Date()) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
async function renderTrips() {
  const list = await allTrips(), el = $('#trips'), uk = 'kmh';
  let html = statCard(list);
  html += `<div class="sec"><span>Alle Aufzeichnungen</span><button id="b-rec">${ico('trophy', 'width:15px;height:15px;vertical-align:-3px')} Rekorde</button></div>`;
  if (!list.length) html += `<div class="card glass empty">${ico('trips')}<div>Noch keine Aufzeichnungen.<br>Starte im Tacho deine erste Fahrt.</div></div>`;
  else html += `<div class="list glass">${list.map(t => { const tu = S.units[t.profile] || 'kmh';
    return `<div class="swr" data-sw="${t.id}"><button class="swr-del" data-del="${t.id}" aria-label="Löschen">${ico('trash')}<span>Löschen</span></button><button class="row" data-t="${t.id}"><span class="ic">${ico(PICON[t.profile] || 'auto')}</span><span class="tx"><div class="t1">${esc(t.name)}</div><div class="t2">${fDate(t.start)}, ${fTime(t.start)} · ${fDist(t.dist, tu).join(' ')} · ${fDurLong(t.moving)} · max ${fSpdU(t.max, tu === 'pace' ? 'kmh' : tu).join(' ')}</div></span><span class="rv">${ico('chev')}</span></button></div>`; }).join('')}</div>`;
  el.innerHTML = html;
  $('#b-rec').onclick = openRecords;
  $$('[data-rg]', el).forEach(b => b.onclick = () => { S.statRange = b.dataset.rg; save(); renderTrips(); });
  bindSwipeDelete(el);
}
/* Nach links wischen zeigt „Löschen“ */
function bindSwipeDelete(root) {
  const W = 96; let openEl = null;
  const setX = (r, x, anim) => { r.style.transition = anim ? 'transform .38s var(--ease)' : 'none'; r.style.transform = `translateX(${x}px)`; r.dataset.x = x; const d = r.parentNode.querySelector('.swr-del'); d.style.transition = anim ? 'opacity .38s var(--ease)' : 'none'; d.style.opacity = Math.min(1, Math.max(0, -x / (W * .6))); d.style.pointerEvents = x < -W * .5 ? 'auto' : 'none'; };
  const close = (w) => { if (!w) return; setX(w.querySelector('.row'), 0, true); if (openEl === w) openEl = null; };
  $$('.swr', root).forEach(w => {
    const r = w.querySelector('.row'); setX(r, 0, false); let x0 = 0, y0 = 0, base = 0, drag = false, id = null, moved = false;
    r.style.touchAction = 'pan-y';
    r.addEventListener('pointerdown', e => { x0 = e.clientX; y0 = e.clientY; base = +r.dataset.x || 0; drag = false; moved = false; id = e.pointerId; if (openEl && openEl !== w) close(openEl); });
    r.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const dx = e.clientX - x0, dy = e.clientY - y0;
      if (!drag) { if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.4) { drag = true; try { r.setPointerCapture(id); } catch (_) {} } else return; }
      moved = true; let x = base + dx; if (x > 0) x = 0; if (x < -W) x = -W - (-W - x) * .25; setX(r, x, false); });
    const end = e => { if (e.pointerId !== id) return; id = null; if (!drag) return; const x = +r.dataset.x || 0; if (x < -W * .45) { setX(r, -W, true); openEl = w; } else close(w); setTimeout(() => moved = false, 60); };
    r.addEventListener('pointerup', end); r.addEventListener('pointercancel', end);
    r.addEventListener('click', e => { if (moved) { e.preventDefault(); return; } if ((+r.dataset.x || 0) < -4) { close(w); return; } openTrip(w.dataset.sw); });
    w.querySelector('.swr-del').onclick = async () => { const id2 = w.dataset.sw; w.style.height = w.offsetHeight + 'px'; w.getBoundingClientRect(); w.classList.add('gone'); w.style.height = '0px';
      try { await DB.del('trips', id2); await DB.del('tracks', id2); } catch (e) { toast('Löschen fehlgeschlagen'); renderTrips(); return; } tripsCache = null; toast('Gelöscht'); setTimeout(renderTrips, 420); };
  });
  document.addEventListener('pointerdown', e => { if (openEl && !openEl.contains(e.target)) close(openEl); }, { passive: true, capture: true });
}
async function openRecords() {
  const list = await allTrips(); const by = {}; let total = 0, longest = null, longestT = null;
  for (const t of list) { total += t.dist; if (!by[t.profile] || t.max > by[t.profile].max) by[t.profile] = t;
    if (!longest || t.dist > longest.dist) longest = t; if (!longestT || t.moving > longestT.moving) longestT = t; }
  const weeks = {}; list.forEach(t => { const k = startOfWeek(new Date(t.start)).getTime(); weeks[k] = (weeks[k] || 0) + t.dist; });
  const bestW = Object.entries(weeks).sort((a, b) => b[1] - a[1])[0];
  const daySet = new Set(list.map(t => new Date(t.start).toDateString())); let streak = 0; const d = new Date();
  if (!daySet.has(d.toDateString())) d.setDate(d.getDate() - 1);
  while (daySet.has(d.toDateString())) { streak++; d.setDate(d.getDate() - 1); }
  const row = (icn, t1, t2, v) => `<div class="row"><span class="ic">${ico(icn)}</span><span class="tx"><div class="t1">${t1}</div><div class="t2">${t2}</div></span><span class="rv" style="color:var(--ink)">${v}</span></div>`;
  let h = `<div class="list glass">${Object.keys(PROFILES).filter(k => by[k]).map(k => { const t = by[k], u = S.units[k] === 'pace' ? 'kmh' : (S.units[k] || 'kmh');
    return row(PICON[k], `Höchsttempo ${PROFILES[k].name}`, `${esc(t.name)} · ${fDate(t.start)}`, fSpdU(t.max, u).join(' ')); }).join('') || '<div class="empty">Noch keine Rekorde.</div>'}</div>`;
  if (list.length) h += `<div class="sec"><span>Bestwerte</span></div><div class="list glass">
    ${row('trips', 'Längste Strecke', `${esc(longest.name)}`, fDist(longest.dist, 'kmh').join(' '))}
    ${row('timer', 'Längste Zeit in Bewegung', `${esc(longestT.name)}`, fDurLong(longestT.moving))}
    ${row('spark', 'Beste Woche', `ab ${fDate(+bestW[0])}`, fDist(bestW[1], 'kmh').join(' '))}
    ${row('trophy', 'Serie', 'Tage in Folge mit Aufzeichnung', `${streak} ${streak === 1 ? 'Tag' : 'Tage'}`)}
    ${row('map', 'Gesamt', `${list.length} Aufzeichnungen`, fDist(total, 'kmh').join(' '))}</div>`;
  h += badgeHtml(list);
  openSheet('Rekorde', h);
}

/* ---------- Fahrtdetail ---------- */
async function openTrip(id, opt = {}) {
  const list = await allTrips(), t = list.find(x => x.id === id); if (!t) return;
  let pts = [], trk = {}; try { trk = (await DB.get('tracks', id)) || {}; pts = trk.pts || []; if (opt.full && trk.orig) pts = trk.orig; } catch (e) {}
  const uk = S.units[t.profile] || 'kmh', su = uk === 'pace' ? 'kmh' : uk, P = PROF(t.profile);
  const st = (l, v) => `<div class="st glass"><div class="l">${l}</div><div class="v">${v}</div></div>`;
  const ski = t.profile === 'ski', pace = uk === 'pace', pz = t.pauseT || 0;
  const stand = Math.max(0, t.dur - t.moving - (t.liftTime || 0) - pz);
  const blocks = [
    ['Tempo', [st('Maximum', vu(fSpdU(t.max, su))), pace ? st('Pace Ø', vu([fSpd(t.avg, 'pace'), '/km'])) : st('Schnitt', vu(fSpdU(t.avg, su)))]],
    ['Strecke', [st(ski ? 'Skistrecke' : 'Strecke', vu(fDist(t.dist, uk)))].concat(P.fuel ? [st('Spritkosten', vu(['≈ ' + nf(t.dist / 1000 * S.fuelUse / 100 * S.fuelPrice, 2), '€']))] : [])],
    ['Zeit', [st('Gesamt', vu(fDur(t.dur))), st(ski || t.profile === 'lauf' ? 'In Bewegung' : 'Fahrzeit', vu(fDur(t.moving)))]
      .concat(ski && (t.liftTime || t.lifts) ? [st('Im Lift', vu(fDur(t.liftTime || 0)))] : [])
      .concat(pz > 0 || t.pauses ? [st(t.pauses > 1 ? `Pause (${t.pauses}×)` : 'Pause', vu(fDur(pz)))] : [])
      .concat([st('Stand', vu(fDur(stand)))])],
    ['Höhe', [st(ski ? 'Aufstieg' : 'Höhenmeter', vu(fAlt(t.up, uk))), st('Tiefenmeter', vu(fAlt(t.down, uk)))]],
  ];
  if (ski) blocks.push(['Ski', [st('Abfahrten', nf(t.runs)), st('Lifte', nf(t.lifts || 0)), st('Lift aufwärts', vu(fAlt(t.liftUp || 0, uk))), st('Ø Abfahrt', t.runs ? vu(fAlt(t.runVert / t.runs, uk)) : '–')]]);
  if (!pz && !t.pauses && !ski && !P.fuel) blocks[2][1].push(st('Start', fTime(t.start)));
  const stats = pagesHtml(blocks.filter(b => b[1].length));
  let splitsH = '';
  if (t.splits && t.splits.length && (t.profile === 'lauf' || t.profile === 'rad')) {
    const step = t.profile === 'lauf' ? 1 : 5; let prev = 0, best = Infinity; const dts = t.splits.map(x => { const d = x[1] - prev; prev = x[1]; best = Math.min(best, d); return d; });
    splitsH = `<div class="sec bsec"><span>${t.profile === 'lauf' ? 'Kilometer' : 'Teilstrecken'}</span></div><div class="list glass">${t.splits.map((x, i) => `<div class="row"><span class="ic" style="font-size:15px;color:var(--accent)">${x[0]}</span><span class="tx"><div class="t1">${t.profile === 'lauf' ? fDur(dts[i]).join(' ') : nf(step / dts[i] * 3.6, 1) + ' km/h'}</div><div class="t2">${t.profile === 'lauf' ? fSpd(step * 1000 / dts[i], 'pace') + ' /km' : fDur(dts[i]).join(' ')}</div></span><span class="rv" style="color:${dts[i] === best ? 'var(--accent)' : 'var(--ink-2)'}">${dts[i] === best ? 'Schnellste' : ''}</span></div>`).join('')}</div>`;
  }
  let runs = '';
  if (t.profile === 'ski' && t.runList && t.runList.length) runs = `<div class="sec"><span>Abfahrten</span></div><div class="list glass">${t.runList.map((r, i) => `<div class="row"><span class="ic" style="font-size:15px;color:var(--accent)">${i + 1}</span><span class="tx"><div class="t1">${nf(r.top - r.low)} Tiefenmeter</div><div class="t2">${nf(r.top)} m → ${nf(r.low)} m${r.d > 20 ? ' · ' + fDur(r.d).join(' ') : ''}</div></span><span class="rv" style="color:var(--ink)">${fSpdU(r.max, su).join(' ')}</span></div>`).join('')}</div>`;
  const sh = openSheet(t.name, `<div class="note" style="margin:-8px 4px 12px">${fDate(t.start)} · ${fTime(t.start)}–${fTime(t.end)} · ${P.name}</div>
   <div class="dmap" id="dmap"></div><div class="heatkey"><span>langsam</span><i></i><span>schnell</span></div>${t.max > 1 ? `<div class="fun">${ico('spark')}Höchsttempo: ${animal(t.max)}</div>` : ''}<div id="d-stats">${stats}</div>
   <div class="chart glass"><div class="read"><span id="c-l">Tempo und Höhe</span><b id="c-r"></b></div><canvas id="cv"></canvas></div>
   <div class="trimbox glass" id="trimbox"><div class="tb-h">Fahrt zuschneiden</div>
     <p class="note" style="margin:0 0 10px">Ziehe mit dem Finger über die Karte oder das Diagramm bis zur richtigen Uhrzeit. Dann tippe auf „Anfang hier“ oder „Ende hier“.</p>
     <div class="tb-r" id="tb-r"></div>
     <div class="btnrow"><button class="btn glass press" id="tb-a">Anfang hier</button><button class="btn glass press" id="tb-b">Ende hier</button></div>
     <div class="btnrow"><button class="btn btn-acc press" id="tb-ok">Übernehmen</button><button class="btn glass press" id="tb-x">Abbrechen</button></div>
     ${trk.orig ? '<button class="btn glass press gl" id="tb-rs" style="margin-top:8px;width:100%">Original wiederherstellen</button>' : ''}</div>
   <div class="btnrow"><button class="btn btn-acc press" id="d-play">${ico('play')}Abspielen</button><button class="btn glass press" id="d-img">${ico('share')}Als Bild</button></div>
   <div class="btnrow"><button class="btn glass press gl" id="d-cmp">${ico('trips')}Vergleichen</button><button class="btn glass press gl" id="d-gpx">${ico('share')}GPX</button></div>
   ${splitsH}${runs}
   <div class="btnrow"><button class="btn glass press gl" id="d-ana">${ico('spark')}Analyse</button><button class="btn glass press gl" id="d-trim">${ico('edit')}Zuschneiden</button></div>
   <div class="btnrow"><button class="btn glass press gl" id="d-ren">${ico('edit')}Umbenennen</button><button class="btn glass press dng" id="d-del">${ico('trash')}Löschen</button></div>`,
    { onClose: () => { play.stop(); if (dm) dm.remove(); } });
  let dm = null, mk = null, line = null, prog = null;
  const ll = pts.map(p => [p[1], p[2]]);
  setTimeout(() => {
    if (!window.L || !$('#dmap')) return;
    dm = L.map($('#dmap'), { zoomControl: false, attributionControl: true }); dm.attributionControl.setPrefix(false);
    baseLayer().addTo(dm);
    if (ll.length) {
      line = L.polyline(ll, { opacity: 0, weight: 1 }).addTo(dm); heatLines(pts, t.max).forEach(h => h.addTo(dm));
      { let seg = []; const flush = () => { if (seg.length > 1) L.polyline(seg, { color: cssVar('--ink-2'), weight: 3, opacity: .95, dashArray: '1 7', lineCap: 'round' }).addTo(dm); seg = []; }; pts.forEach(q => { if (q[6]) seg.push([q[1], q[2]]); else flush(); }); flush(); }
      prog = L.polyline([], { color: cssVar('--ink'), weight: 5, opacity: .9 }).addTo(dm);
      const mi = maxIdx(pts, t.max); if (mi >= 0) L.marker(ll[mi], { icon: L.divIcon({ className: '', html: `<div class="maxpin">${fSpdU(t.max, su).join(' ')}</div>`, iconSize: [0, 0], iconAnchor: [0, 0] }), interactive: false }).addTo(dm);
      L.marker(ll[0], { icon: L.divIcon({ className: '', html: '<div class="pin s"></div>', iconSize: [16, 16], iconAnchor: [8, 8] }) }).addTo(dm);
      L.marker(ll[ll.length - 1], { icon: L.divIcon({ className: '', html: '<div class="pin e"></div>', iconSize: [18, 18], iconAnchor: [9, 9] }) }).addTo(dm);
      mk = L.marker(ll[0], { icon: L.divIcon({ className: '', html: '<div class="pos nohead"><b></b><i></i></div>', iconSize: [30, 30], iconAnchor: [15, 15] }) });
      dm.fitBounds(line.getBounds(), { padding: [24, 24] });
    } else dm.setView(t.a, 13);
  }, 80);
  // Diagramm
  const cv = $('#cv', sh.body), ctx = cv.getContext('2d');
  const step = Math.max(1, Math.floor(pts.length / 700)), dpts = pts.filter((_, i) => i % step === 0);
  const vMax = Math.max(1, ...dpts.map(p => p[4])) * 1.1, alts = dpts.map(p => p[3]).filter(a => a != null);
  let aMin = alts.length ? Math.min(...alts) : 0, aMax = alts.length ? Math.max(...alts) : 1;
  if (aMax - aMin < 60) { const m = (aMax + aMin) / 2; aMin = m - 30; aMax = m + 30; }
  for (let i = 1; i < dpts.length - 1; i++) if (dpts[i][3] != null && dpts[i - 1][3] != null && dpts[i + 1][3] != null) dpts[i] = [...dpts[i]], dpts[i][3] = (dpts[i - 1][3] + dpts[i][3] * 2 + dpts[i + 1][3]) / 4;
  const t0 = pts.length ? pts[0][0] : 0, tN = pts.length ? pts[pts.length - 1][0] : 1;
  let trimOn = false, ta = 0, tb = pts.length - 1, curI = 0, trimL = null;
  const keepA = opt.full ? Math.max(0, pts.findIndex(p => p[0] >= t.start)) : 0, keepB = opt.full ? Math.max(keepA + 3, pts.length - 1 - [...pts].reverse().findIndex(p => p[0] <= t.end)) : pts.length - 1;
  function draw(ci) {
    const W = cv.clientWidth, H = cv.clientHeight, dpr = devicePixelRatio || 1; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H); if (dpts.length < 2) return;
    const X = p => (p[0] - t0) / (tN - t0 || 1) * W, Ya = a => H - 6 - (a - aMin) / (aMax - aMin || 1) * (H * .55), Yv = v => H - 4 - v / vMax * (H - 12);
    if (alts.length > 1) { ctx.beginPath(); ctx.moveTo(0, H); dpts.forEach(p => p[3] != null && ctx.lineTo(X(p), Ya(p[3]))); ctx.lineTo(W, H); ctx.closePath(); ctx.fillStyle = cssVar('--track'); ctx.fill(); }
    const acc = cssVar('--accent'), g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, acc + '55'); g.addColorStop(1, acc + '00');
    ctx.beginPath(); dpts.forEach((p, i) => i ? ctx.lineTo(X(p), Yv(p[4])) : ctx.moveTo(X(p), Yv(p[4]))); ctx.lineWidth = 1.8; ctx.strokeStyle = acc; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fillStyle = g; ctx.fill();
    if (trimOn) { const xa = X(pts[ta]), xb = X(pts[tb]); ctx.fillStyle = cssVar('--sheet'); ctx.globalAlpha = .78; ctx.fillRect(0, 0, xa, H); ctx.fillRect(xb, 0, W - xb, H); ctx.globalAlpha = 1;
      ctx.strokeStyle = cssVar('--accent'); ctx.lineWidth = 2; [xa, xb].forEach(x => { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }); }
    if (ci != null && pts[ci]) { const x = X(pts[ci]); ctx.strokeStyle = cssVar('--ink'); ctx.globalAlpha = .6; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); ctx.globalAlpha = 1;
      ctx.fillStyle = acc; ctx.beginPath(); ctx.arc(x, Yv(pts[ci][4]), 4, 0, 7); ctx.fill(); }
  }
  function cursor(i) {
    i = clamp(i, 0, pts.length - 1); const p = pts[i]; if (!p) return; curI = i; draw(i);
    const gp = gradeAt(pts, i); $('#c-l', sh.body).textContent = `${fTime(p[0])}${p[3] != null ? ' · ' + fAlt(p[3], uk).join(' ') : ''}${gp != null ? ` · ${gp > 0 ? '+' : ''}${nf(gp)} %` : ''}`;
    $('#c-r', sh.body).textContent = fSpdU(p[4], su).join(' ');
    if (dm && mk) { if (!dm.hasLayer(mk)) mk.addTo(dm); mk.setLatLng(ll[i]); }
  }
  requestAnimationFrame(() => draw(null));
  const idxAt = x => { const tt = t0 + clamp(x / cv.clientWidth, 0, 1) * (tN - t0); let lo = 0, hi = pts.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (pts[m][0] < tt) lo = m + 1; else hi = m; } return lo; };
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); play.stop(); cursor(idxAt(e.offsetX)); });
  cv.addEventListener('pointermove', e => { if (e.buttons || e.pointerType === 'touch') cursor(idxAt(e.offsetX)); });
  // Zuschneiden
  const hms = tt => new Date(tt).toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const trimInfo = () => { const rm = ((pts[ta][0] - t0) + (tN - pts[tb][0])) / 60000;
    $('#tb-r', sh.body).innerHTML = `Behalten: <b>${hms(pts[ta][0])}</b> bis <b>${hms(pts[tb][0])}</b><br><span style="color:var(--ink-3)">${rm >= .5 ? 'Entfernt wird: ' + nf(rm, 0) + ' Min.' : 'Noch nichts ausgewählt'} · Zeiger bei ${hms(pts[curI][0])}</span>`;
    if (trimL && dm) { trimL.setLatLngs([ll.slice(0, ta + 1), ll.slice(tb)]); } draw(curI); };
  const setTrim = on => { trimOn = on; $('#trimbox', sh.body).classList.toggle('open', on); $('#d-trim', sh.body).parentNode.classList.toggle('hidden', on);
    if (dm) { if (on) { dm.dragging.disable(); dm.touchZoom.disable(); dm.doubleClickZoom.disable(); dm.getContainer().style.touchAction = 'none';
        if (!trimL) trimL = L.polyline([[], []], { color: '#888', weight: 4, opacity: .85, dashArray: '2 8' }).addTo(dm); }
      else { dm.dragging.enable(); dm.touchZoom.enable(); dm.doubleClickZoom.enable(); dm.getContainer().style.touchAction = ''; if (trimL) trimL.setLatLngs([[], []]); } }
    if (on) { play.stop(); ta = keepA; tb = Math.min(pts.length - 1, keepB); trimInfo(); setTimeout(() => $('#trimbox', sh.body).scrollIntoView({ behavior: 'smooth', block: 'end' }), 60); } else draw(curI); };
  const nearest = e => { if (!dm) return -1; const r = dm.getContainer().getBoundingClientRect(), pt = L.point(e.clientX - r.left, e.clientY - r.top); let best = -1, bd = 1e12;
    for (let i = 0; i < ll.length; i++) { const q = dm.latLngToContainerPoint(ll[i]), d = (q.x - pt.x) ** 2 + (q.y - pt.y) ** 2; if (d < bd) { bd = d; best = i; } } return best; };
  setTimeout(() => { const c = $('#dmap', sh.body); if (!c) return; const mv = e => { if (!trimOn) return; if (e.type === 'pointermove' && !(e.buttons || e.pointerType === 'touch')) return; const i = nearest(e); if (i >= 0) { cursor(i); trimInfo(); } };
    c.addEventListener('pointerdown', mv); c.addEventListener('pointermove', mv); }, 120);
  $('#d-trim', sh.body).onclick = () => { if (trk.orig && !opt.full) { sh.close(); setTimeout(() => openTrip(id, { full: true, trim: true }), 420); return; }
    if (pts.length < 10) { toast('Zu wenige Punkte'); return; } setTrim(true); cursor(ta); trimInfo(); };
  if (opt.trim) setTimeout(() => { if (trk.orig && opt.full) { setTrim(true); cursor(ta); trimInfo(); } }, 700);
  $('#tb-x', sh.body).onclick = () => { if (opt.full) { sh.close(); setTimeout(() => openTrip(id), 420); } else setTrim(false); };
  $('#tb-a', sh.body).onclick = () => { if (curI >= tb - 2) { toast('Anfang muss vor dem Ende liegen'); return; } ta = curI; trimInfo(); };
  $('#tb-b', sh.body).onclick = () => { if (curI <= ta + 2) { toast('Ende muss nach dem Anfang liegen'); return; } tb = curI; trimInfo(); };
  const saveTrim = async (keep, orig) => { const r = replaySummary(keep, t.profile); if (r.pts.length < 3) { toast('Zu kurz'); return; }
    const sum = Object.assign({}, t, r.sum); const rec = { id: t.id, pts: r.pts }; if (orig) rec.orig = orig;
    try { await DB.put('tracks', rec); await DB.put('trips', sum); } catch (e) { toast('Speichern fehlgeschlagen'); return; }
    tripsCache = null; sh.close(); toast('Fahrt zugeschnitten'); if (curView === 'fahrten') renderTrips(); setTimeout(() => openTrip(t.id), 450); };
  $('#tb-ok', sh.body).onclick = () => { if (ta === keepA && tb === Math.min(pts.length - 1, keepB)) { toast('Nichts geändert'); return; } saveTrim(pts.slice(ta, tb + 1), trk.orig || pts); };
  const rs = $('#tb-rs', sh.body); if (rs) rs.onclick = () => saveTrim(trk.orig.slice(), null);
  // Wiedergabe
  const play = { raf: 0, on: false,
    start() { if (!pts.length) return; this.on = true; const dur = clamp((tN - t0) / 1000 / 60, 12, 40) * 1000, s0 = performance.now();
      $('#d-play', sh.body).innerHTML = ico('pause') + 'Pause'; if (prog) prog.setLatLngs([]);
      const f = now => { if (!this.on) return; const k = Math.min(1, (now - s0) / dur), tt = t0 + k * (tN - t0); let i = idxAt((tt - t0) / (tN - t0 || 1) * cv.clientWidth);
        cursor(i); if (prog) prog.setLatLngs(ll.slice(0, i + 1)); if (dm && k > 0 && ll[i]) dm.panInside(ll[i], { padding: [40, 40], animate: false });
        if (k < 1) this.raf = requestAnimationFrame(f); else this.stop(); };
      this.raf = requestAnimationFrame(f); },
    stop() { this.on = false; cancelAnimationFrame(this.raf); const b = $('#d-play', sh.body); if (b) b.innerHTML = ico('play') + 'Abspielen'; } };
  $('#d-play', sh.body).onclick = () => play.on ? play.stop() : play.start();
  $('#d-img', sh.body).onclick = () => shareImage(t, pts);
  $('#d-ana', sh.body).onclick = () => openAnalyse(t, pts);
  $('#d-cmp', sh.body).onclick = () => pickCompare(t, pts);
  $('#d-gpx', sh.body).onclick = () => shareFile(`${t.name.replace(/[^\p{L}\p{N} _.-]+/gu, '').trim() || 'Fahrt'}.gpx`, gpx(t, pts), 'application/gpx+xml');
  $('#d-ren', sh.body).onclick = () => {
    const r = openSheet('Umbenennen', `<input class="txtin" id="rn" maxlength="60" value="${esc(t.name)}"><div class="btnrow"><button class="btn btn-acc press" id="rn-ok">Sichern</button></div>`);
    const inp = $('#rn', r.body); setTimeout(() => inp.focus(), 350);
    $('#rn-ok', r.body).onclick = async () => { const v = inp.value.trim(); if (!v) return; t.name = v; t.auto = false; await DB.put('trips', t); tripsCache = null; r.close(); $('h2', sh.el).textContent = v; renderTrips(); };
  };
  let delArm = false;
  $('#d-del', sh.body).onclick = async e => { const b = e.currentTarget; if (!delArm) { delArm = true; b.innerHTML = ico('trash') + 'Wirklich löschen?'; setTimeout(() => { delArm = false; if (b.isConnected) b.innerHTML = ico('trash') + 'Löschen'; }, 3500); return; }
    await DB.del('trips', id); await DB.del('tracks', id); tripsCache = null; sh.close(); renderTrips(); toast('Gelöscht'); };
}
function gpx(t, pts) {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Tempo" xmlns="http://www.topografix.com/GPX/1/1">\n<metadata><name>${esc(t.name)}</name><time>${new Date(t.start).toISOString()}</time></metadata>\n<trk><name>${esc(t.name)}</name><type>${t.profile}</type><trkseg>\n`
    + pts.map(p => `<trkpt lat="${p[1]}" lon="${p[2]}">${p[3] != null ? `<ele>${p[3]}</ele>` : ''}<time>${new Date(p[0]).toISOString()}</time></trkpt>`).join('\n') + `\n</trkseg></trk>\n</gpx>\n`;
}
async function shareFile(name, text, mime) {
  const file = new File([text], name, { type: mime });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const url = URL.createObjectURL(file), a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/* ---------- Mehr ---------- */
function renderMore() {
  const wx = wxCache ? `${nf(Math.round(wxCache.current.temperature_2m))}° · ${WX(wxCache.current.weather_code)[0]}` : 'Aktuell und Vorschau';
  const pk = S.parking ? (live.fix ? `${fDistShort(hav(live.fix, S.parking))} entfernt` : 'Gespeichert') : 'Standort merken';
  const zr = S.zeroResults[0];
  $('#more').innerHTML = `<div class="sec" style="margin-top:2px"><span>Werkzeuge</span></div><div class="swipe2 tgrid" data-cols="2.2">
   <button class="tool glass press" data-tool="compass">${ico('compass')}<div><div class="tn">Kompass</div><div class="ts">${live.hdg != null ? cardinal(live.hdg) + ' ' + Math.round(live.hdg) + '°' : 'Richtung und Position'}</div></div></button>
   <button class="tool glass press" data-tool="g">${ico('g')}<div><div class="tn">G-Kräfte</div><div class="ts">Beschleunigen, Bremsen</div></div></button>
   <button class="tool glass press" data-tool="zero">${ico('timer')}<div><div class="tn">Sprint und Bremsweg</div><div class="ts">0–100, 402 m, 100–0</div></div></button>
   <button class="tool glass press" data-tool="park">${ico('park')}<div><div class="tn">Parkplatz</div><div class="ts">${pk}</div></div></button>
   <button class="tool glass press" data-tool="wx">${ico('wx')}<div><div class="tn">Wetter</div><div class="ts">${wx}</div></div></button>
   <button class="tool glass press" data-tool="hud">${ico('hud')}<div><div class="tn">HUD</div><div class="ts">Spiegelt in die Scheibe</div></div></button>
   <button class="tool glass press" data-tool="pocket">${ico('pocket')}<div><div class="tn">Taschenmodus</div><div class="ts">Schwarz, gesperrt</div></div></button>
   <button class="tool glass press" data-tool="laps">${ico('timer')}<div><div class="tn">Rundenzeiten</div><div class="ts">${Laps.gate ? `Läuft · ${Laps.list.length} ${Laps.list.length === 1 ? 'Runde' : 'Runden'}` : 'Start und Ziel setzen'}</div></div></button>
   <button class="tool glass press" data-tool="engine">${ico('spark')}<div><div class="tn">Motorsound</div><div class="ts">${Engine.on ? 'An' : 'Klingt nach Tempo'}</div></div></button>
  </div>
  <div class="sec"><span>Einstellungen</span></div>
  <div class="list glass">
   ${setRow('design', 'palette', 'Design', famOf()[1] + ' · ' + { hell: 'Hell', dunkel: 'Dunkel', system: 'System' }[S.mode] + ' · ' + (S.style === 'digital' ? 'Digital' : 'Zeiger'))}
   ${setRow('units', 'units', 'Einheiten und Skala', `${PROF().name}: ${U().lbl}`)}
   ${setRow('rec', 'play', 'Aufzeichnung', S.autoStart ? 'Startet und endet automatisch' : S.autoStop ? 'Endet automatisch' : 'Von Hand')}
   ${setRow('warn', 'bell', 'Warnungen und Ansagen', S.limitShow ? `Toleranz +${S.tolerance} km/h` : 'Tempolimit aus')}
   ${setRow('fuel', 'fuel', 'Spritkosten', `${nf(S.fuelUse, 1)} l/100 km · ${nf(S.fuelPrice, 2)} €/l`)}
   ${setRow('data', 'db', 'Daten und Sicherung', 'Sicherung, Offline-Karten')}
   ${setRow('about', 'info', 'Über Tempo', 'Hinweise, Datenquellen, Demo')}
  </div>`;
  bindSwipes($('#more'));
  $$('[data-tool]').forEach(b => b.onclick = () => ({ compass: openCompass, g: openG, zero: openZero, park: openParking, wx: openWeather, hud: enterHud, pocket: enterPocket, laps: openLaps, engine: () => { Engine.toggle(); renderMore(); } })[b.dataset.tool]());
  $$('[data-set]').forEach(b => b.onclick = () => openSettings(b.dataset.set));
}
const setRow = (k, icn, t1, t2) => `<button class="row" data-set="${k}"><span class="ic">${ico(icn)}</span><span class="tx"><div class="t1">${t1}</div><div class="t2">${esc(t2)}</div></span><span class="rv">${ico('chev')}</span></button>`;
const fDistShort = m => m < 1000 ? `${Math.round(m / 5) * 5} m` : `${nf(m / 1000, m < 10000 ? 1 : 0)} km`;

/* ---------- Einstellungen ---------- */
const seg = (key, opts, cur) => `<div class="seg" data-seg="${key}">${opts.map(([v, l]) => `<button data-v="${v}" class="${String(v) === String(cur) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
const swRow = (key, t1, t2) => `<label class="row"><span class="tx"><div class="t1">${t1}</div>${t2 ? `<div class="t2">${t2}</div>` : ''}</span><span class="sw"><input type="checkbox" data-sw="${key}" ${S[key] ? 'checked' : ''}><i></i></span></label>`;
const stepRow = (key, t1, val) => `<div class="row"><span class="tx"><div class="t1">${t1}</div></span><span class="stepper"><button data-st="${key}" data-d="-1" aria-label="weniger">−</button><span class="num">${val}</span><button data-st="${key}" data-d="1" aria-label="mehr">+</button></span></div>`;
const STEPS = { tolerance: [0, 20, 1], pauseMin: [2, 60, 1], ownLimit: [0, 250, 5], fuelUse: [2, 30, .1], fuelPrice: [.5, 4, .01] };
const SETTERS = {
  unit: v => { S.units[S.profile] = v; }, scale: v => { S.scale[S.profile] = v === 'auto' ? null : +v; },
};
function openSettings(which) {
  const sh = openSheet({ design: 'Design', units: 'Einheiten und Skala', warn: 'Warnungen und Ansagen', fuel: 'Spritkosten', rec: 'Aufzeichnung', data: 'Daten und Sicherung', about: 'Über Tempo' }[which], '', { onClose: () => curView === 'mehr' && renderMore() });
  const render = () => { const sc = $$('.swipe2', sh.body).map(e => e.scrollLeft), top = sh.body.scrollTop; sh.body.innerHTML = SETTINGS[which](); bind(); bindSwipes(sh.body, sc); sh.body.scrollTop = top; };
  const bind = () => {
    $$('[data-seg]', sh.body).forEach(sg => $$('button', sg).forEach(b => b.onclick = () => {
      const k = sg.dataset.seg, v = isNaN(+b.dataset.v) || b.dataset.v === '' ? b.dataset.v : +b.dataset.v;
      SETTERS[k] ? SETTERS[k](v) : (S[k] = v); save(); applyAll(); render(); }));
    $$('[data-sw]', sh.body).forEach(i => i.onchange = () => { const k = i.dataset.sw;
      if (k === 'cameras' && i.checked) { i.checked = false; confirmCams(() => { S.cameras = true; save(); render(); }); return; }
      S[k] = i.checked; save(); applyAll(); render(); });
    $$('[data-st]', sh.body).forEach(b => b.onclick = () => { const k = b.dataset.st, [mn, mx, s] = STEPS[k];
      if (k === 'pauseMin') { S.pauseMin[S.profile] = clamp((S.pauseMin[S.profile] || 10) + +b.dataset.d, mn, mx); save(); render(); return; }
      if (k === 'ownLimit') { S.ownLimits[S.profile] = clamp(ownLim() + s * +b.dataset.d, mn, mx); save(); applyAll(); render(); return; }
      S[k] = Math.round(clamp(S[k] + s * +b.dataset.d, mn, mx) * 100) / 100; save(); applyAll(); render(); });
    $$('[data-th]', sh.body).forEach(b => b.onclick = () => { S.theme = b.dataset.th; save(); applyAll(); $$('[data-th]', sh.body).forEach(x => x.classList.toggle('on', x === b)); });
    $$('[data-act]', sh.body).forEach(b => b.onclick = e => ACTIONS[b.dataset.act](e, render, sh));
  };
  render();
}
const SETTINGS = {
  design: () => `${seg('mode', [['hell', 'Hell'], ['dunkel', 'Dunkel'], ['system', 'System']], S.mode)}<div style="height:12px"></div>${themesHtml()}
   <div class="field-l">Anzeige</div>${seg('style', [['zeiger', 'Zeiger'], ['digital', 'Digital']], S.style)}
   <div class="field-l">Bedienseite im Querformat</div>${seg('hand', [['rechts', 'Rechts'], ['links', 'Links']], S.hand)}
   <div class="field-l">Bildschirm anlassen</div>${seg('keepAwake', [['immer', 'Immer'], ['fahrt', 'Bei Aufzeichnung'], ['nie', 'Nie']], S.keepAwake)}
   <p class="note">System folgt dem iPhone: Ist dort der Dunkelmodus an (auch automatisch nachts), wird jede Farbe dunkel. Wischen über den Tacho wechselt ebenfalls zwischen Zeiger und Digital.</p>`,
  units: () => { const p = S.profile, opts = p === 'lauf' ? [['pace', 'min/km'], ['kmh', 'km/h'], ['mph', 'mph']] : [['kmh', 'km/h'], ['mph', 'mph'], ['kn', 'kn']];
    const su = spdUnit(), base = Math.round(PROF().max * su.f / 3.6), sc = [['auto', 'Auto']].concat([.5, 1, 1.5, 2].map(k => { const v = stepFor(base * k)[0], m = Math.ceil(base * k / v) * v; return [m, nf(m)]; }));
    const uniq = sc.filter((x, i) => sc.findIndex(y => y[0] === x[0]) === i);
    return `<p class="note" style="margin:0 6px 4px">Gilt für das Profil <b>${PROF().name}</b>.</p><div class="field-l">Tempo</div>${seg('unit', opts, unitKey())}
   <div class="field-l">Skalenende (${su.lbl})</div>${seg('scale', uniq, S.scale[p] || 'auto')}
   <p class="note">Strecke wird passend in km, Meilen oder Seemeilen angezeigt. Bei mph ist die Höhe in Fuß.</p>`; },
  warn: () => `<div class="list glass">${swRow('limitShow', 'Tempolimit anzeigen', 'Nur Auto und Motorrad')}
   ${stepRow('tolerance', 'Warnen ab Limit +', `${S.tolerance} km/h`)}
   ${stepRow('ownLimit', `Tempo-Alarm ${PROF().name}`, ownLim() ? `ab ${ownLim()} km/h` : 'Aus')}</div>
   <div class="list glass" style="margin-top:12px">${swRow('warnSound', 'Warnton')}${swRow('warnVoice', 'Gesprochene Warnung')}${swRow('voice', 'Sprachansagen', 'Z. B. nach jeder Skiabfahrt')}${['rad', 'lauf'].includes(S.profile) ? swRow('splitSay', 'Zwischenzeiten ansagen', S.profile === 'lauf' ? 'Nach jedem Kilometer' : 'Alle 5 Kilometer') : ''}</div>
   <div class="list glass" style="margin-top:12px">${swRow('cameras', 'Blitzer-Hinweise', 'Feste Blitzer aus OpenStreetMap')}</div>
   <p class="note">Der Tempo-Alarm gilt nur für das aktuelle Profil, z. B. beim Skifahren ab 80 km/h.</p><p class="note">Tempolimits stammen aus OpenStreetMap und können fehlen oder veraltet sein. Es gelten immer die Verkehrszeichen.</p>
   <button class="btn glass press" style="width:100%;margin-top:12px;height:46px" data-act="testSound">${ico('bell')}Ton und Ansage testen</button>`,
  fuel: () => `<div class="list glass">${stepRow('fuelUse', 'Verbrauch', `${nf(S.fuelUse, 1)} l/100 km`)}${stepRow('fuelPrice', 'Preis', `${nf(S.fuelPrice, 2)} €/l`)}</div>
   <p class="note">Bei Auto und Motorrad zeigt jede Fahrt die ungefähren Spritkosten. Bei Elektroautos trage kWh/100 km und den Strompreis ein.</p>
   <div class="list glass" style="margin-top:12px">${swRow('autoPark', 'Parkplatz automatisch merken', 'Am Ende jeder Autofahrt')}</div>`,
  rec: () => { const [v, m] = AUTO[S.profile];
    return `<div class="list glass">${swRow('autoStart', 'Automatisch starten', `${PROF().name}: ab ${v} km/h für 5 Sekunden`)}${swRow('autoStop', 'Automatisch beenden', `${PROF().name}: nach ${m} Minuten Stillstand`)}</div>
   <div class="list glass" style="margin-top:12px">${swRow('pauseOn', 'Pause erkennen', 'Langes Stehen wird als Pause gezählt')}${swRow('slope3d', 'Tempo entlang der Hangneigung', 'Steiles Gelände: Höchsttempo wird auf die Piste umgerechnet')}${stepRow('pauseMin', `Pause ab (${PROF().name})`, `${S.pauseMin[S.profile]} min`)}</div>
   <p class="note">Eine Pause zählt zur Gesamtzeit, aber nicht zu Fahrzeit, Strecke und Schnitt. Sie wird rückwirkend ab dem Stehenbleiben gerechnet. Eine Pause am Ende fällt ganz weg. Kurze Stopps wie Ampeln oder Liftschlangen sind nie eine Pause.</p>
   <p class="note">Ohne GPS-Signal, etwa im Tunnel oder Parkhaus, zählt Tempo keine Fahrzeit und beendet nichts. Die Strecke wird beim Wiederfinden des Signals sinnvoll überbrückt.</p>`; },
  data: () => `<div class="list glass">
   <button class="row" data-act="export"><span class="ic">${ico('share')}</span><span class="tx"><div class="t1">Sicherung exportieren</div><div class="t2">Alle Aufzeichnungen und Einstellungen als Datei</div></span></button>
   <label class="row"><span class="ic">${ico('db')}</span><span class="tx"><div class="t1">Sicherung importieren</div><div class="t2">Datei aus einer früheren Sicherung wählen</div></span><input type="file" accept=".json,application/json" data-act-file style="display:none"></label>
   <button class="row" data-act="wipe"><span class="ic" style="color:var(--danger)">${ico('trash')}</span><span class="tx"><div class="t1" style="color:var(--danger)">Alle Aufzeichnungen löschen</div></span></button></div>
   <p class="note">Alles bleibt auf diesem iPhone, in der App-Datenbank. Es gibt kein Konto und keine Cloud. ${storeTxt()}</p>
   <div class="sec"><span>Offline-Karte</span></div>
   <div class="list glass"><div class="row"><span class="tx"><div class="t1">Gebiet speichern</div><div class="t2" id="off-info">${offInfo}</div></div></span></div>
    <div class="row" style="display:block">${seg('offR', [[5, '5 km'], [15, '15 km'], [30, '30 km']], S.offR || 15)}</div>
    <button class="row" data-act="offline"><span class="ic">${ico('down')}</span><span class="tx"><div class="t1">Rund um ${map ? 'den Kartenausschnitt' : 'deine Position'} laden</div><div class="t2" id="off-prog">Für Täler und Skigebiete ohne Empfang</div></span></button>
    <button class="row" data-act="offDel"><span class="ic" style="color:var(--danger)">${ico('trash')}</span><span class="tx"><div class="t1" style="color:var(--danger)">Offline-Karten löschen</div></span></button></div>
   <p class="note">Gebiete, die du auf der Karte angesehen hast, bleiben ebenfalls offline verfügbar. Tempolimits brauchen weiterhin Internet.</p>`,
  about: () => `<div class="card glass" style="display:flex;gap:14px;align-items:center"><img src="icon-192.png" alt="" style="width:58px;height:58px;border-radius:14px"><div><div style="font-size:18px;font-weight:600">Tempo</div><div class="note" style="margin:2px 0 0">GPS-Tachometer · Version ${VERSION}</div></div></div>
   <div class="sec"><span>So misst Tempo</span></div><div class="card glass note" style="margin:0">Das Tempo kommt direkt vom GPS des iPhones. Ausreißer und schwache Signale werden herausgefiltert, das Höchsttempo zählt erst nach drei stimmigen Messungen. Bei freiem Himmel ist das sehr genau, in Tälern, Wäldern und zwischen Häusern schwankt es mehr.</div>
   <div class="sec"><span>Wichtig</span></div><div class="card glass note" style="margin:0">Als Web-App misst Tempo nur, solange der Bildschirm an ist. Für die Jackentasche gibt es den Taschenmodus. Bitte bediene das Handy nicht während der Fahrt.</div>
   <div class="sec"><span>Datenquellen</span></div><div class="card glass note" style="margin:0">Karten © OpenStreetMap-Mitwirkende, OpenFreeMap. Tempolimits und Blitzer: OpenStreetMap über Overpass. Orte: Nominatim. Wetter: Open-Meteo.</div>
   <div class="btnrow"><button class="btn glass press gl" data-act="demo">${ico('play')}${Demo.on ? 'Demo beenden' : 'Demofahrt'}</button><button class="btn glass press gl" data-act="welcome">${ico('info')}Einführung</button></div>
   <div class="btnrow"><button class="btn glass press gl" data-act="diag">${ico('gauge2')}Diagnose</button></div>`,
};
const ACTIONS = {
  testSound: () => { unlockAudio(); setTimeout(() => { beep(); say('Tempolimit 50'); }, 120); },
  offline: (e, render) => offlineArea(S.offR || 15),
  offDel: async (e, render) => { try { await caches.delete(MAPCACHE); } catch (err) {} offInfo = 'Keine Offline-Karten gespeichert'; toast('Offline-Karten gelöscht'); render(); },
  export: async () => { const trips = await allTrips(); const out = []; for (const t of trips) { const tr = await DB.get('tracks', t.id); out.push({ ...t, pts: tr ? tr.pts : [] }); }
    await shareFile(`Tempo-Sicherung-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ app: 'Tempo', v: 1, exported: new Date().toISOString(), settings: S, trips: out }), 'application/json'); S.lastBackup = Date.now(); save(); },
  wipe: async (e, render) => { const b = e.currentTarget; if (!b._arm) { b._arm = true; b.querySelector('.t1').textContent = 'Wirklich alles löschen? Nochmals tippen'; return; }
    await DB.clear('trips'); await DB.clear('tracks'); tripsCache = null; toast('Alle Aufzeichnungen gelöscht'); render(); },
  demo: (e, render, sh) => { Demo.on ? Demo.stop() : Demo.start(); sh.close(); showView('tacho'); },
  welcome: (e, r, sh) => { sh.close(); welcome(); },
  diag: () => openDiag(),
};
document.addEventListener('change', async e => {
  if (!e.target.matches('[data-act-file]')) return; const f = e.target.files[0]; if (!f) return;
  try { const j = JSON.parse(await f.text()); if (j.app !== 'Tempo' || !Array.isArray(j.trips)) throw 0; let n = 0;
    for (const t of j.trips) { const { pts, ...sum } = t; if (!sum.id) continue; await DB.put('trips', sum); await DB.put('tracks', { id: sum.id, pts: pts || [] }); n++; }
    tripsCache = null; toast(`${n} Aufzeichnungen importiert`); } catch (err) { toast('Diese Datei ist keine Tempo-Sicherung'); }
  e.target.value = '';
});
function confirmCams(ok) {
  const sh = openSheet('Blitzer-Hinweise', `<div class="note warnbox">In Deutschland und der Schweiz sind Blitzerwarner während der Fahrt verboten. In Österreich und anderen Ländern ist die Rechtslage unterschiedlich. Du bist selbst verantwortlich, die Funktion nur dort zu nutzen, wo sie erlaubt ist.</div>
   <p class="note">Angezeigt werden nur fest installierte Blitzer, die in OpenStreetMap eingetragen sind. Die Liste ist unvollständig.</p>
   <div class="btnrow"><button class="btn glass press gl" id="cc-no">Abbrechen</button><button class="btn btn-acc press" id="cc-ok">Einschalten</button></div>`);
  $('#cc-no', sh.body).onclick = sh.close; $('#cc-ok', sh.body).onclick = () => { sh.close(); ok(); };
}

/* ---------- Design anwenden ---------- */
let curTheme = '';
function applyTheme() {
  const th = variant(famOf()), light = !isDark(); for (const el of [document.body, document.documentElement]) el.classList.toggle('light', light);
  if (th !== curTheme) { if (curTheme) { const h = document.documentElement; h.classList.add('tx'); clearTimeout(applyTheme._t); applyTheme._t = setTimeout(() => h.classList.remove('tx'), 750); } for (const el of [document.body, document.documentElement]) { [...el.classList].filter(c => c.startsWith('theme-')).forEach(c => el.classList.remove(c)); el.classList.add('theme-' + th); } curTheme = th;
    $('meta[name=theme-color]').setAttribute('content', cssVar('--ti-c')); restyleMap(); }
  document.body.classList.toggle('hand-left', S.hand === 'links');
}
function applyAll() { applyTheme(); renderUnit(); buildGauge(true); renderTiles(); renderLimit(); updateMeta(); warnCheck(); wake(); if (!S.cameras) Cams.hide(); }

/* ---------- Sensoren: Kompass, Neigung, G-Kräfte ---------- */
let devHeading = null, motion = null, sensorsOn = false;
/* Lichtreflex im Tacho: Neigung als Schwerkraft-Vektor (springt nicht bei 90°), weiche Feder statt CSS-Überblendung */
const Tilt = { gx: null, gy: null, bx: 0, by: 0, x: 0, y: 0, tx: 0, ty: 0, lastE: 0, raf: 0, lt: 0, el: null,
  onOri(e) {
    if (e.beta == null || e.gamma == null) return;
    const b = e.beta * Math.PI / 180, g = e.gamma * Math.PI / 180;
    let gx = Math.cos(b) * Math.sin(g), gy = Math.sin(b);
    const ang = ((screen.orientation && screen.orientation.angle) ?? window.orientation ?? 0) * Math.PI / 180;
    const rx = gx * Math.cos(ang) + gy * Math.sin(ang), ry = -gx * Math.sin(ang) + gy * Math.cos(ang); gx = rx; gy = ry;
    const now = performance.now(), dt = this.lastE ? Math.min(.5, (now - this.lastE) / 1000) : 0; this.lastE = now;
    if (this.gx == null) { this.bx = gx; this.by = gy; }
    const k = 1 - Math.exp(-dt / 3.5); this.bx += (gx - this.bx) * k; this.by += (gy - this.by) * k;
    this.gx = gx; this.gy = gy;
    const soft = (v, m) => m * Math.tanh(v / m);
    this.tx = soft((gx - this.bx) * 70, 16); this.ty = soft((gy - this.by) * 55, 12);
    this.go();
  },
  go() { if (!this.raf && !document.hidden) { this.lt = performance.now(); this.raf = requestAnimationFrame(t => this.step(t)); } },
  step(t) {
    this.raf = 0; const dt = Math.min(.05, (t - this.lt) / 1000); this.lt = t;
    const k = 1 - Math.exp(-dt / .11); this.x += (this.tx - this.x) * k; this.y += (this.ty - this.y) * k;
    if (!this.el || !this.el.isConnected) this.el = $('#dome');
    if (this.el && curView === 'tacho') this.el.setAttribute('transform', `translate(${this.x.toFixed(2)} ${this.y.toFixed(2)})`);
    if (Math.abs(this.tx - this.x) > .02 || Math.abs(this.ty - this.y) > .02) this.raf = requestAnimationFrame(tt => this.step(tt));
  } };
document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(Tilt.raf); Tilt.raf = 0; Tilt.lastE = 0; } });
async function askMotion() {
  healSoon();
  try { if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') await DeviceOrientationEvent.requestPermission(); } catch (e) {}
  try { if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') await DeviceMotionEvent.requestPermission(); } catch (e) {}
  attachSensors();
}
function attachSensors() {
  if (sensorsOn) return; sensorsOn = true;
  const ori = e => {
    if (e.webkitCompassHeading != null) devHeading = e.webkitCompassHeading; else if (e.absolute && e.alpha != null) devHeading = (360 - e.alpha) % 360;
    if (e.type === 'deviceorientation') Tilt.onOri(e);
  };
  addEventListener('deviceorientation', ori); addEventListener('deviceorientationabsolute', e => { if (e.absolute && e.alpha != null) devHeading = (360 - e.alpha) % 360; });
  addEventListener('devicemotion', e => { const a = e.acceleration; if (a && a.x != null) motion = { x: a.x, y: a.y, z: a.z, t: performance.now() }; });
}
function openCompass() {
  askMotion();
  let ticks = ''; for (let i = 0; i < 360; i += 5) { const big = i % 30 === 0; const [x0, y0] = [150 + (big ? 118 : 124) * Math.sin(i * rad), 150 - (big ? 118 : 124) * Math.cos(i * rad)], [x1, y1] = [150 + 132 * Math.sin(i * rad), 150 - 132 * Math.cos(i * rad)];
    ticks += `<line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}" style="stroke:var(${big ? '--ink-2' : '--ink-3'})" stroke-width="${big ? 2 : 1}"/>`; }
  const lab = ['N', 'O', 'S', 'W'].map((l, i) => `<text x="${150 + 98 * Math.sin(i * 90 * rad)}" y="${155 - 98 * Math.cos(i * 90 * rad)}" text-anchor="middle" font-size="${i ? 17 : 20}" style="fill:var(${i ? '--ink-2' : '--accent'})" font-weight="600">${l}</text>`).join('');
  const sh = openSheet('Kompass', `<div class="dial"><svg viewBox="0 0 300 300"><circle cx="150" cy="150" r="146" style="fill:var(--meta)"/><circle cx="150" cy="150" r="146" fill="none" style="stroke:var(--glass-edge)"/><g id="cdial">${ticks}${lab}</g><path d="M150 6 L158 26 L142 26Z" style="fill:var(--accent)"/></svg></div>
   <div class="bigval num" id="c-deg">–</div><div class="subval" id="c-src">Warte auf Richtung …</div>
   <div class="kv"><div class="st glass"><div class="l">Breite</div><div class="v num" id="c-lat">–</div></div><div class="st glass"><div class="l">Länge</div><div class="v num" id="c-lon">–</div></div><div class="st glass"><div class="l">Höhe</div><div class="v num" id="c-alt">–</div></div><div class="st glass"><div class="l">Genauigkeit</div><div class="v num" id="c-acc">–</div></div></div>
   <p class="note">Halte das iPhone flach. Ohne Kompassfreigabe zeigt Tempo die GPS-Fahrtrichtung, sobald du dich bewegst.</p>`, { onClose: () => cancelAnimationFrame(rf) });
  let rf = 0, shown = null;
  const loop = () => { const dev = devHeading != null, h = dev ? devHeading : live.hdg;
    if (h != null) { shown = shown == null ? h : shown + ((((h - shown) % 360) + 540) % 360 - 180) * .15;
      $('#cdial', sh.body).setAttribute('transform', `rotate(${-shown} 150 150)`);
      $('#c-deg', sh.body).innerHTML = `${Math.round((h + 360) % 360)}°<small>${cardinal(h)}</small>`; $('#c-src', sh.body).textContent = dev ? 'Magnetkompass' : 'GPS-Fahrtrichtung'; }
    const f = live.fix; if (f) { $('#c-lat', sh.body).textContent = nf(f.lat, 5) + '°'; $('#c-lon', sh.body).textContent = nf(f.lon, 5) + '°'; $('#c-alt', sh.body).textContent = live.alt != null ? fAlt(live.alt).join(' ') : '–'; $('#c-acc', sh.body).textContent = `±${Math.round(f.acc)} m`; }
    rf = requestAnimationFrame(loop); };
  loop();
}
function openG() {
  askMotion();
  const sh = openSheet('G-Kräfte', `<div class="dial"><svg viewBox="0 0 300 300"><circle cx="150" cy="150" r="146" style="fill:var(--meta)"/>
    ${[.5, 1, 1.5].map(g => `<circle cx="150" cy="150" r="${g / 1.5 * 132}" fill="none" style="stroke:var(--track)" stroke-width="1.2"/><text x="${154 + g / 1.5 * 132 * .707}" y="${146 - g / 1.5 * 132 * .707}" font-size="10" style="fill:var(--ink-3)">${nf(g, 1)} g</text>`).join('')}
    <line x1="150" y1="14" x2="150" y2="286" style="stroke:var(--track)"/><line x1="14" y1="150" x2="286" y2="150" style="stroke:var(--track)"/>
    <text x="150" y="30" text-anchor="middle" font-size="11" style="fill:var(--ink-3)">Beschleunigen</text><text x="150" y="280" text-anchor="middle" font-size="11" style="fill:var(--ink-3)">Bremsen</text>
    <polyline id="g-trail" fill="none" style="stroke:var(--accent)" stroke-opacity=".35" stroke-width="2" points=""/><circle id="g-dot" cx="150" cy="150" r="11" style="fill:var(--accent)" stroke="#fff" stroke-width="2"/></svg></div>
   <div class="bigval num" id="g-now">0,00<small>g</small></div><div class="subval" id="g-src">–</div>
   <div class="kv"><div class="st glass"><div class="l">Beschleunigen</div><div class="v num" id="g-a">0,00 g</div></div><div class="st glass"><div class="l">Bremsen</div><div class="v num" id="g-b">0,00 g</div></div><div class="st glass"><div class="l">Kurve links</div><div class="v num" id="g-l">0,00 g</div></div><div class="st glass"><div class="l">Kurve rechts</div><div class="v num" id="g-r">0,00 g</div></div></div>
   <div class="btnrow"><button class="btn glass press gl" id="g-reset">Zurücksetzen</button></div>
   <p class="note">Für genaue Werte das iPhone hochkant und fest in die Halterung stecken, Bildschirm zum Fahrer. Ohne Bewegungssensor schätzt Tempo die Längs-Kraft aus dem GPS.</p>`, { onClose: () => cancelAnimationFrame(rf) });
  let rf = 0, sx = 0, sy = 0; const pk = { a: 0, b: 0, l: 0, r: 0 }, trail = []; let lastV = null;
  $('#g-reset', sh.body).onclick = () => { Object.keys(pk).forEach(k => pk[k] = 0); trail.length = 0; };
  const loop = () => {
    let gx = 0, gy = 0, src;
    if (motion && performance.now() - motion.t < 1000) { gx = motion.x / 9.81; gy = -motion.z / 9.81; src = 'Bewegungssensor'; }
    else { src = 'GPS-Schätzung'; const f = live.fix; if (f && live.hist.length > 1) { const p = live.hist[live.hist.length - 2], dt = (f.t - p.t) / 1000; if (dt > 0 && dt < 3) gy = ((f.spd || 0) - (p.spd || 0)) / dt / 9.81; } }
    sx += (gx - sx) * .15; sy += (gy - sy) * .15;
    pk.a = Math.max(pk.a, sy); pk.b = Math.max(pk.b, -sy); pk.l = Math.max(pk.l, -sx); pk.r = Math.max(pk.r, sx);
    const px = 150 + clamp(sx / 1.5, -1, 1) * 132, py = 150 - clamp(sy / 1.5, -1, 1) * 132;
    trail.push(`${px.toFixed(1)},${py.toFixed(1)}`); if (trail.length > 90) trail.shift();
    $('#g-dot', sh.body).setAttribute('cx', px); $('#g-dot', sh.body).setAttribute('cy', py); $('#g-trail', sh.body).setAttribute('points', trail.join(' '));
    $('#g-now', sh.body).innerHTML = `${nf(Math.hypot(sx, sy), 2)}<small>g</small>`; $('#g-src', sh.body).textContent = src;
    ['a', 'b', 'l', 'r'].forEach(k => $('#g-' + k, sh.body).textContent = nf(pk[k], 2) + ' g');
    rf = requestAnimationFrame(loop);
  };
  loop();
}

/* ---------- Sprint, Viertelmeile, Bremsweg ---------- */
const ZT = { kmh: [50, 100, 200], mph: [30, 60, 100], kn: [10, 20, 30], pace: [10, 20, 30] };
const zUk = () => unitKey() === 'pace' ? 'kmh' : unitKey();
const zTests = () => { const uk = zUk(), u = ZT[uk]; return [...u.map(v => ({ k: 'acc', to: v, l: `0–${v}`, lbl: `0–${v} ${UNITS[uk].lbl}` })), { k: 'qm', l: '402 m', lbl: 'Viertelmeile 402 m' }, { k: 'brk', from: u[1], l: `${u[1]}–0`, lbl: `Bremsweg ${u[1]}–0 ${UNITS[uk].lbl}` }]; };
const Zero = {
  sh: null, state: 'off', prev: null, t0: 0, res: null, dist: 0, trap: 0,
  test() { const t = zTests(); return t[clamp(S.zeroTarget, 0, t.length - 1)]; },
  ms: v => v / UNITS[zUk()].f,
  idle() { const T = this.test(); return T.k === 'brk' ? 'wait' : live.v < .4 ? 'ready' : 'wait'; },
  onFix(f) {
    if (this.state === 'off') return; const v = f.spd || 0, p = this.prev, T = this.test();
    if (p && !f.calc) { const dt = Math.max(.3, (f.t - p.t) / 1000); if (Math.abs(v - p.spd) / dt > PROF().accMax * 1.4 && !p.skip) { p.skip = true; return; } }
    const lerp = (a, b, x) => p.t + (f.t - p.t) * clamp((x - a) / ((b - a) || 1), 0, 1);
    if (T.k === 'brk') {
      const V = this.ms(T.from);
      if (this.state === 'wait' && v >= V + .5) this.set('armed');
      else if (this.state === 'armed' && v < V && p && p.spd >= V) { this.t0 = lerp(p.spd, v, V); this.dist = hav(p, f) * clamp((V - v) / ((p.spd - v) || 1), 0, 1); this.set('run'); }
      else if (this.state === 'run') { if (p) this.dist += hav(p, f); if (v < .5) { this.res = (f.t - this.t0) / 1000; this.done(); } else if (p && v > p.spd + .8) this.set('wait'); }
    } else {
      if (this.state === 'wait' && v < .4) this.set('ready');
      else if (this.state === 'ready' && v > .8 && p) { this.t0 = lerp(p.spd, v, .3); this.dist = 0; this.set('run'); }
      else if (this.state === 'run') {
        if (p) this.dist += hav(p, f);
        if (T.k === 'acc') { const V = this.ms(T.to); if (v >= V && p) { this.res = (lerp(p.spd, v, V) - this.t0) / 1000; this.done(); } }
        else if (this.dist >= 402.336 && p) { const d0 = this.dist - hav(p, f); this.res = (p.t + (f.t - p.t) * clamp((402.336 - d0) / ((this.dist - d0) || 1), 0, 1) - this.t0) / 1000; this.trap = v; this.done(); }
        if (this.state === 'run' && v < .3) this.set('ready');
      }
    }
    this.prev = { t: f.t, spd: v, lat: f.lat, lon: f.lon };
  },
  set(s) { this.state = s; this.ui(); },
  done() { const T = this.test(), r = { s: this.res, l: T.lbl, t: Date.now() };
    if (T.k === 'brk') r.m = this.dist; if (T.k === 'qm') r.v = this.trap;
    S.zeroResults.push(r); const mine = S.zeroResults.filter(x => x.l === T.lbl).sort((a, b) => T.k === 'brk' ? a.m - b.m : a.s - b.s).slice(0, 8);
    S.zeroResults = S.zeroResults.filter(x => x.l !== T.lbl).concat(mine); save();
    beep('ok'); say(T.k === 'brk' ? `${nf(this.dist, 1)} Meter` : `${nf(this.res, 1)} Sekunden`); this.set('done'); },
  big(r) { const T = this.test(); return T.k === 'brk' ? `${nf(r.m, 1)}<small> m</small>` : `${nf(r.s, 2)}<small> s</small>`; },
  ui() { if (!this.sh) return; const b = this.sh.body, st = $('#z-st', b), T = this.test();
    st.textContent = { wait: T.k === 'brk' ? `Beschleunige auf über ${T.from} ${UNITS[zUk()].lbl}` : 'Bitte anhalten', armed: 'Jetzt voll bremsen', ready: 'Bereit – fahr los', run: 'Messung läuft', done: 'Fertig', off: '' }[this.state];
    if (this.state === 'done') $('#z-t', b).innerHTML = this.big({ s: this.res, m: this.dist });
    if (this.state === 'ready' || this.state === 'wait' || this.state === 'armed') $('#z-t', b).innerHTML = T.k === 'brk' ? '0,0<small> m</small>' : '0,00<small> s</small>';
    $('#z-sub', b).textContent = this.state === 'done' ? (T.k === 'brk' ? `in ${nf(this.res, 2)} s` : T.k === 'qm' ? `Endtempo ${fSpdU(this.trap, zUk()).join(' ')}` : '') : '';
    $('#z-go', b).innerHTML = this.state === 'done' ? 'Neue Messung' : 'Schließen';
    const mine = S.zeroResults.filter(x => x.l === T.lbl);
    $('#z-list', b).innerHTML = mine.length ? mine.map((r, i) => `<div class="row"><span class="ic" style="color:var(--accent)">${i + 1}</span><span class="tx"><div class="t1">${r.m != null ? nf(r.m, 1) + ' m' : nf(r.s, 2) + ' s'}</div><div class="t2">${r.m != null ? nf(r.s, 2) + ' s · ' : r.v ? fSpdU(r.v, zUk()).join(' ') + ' · ' : ''}${fDate(r.t)}</div></span></div>`).join('') : '<div class="empty">Noch keine Messungen.</div>';
  },
};
function openZero() {
  const sh = openSheet('Sprint und Bremsweg', `${seg('zeroTarget', zTests().map((t, i) => [i, t.l]), S.zeroTarget)}
   <div class="zero-time" id="z-t">0,00<small> s</small></div><div class="zero-state" id="z-st"></div><div class="subval" id="z-sub"></div>
   <div class="btnrow"><button class="btn glass press gl" id="z-go">Schließen</button></div>
   <div class="sec"><span>Bestwerte</span></div><div class="list glass" id="z-list"></div>
   <p class="note">Nur auf abgesperrter Strecke messen. Start und Ziel erkennt Tempo automatisch und rechnet zwischen den GPS-Messungen nach. Zeiten weichen meist um 0,1 bis 0,3 Sekunden ab, Bremswege um wenige Meter.</p>`, { onClose: () => { Zero.state = 'off'; Zero.sh = null; cancelAnimationFrame(rf); } });
  Zero.sh = sh; Zero.prev = null; Zero.set(Zero.idle());
  $$('[data-seg] button', sh.body).forEach(b => b.onclick = () => { S.zeroTarget = +b.dataset.v; save(); $$('[data-seg] button', sh.body).forEach(x => x.classList.toggle('on', x === b)); Zero.set(Zero.idle()); });
  $('#z-go', sh.body).onclick = () => { if (Zero.state === 'done') Zero.set(Zero.idle()); else sh.close(); };
  let rf = 0; const loop = () => { if (Zero.state === 'run') $('#z-t', sh.body).innerHTML = Zero.test().k === 'brk' ? `${nf(Zero.dist, 1)}<small> m</small>` : `${nf(Math.max(0, Date.now() - Zero.t0) / 1000, 2)}<small> s</small>`; rf = requestAnimationFrame(loop); }; loop();
}

/* ---------- Parkplatz ---------- */
function openParking() {
  const sh = openSheet('Parkplatz', '', { onClose: () => cancelAnimationFrame(rf) }); let rf = 0;
  const render = () => {
    const P = S.parking;
    if (!P) { sh.body.innerHTML = `<div class="card glass empty">${ico('park')}<div>Kein Parkplatz gespeichert.</div></div><div class="btnrow"><button class="btn btn-acc press" id="p-set">${ico('park')}Hier merken</button></div><p class="note">Am Ende jeder Auto- oder Motorradfahrt merkt sich Tempo den Parkplatz automatisch.</p>`;
      $('#p-set', sh.body).onclick = () => { if (!live.fix) { toast('Noch keine Position'); return; } S.parking = { lat: live.fix.lat, lon: live.fix.lon, t: Date.now() }; save(); updateParkMarker(); render(); toast('Parkplatz gespeichert'); }; return; }
    sh.body.innerHTML = `<div class="dial" style="width:min(56vw,220px)"><svg viewBox="0 0 300 300"><circle cx="150" cy="150" r="146" style="fill:var(--meta)"/><circle cx="150" cy="150" r="146" fill="none" style="stroke:var(--glass-edge)"/><g id="p-arr"><path d="M150 40 L196 170 L150 146 L104 170Z" style="fill:var(--accent)"/></g></svg></div>
      <div class="bigval num" id="p-d">–</div><div class="subval" id="p-s">gespeichert ${fDate(P.t)}, ${fTime(P.t)}</div>
      <div class="btnrow"><a class="btn btn-acc press" style="text-decoration:none" href="https://maps.apple.com/?daddr=${P.lat},${P.lon}&dirflg=w">${ico('map')}Route in Karten</a></div>
      <div class="btnrow"><button class="btn glass press gl" id="p-map">Auf Karte zeigen</button><button class="btn glass press gl" id="p-set">Neu setzen</button></div>
      <div class="btnrow"><button class="btn glass press dng" id="p-del">${ico('trash')}Löschen</button></div>`;
    $('#p-map', sh.body).onclick = () => { sh.close(); showView('karte'); setFollow(false); setTimeout(() => map && map.setView([P.lat, P.lon], 17), 120); };
    $('#p-set', sh.body).onclick = () => { if (!live.fix) return; S.parking = { lat: live.fix.lat, lon: live.fix.lon, t: Date.now() }; save(); updateParkMarker(); render(); toast('Parkplatz aktualisiert'); };
    $('#p-del', sh.body).onclick = () => { S.parking = null; save(); updateParkMarker(); render(); };
  };
  render(); askMotion();
  const loop = () => { const P = S.parking, f = live.fix;
    if (P && f && $('#p-d', sh.body)) { const d = hav(f, P), b = bearing(f, P), h = devHeading ?? live.hdg ?? 0;
      $('#p-d', sh.body).textContent = fDistShort(d); $('#p-arr', sh.body).setAttribute('transform', `rotate(${(b - h).toFixed(1)} 150 150)`); }
    rf = requestAnimationFrame(loop); };
  loop();
}

/* ---------- Wetter ---------- */
let wxCache = null;
const WX = c => c === 0 ? ['Klar', 'wx-sun'] : c === 1 ? ['Überwiegend klar', 'wx-sun'] : c === 2 ? ['Teils bewölkt', 'wx-part'] : c === 3 ? ['Bedeckt', 'wx-cloud']
  : c <= 48 ? ['Nebel', 'wx-fog'] : c <= 57 ? ['Nieselregen', 'wx-rain'] : c <= 67 ? ['Regen', 'wx-rain'] : c <= 77 ? ['Schnee', 'wx-snow'] : c <= 82 ? ['Regenschauer', 'wx-rain'] : c <= 86 ? ['Schneeschauer', 'wx-snow'] : ['Gewitter', 'wx-storm'];
async function loadWeather(silent) {
  const f = live.fix; if (!f) { if (!silent) toast('Noch keine Position'); return null; }
  if (wxCache && Date.now() - wxCache._t < 15 * 60000 && hav(wxCache._p, f) < 10000) return wxCache;
  try { const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${f.lat.toFixed(3)}&longitude=${f.lon.toFixed(3)}&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,relative_humidity_2m,is_day&hourly=temperature_2m,weather_code,precipitation_probability&daily=temperature_2m_max,temperature_2m_min,sunrise,sunset&timezone=auto&forecast_days=2`);
    const j = await r.json(); if (!j.current) throw 0; j._t = Date.now(); j._p = { lat: f.lat, lon: f.lon }; wxCache = j; if (curView === 'mehr' && !sheets.length) renderMore(); return j; }
  catch (e) { if (!silent) toast('Wetter nicht erreichbar'); return null; }
}
async function openWeather() {
  const sh = openSheet('Wetter', `<div class="empty">Lade Wetter …</div>`);
  const j = await loadWeather(); if (!j) { sh.body.innerHTML = `<div class="empty">Wetter ist gerade nicht verfügbar.</div>`; return; }
  const c = j.current, [txt, icn] = WX(c.weather_code), d = j.daily, now = Date.now();
  const hrs = j.hourly.time.map((t, i) => ({ t: new Date(t).getTime(), tp: j.hourly.temperature_2m[i], c: j.hourly.weather_code[i], p: j.hourly.precipitation_probability[i] })).filter(h => h.t > now - 3600e3).slice(0, 12);
  sh.body.innerHTML = `<div class="card glass"><div class="wx-now">${ico(!c.is_day && c.weather_code <= 1 ? 'wx-moon' : icn)}<div><div class="big num">${nf(Math.round(c.temperature_2m))}°</div></div><div><div style="font-size:17px">${txt}</div><div class="note" style="margin:2px 0 0">Gefühlt ${nf(Math.round(c.apparent_temperature))}° · ${nf(Math.round(d.temperature_2m_min[0]))}° bis ${nf(Math.round(d.temperature_2m_max[0]))}°</div></div></div></div>
   <div class="fun" style="margin-top:12px">${ico('spark')}${esc(wxQuip(c, d))}</div>
   <div class="sec"><span>Nächste Stunden</span></div><div class="hours">${hrs.map(h => `<div class="hour glass"><div class="t">${new Date(h.t).getHours()} Uhr</div>${ico(WX(h.c)[1], 'width:22px;height:22px;margin-top:6px;color:var(--accent)')}<div class="tp num">${nf(Math.round(h.tp))}°</div><div class="pp">${h.p ? h.p + ' %' : ''}</div></div>`).join('')}</div>
   <div class="kv"><div class="st glass"><div class="l">Wind</div><div class="v num">${nf(Math.round(c.wind_speed_10m))}<small>km/h</small></div></div><div class="st glass"><div class="l">Luftfeuchte</div><div class="v num">${nf(c.relative_humidity_2m)}<small>%</small></div></div>
   <div class="st glass"><div class="l">Sonnenaufgang</div><div class="v num">${fTime(d.sunrise[0])}</div></div><div class="st glass"><div class="l">Sonnenuntergang</div><div class="v num">${fTime(d.sunset[0])}</div></div></div>
   <p class="note">Daten: Open-Meteo.</p>`;
}

/* ---------- HUD ---------- */
let hudT;
function enterHud() {
  unlockAudio(); const h = $('#hud'); h.classList.add('on'); h.classList.toggle('mirror', S.hudMirror); h.classList.toggle('night', isNight());
  showHudUi(); wake(true);
}
function showHudUi() { const h = $('#hud'); h.classList.add('ui'); clearTimeout(hudT); hudT = setTimeout(() => h.classList.remove('ui'), 3500); }
$('#hud').addEventListener('click', e => { if (!e.target.closest('button')) showHudUi(); });
$('#hud-mirror').onclick = () => { S.hudMirror = !S.hudMirror; save(); $('#hud').classList.toggle('mirror', S.hudMirror); showHudUi(); };
$('#hud-close').onclick = () => { $('#hud').classList.remove('on', 'ui'); wake(); };

/* ---------- Taschenmodus ---------- */
let pkT, holdT, holdRaf;
function enterPocket() {
  unlockAudio(); if (!trip) startTrip(); else if (trip.status === 'pause') resumeTrip();
  const p = $('#pocket'); p.classList.add('on'); showPkUi(); wake(true); say('Taschenmodus');
}
function showPkUi() { const p = $('#pocket'); p.classList.add('ui'); updatePk(); clearTimeout(pkT); pkT = setTimeout(() => p.classList.remove('ui'), 3500); }
function updatePk() { if (trip) $('#pk-sub').textContent = `${PROF(trip.profile).noun} läuft · ${fDist(trip.st.dist).join(' ')} · ${fDur(elapsed(trip) / 1000).join(' ')}`; }
$('#pocket').addEventListener('pointerdown', e => { if (!e.target.closest('#pk-ring')) showPkUi(); });
(() => { const ring = $('#pk-ring'), prog = $('#pk-prog');
  const stop = () => { clearTimeout(holdT); cancelAnimationFrame(holdRaf); prog.style.strokeDashoffset = 283; };
  ring.addEventListener('pointerdown', e => { e.preventDefault(); showPkUi(); const t0 = performance.now();
    const f = () => { const k = Math.min(1, (performance.now() - t0) / 1500); prog.style.strokeDashoffset = 283 * (1 - k); if (k < 1) holdRaf = requestAnimationFrame(f); }; f();
    holdT = setTimeout(() => { stop(); $('#pocket').classList.remove('on', 'ui'); wake(); }, 1500); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => ring.addEventListener(ev, stop)); })();

/* ---------- Bildschirm wach halten ---------- */
let wl = null;
async function wake(force) {
  const want = force || S.keepAwake === 'immer' || (S.keepAwake === 'fahrt' && trip) || $('#hud').classList.contains('on') || $('#pocket').classList.contains('on');
  if (!want) { release(); return; }
  if (wl || !('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
  try { wl = await navigator.wakeLock.request('screen'); wl.addEventListener('release', () => { wl = null; }); } catch (e) {}
}
function release() { if (S.keepAwake === 'immer') return; if (wl) { wl.release().catch(() => {}); wl = null; } }

/* ---------- Demofahrt ---------- */
const Demo = {
  on: false, tm: null, s: null,
  start() {
    this.on = true; const ski = S.profile === 'ski';
    this.s = { lat: ski ? 47.4243 : 48.2105, lon: ski ? 12.3567 : 16.3605, hdg: ski ? 200 : 75, v: 0, alt: ski ? 1950 : 182, k: 0, t: Date.now() };
    const rate = +params.get('fast') || 1;
    this.tm = setInterval(() => { for (let i = 0; i < rate; i++) this.step(); }, rate > 1 ? 200 : 1000);
    toast('Demofahrt läuft – Tempo zeigt simulierte Werte', 3500);
  },
  stop() { this.on = false; clearInterval(this.tm); Limits.cur = null; renderLimit(); live.v = 0; kick(); toast('Demo beendet'); },
  step() {
    const s = this.s, P = PROF(); s.k++; s.t += 1000; let vt;
    if (S.profile === 'ski') { const ph = s.k % 170; if (ph < 100) { vt = 13 + 8 * Math.sin(ph / 7) + (ph > 60 && ph < 75 ? 7 : 0); s.alt -= s.v * .26; } else { vt = 5; s.alt += 5 * .4; s.hdg = 20; } if (ph === 0) s.hdg = 200; }
    else if (S.profile === 'auto' || S.profile === 'moto') { const ph = s.k % 150; vt = ph < 8 ? 0 : ph < 55 ? 50 / 3.6 : ph < 100 ? 100 / 3.6 : 130 / 3.6; Limits.cur = ph < 55 ? 50 : ph < 100 ? 100 : 130; vt *= .93 + .1 * Math.sin(s.k / 9); if (ph === 97 || ph === 98) vt = 118 / 3.6; renderLimit(); }
    else vt = P.max / 3.6 * (.42 + .16 * Math.sin(s.k / 23));
    s.v += clamp(vt - s.v, -3.2, 2.6); s.v = Math.max(0, s.v);
    s.hdg = (s.hdg + Math.sin(s.k / 14) * 3.5 + 360) % 360;
    const d = s.v; s.lat += d * Math.cos(s.hdg * rad) / 111320; s.lon += d * Math.sin(s.hdg * rad) / (111320 * Math.cos(s.lat * rad));
    onPos({ timestamp: s.t, coords: { latitude: s.lat, longitude: s.lon, accuracy: 4 + Math.random() * 2, altitude: s.alt + (Math.random() - .5) * 2, altitudeAccuracy: 4, speed: s.v + (Math.random() - .5) * .2, heading: s.hdg } });
  },
};

/* ---------- Begrüßung ---------- */
function welcome() {
  const sh = openSheet('Willkommen bei Tempo', `<p class="note" style="margin:-4px 4px 14px;font-size:15px">Ein edler GPS-Tachometer für Auto, Motorrad, Rad, Ski, Laufen und Boot. Kostenlos, ohne Konto, alle Daten bleiben auf deinem iPhone.</p>
   ${isIOS && !standalone ? `<div class="card glass" style="margin-bottom:12px"><div style="font-weight:600;margin-bottom:4px">Zum Home-Bildschirm hinzufügen</div><div class="note" style="margin:0">In Safari unten auf Teilen tippen, dann „Zum Home-Bildschirm“. Tempo startet dann im Vollbild wie eine echte App.</div></div>` : ''}
   <div class="list glass">
    <div class="row"><span class="ic">${ico('locate')}</span><span class="tx"><div class="t1">Standort</div><div class="t2">Für Tempo, Strecke und Karte</div></span></div>
    <div class="row"><span class="ic">${ico('compass')}</span><span class="tx"><div class="t1">Bewegung und Ausrichtung</div><div class="t2">Kompass, G-Kräfte, Lichtreflex im Glas</div></span></div>
    <div class="row"><span class="ic">${ico('pocket')}</span><span class="tx"><div class="t1">Bildschirm bleibt an</div><div class="t2">Nur bei eingeschaltetem Display</div></span></div></div>
   <div class="btnrow"><button class="btn btn-acc press" id="w-go">Los geht’s</button></div>`);
  $('#w-go', sh.body).onclick = () => { unlockAudio(); askMotion(); startGPS(); S.welcomed = true; save(); sh.close(); wake(); };
}

/* ---------- Bildschirmhöhe reparieren (iOS schrumpft das Fenster nach Systemdialogen) ---------- */
const maxH = { p: 0, l: 0 }; let healTries = 0;
const orient = () => innerHeight >= innerWidth ? 'p' : 'l';
function noteSize() {
  const k = orient(), lim = k === 'p' ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
  if (innerHeight <= lim + 2 && innerHeight > maxH[k]) maxH[k] = innerHeight;
}
function healViewport() {
  const els = [$('#app'), $('.bg'), $('#tabbar')].filter(Boolean);
  els.forEach(e => { e.style.display = 'none'; }); void document.body.offsetHeight; els.forEach(e => { e.style.display = ''; });
  const m = $('meta[name=viewport]'); if (m) { const c = m.getAttribute('content'); m.setAttribute('content', c.replace('maximum-scale=1', 'maximum-scale=1.01')); requestAnimationFrame(() => m.setAttribute('content', c)); }
}
function checkHeal() {
  noteSize(); const k = orient();
  if (maxH[k] - innerHeight <= 4) { healTries = 0; return; }
  const ae = document.activeElement; if (ae && /^(INPUT|TEXTAREA)$/.test(ae.tagName)) return;
  if (healTries++ < 3) { healViewport(); setTimeout(checkHeal, 450); }
}
const healSoon = () => [900, 2500, 6000].forEach(d => setTimeout(checkHeal, d));
let healT; const sched = d => { clearTimeout(healT); healT = setTimeout(checkHeal, d); };
addEventListener('resize', () => sched(350)); addEventListener('orientationchange', () => sched(700));
addEventListener('pageshow', () => sched(250)); document.addEventListener('focusout', () => sched(250));
noteSize(); setTimeout(checkHeal, 1500);

/* ---------- Diagnose ---------- */
let permState = 'unbekannt';
function insets() {
  const d = document.createElement('div'); d.style.cssText = 'position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  document.body.append(d); const c = getComputedStyle(d); const r = [c.paddingTop, c.paddingRight, c.paddingBottom, c.paddingLeft].map(x => Math.round(parseFloat(x) || 0)); d.remove(); return r;
}
function diagRows() {
  const vv = window.visualViewport, ua = (navigator.userAgent.match(/OS (\d+[_\d]*)/) || [])[1], f = live.fix, ei = live.errInfo, ins = insets();
  return [
    ['Version', `${VERSION} · iOS ${ua ? ua.replace(/_/g, '.') : '?'}`],
    ['Modus', standalone ? 'Web-App vom Home-Bildschirm' : 'Safari-Tab'],
    ['Fenster', `${innerWidth} × ${innerHeight}`],
    ['Größtes Fenster bisher', `${Math.round(maxH.p)} hoch · ${Math.round(maxH.l)} quer`],
    ['Bildschirm', `${screen.width} × ${screen.height}`],
    ['Sichtbarer Bereich', vv ? `${Math.round(vv.width)} × ${Math.round(vv.height)}` : '–'],
    ['Sicherer Rand', `oben ${ins[0]} · unten ${ins[2]}`],
    ['Standort-Erlaubnis', permState],
    ['Letzter Fehler', ei ? `Code ${ei.code}${ei.msg ? ' – ' + ei.msg : ''} (vor ${Math.round((Date.now() - ei.at) / 1000)} s)` : 'keiner'],
    ['Positionen', `${live.count || 0} empfangen`],
    ['Letzte Position', f ? `vor ${Math.round((Date.now() - live.lastT) / 1000)} s · ±${Math.round(f.acc)} m · ${f.spd == null ? 'kein Tempo' : nf(f.spd * 3.6, 1) + ' km/h'}` : 'noch keine'],
    ['Sensoren', `${devHeading != null ? 'Kompass ok' : 'kein Kompass'} · ${motion ? 'Beschleunigung ok' : 'keine Beschleunigung'}`],
    ['Offline-Speicher', navigator.serviceWorker && navigator.serviceWorker.controller ? 'aktiv' : 'nicht aktiv'],
  ];
}
function openDiag() {
  let tm;
  const sh = openSheet('Diagnose', `<div class="list glass" id="dg-list"></div>
   <div class="btnrow"><button class="btn btn-acc press" id="dg-loc">Standort jetzt anfragen</button></div><div class="note" id="dg-res"></div>
   <div class="btnrow"><button class="btn glass press gl" id="dg-heal">Layout reparieren</button><button class="btn glass press gl" id="dg-copy">Kopieren</button></div>
   <p class="note">Wenn etwas nicht funktioniert, schick mir einen Screenshot dieser Seite.</p>`, { onClose: () => clearInterval(tm) });
  const render = () => { $('#dg-list', sh.body).innerHTML = diagRows().map(([k, v]) => `<div class="row"><span class="tx"><div class="t2" style="margin:0">${esc(k)}</div><div class="t1" style="white-space:normal;font-size:14.5px">${esc(v)}</div></span></div>`).join(''); };
  try { navigator.permissions.query({ name: 'geolocation' }).then(r => { permState = { granted: 'erlaubt', denied: 'abgelehnt', prompt: 'wird gefragt' }[r.state] || r.state; render(); }).catch(() => { permState = 'nicht abfragbar'; render(); }); } catch (e) { permState = 'nicht abfragbar'; }
  render(); tm = setInterval(render, 1000);
  const res = $('#dg-res', sh.body);
  $('#dg-loc', sh.body).onclick = () => {
    unlockAudio(); res.textContent = 'Warte auf Antwort von iOS …';
    try { navigator.geolocation.getCurrentPosition(p => { if (!Demo.on) onPos(p); res.textContent = `Position erhalten: ±${Math.round(p.coords.accuracy)} m`; }, e => { onGpsErr(e); res.textContent = `Fehler ${e.code}${e.message ? ': ' + e.message : ''}`; }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }); }
    catch (e) { res.textContent = 'Standort wird von diesem Browser nicht unterstützt'; }
  };
  $('#dg-heal', sh.body).onclick = () => { healViewport(); toast('Layout neu berechnet'); };
  $('#dg-copy', sh.body).onclick = async () => { try { await navigator.clipboard.writeText(diagRows().map(r => r.join(': ')).join('\n')); toast('Kopiert'); } catch (e) { toast('Kopieren nicht möglich'); } };
}

/* ---------- Automatisch starten und beenden ---------- */
const AUTO = { auto: [15, 5], moto: [15, 5], rad: [8, 5], lauf: [6, 5], ski: [10, 45], boot: [5, 10] };
let lastMove = Date.now(), manualStopT = 0, fastN = 0;
function autoRec(fresh) {
  if (Demo.on || !fresh) { fastN = 0; return; }
  if (!trip && S.autoStart) {
    fastN = live.v * 3.6 >= AUTO[S.profile][0] ? fastN + 1 : 0;
    if (fastN >= 5 && Date.now() - manualStopT > 120000) { fastN = 0; startTrip(); toast(`${PROF().noun} automatisch gestartet`); }
  }
  if (trip && trip.status === 'rec' && S.autoStop && live.v === 0 && Date.now() - trip.start > 120000 && Date.now() - lastMove > AUTO[trip.profile][1] * 60000) stopTrip();
}

/* ---------- Speicher schützen und Sicherung ---------- */
let persisted = null;
try { navigator.storage && navigator.storage.persist && navigator.storage.persisted().then(p => p ? (persisted = true) : navigator.storage.persist().then(r => { persisted = r; })).catch(() => {}); } catch (e) {}
function storeTxt() {
  const lb = S.lastBackup ? `Letzte Sicherung: ${fDate(S.lastBackup)}.` : 'Noch keine Sicherung gemacht.';
  return `${persisted ? 'iOS hat die Daten als dauerhaft markiert.' : 'Wenn du Websitedaten löschst oder die App entfernst, sind die Aufzeichnungen weg.'} ${lb}`;
}
setTimeout(async () => {
  const n = (await allTrips()).length, now = Date.now();
  if (n >= 5 && now - (S.lastBackup || 0) > 30 * 864e5 && now - (S.backupNag || 0) > 14 * 864e5) { S.backupNag = now; save(); toast('Tipp: Sichere deine Fahrten unter Mehr › Daten und Sicherung', 5000); }
}, 5000);

/* ---------- Kartenspeicher (offline) ---------- */
const MAPCACHE = 'tempo-map';
async function cfetch(url, netFirst) {
  let c = null; try { c = await caches.open(MAPCACHE); } catch (e) {}
  if (c && !netFirst) { const hit = await c.match(url); if (hit) return hit; }
  try { const r = await fetch(url); if (r.ok && c) c.put(url, r.clone()).catch(() => {}); if (r.ok || !c) return r; } catch (e) { if (!c) throw e; }
  const hit = c && await c.match(url); if (hit) return hit; throw new Error('offline');
}
async function loadStyle() {
  if (styleRaw) return styleRaw;
  const st = await (await cfetch(STYLE, true)).json();
  for (const [k, src] of Object.entries(st.sources || {})) if (src.url && /^https:\/\/tiles\.openfreemap\.org/.test(src.url)) {
    const tj = await (await cfetch(src.url, true)).json();
    st.sources[k] = { type: src.type, tiles: tj.tiles, minzoom: tj.minzoom || 0, maxzoom: tj.maxzoom || 14, bounds: tj.bounds, attribution: src.attribution || tj.attribution };
  }
  return styleRaw = st;
}
const hasProto = () => window.maplibregl && maplibregl.addProtocol;
const viaCache = st => hasProto() ? JSON.parse(JSON.stringify(st).replace(/https:\/\/tiles\.openfreemap\.org/g, 'tc://tiles.openfreemap.org')) : st;
if (hasProto()) maplibregl.addProtocol('tc', async params => {
  const r = await cfetch(params.url.replace(/^tc:\/\//, 'https://'));
  if (!r.ok) throw new Error(r.status);
  return { data: params.type === 'json' ? await r.json() : await r.arrayBuffer() };
});
let offInfo = 'Wird berechnet …';
async function offlineSize() {
  try { const c = await caches.open(MAPCACHE), n = (await c.keys()).length; const est = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : null;
    offInfo = n ? `${nf(n)} Kartenteile gespeichert${est && est.usage ? ` · App gesamt ${nf(est.usage / 1048576, 1)} MB` : ''}` : 'Keine Offline-Karten gespeichert'; } catch (e) { offInfo = 'Auf diesem Gerät nicht verfügbar'; }
  const el = $('#off-info'); if (el) el.textContent = offInfo;
}
offlineSize(); if (S.badges == null) setTimeout(checkBadges, 3000);
const lon2x = (lon, z) => Math.floor((lon + 180) / 360 * 2 ** z), lat2y = (lat, z) => { const r = lat * Math.PI / 180; return Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** z); };
let offBusy = false;
async function offlineArea(km) {
  if (offBusy) return;
  const c0 = map ? map.getCenter() : live.fix ? { lat: live.fix.lat, lng: live.fix.lon } : null;
  if (!c0) { toast('Noch keine Position. Öffne zuerst die Karte.'); return; }
  const out = t => { const el = $('#off-prog'); if (el) el.textContent = t; };
  offBusy = true; out('Bereite vor …');
  try {
    const st = await loadStyle(), urls = [];
    const dLat = km / 111, dLon = km / (111 * Math.cos(c0.lat * Math.PI / 180));
    for (const src of Object.values(st.sources)) { if (src.type !== 'vector' || !src.tiles) continue; const mz = Math.min(14, src.maxzoom || 14);
      for (let z = 5; z <= mz; z++) { const x0 = lon2x(c0.lng - dLon, z), x1 = lon2x(c0.lng + dLon, z), y0 = lat2y(c0.lat + dLat, z), y1 = lat2y(c0.lat - dLat, z);
        for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) urls.push(src.tiles[0].replace('{z}', z).replace('{x}', x).replace('{y}', y)); } }
    const fonts = new Set(); st.layers.forEach(l => { const f = l.layout && l.layout['text-font']; if (Array.isArray(f) && f.every(x => typeof x === 'string')) fonts.add(f.join(',')); });
    if (st.glyphs) fonts.forEach(f => ['0-255', '256-511', '8192-8447'].forEach(r => urls.push(st.glyphs.replace('{fontstack}', encodeURIComponent(f)).replace('{range}', r))));
    [].concat(st.sprite || []).map(x => typeof x === 'string' ? x : x.url).forEach(sp => ['.json', '.png', '@2x.json', '@2x.png'].forEach(e => urls.push(sp + e)));
    if (urls.length > 6000) { toast('Gebiet zu groß, wähle einen kleineren Umkreis'); return; }
    let done = 0, fail = 0, i = 0;
    const worker = async () => { while (i < urls.length) { const u = urls[i++]; try { const r = await cfetch(u); if (!r.ok) fail++; } catch (e) { fail++; } done++; if (done % 10 === 0) out(`${Math.round(done / urls.length * 100)} % · ${nf(done)} von ${nf(urls.length)}`); } };
    await Promise.all(Array.from({ length: 6 }, worker));
    out(fail > urls.length * .2 ? `Nur teilweise geladen (${nf(fail)} fehlgeschlagen). Internet prüfen.` : `Fertig · ${km} km Umkreis offline verfügbar`);
    beep('ok'); offlineSize();
  } catch (e) { out('Laden fehlgeschlagen. Internet prüfen.'); } finally { offBusy = false; }
}

/* ---------- Steigung ---------- */
const Grade = { h: [], d: 0, prev: null,
  onFix(f) {
    if (f.acc > 25 || live.alt == null) return;
    if (this.prev) { const dd = hav(this.prev, f); if (f.spd > PROF().minMove) this.d += dd; }
    this.prev = f; this.h.push({ d: this.d, a: live.alt, t: f.t }); while (this.h.length > 2 && this.d - this.h[1].d > 220) this.h.shift();
    if (f.spd < PROF().minMove) { if (live.grade != null && f.t - lastMove > 5000) live.grade = null; return; }
    let b = null; for (let i = this.h.length - 1; i >= 0; i--) if (this.d - this.h[i].d >= 40) { b = this.h[i]; break; }
    live.grade = b ? clamp(Math.round((live.alt - b.a) / (this.d - b.d) * 100), -45, 45) : null;
  } };
function gradeAt(pts, i) {
  const p = pts[i]; if (!p || p[3] == null) return null; let d = 0;
  for (let j = i - 1; j >= 0; j--) { d += hav({ lat: pts[j + 1][1], lon: pts[j + 1][2] }, { lat: pts[j][1], lon: pts[j][2] }); if (d >= 40) return pts[j][3] == null ? null : clamp(Math.round((p[3] - pts[j][3]) / d * 100), -45, 45); if (d > 300) break; }
  return null;
}

/* ---------- Heatmap, Höchstpunkt, Tiervergleich ---------- */
const HEAT = ['#5b8def', '#38b6c4', '#7cc66a', '#e8c547', '#f08a3c', '#e5484d'];
function heatLines(pts, vmax) {
  const out = []; if (pts.length < 2) return out; const top = Math.max(vmax, 1);
  let cur = null, seg = [];
  const flush = () => { if (seg.length > 1) out.push(L.polyline(seg, { color: HEAT[cur], weight: 5, opacity: .95, lineCap: 'round', lineJoin: 'round', interactive: false })); };
  pts.forEach((p, i) => { const k = Math.min(5, Math.floor(clamp(p[4] / top, 0, .999) * 6));
    if (k !== cur) { if (seg.length) { seg.push([p[1], p[2]]); flush(); } cur = k; seg = i ? [[pts[i - 1][1], pts[i - 1][2]]] : []; }
    seg.push([p[1], p[2]]); });
  flush(); return out;
}
function maxIdx(pts, vmax) { let bi = -1, bv = -1; pts.forEach((p, i) => { if (!p[6] && p[4] > bv) { bv = p[4]; bi = i; } }); const k = pts.findIndex(p => !p[6] && p[4] >= vmax * .97); return k >= 0 ? k : bi; }
const ANIMALS = [[0, 'so flott wie eine Weinbergschnecke'], [4, 'schneller als ein Spaziergänger'], [14, 'schneller als ein Huhn'], [20, 'schneller als ein Eichhörnchen'], [35, 'schneller als ein Elefant'], [44, 'schneller als Usain Bolt'],
  [48, 'schneller als eine Hauskatze'], [56, 'schneller als ein Grizzlybär'], [70, 'schneller als ein Rennpferd'], [80, 'schneller als ein Löwe'], [110, 'schneller als ein Gepard'], [160, 'schneller als ein Regionalzug'], [300, 'schneller als ein ICE']];
const animal = ms => { const k = ms * 3.6; let r = ANIMALS[0][1]; for (const [v, t] of ANIMALS) if (k >= v) r = t; return r; };

/* ---------- Statistik ---------- */
function statCard(list) {
  const rg = S.statRange || 'w', now = new Date(); let t0, bins, lbl, title, idx;
  if (rg === 'm') { t0 = new Date(now.getFullYear(), now.getMonth(), 1); const n = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(); bins = Array(n).fill(0); lbl = i => [0, 9, 19, 29].includes(i) ? i + 1 : ''; title = 'Dieser Monat'; idx = d => d.getDate() - 1; }
  else if (rg === 'j') { t0 = new Date(now.getFullYear(), 0, 1); bins = Array(12).fill(0); lbl = i => 'JFMAMJJASOND'[i]; title = 'Dieses Jahr'; idx = d => d.getMonth(); }
  else { t0 = startOfWeek(); bins = Array(7).fill(0); lbl = i => 'MDMDFSS'[i]; title = 'Diese Woche'; idx = d => (d.getDay() + 6) % 7; }
  let dist = 0, n = 0, time = 0, up = 0, mx = 0;
  for (const t of list) if (t.start >= t0.getTime()) { const d = new Date(t.start); dist += t.dist; n++; time += t.moving; up += t.up || 0; mx = Math.max(mx, t.max); bins[idx(d)] += t.dist; }
  const top = Math.max(...bins, 1), cur = idx(now);
  return `<div class="card glass week"><div class="wk-h"><div class="k">${title}</div><div class="seg mini">${[['w', 'Woche'], ['m', 'Monat'], ['j', 'Jahr']].map(([k, l]) => `<button data-rg="${k}" class="${k === rg ? 'on' : ''}">${l}</button>`).join('')}</div></div>
   <div class="big num">${vu(fDist(dist, 'kmh'))}</div>
   <div class="bars" style="grid-template-columns:repeat(${bins.length},1fr);gap:${bins.length > 12 ? 2 : bins.length > 7 ? 5 : 8}px">${bins.map((d, i) => `<div class="bar ${d ? 'has' : ''} ${i === cur ? 'today' : ''}"><i style="height:${Math.max(4, d / top * 52)}px"></i><span>${lbl(i)}</span></div>`).join('')}</div>
   <div class="note" style="margin:10px 0 0">${n} ${n === 1 ? 'Aufzeichnung' : 'Aufzeichnungen'} · ${fDurLong(time)} in Bewegung${up > 0 ? ` · ${nf(Math.round(up))} Hm` : ''}${mx ? ` · max ${fSpdU(mx, 'kmh').join(' ')}` : ''}</div></div>`;
}


/* ---------- Analyse einer Fahrt (Untermenü) und Rekorde ---------- */
const Analyse = {
  // Zeitreihe: Beschleunigung, Kurvenkraft, Gefälle aus gespeicherten Punkten
  series(pts) {
    const out = [];
    for (let i = 1; i < pts.length - 1; i++) {
      const a = pts[i - 1], b = pts[i], c = pts[i + 1], dt = (c[0] - a[0]) / 1000;
      if (dt < .8 || dt > 6 || (b[5] || 0) > 30) continue;
      const acc = (c[4] - a[4]) / dt; let g = null;
      if (b[4] > 3) { const b1 = bearing({ lat: a[1], lon: a[2] }, { lat: b[1], lon: b[2] }), b2 = bearing({ lat: b[1], lon: b[2] }, { lat: c[1], lon: c[2] });
        let dd = ((b2 - b1 + 540) % 360) - 180; g = Math.abs(dd * Math.PI / 180 / dt * b[4]) / 9.81; }
      out.push({ i, t: b[0], acc, g, v: b[4], lift: b[6] });
    }
    return out;
  },
  hist(pts, su) {
    const f = UNITS[su].f, vmaxU = Math.max(...pts.map(p => p[4])) * f, nice = [5, 10, 20, 25, 50, 100];
    const w = nice.find(n => vmaxU / n <= 7) || 100, n = Math.ceil((vmaxU + .001) / w) || 1, bins = Array(n).fill(0); let tot = 0;
    for (let i = 1; i < pts.length; i++) { const dt = Math.min(30, (pts[i][0] - pts[i - 1][0]) / 1000); if (pts[i][6] || dt <= 0) continue; bins[Math.min(n - 1, Math.floor(pts[i][4] * f / w))] += dt; tot += dt; }
    return { w, bins, tot, lbl: UNITS[su].lbl };
  },
  best(pts, target) {
    const cum = [0]; for (let i = 1; i < pts.length; i++) { const dt = (pts[i][0] - pts[i - 1][0]) / 1000, d = hav({ lat: pts[i - 1][1], lon: pts[i - 1][2] }, { lat: pts[i][1], lon: pts[i][2] }); cum.push(cum[i - 1] + (dt > 30 ? 0 : d)); }
    if (cum[cum.length - 1] < target) return null; let best = Infinity, j = 0;
    for (let i = 0; i < pts.length; i++) { while (j < pts.length - 1 && cum[j] - cum[i] < target) j++; if (cum[j] - cum[i] >= target) { const tt = pts[j][0] - pts[i][0]; if (tt < best) best = tt; } }
    return best === Infinity ? null : best / 1000;
  },
  slope(pts) {
    const r = { up: 0, flat: 0, down: 0 };
    for (let i = 1; i < pts.length; i++) { const dt = Math.min(30, (pts[i][0] - pts[i - 1][0]) / 1000), g = gradeAt(pts, i); if (g == null || pts[i][6] || pts[i][4] < .6) continue; r[g > 3 ? 'up' : g < -3 ? 'down' : 'flat'] += dt; }
    return r;
  },
  extremes(pts) {
    const ups = [], downs = [];
    for (let i = 0; i < pts.length; i++) { if (pts[i][6] || pts[i][4] < 1) continue; const g = gradeAt(pts, i); if (g == null || Math.abs(g) > 45) continue; (g > 0 ? ups : downs).push([Math.abs(g), i]); }
    const pick = a => { if (a.length < 4) return null; a.sort((x, y) => x[0] - y[0]); const k = a[Math.floor((a.length - 1) * .99)]; return { g: k[0], i: k[1] }; };
    return { up: pick(ups), down: pick(downs) };
  },
  steepest(pts) { let bi = -1, bg = 0; for (let i = 0; i < pts.length; i++) { if (pts[i][6] || pts[i][4] < 2.5) continue; const g = gradeAt(pts, i); if (g != null && g < bg && g > -90) { bg = g; bi = i; } } return bi < 0 ? null : { g: -bg, i: bi }; },
};
function analyseHtml(t, pts, tab) {
  const uk = S.units[t.profile] || 'kmh', su = uk === 'pace' ? 'kmh' : uk, P = PROF(t.profile), ski = t.profile === 'ski';
  const row = (l, v, sub) => `<div class="arow"><div><div class="al">${l}</div>${sub ? `<div class="as">${sub}</div>` : ''}</div><div class="av">${v}</div></div>`;
  const none = '<p class="note">Dafür gibt es in dieser Fahrt noch zu wenige Daten.</p>';
  const bars = (items, fmt) => { const m = Math.max(...items.map(x => x[1]), 1e-6); return `<div class="hbars">${items.map(([l, v, hi]) => `<div class="hb ${hi ? 'hi' : ''}"><span class="hl">${l}</span><i style="--w:${(v / m * 100).toFixed(1)}%"></i><b>${fmt(v)}</b></div>`).join('')}</div>`; };
  if (tab === 'tempo') {
    const h = Analyse.hist(pts, su), tot = h.tot || 1, pct = v => nf(v / tot * 100) + ' %';
    const mv = pts.filter(p => p[4] > P.minMove && !p[6]).map(p => p[4]), mean = mv.reduce((a, b) => a + b, 0) / (mv.length || 1);
    const sd = Math.sqrt(mv.reduce((a, b) => a + (b - mean) ** 2, 0) / (mv.length || 1)), steady = mv.length > 10 ? clamp(Math.round((1 - sd / (mean || 1)) * 100), 0, 100) : null;
    const stand = Math.max(0, t.dur - t.moving - (t.liftTime || 0) - (t.pauseT || 0));
    const seg = [['Bewegung', t.moving, 'var(--accent)'], ['Lift', t.liftTime || 0, 'var(--ink-3)'], ['Pause', t.pauseT || 0, 'var(--ink-2)'], ['Stand', stand, 'var(--track)']].filter(x => x[1] > 1), D = seg.reduce((a, x) => a + x[1], 0) || 1;
    return `<div class="sec"><span>Tempoverteilung</span></div><div class="glass acard">${h.tot ? bars(h.bins.map((v, i) => [`${i * h.w}–${(i + 1) * h.w}`, v, v === Math.max(...h.bins)]), v => `${fDur(v).join(' ')} · ${pct(v)}`) : none}<div class="as" style="margin-top:6px">Zeit je Tempobereich in ${h.lbl}</div></div>
     <div class="sec"><span>Zeitanteile</span></div><div class="glass acard"><div class="stack">${seg.map(([l, v, c]) => `<i style="flex:${v};background:${c}"></i>`).join('')}</div>
      <div class="legend">${seg.map(([l, v, c]) => `<span><i style="background:${c}"></i>${l} ${nf(v / D * 100)} %</span>`).join('')}</div></div>
     <div class="glass acard">${steady != null && !ski ? row('Gleichmäßigkeit', steady + ' %', 'Wie konstant das Tempo in Bewegung war') : ''}${t.maxAcc != null ? row('Messqualität beim Maximum', '±' + t.maxAcc + ' m', t.maxAcc <= 8 ? 'Gutes GPS-Signal' : t.maxAcc <= 15 ? 'Mittleres GPS-Signal' : 'Schwaches GPS-Signal, Wert mit Vorsicht') : ''}</div>`;
  }
  if (tab === 'stil') {
    const ser = Analyse.series(pts).filter(x => !x.lift); if (ser.length < 8) return none;
    const lim = P.accMax * 1.3, accs = ser.map(x => x.acc).filter(a => Math.abs(a) <= lim * 1.5), mx = Math.max(...accs), mn = Math.min(...accs);
    const thr = t.profile === 'rad' ? -2.5 : -3.5; let hard = 0, last = 0; ser.forEach(x => { if (x.acc < thr && x.t - last > 4000) { hard++; last = x.t; } });
    const gs = ser.map(x => x.g).filter(g => g != null && g < 1.6).sort((a, b) => a - b), gmax = gs.length ? gs[Math.floor(gs.length * .99)] : null;
    let slow = 0; for (let i = 1; i < pts.length; i++) { const v = pts[i][4]; if (v > .5 && v < 10 / 3.6) slow += Math.min(30, (pts[i][0] - pts[i - 1][0]) / 1000); }
    return `<div class="glass acard">${row('Stärkste Beschleunigung', nf(mx / 9.81, 2) + ' g', nf(mx, 1) + ' m/s²')}${row('Stärkstes Bremsen', nf(-mn / 9.81, 2) + ' g', nf(-mn, 1) + ' m/s²')}
      ${row('Harte Bremsungen', hard, `stärker als ${nf(-thr, 1)} m/s²`)}${gmax != null ? row('Kurvenkraft', nf(gmax, 2) + ' g', 'Querbeschleunigung in der stärksten Kurve') : ''}
      ${t.profile === 'auto' || t.profile === 'moto' ? row('Zähfließend', fDur(slow).join(' '), 'Zeit mit unter 10 km/h in Bewegung') : ''}</div>`;
  }
  if (tab === 'pisten') {
    const rl = t.runList || []; if (!rl.length) return none; const st = Analyse.steepest(pts);
    const fast = rl.reduce((a, b, i) => b.max > rl[a].max ? i : a, 0), longV = rl.reduce((a, b, i) => b.top - b.low > rl[a].top - rl[a].low ? i : a, 0);
    const cmp = bars(rl.map((r, i) => [i + 1, r.max, i === fast]), v => fSpdU(v, su).join(' ')), cmpV = bars(rl.map((r, i) => [i + 1, r.top - r.low, i === longV]), v => nf(v) + ' m');
    return `<div class="glass acard">${row('Schnellste Abfahrt', `Nr. ${fast + 1}`, fSpdU(rl[fast].max, su).join(' '))}${row('Längste Abfahrt', `Nr. ${longV + 1}`, nf(rl[longV].top - rl[longV].low) + ' Tiefenmeter')}
      ${st ? row('Steilste Stelle', nf(st.g) + ' %', 'Gefälle über etwa 40 m, ' + fTime(pts[st.i][0])) : ''}${t.runs ? row('Ø Abfahrt', nf(t.runVert / t.runs) + ' m', 'Tiefenmeter pro Abfahrt') : ''}</div>
     <div class="sec"><span>Höchsttempo je Abfahrt</span></div><div class="glass acard">${cmp}</div>
     <div class="sec"><span>Tiefenmeter je Abfahrt</span></div><div class="glass acard">${cmpV}</div>`;
  }
  if (tab === 'best') {
    const targets = t.profile === 'lauf' ? [1000, 5000, 10000] : [5000, 10000, 20000, 50000];
    const rows = targets.map(d => { const b = Analyse.best(pts, d); return b ? row(d / 1000 + ' km', fDur(b).join(' '), t.profile === 'lauf' ? fSpd(d / b, 'pace') + ' /km' : nf(d / b * 3.6, 1) + ' km/h') : ''; }).join('');
    return rows ? `<div class="glass acard">${rows}</div><p class="note">Schnellster zusammenhängender Abschnitt dieser Fahrt.</p>` : none;
  }
  if (tab === 'steigung') {
    const r = Analyse.slope(pts), tot = r.up + r.flat + r.down, ex = Analyse.extremes(pts); if (tot < 30 && !ex.up && !ex.down) return none;
    const xr = (l, e, sgn) => e ? row(l, nf(e.g, 1) + ' %', fTime(pts[e.i][0]) + ' · ' + nf(Math.round(pts[e.i][3])) + ' m Höhe') : '';
    const head = `<div class="glass acard">${xr('Größte Steigung', ex.up)}${xr('Größtes Gefälle', ex.down)}</div>`;
    if (tot < 30) return head;
    const seg = [['Bergauf', r.up, 'var(--accent)'], ['Flach', r.flat, 'var(--ink-3)'], ['Bergab', r.down, 'var(--ink-2)']];
    return head + `<div class="glass acard"><div class="stack">${seg.map(([l, v, c]) => `<i style="flex:${Math.max(v, .01)};background:${c}"></i>`).join('')}</div>
      <div class="legend">${seg.map(([l, v, c]) => `<span><i style="background:${c}"></i>${l} ${fDur(v).join(' ')} · ${nf(v / tot * 100)} %</span>`).join('')}</div></div><p class="note">Bergauf und bergab ab 3 % Gefälle. Die Werte sind über etwa 40 m geglättet.</p>`;
  }
  return none;
}
function openAnalyse(t, pts) {
  const tabs = { auto: [['tempo', 'Tempo'], ['stil', 'Fahrstil'], ['steigung', 'Steigung']], moto: [['tempo', 'Tempo'], ['stil', 'Fahrstil'], ['steigung', 'Steigung']], rad: [['tempo', 'Tempo'], ['stil', 'Fahrstil'], ['best', 'Bestzeiten'], ['steigung', 'Steigung']],
    lauf: [['tempo', 'Tempo'], ['best', 'Bestzeiten'], ['steigung', 'Steigung']], ski: [['tempo', 'Tempo'], ['pisten', 'Abfahrten'], ['stil', 'Fahrstil'], ['steigung', 'Steigung']], boot: [['tempo', 'Tempo'], ['stil', 'Fahrstil']] }[t.profile] || [['tempo', 'Tempo']];
  const sh = openSheet('Analyse', `<div class="note" style="margin:-8px 4px 12px">${t.name}</div>${seg('atab', tabs, tabs[0][0])}<div id="a-body"></div>`);
  const show = k => { const b = $('#a-body', sh.body); b.style.opacity = 0; setTimeout(() => { b.innerHTML = analyseHtml(t, pts, k); b.style.opacity = 1; }, 160); };
  $$('[data-seg=atab] button', sh.body).forEach(b => b.onclick = () => { $$('[data-seg=atab] button', sh.body).forEach(x => x.classList.toggle('on', x === b)); show(b.dataset.v); });
  $('#a-body', sh.body).innerHTML = analyseHtml(t, pts, tabs[0][0]);
}

/* ---------- Abzeichen ---------- */
const BADGES = [
  ['first', 'Erste Fahrt', 'Eine Aufzeichnung', 'play', l => l.length >= 1],
  ['v100', '100 km/h', 'Einmal 100 erreicht', 'tacho', l => l.some(t => t.max >= 100 / 3.6)],
  ['v200', '200 km/h', 'Einmal 200 erreicht', 'gauge2', l => l.some(t => t.max >= 200 / 3.6)],
  ['ski80', 'Pistenrakete', 'Ski über 80 km/h', 'ski', l => l.some(t => t.profile === 'ski' && t.max >= 80 / 3.6)],
  ['runs10', 'Liftkaiser', '10 Abfahrten an einem Tag', 'ski', l => l.some(t => (t.runs || 0) >= 10)],
  ['vert', 'Tiefenrausch', '1.000 Tiefenmeter Ski', 'ski', l => l.some(t => t.profile === 'ski' && t.down >= 1000)],
  ['d100', 'Langstrecke', '100 km am Stück', 'trips', l => l.some(t => t.dist >= 100000)],
  ['k1000', 'Vielfahrer', '1.000 km insgesamt', 'map', l => l.reduce((a, t) => a + t.dist, 0) >= 1e6],
  ['night', 'Nachteule', 'Start zwischen 22 und 4 Uhr', 'wx-moon', l => l.some(t => { const h = new Date(t.start).getHours(); return h >= 22 || h < 4; })],
  ['early', 'Frühaufsteher', 'Start zwischen 5 und 7 Uhr', 'wx-sun', l => l.some(t => { const h = new Date(t.start).getHours(); return h >= 5 && h < 7; })],
  ['climb', 'Bergziege', '500 Höhenmeter Rad oder Lauf', 'rad', l => l.some(t => (t.profile === 'rad' || t.profile === 'lauf') && t.up >= 500)],
  ['half', 'Halbmarathon', '21,1 km gelaufen', 'lauf', l => l.some(t => t.profile === 'lauf' && t.dist >= 21097)],
  ['sea', 'Seebär', '10 Seemeilen am Stück', 'boot', l => l.some(t => t.profile === 'boot' && t.dist >= 18520)],
  ['all', 'Allrounder', 'Drei verschiedene Profile', 'more', l => new Set(l.map(t => t.profile)).size >= 3],
  ['streak', 'Dranbleiber', '7 Tage in Folge', 'trophy', l => { const ds = [...new Set(l.map(t => new Date(t.start).setHours(0, 0, 0, 0)))].sort(); let r = 1, b = 1; for (let i = 1; i < ds.length; i++) { r = Math.round((ds[i] - ds[i - 1]) / 864e5) === 1 ? r + 1 : 1; b = Math.max(b, r); } return ds.length && b >= 7; }],
];
function badgeHtml(list) {
  const got = BADGES.filter(b => b[4](list)).length;
  return `<div class="sec"><span>Abzeichen</span><span>${got} von ${BADGES.length}</span></div><div class="swipe2 badges" data-cols="3.3">${BADGES.map(([id, n, d, i, f]) => { const ok = f(list);
    return `<div class="badge glass ${ok ? 'ok' : ''}">${ico(i)}<b>${n}</b><span>${d}</span></div>`; }).join('')}</div>`;
}
async function checkBadges() {
  const list = await allTrips(), first = S.badges == null, have = new Set(S.badges || []), now = BADGES.filter(b => b[4](list)).map(b => b[0]), fresh = now.filter(id => !have.has(id));
  S.badges = now; save();
  if (fresh.length && !first) { const b = BADGES.find(x => x[0] === fresh[0]); setTimeout(() => { toast(`Neues Abzeichen: ${b[1]}`, 3600); beep('ok'); }, 2900); }
}

/* ---------- Fahrtenvergleich ---------- */
async function pickCompare(t, pts) {
  const list = (await allTrips()).filter(x => x.id !== t.id).sort((a, b) => (b.profile === t.profile) - (a.profile === t.profile) || b.start - a.start);
  const sh = openSheet('Vergleichen mit', list.length ? `<div class="list glass">${list.slice(0, 40).map(x => `<button class="row" data-c="${x.id}"><span class="ic">${ico(PICON[x.profile] || 'auto')}</span><span class="tx"><div class="t1">${esc(x.name)}</div><div class="t2">${fDate(x.start)} · ${fDist(x.dist, 'kmh').join(' ')}</div></span><span class="rv">${ico('chev')}</span></button>`).join('')}</div>` : `<div class="empty">Noch keine andere Aufzeichnung.</div>`);
  $$('[data-c]', sh.body).forEach(b => b.onclick = async () => { sh.close(); const o = list.find(x => x.id === b.dataset.c); let op = []; try { op = ((await DB.get('tracks', o.id)) || {}).pts || []; } catch (e) {} openCompare(t, pts, o, op); });
}
function openCompare(a, pa, b, pb) {
  const uk = S.units[a.profile] === 'pace' ? 'kmh' : (S.units[a.profile] || 'kmh');
  const rows = [['Strecke', x => x.dist, x => fDist(x.dist, uk).join(' '), 1], ['In Bewegung', x => x.moving, x => fDurLong(x.moving), 0], ['Schnitt', x => x.avg, x => fSpdU(x.avg, uk).join(' '), 1], ['Maximum', x => x.max, x => fSpdU(x.max, uk).join(' '), 1], ['Höhenmeter', x => x.up || 0, x => fAlt(x.up || 0, uk).join(' '), 1]];
  if (a.profile === 'ski' || b.profile === 'ski') rows.push(['Abfahrten', x => x.runs || 0, x => nf(x.runs || 0), 1], ['Tiefenmeter', x => x.down || 0, x => fAlt(x.down || 0, uk).join(' '), 1]);
  const cell = (r, x, y) => { const v = r[1](x), w = r[1](y), win = r[3] ? v > w : v < w; return `<span class="${win && v !== w ? 'win' : ''}">${r[2](x)}</span>`; };
  const sh = openSheet('Vergleich', `<div class="dmap" id="cmap"></div>
   <div class="cmp glass"><div class="cmp-h"><span></span><span><i class="dot a"></i>${esc(a.name)}<small>${fDate(a.start)}</small></span><span><i class="dot b"></i>${esc(b.name)}<small>${fDate(b.start)}</small></span></div>
   ${rows.map(r => `<div class="cmp-r"><span>${r[0]}</span>${cell(r, a, b)}${cell(r, b, a)}</div>`).join('')}</div>
   <p class="note">Der jeweils bessere Wert ist hervorgehoben.</p>`, { onClose: () => cm && cm.remove() });
  let cm = null;
  setTimeout(() => { if (!window.L || !$('#cmap')) return; cm = L.map($('#cmap'), { zoomControl: false, attributionControl: true }); cm.attributionControl.setPrefix(false); baseLayer().addTo(cm);
    const la = L.polyline(pa.map(p => [p[1], p[2]]), { color: cssVar('--accent'), weight: 5, opacity: .95 }).addTo(cm), lb = L.polyline(pb.map(p => [p[1], p[2]]), { color: '#5b8def', weight: 4, opacity: .9, dashArray: '8 7' }).addTo(cm);
    const bd = L.latLngBounds([]); if (pa.length) bd.extend(la.getBounds()); if (pb.length) bd.extend(lb.getBounds()); if (bd.isValid()) cm.fitBounds(bd, { padding: [24, 24] }); else cm.setView(a.a, 12); }, 80);
}

/* ---------- Als Bild teilen ---------- */
/* Schlichte Karte ohne Schrift für das Teilen-Bild */
function plainStyle(st) {
  const o = { ...st, layers: st.layers.filter(l => ['background', 'fill', 'line'].includes(l.type) && !/building|bridge|tunnel|boundary|aeroway|ferry|rail|transit|path|track|pier/i.test(l.id)) };
  delete o.glyphs; return o;
}
async function snapMap(pts, w, h) {
  if (!window.maplibregl) return null; let div, m;
  try {
    const st = plainStyle(noNumbers(await loadStyle())), sty = viaCache(lightTheme() ? st : darkStyle(st));
    div = document.createElement('div'); div.style.cssText = `position:fixed;left:-${w + 50}px;top:0;width:${w}px;height:${h}px;pointer-events:none`; document.body.append(div);
    const bd = new maplibregl.LngLatBounds(); pts.forEach(p => bd.extend([p[2], p[1]]));
    m = new maplibregl.Map({ container: div, style: sty, bounds: bd, fitBoundsOptions: { padding: 40, maxZoom: 16 }, interactive: false, attributionControl: false, preserveDrawingBuffer: true, pixelRatio: 2, fadeDuration: 0 });
    const ok = await new Promise(r => { const tm = setTimeout(() => r(false), 9000); m.once('idle', () => { clearTimeout(tm); r(true); }); m.once('error', () => {}); });
    if (!ok && !m.loaded()) throw new Error('timeout');
    const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; c.getContext('2d').drawImage(m.getCanvas(), 0, 0, c.width, c.height);
    const proj = p => { const q = m.project([p[2], p[1]]); return [q.x, q.y]; }, cache = pts.map(proj);
    const idx = new Map(pts.map((p, i) => [p, i]));
    return { canvas: c, project: p => cache[idx.get(p)] || proj(p) };
  } catch (e) { return null; } finally { setTimeout(() => { try { m && m.remove(); } catch (e) {} div && div.remove(); }, 0); }
}
async function shareImage(t, pts) {
  toast('Bild wird erstellt …', 9000);
  const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const bg = cssVar('--ti-c') || '#1b1a18', ink = cssVar('--ink') || '#eee', ink2 = cssVar('--ink-2') || '#aaa', acc = cssVar('--accent') || '#d9b26a', light = lightTheme();
  const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, bg); g.addColorStop(1, light ? '#cfcac0' : '#0b0b0a'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  const F = (w, s) => `${w} ${s}px -apple-system, "SF Pro Display", "Helvetica Neue", Arial, sans-serif`;
  x.fillStyle = acc; x.font = F(600, 30); x.fillText(`TEMPO · ${PROF(t.profile).name.toUpperCase()}`, 80, 110);
  x.fillStyle = ink; x.font = F(600, 58); let nm = t.name; while (x.measureText(nm).width > W - 160 && nm.length > 4) nm = nm.slice(0, -2); if (nm !== t.name) nm += '…'; x.fillText(nm, 80, 180);
  x.fillStyle = ink2; x.font = F(400, 32); x.fillText(`${new Date(t.start).toLocaleDateString('de-AT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · ${fTime(t.start)}`, 80, 228);
  // Strecke auf schlichter Umgebungskarte
  const bx = 80, by = 290, bw = W - 160, bh = 560;
  x.save(); x.beginPath(); x.roundRect(bx, by, bw, bh, 40); x.clip();
  x.fillStyle = light ? 'rgba(255,255,255,.45)' : 'rgba(255,255,255,.04)'; x.fillRect(bx, by, bw, bh);
  let P = null;
  if (pts.length > 1) {
    const mp = await snapMap(pts, bw / 2, bh / 2);
    if (mp) { x.globalAlpha = .9; x.drawImage(mp.canvas, bx, by, bw, bh); x.globalAlpha = 1; P = p => { const q = mp.project(p); return [bx + q[0] * 2, by + q[1] * 2]; };
      const vg = x.createRadialGradient(bx + bw / 2, by + bh / 2, bh * .35, bx + bw / 2, by + bh / 2, bw * .7); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, light ? 'rgba(0,0,0,.08)' : 'rgba(0,0,0,.35)'); x.fillStyle = vg; x.fillRect(bx, by, bw, bh);
      x.fillStyle = ink2; x.globalAlpha = .7; x.font = F(400, 18); x.textAlign = 'right'; x.fillText('© OpenStreetMap', bx + bw - 22, by + bh - 18); x.textAlign = 'left'; x.globalAlpha = 1; }
    if (!P) { const la = pts.map(p => p[1]), lo = pts.map(p => p[2]), k = Math.cos(la[0] * Math.PI / 180);
      const minX = Math.min(...lo) * k, maxX = Math.max(...lo) * k, minY = Math.min(...la), maxY = Math.max(...la), sc = Math.min((bw - 120) / (maxX - minX || 1e-9), (bh - 120) / (maxY - minY || 1e-9));
      const ox = bx + bw / 2 - (minX + maxX) / 2 * sc, oy = by + bh / 2 + (minY + maxY) / 2 * sc; P = p => [ox + p[2] * k * sc, oy - p[1] * sc]; }
    const top = Math.max(t.max, 1); x.lineCap = 'round'; x.lineJoin = 'round';
    x.strokeStyle = light ? 'rgba(255,255,255,.9)' : 'rgba(0,0,0,.55)'; x.lineWidth = 15; x.beginPath(); pts.forEach((p, i) => { const [u, v] = P(p); i ? x.lineTo(u, v) : x.moveTo(u, v); }); x.stroke();
    x.lineWidth = 9;
    for (let i = 1; i < pts.length; i++) { const [a0, a1] = P(pts[i - 1]), [b0, b1] = P(pts[i]); x.strokeStyle = HEAT[Math.min(5, Math.floor(clamp(pts[i][4] / top, 0, .999) * 6))]; x.beginPath(); x.moveTo(a0, a1); x.lineTo(b0, b1); x.stroke(); }
    const [s0, s1] = P(pts[0]), [e0, e1] = P(pts[pts.length - 1]);
    x.fillStyle = '#fff'; x.beginPath(); x.arc(s0, s1, 13, 0, 7); x.fill(); x.fillStyle = acc; x.beginPath(); x.arc(e0, e1, 15, 0, 7); x.fill();
    x.strokeStyle = '#fff'; x.lineWidth = 4; x.stroke();
  }
  x.restore();
  // Werte
  const uk = S.units[t.profile] || 'kmh', su = uk === 'pace' ? 'kmh' : uk, ski = t.profile === 'ski';
  const vals = [[ski ? 'Skistrecke' : 'Strecke', fDist(t.dist, uk)], ['Maximum', fSpdU(t.max, su)], ski ? ['Abfahrten', [nf(t.runs || 0), '']] : ['Schnitt', uk === 'pace' ? [fSpd(t.avg, 'pace'), '/km'] : fSpdU(t.avg, su)],
    ['In Bewegung', fDur(t.moving)], [ski ? 'Tiefenmeter' : 'Höhenmeter', fAlt(ski ? t.down : t.up, uk)], ski ? ['Lifte', [nf(t.lifts || 0), '']] : ['Gesamtzeit', fDur(t.dur)]];
  vals.forEach(([l, [v, u]], i) => { const cx = 80 + (i % 3) * 320, cy = 940 + Math.floor(i / 3) * 150;
    x.fillStyle = ink2; x.font = F(400, 28); x.fillText(l, cx, cy); x.fillStyle = ink; x.font = F(300, 64); x.fillText(v, cx, cy + 70); const w = x.measureText(v).width; x.fillStyle = ink2; x.font = F(400, 28); x.fillText(u, cx + w + 10, cy + 70); });
  x.fillStyle = acc; x.font = F(500, 30); x.fillText(`Höchsttempo: ${animal(t.max)}`, 80, H - 70);
  const blob = await new Promise(r => c.toBlob(r, 'image/png'));
  toast('Bild fertig', 1200);
  await shareFile(`${t.name.replace(/[^\p{L}\p{N} _.-]+/gu, '').trim() || 'Fahrt'}.png`, blob, 'image/png');
}

/* ---------- Rundenzeiten ---------- */
const Laps = { gate: null, t0: 0, away: false, prev: null, list: [], best: null, sh: null, cand: null,
  onFix(f) {
    if (!this.gate) return; const g = this.gate, p = this.prev; this.prev = f;
    const d = hav(f, g), R = clamp(f.acc + (f.spd || 0) * .6, 20, 45);
    if (!this.t0) { if (d > 25 && (f.spd || 0) > .8) { this.t0 = p ? p.t : f.t; this.ui(); } return; }
    if (d > 70) this.away = true;
    if (!this.away || !p) return;
    // nächster Punkt der Strecke zwischen zwei Messungen zum Start/Ziel
    const k = Math.cos(g.lat * Math.PI / 180) * 111320, ax = (p.lon - g.lon) * k, ay = (p.lat - g.lat) * 110540, bx = (f.lon - g.lon) * k, by = (f.lat - g.lat) * 110540;
    const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy, u = L2 ? clamp(-(ax * dx + ay * dy) / L2, 0, 1) : 0, md = Math.hypot(ax + u * dx, ay + u * dy);
    if (md < R && u < 1) this.lap(p.t + u * (f.t - p.t));
  },
  lap(te) {
    const s = (te - this.t0) / 1000; this.t0 = te; this.away = false; if (s < 5) return;
    const nb = !this.best || s < this.best; if (nb) this.best = s; this.list.unshift(s);
    beep('ok'); say(`Runde ${this.list.length}. ${fLap(s, true)}${nb && this.list.length > 1 ? '. Bestzeit' : ''}`); this.ui();
  },
  set() { if (!live.fix) { toast('Noch keine Position'); return; } this.gate = { lat: live.fix.lat, lon: live.fix.lon }; this.t0 = 0; this.away = false; this.list = []; this.best = null; this.prev = null; unlockAudio(); this.ui(); toast('Start und Ziel gesetzt'); },
  clear() { this.gate = null; this.t0 = 0; this.list = []; this.best = null; this.ui(); },
  ui() {
    if (!this.sh) return; const b = this.sh.body;
    $('#l-st', b).textContent = !this.gate ? 'Stell dich an die Start- und Ziellinie' : !this.t0 ? 'Bereit – losfahren' : `Runde ${this.list.length + 1}`;
    $('#l-sub', b).textContent = this.list.length ? `Letzte ${fLap(this.list[0])} · Beste ${fLap(this.best)}` : '';
    $('#l-set', b).textContent = this.gate ? 'Neu setzen' : 'Start und Ziel hier';
    $('#l-clr', b).style.display = this.gate ? '' : 'none';
    $('#l-list', b).innerHTML = this.list.length ? this.list.map((s, i) => `<div class="row"><span class="ic" style="color:var(--accent)">${this.list.length - i}</span><span class="tx"><div class="t1">${fLap(s)}</div></span><span class="rv" style="color:${s === this.best ? 'var(--accent)' : 'var(--ink-2)'}">${s === this.best ? 'Beste' : '+' + nf(s - this.best, 2) + ' s'}</span></div>`).join('') : '<div class="empty">Noch keine Runden.</div>';
  } };
const fLap = (s, speak) => { const m = Math.floor(s / 60), r = s - m * 60; return speak ? `${m ? m + ' Minuten ' : ''}${nf(r, 1)} Sekunden` : m ? `${m}:${nf(r, 2).padStart(5, '0')}` : `${nf(r, 2)} s`; };
function openLaps() {
  const sh = openSheet('Rundenzeiten', `<div class="zero-time" id="l-t">0,00<small> s</small></div><div class="zero-state" id="l-st"></div><div class="subval" id="l-sub"></div>
   <div class="btnrow"><button class="btn btn-acc press" id="l-set"></button><button class="btn glass press gl" id="l-clr">Beenden</button></div>
   <div class="sec"><span>Runden</span></div><div class="list glass" id="l-list"></div>
   <p class="note">Für Kartbahn, Rennstrecke, Laufbahn oder Radrunde. Tempo erkennt jede Durchfahrt von Start und Ziel automatisch und sagt die Zeit an. Die Messung läuft weiter, wenn du dieses Fenster schließt.</p>`,
    { onClose: () => { Laps.sh = null; cancelAnimationFrame(rf); if (curView === 'mehr') renderMore(); } });
  Laps.sh = sh; Laps.ui(); askMotion();
  $('#l-set', sh.body).onclick = () => Laps.set(); $('#l-clr', sh.body).onclick = () => Laps.clear();
  let rf = 0; const loop = () => { $('#l-t', sh.body).innerHTML = Laps.t0 ? `${fLap((Date.now() - Laps.t0) / 1000).replace(' s', '')}<small>${Date.now() - Laps.t0 < 60000 ? ' s' : ''}</small>` : '0,00<small> s</small>'; rf = requestAnimationFrame(loop); }; loop();
}

/* ---------- Motorsound ---------- */
const Engine = { on: false, nodes: null, iv: 0,
  toggle() { this.on ? this.stop() : this.start(); },
  start() {
    unlockAudio(); if (!ac) { toast('Ton nicht verfügbar'); return; } ac.resume();
    const o1 = ac.createOscillator(), o2 = ac.createOscillator(), g2 = ac.createGain(), f = ac.createBiquadFilter(), g = ac.createGain();
    o1.type = 'sawtooth'; o2.type = 'square'; o2.detune.value = -1200; g2.gain.value = .35; f.type = 'lowpass'; f.Q.value = 6; g.gain.value = 0;
    o1.connect(f); o2.connect(g2).connect(f); f.connect(g).connect(ac.destination); o1.start(); o2.start();
    this.nodes = { o1, o2, f, g }; this.on = true; this.iv = setInterval(() => this.upd(), 80); toast('Motorsound an · Stummschalter beachten');
  },
  upd() {
    if (!this.nodes) return; const kmh = disp * 3.6, G = [0, 18, 38, 62, 92, 128, 1e9];
    let gi = 0; while (kmh >= G[gi + 1]) gi++; const lo = G[gi], hi = gi === 5 ? lo + 120 : G[gi + 1], r = clamp((kmh - lo) / (hi - lo), 0, 1);
    const rpm = kmh < 2 ? 850 : 1500 + r * 4200, fq = rpm / 60 * 2, t = ac.currentTime, n = this.nodes;
    n.o1.frequency.setTargetAtTime(fq, t, .06); n.o2.frequency.setTargetAtTime(fq, t, .06); n.f.frequency.setTargetAtTime(300 + rpm / 5, t, .08);
    n.g.gain.setTargetAtTime(document.hidden ? 0 : kmh < 2 ? .05 : .09, t, .1);
  },
  stop() { clearInterval(this.iv); if (this.nodes) { const n = this.nodes; n.g.gain.setTargetAtTime(0, ac.currentTime, .05); setTimeout(() => { try { n.o1.stop(); n.o2.stop(); } catch (e) {} }, 300); } this.nodes = null; this.on = false; },
};

/* ---------- Wetter-Kommentar ---------- */
function wxQuip(c, d) {
  const code = c.weather_code, tp = c.temperature_2m, w = c.wind_speed_10m, p = S.profile;
  if (code >= 95) return 'Gewitter in der Nähe. Heute lieber drinnen bleiben.';
  if (code >= 71 && code <= 86) return p === 'ski' ? 'Es schneit. Morgen gibt’s Pulver.' : 'Schnee. Fahr vorsichtig, Bremswege werden lang.';
  if (code >= 51 && code <= 82) return p === 'rad' || p === 'lauf' ? 'Regen. Heute wirst du nass, aber du bist ja nicht aus Zucker.' : 'Nasse Straßen. Etwas mehr Abstand halten.';
  if (code === 45 || code === 48) return 'Nebel. Licht an und langsam.';
  if (tp <= 0) return p === 'ski' ? 'Kalt und knackig, perfekte Piste.' : 'Unter null Grad. Achtung, Glätte.';
  if (w >= 40) return p === 'boot' ? 'Viel Wind. Für Segler ein Fest, für alle anderen Reffzeit.' : 'Kräftiger Wind. Seitenböen einplanen.';
  if (tp >= 30) return 'Richtig heiß. Viel trinken.';
  if (code <= 1 && c.is_day) return p === 'ski' ? 'Kaiserwetter. Sonnencreme nicht vergessen.' : p === 'moto' ? 'Bestes Motorradwetter.' : 'Klarer Himmel, gute Fahrt.';
  return 'Ganz normales Wetter. Gute Fahrt.';
}

/* ---------- Ereignisse ---------- */
$$('.tab').forEach(t => t.onclick = () => showView(t.dataset.v));
$('#btn-profile').onclick = openProfiles;
$('#g-unit').onclick = cycleUnit;
$('#btn-hud').onclick = enterHud;
$('#btn-pocket').onclick = enterPocket;
$('#map-follow').onclick = () => setFollow(true);
$('#map-park').onclick = openParking;
$('#map-rec').onclick = () => showView('tacho');
(() => { const g = $('#gauge'); let x0 = null, y0 = null;
  g.addEventListener('pointerdown', e => { x0 = e.clientX; y0 = e.clientY; });
  g.addEventListener('pointerup', e => { if (x0 == null) return; const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) { S.style = S.style === 'digital' ? 'zeiger' : 'digital'; save(); buildGauge(); renderSpeed(disp, true); } }); })();
document.addEventListener('pointerdown', () => { lastTouch = Date.now(); setCalm(false); unlockAudio(); if (!wl) wake(); }, true);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { wake(); applyTheme(); if (S.welcomed && !Demo.on && (live.err === 1 || !live.fix)) restartGPS(); } else persistTrip(); });
$('#gps-pill').onclick = () => { if (live.err === 1 || !live.fix) openLocHelp(); else toast(`GPS-Genauigkeit ±${Math.round(live.acc)} m`); };
addEventListener('pagehide', persistTrip);

/* ---------- Takt (1 s) ---------- */
let tickN = 0;
setInterval(() => {
  tickN++;
  if (live.lastT) { const age = Date.now() - live.lastT;
    if (age > 8000) setGps(live.err === 1 ? 'bad' : 'weak', 'Kein Signal');
    if (age > 20000 && live.v) { live.v = 0; kick(); } }
  const fresh = Demo.on || (live.lastT && Date.now() - live.lastT < 4000);
  document.body.classList.toggle('stale', !fresh || (!Demo.on && live.acc > 30));
  autoRec(fresh);
  renderTiles();
  if (trip && tickN % 15 === 0) persistTrip();
  if ($('#pocket').classList.contains('on')) updatePk();
  if (curView === 'tacho' && live.v * 3.6 > 12 && Date.now() - lastTouch > 6000 && !sheets.length) setCalm(true);
  else if (live.v * 3.6 < 4) setCalm(false);
  if (tickN % 60 === 0) applyTheme();
}, 1000);

/* ---------- Start ---------- */
try { const c = JSON.parse(localStorage.getItem('tempo.cur') || 'null'); if (c && c.pts) { trip = c; if (trip.status === 'rec') { trip.status = 'pause'; trip.pauseAt = trip.savedAt || Date.now(); } trip.st.prev = null; setTimeout(() => toast('Letzte Aufzeichnung wiederhergestellt – pausiert'), 800); } } catch (e) {}
try { darkQ.addEventListener('change', () => applyAll()); } catch (e) {}
applyTheme(); renderProfileBtn(); renderUnit(); buildGauge(true); renderCtrl(); renderTiles(); renderLimit(); updateMeta();
setGps('none', 'Suche GPS');
if (params.get('demo')) { if (PROFILES[params.get('demo')]) { S.profile = params.get('demo'); applyProfile(); } S.welcomed = true; Demo.start(); }
else if (!S.welcomed) setTimeout(welcome, 400); else { startGPS(); attachSensors(); }
if (params.get('view')) showView(params.get('view'));
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
window.__tempo = { Roads, peakOf, replaySummary, Limits, recordFix, pauseStep, openDiag, healViewport, maxH, Lifts, newStats, S, live, get trip() { return trip; }, startTrip, stopTrip, showView, openTrip, allTrips, openSettings, Demo, enterHud, enterPocket, openProfiles, openRecords, openCompass, openG, openZero, openParking, openWeather };
})();
