// app.js — Arranque, estado, rutas y eventos.
import { loadCfg, saveCfg, cachedEnvelope, forgetAll, fetchEnvelope, decryptEnvelope, normalizeGistId, UserError } from './data.js';
import { createQuotes } from './quotes.js';
import { compute, alertsOf } from './model.js';
import * as V from './views.js';
import * as Bio from './bio.js';
import { ago, time, dateTime, setPriv } from './format.js';

const APP_VERSION = '1.9.0';
const UI_KEY = 'cm_ui_v1';
const QUOTE_EVERY = 5 * 60 * 1000, GIST_RECHECK = 30 * 60 * 1000;
const $ = (s) => document.querySelector(s);

const S = {
  cfg: loadCfg(),
  pass: null,          // contraseña en memoria (si no se recuerda o va con huella)
  env: null, envFrom: null, envAt: null, gistErr: null,
  pkg: null, M: null, alerts: null,
  hist: {},            // histórico de un año por posición (solo en memoria)
  phase: 'boot',       // boot | setup | locked | loading | ready | error
  msg: null,
  ui: Object.assign({ sort: 'val', dir: 'desc', filter: 'all', range: '1y', brange: '1y', dist: 'ty', q: '' },
    (() => { try { return JSON.parse(localStorage.getItem(UI_KEY) || '{}'); } catch (e) { return {}; } })(), { open: new Set() }),
};
const saveUi = () => { try { const u = S.ui; localStorage.setItem(UI_KEY, JSON.stringify({ sort: u.sort, dir: u.dir, filter: u.filter, priv: !!u.priv, range: u.range, brange: u.brange, dist: u.dist, theme: u.theme, st: u.st })); } catch (e) {} };
if (S.cfg.privStart) S.ui.priv = true;
setPriv(S.ui.priv);

// v1.8: tema oscuro, claro o el del móvil. Las pantallas usan siempre las variables de color del CSS.
const mqLight = window.matchMedia ? matchMedia('(prefers-color-scheme: light)') : null;
function applyTheme() {
  const light = S.ui.theme === 'light' || (S.ui.theme === 'sys' && mqLight && mqLight.matches);
  document.documentElement.dataset.theme = light ? 'light' : 'dark';
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = light ? '#f3f4f7' : '#0e1116';
}
applyTheme();
if (mqLight && mqLight.addEventListener) mqLight.addEventListener('change', applyTheme);

const quotes = createQuotes({ getCfg: () => S.cfg, onChange: () => schedule() });

// ---------- render ----------
let raf = 0;
function schedule() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; render(false); }); }

function route() {
  const h = location.hash.replace(/^#\/?/, '');
  const [name, arg] = h.split('/');
  return { name: name || 'resumen', arg: arg ? decodeURIComponent(arg) : null };
}
let lastKey = '';

function render(force) {
  const r = route();
  const key = S.phase + ':' + r.name + ':' + (r.arg || '');
  const formy = S.phase === 'setup' || S.phase === 'locked' || r.name === 'ajustes';
  // Las pantallas con formularios no se repintan por las cotizaciones: se perdería lo escrito.
  if (!force && formy && key === lastKey) { header(); return; }
  const changedView = key !== lastKey;
  lastKey = key;

  if (changedView && r.name === 'pos') S.ui.ft = 'res';   // cada ficha empieza por su resumen
  if (S.pkg) { S.M = compute(S.pkg, quotes); S.alerts = alertsOf(S.pkg, S.M, quotes); }
  header();
  tabs(r.name);
  const v = $('#view');
  // Posiciones: con el buscador abierto, solo se repinta la lista (no se pierde el foco al escribir).
  if (!force && !changedView && S.phase === 'ready' && r.name === 'posiciones' && v.querySelector('#plist')) {
    v.querySelector('#plist').innerHTML = V.positionsList(S);
    return;
  }
  if (r.name === 'pos' && S.phase === 'ready') ensureHist(r.arg);
  let html;
  if (r.name === 'ajustes' && S.phase !== 'boot') html = V.settings(S.cfg, statusInfo(), Bio.supported(), S.ui.theme);
  else if (S.phase === 'setup') html = V.setup(S.cfg, S.msg);
  else if (S.phase === 'locked') html = V.locked(S.cfg, S.msg, !navigator.onLine && !!cachedEnvelope());
  else if (S.phase === 'loading' || S.phase === 'boot') html = V.loading(S.msg);
  else if (S.phase === 'error') html = V.errorView(S.msg);
  else if (r.name === 'posiciones') html = V.positions(S);
  else if (r.name === 'pos') html = V.detail(S, r.arg);
  else if (r.name === 'ideas') html = V.ideas(S);
  else if (r.name === 'avisos') html = V.alerts(S);
  else html = V.summary(S);
  const y = window.scrollY;
  if (html == null) html = '';
  v.innerHTML = html;
  if (changedView) window.scrollTo(0, 0); else if (window.scrollY !== y) window.scrollTo(0, y);
  const pw = v.querySelector('input[type=password][autofocus]');
  if (pw && changedView) pw.focus();
}

// Histórico de la posición abierta: se pide una vez y se guarda 30 minutos en memoria.
function ensureHist(id) {
  const h = S.hist[id];
  if (h && (h.loading || Date.now() - h.at < 30 * 60000)) return;
  const p = S.pkg && S.pkg.positions.find((x) => String(x.id) === String(id));
  if (!p || !navigator.onLine) return;
  S.hist[id] = { loading: true, at: Date.now() };
  quotes.history(p).then((r) => { S.hist[id] = Object.assign({ at: r ? Date.now() : Date.now() - 28 * 60000 }, r || {}); schedule(); });
}

function header() {
  const sub = $('#sub'), ready = S.phase === 'ready' && S.pkg;
  document.body.classList.toggle('clone', !!(S.pkg && S.pkg.clone));
  $('#b-refresh').hidden = !ready;
  const eye = $('#b-priv');
  eye.hidden = !ready;
  eye.setAttribute('aria-pressed', S.ui.priv ? 'true' : 'false');
  eye.setAttribute('aria-label', S.ui.priv ? 'Mostrar importes' : 'Ocultar importes');
  eye.classList.toggle('on', !!S.ui.priv);
  if (!ready) { sub.textContent = ''; $('#notice').hidden = true; return; }
  const st = quotes.status;
  const q = st.running ? (st.waiting ? 'Precios ' + st.done + '/' + st.total + ' · esperando turno' : 'Precios ' + st.done + '/' + st.total + '…')
    : st.blocked ? 'Sin precios nuevos' : st.lastAt ? 'Precios ' + time(st.lastAt) : (navigator.onLine ? 'Precios…' : 'Sin conexión');
  sub.textContent = 'Escritorio ' + ago(S.pkg.generatedAt) + ' · ' + q;
  $('#b-refresh').classList.toggle('spinning', st.running);
  const n = $('#notice');
  const notes = [];
  if (S.pkg.clone) notes.push('<b>CLON DE PRUEBAS</b> · estos datos no son los de la app real');
  if (S.gistErr) notes.push('No se pudo actualizar del gist: ' + S.gistErr + ' Mostrando la copia del ' + dateTime(S.envAt) + '.');
  n.innerHTML = notes.join('<br>');
  n.hidden = !notes.length;
  n.className = 'notice' + (S.pkg.clone ? ' clone' : '');
}

function tabs(name) {
  const show = S.phase === 'ready';
  $('#tabs').hidden = !show;
  if (!show) return;
  const cur = name === 'pos' ? 'posiciones' : name;
  document.querySelectorAll('#tabs a').forEach((a) => a.classList.toggle('on', a.dataset.tab === cur));
  const b = $('#tab-badge'), c = S.alerts ? S.alerts.count : 0;
  b.textContent = c; b.hidden = !c;
  const ib = $('#tab-ideas'), ic = S.M ? S.M.ideas.filter((x) => x.hit && !x.blocked).length : 0;
  ib.textContent = ic; ib.hidden = !ic;
}

function statusInfo() {
  const st = quotes.status, fx = quotes.fx;
  const info = [];
  if (S.pkg) {
    info.push(['Datos del escritorio', dateTime(S.pkg.generatedAt) + ' (v' + (S.pkg.appVersion || '?') + ', formato ' + S.pkg.schema + ')']);
    info.push(['Copia descargada', S.envFrom === 'red' ? 'ahora, del gist' : 'guardada en el móvil']);
    info.push(['Posiciones con precio actual', (S.M ? S.M.nLive : 0) + ' de ' + S.pkg.positions.length]);
    info.push(['Cambio de divisas', fx.src ? fx.src : 'el del paquete']);
    info.push(['Última actualización de precios', st.lastAt ? time(st.lastAt) : '—']);
  }
  info.push(['Twelve Data', S.cfg.tdKey ? 'con clave' : 'sin clave']);
  info.push(['Intermediario', S.cfg.proxy ? 'propio' : 'r.jina.ai']);
  info.push(['Contraseña', S.cfg.bio ? 'cifrada con la huella' : S.cfg.gate ? 'sin cifrar, abre con huella (bloqueo simple)' : S.cfg.pass ? 'recordada sin cifrar' : 'se pide al abrir']);
  info.push(['Versión de la app', APP_VERSION]);
  return info;
}

// ---------- carga ----------
// Con bloqueo simple la contraseña guardada solo se usa después de pasar la huella.
function passNow() { return S.pass || (S.cfg.gate ? null : S.cfg.pass); }
const RELOCK_MS = 5 * 60 * 1000;

async function open(pass, { fromForm } = {}) {
  S.phase = 'loading'; S.msg = 'Descifrando…'; render(true);
  const cached = cachedEnvelope();
  const haveCache = cached && cached.gistId === S.cfg.gistId;
  let env = null, from = null, err = null;
  // Con copia guardada se abre al instante y luego se consulta el gist.
  if (haveCache && !fromForm) { env = cached.env; from = 'copia'; }
  else {
    try { env = await fetchEnvelope(S.cfg.gistId); from = 'red'; }
    catch (e) { err = e; if (haveCache) { env = cached.env; from = 'copia'; } }
  }
  if (!env) { S.phase = fromForm ? 'locked' : 'error'; S.msg = err ? err.message : 'No hay datos.'; render(true); return false; }
  try {
    const pkg = await decryptEnvelope(env, pass);
    S.env = env; S.envFrom = from; S.envAt = haveCache && from === 'copia' ? cached.fetchedAt : new Date().toISOString();
    S.gistErr = err ? err.message : null;
    S.pass = pass;
    S.pkg = pkg; S.phase = 'ready'; S.msg = null;
    render(true);
    if (from === 'copia' && !err) background(pass);
    else { lastGistAt = Date.now(); quotes.refresh(S.pkg); }
    return true;
  } catch (e) {
    if (e instanceof UserError && e.code === 'badpass') {
      S.cfg.pass = undefined; saveCfg(S.cfg); S.pass = null;
      S.phase = 'locked'; S.msg = S.cfg.bio || S.cfg.gate ? 'La contraseña guardada con la huella ya no vale (¿la cambiaste en el escritorio?). Escribe la nueva.' : 'Contraseña incorrecta.';
    } else { S.phase = 'error'; S.msg = e.message || String(e); }
    render(true);
    return false;
  }
}

// Consulta el gist en segundo plano y, si hay copia nueva, la descifra.
let lastGistAt = 0;
async function background(pass) {
  lastGistAt = Date.now();
  quotes.refresh(S.pkg);
  try {
    const env = await fetchEnvelope(S.cfg.gistId);
    S.gistErr = null; S.envFrom = 'red'; S.envAt = new Date().toISOString();
    if (!S.env || env.ct !== S.env.ct) {
      const pkg = await decryptEnvelope(env, pass);
      S.env = env; S.pkg = pkg;
      quotes.refresh(S.pkg);
    }
  } catch (e) {
    if (e instanceof UserError && e.code === 'badpass') {
      // La contraseña cambió en el escritorio: la copia antigua se abría, la nueva no.
      S.cfg.pass = undefined; saveCfg(S.cfg); S.pass = null; S.pkg = null; quotes.stop();
      S.phase = 'locked'; S.msg = 'El escritorio ha subido una copia con otra contraseña. Escribe la nueva.';
    } else S.gistErr = e.message || String(e);
  }
  render(S.phase !== 'ready');
}

function manualRefresh() {
  if (S.phase !== 'ready') return;
  // GitHub sin credencial: 60 peticiones/hora. Como mucho una consulta del gist por minuto.
  if (Date.now() - lastGistAt > 60000) background(passNow());
  else quotes.refresh(S.pkg);
}

async function bioUnlock() {
  if (!S.cfg.bio && !S.cfg.gate) return;
  try {
    let pass;
    if (S.cfg.bio) pass = await Bio.unlock(S.cfg.bio);
    else {
      if (!S.cfg.pass) { S.phase = 'locked'; S.msg = 'Escribe la contraseña una vez; después bastará la huella.'; render(true); return; }
      await Bio.verifyGate(S.cfg.gate.id);
      pass = S.cfg.pass;
    }
    if (await open(pass)) location.hash = location.hash || '#/resumen';
  } catch (e) { S.phase = 'locked'; S.msg = e.message; render(true); }
}

function boot() {
  if (!S.cfg.gistId) { S.phase = 'setup'; render(true); return; }
  if (passNow()) { open(passNow()); return; }
  S.phase = 'locked'; render(true);
  if (S.cfg.bio || S.cfg.gate) bioUnlock();
}

function lock() {
  if (!S.cfg.gate) { S.cfg.pass = undefined; saveCfg(S.cfg); }   // con bloqueo simple se conserva
  S.pass = null; S.pkg = null; quotes.stop();
  if (S.cfg.privStart) { S.ui.priv = true; setPriv(true); }
  S.phase = 'locked'; S.msg = null; location.hash = '#/resumen'; render(true);
}

// ---------- eventos ----------
document.addEventListener('submit', async (ev) => {
  const f = ev.target;
  ev.preventDefault();
  const val = (n) => (f.elements[n] ? f.elements[n].value : '');
  const chk = (n) => !!(f.elements[n] && f.elements[n].checked);
  if (f.id === 'f-setup') {
    const gist = normalizeGistId(val('gist')), pass = val('pass');
    if (!gist) return;
    S.cfg.gistId = gist; S.cfg.pass = chk('remember') ? pass : undefined; S.pass = pass; saveCfg(S.cfg);
    const ok = await open(pass, { fromForm: true });
    if (!ok && S.phase !== 'ready') { S.phase = 'setup'; render(true); }
    if (ok) location.hash = '#/resumen';
  } else if (f.id === 'f-unlock') {
    const pass = val('pass');
    S.pass = pass; if (chk('remember')) { S.cfg.pass = pass; saveCfg(S.cfg); }
    if (await open(pass, { fromForm: true })) {
      if (S.cfg.gate) { S.cfg.pass = pass; saveCfg(S.cfg); }
      // Con huella activada y contraseña nueva: se vuelve a guardar cifrada.
      if (S.cfg.bio) Bio.rewrap(S.cfg.bio, pass).then((b) => { S.cfg.bio = b; saveCfg(S.cfg); }).catch(() => {});
      location.hash = '#/resumen';
    }
  } else if (f.id === 'f-settings') {
    const gist = normalizeGistId(val('gist'));
    const gistChanged = gist && gist !== S.cfg.gistId;
    S.cfg.tdKey = val('td').trim() || undefined;
    S.cfg.proxy = val('proxy').trim() || undefined;
    S.cfg.privStart = chk('privStart') || undefined;
    if (!S.cfg.bio && !S.cfg.gate) {
      if (!chk('remember')) { if (S.cfg.pass) S.pass = S.cfg.pass; S.cfg.pass = undefined; }
      else if (!S.cfg.pass && passNow()) S.cfg.pass = passNow();
    }
    if (gistChanged) S.cfg.gistId = gist;
    saveCfg(S.cfg);
    if (gistChanged) { quotes.stop(); S.pkg = null; location.hash = '#/resumen'; if (passNow()) open(passNow(), { fromForm: true }); else { S.phase = 'locked'; render(true); } }
    else { location.hash = '#/resumen'; if (S.phase === 'ready') quotes.refresh(S.pkg); }
  }
});

async function bioOn(btn) {
  const msg = $('#bio-msg');
  const pass = passNow();
  if (!pass) { msg.textContent = 'Abre antes la cartera con la contraseña.'; return; }
  btn.disabled = true; msg.className = 'msg'; msg.textContent = 'Sigue las instrucciones del móvil…';
  try {
    const bio = await Bio.enable(pass);
    // Comprobación: la huella devuelve la misma contraseña antes de borrar la copia en claro.
    if ((await Bio.unlock(bio)) !== pass) throw new Error('La comprobación no coincide; no se ha activado.');
    S.cfg.bio = bio; S.cfg.pass = undefined; S.pass = pass; saveCfg(S.cfg);
    render(true);
  } catch (e) {
    msg.className = 'msg err'; msg.textContent = e.message; btn.disabled = false;
    // Sin PRF (Firefox): se ofrece el bloqueo simple con la llave que se acaba de crear.
    if (e.code === 'noprf') { S.gateCred = e.credId || null; const o = $('#gate-offer'); if (o) o.hidden = false; }
  }
}

async function gateOn(btn) {
  const msg = $('#bio-msg');
  const pass = passNow();
  if (!pass) { msg.textContent = 'Abre antes la cartera con la contraseña.'; return; }
  btn.disabled = true; msg.className = 'msg'; msg.textContent = 'Sigue las instrucciones del móvil…';
  try {
    const id = S.gateCred || await Bio.createGate();
    await Bio.verifyGate(id);   // comprobación antes de activarlo
    S.cfg.gate = { id, at: new Date().toISOString() }; S.cfg.pass = pass; S.pass = pass; S.gateCred = null; saveCfg(S.cfg);
    render(true);
  } catch (e) { msg.className = 'msg err'; msg.textContent = e.message; btn.disabled = false; }
}

document.addEventListener('click', (ev) => {
  const t = ev.target.closest('button');
  if (!t) return;
  const d = t.dataset;
  if (t.id === 'b-refresh') manualRefresh();
  else if (t.id === 'b-priv') { S.ui.priv = !S.ui.priv; setPriv(S.ui.priv); saveUi(); render(true); }
  else if (t.id === 'b-retry') boot();
  else if (t.id === 'b-bio') bioUnlock();
  else if (t.id === 'b-bio-on') bioOn(t);
  else if (t.id === 'b-gate-on') gateOn(t);
  else if (t.id === 'b-bio-off') {
    if (d.sure !== '1') { d.sure = '1'; t.textContent = '¿Seguro? Pulsa otra vez'; return; }
    // Al quitar el bloqueo simple, la contraseña deja de guardarse (vuelve a pedirse al abrir).
    if (S.cfg.gate) S.cfg.pass = undefined;
    S.cfg.bio = undefined; S.cfg.gate = undefined; saveCfg(S.cfg); render(true);
  }
  else if (d.theme) { S.ui.theme = d.theme; saveUi(); applyTheme(); t.parentNode.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === t)); }   // sin repintar: se perdería lo escrito en el formulario
  else if (d.filter) { S.ui.filter = d.filter; saveUi(); render(true); }
  else if (d.range) { S.ui.range = d.range; saveUi(); render(true); }
  else if (d.brange) { S.ui.brange = d.brange; saveUi(); render(true); }
  else if (d.dist) { S.ui.dist = d.dist; saveUi(); render(true); }
  else if (t.id === 'sortdir') { S.ui.dir = S.ui.dir === 'asc' ? 'desc' : 'asc'; saveUi(); render(true); }
  else if (d.sub) {   // apartados del Resumen y de la ficha: se cambia sin perder de vista la barra
    const [k, val] = d.sub.split(':'); S.ui[k] = val; if (k === 'st') saveUi();
    render(true);
    const bar = document.querySelector('.subtabs');
    if (bar) {   // la barra es fija: su sitio de verdad se saca de la tarjeta que la sigue
      const y = Math.max(0, bar.nextElementSibling.getBoundingClientRect().top + window.scrollY - bar.offsetHeight - document.querySelector('.top').offsetHeight - 4);
      if (d.go || window.scrollY > y) window.scrollTo(0, y);
      const on = bar.querySelector('.on'); if (on) bar.scrollLeft = Math.max(0, on.offsetLeft - 40);
    }
  }
  else if (d.fold) { const k = d.fold; S.ui.open.has(k) ? S.ui.open.delete(k) : S.ui.open.add(k); render(true); }
  else if (t.id === 'b-lock') lock();
  else if (t.id === 'b-forget') {
    if (d.sure !== '1') { d.sure = '1'; t.textContent = '¿Seguro? Pulsa otra vez'; return; }
    forgetAll(); quotes.stop(); S.cfg = {}; S.pass = null; S.pkg = null; S.phase = 'setup'; S.msg = null; location.hash = '#/resumen'; render(true);
  }
});
document.addEventListener('change', (ev) => {
  if (ev.target.id === 'sort') { S.ui.sort = ev.target.value; S.ui.dir = 'desc'; saveUi(); render(true); }
});
document.addEventListener('input', (ev) => {
  if (ev.target.id === 'q') { S.ui.q = ev.target.value; const l = $('#plist'); if (l) l.innerHTML = V.positionsList(S); }
});
// Navegación: «Volver» regresa a la pantalla anterior y a la altura donde estabas.
try { history.scrollRestoration = 'manual'; } catch (e) {}
const scrollPos = {};
let curHash = location.hash, byLink = false, visited = 0;
document.addEventListener('click', (ev) => {
  const a = ev.target.closest('a[href^="#/"]');
  if (!a) return;
  if (a.hasAttribute('data-back') && visited > 0) { ev.preventDefault(); history.back(); return; }
  byLink = true;
});
window.addEventListener('hashchange', () => {
  scrollPos[curHash] = window.scrollY; curHash = location.hash; visited++;
  const back = !byLink; byLink = false;
  render(true);
  if (back && scrollPos[curHash]) window.scrollTo(0, scrollPos[curHash]);
});
window.addEventListener('online', () => { if (S.phase === 'ready') manualRefresh(); else render(true); });
window.addEventListener('offline', () => render(false));

// ---------- deslizar hacia abajo para refrescar ----------
(() => {
  const ind = $('#ptr');
  let y0 = null, dy = 0;
  const TH = 70;
  document.addEventListener('touchstart', (e) => {
    y0 = S.phase === 'ready' && window.scrollY <= 0 && e.touches.length === 1 ? e.touches[0].clientY : null; dy = 0;
  }, { passive: true });
  document.addEventListener('touchmove', (e) => {
    if (y0 == null) return;
    dy = e.touches[0].clientY - y0;
    if (dy <= 0 || window.scrollY > 0) { ind.style.transform = ''; ind.classList.remove('show', 'ready'); return; }
    const h = Math.min(dy, TH * 1.6);
    ind.classList.add('show');
    ind.classList.toggle('ready', dy >= TH);
    ind.style.transform = 'translate(-50%,' + (h * 0.6) + 'px) rotate(' + (h * 3) + 'deg)';
  }, { passive: true });
  document.addEventListener('touchend', () => {
    if (y0 != null && dy >= TH && window.scrollY <= 0) manualRefresh();
    y0 = null; dy = 0; ind.style.transform = ''; ind.classList.remove('show', 'ready');
  });
})();

let hiddenAt = 0;
// Precios: al volver a la app y cada 5 minutos mientras está a la vista.
document.addEventListener('visibilitychange', () => {
  // Al volver tras más de 30 minutos cuenta como abrir la app: se mira si el escritorio subió una copia nueva.
  if (document.visibilityState === 'visible' && S.phase === 'ready' && navigator.onLine && Date.now() - lastGistAt > GIST_RECHECK) background(passNow());
  else if (document.visibilityState === 'visible' && S.phase === 'ready' && !quotes.status.running && Date.now() - quotes.status.lastAt > QUOTE_EVERY) quotes.refresh(S.pkg);
  // «Abrir siempre oculto»: al salir de la app se vuelven a ocultar los importes.
  if (document.visibilityState === 'hidden' && S.cfg.privStart && !S.ui.priv) { S.ui.priv = true; setPriv(true); saveUi(); render(true); }
  // Con huella: si la app ha estado más de 5 minutos fuera de la vista, se vuelve a bloquear.
  if (document.visibilityState === 'hidden') hiddenAt = Date.now();
  else if ((S.cfg.bio || S.cfg.gate) && S.phase === 'ready' && hiddenAt && Date.now() - hiddenAt > RELOCK_MS) { lock(); bioUnlock(); }
});
setInterval(() => {
  if (document.visibilityState === 'visible' && S.phase === 'ready' && navigator.onLine && !quotes.status.running) quotes.refresh(S.pkg);
}, QUOTE_EVERY);
setInterval(() => { if (S.phase === 'ready') header(); }, 30000);

// ---------- service worker ----------
// Cuando se activa una versión nueva, se avisa para recargar (los archivos nuevos ya están descargados).
if ('serviceWorker' in navigator) {
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) $('#update').hidden = false; });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  }).catch(() => {});
}
$('#update').addEventListener('click', () => location.reload());

boot();
