/* ============================================================
   ARRANQUE: enrutado de pestañas, eventos globales, avisos y service worker.
   ============================================================ */
import { S, load, saveHabits, setSetting } from './store.js';
import { seedHabits } from './domain/seed.js';
import { addMonths, monthStart, dkey } from './domain/domain.js';
import { setRender, closeSheet, resolveConfirm, toast, flushAll, openSheet, esc, icon } from './ui/helpers.js';
import * as hoy from './ui/hoy.js';
import * as habitos from './ui/habitos.js';
import * as rito from './ui/rito.js';
import * as progreso from './ui/progreso.js';
import * as yo from './ui/yo.js';
import * as registro from './ui/registro.js';
import * as items from './ui/items.js';

const views = { hoy, habitos, rito, progreso, yo };
const TABS = [['hoy', 'Hoy'], ['habitos', 'Hábitos'], ['rito', 'Rito'], ['progreso', 'Progreso'], ['yo', 'Yo']];
const $ = (id) => document.getElementById(id);
let notices = [];
let waitingWorker = null;

/* ---------- Dibujado ---------- */
function render(keepScroll = true) {
  flushAll(); // guarda textos pendientes antes de reemplazar la pantalla
  const y = window.scrollY;
  try { $('view').innerHTML = views[S.ui.tab].render(); }
  catch (e) { console.error(e); $('view').innerHTML = `<div class="card err"><b>Algo salió mal al dibujar esta pantalla.</b><p class="muted small">${esc(e.message)}</p><p class="muted small">Tus datos no se modificaron. Vuelve a abrir la app o exporta una copia desde Yo.</p></div>`; }
  $('nav').innerHTML = TABS.map(([k, t]) => `<button class="${S.ui.tab === k ? 'on' : ''}" data-a="tab" data-v="${k}" aria-label="${t}" ${S.ui.tab === k ? 'aria-current="page"' : ''}>${icon(k)}<span>${t}</span></button>`).join('');
  document.documentElement.dataset.theme = S.settings.theme || 'auto';
  renderNotices();
  window.scrollTo(0, keepScroll ? y : 0);
}
setRender(() => render());

function renderNotices() {
  const list = [...notices];
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
  if (ios && !standalone && !S.settings.installDismissed) list.push({ html: `<div class="notice"><span>Para que tus datos se conserven, instala la app: toca <b>Compartir</b> y luego <b>Añadir a pantalla de inicio</b>. Después usa siempre ese ícono.</span><button data-a="dismissInstall">Entendido</button></div>` });
  $('notices').innerHTML = list.map((n) => n.html).join('');
}

function addNotice(id, html) { notices = notices.filter((n) => n.id !== id); notices.push({ id, html }); renderNotices(); }
function removeNotice(id) { notices = notices.filter((n) => n.id !== id); renderNotices(); }

function reportError(e) {
  console.error(e);
  const quota = e && (e.name === 'QuotaExceededError' || /quota/i.test(String(e.message)));
  const msg = quota ? 'No hay espacio suficiente para guardar. Exporta una copia ahora y libera espacio en el iPhone.' : `No se pudo completar la operación: ${e && e.message ? e.message : e}`;
  addNotice('err', `<div class="notice err"><span>${esc(msg)}</span><button data-a="expJson">Exportar copia ahora</button><button data-a="dismissErr">Cerrar</button></div>`);
}

/* ---------- Acciones globales ---------- */
const core = {
  closeSheet,
  confirmYes: () => resolveConfirm(true),
  confirmNo: () => resolveConfirm(false),
  tab(el) { S.ui.tab = el.dataset.v; if (S.ui.tab === 'yo') S.ui.yo = 'menu'; render(false); },
  calNav(el) { const id = el.dataset.id, cur = S.ui.cal[id] || monthStart(id === 'diary' ? S.ui.diaryDate : dkey(new Date())); S.ui.cal[id] = addMonths(cur, Number(el.dataset.d)); render(); },
  async loadSeed() {
    const base = S.habits.length, list = seedHabits(); list.forEach((h, i) => { h.order = base + i; });
    await saveHabits(list); await setSetting('onboarded', true); closeSheet(); toast('Hábitos de ejemplo agregados'); render();
  },
  async startEmpty() { await setSetting('onboarded', true); closeSheet(); render(); },
  async dismissInstall() { await setSetting('installDismissed', true); render(); },
  dismissErr() { removeNotice('err'); },
  applyUpdate() { if (waitingWorker) waitingWorker.postMessage({ type: 'SKIP_WAITING' }); },
};
const actions = { ...core, ...registro.actions, ...items.actions, ...hoy.actions, ...habitos.actions, ...rito.actions, ...progreso.actions, ...yo.actions };
const inputs = { ...progreso.inputs, ...yo.inputs };

document.addEventListener('click', async (ev) => {
  const el = ev.target.closest('[data-a]'); if (!el) return;
  const fn = actions[el.dataset.a]; if (!fn) return;
  try { await fn(el, ev); } catch (e) { reportError(e); }
});
document.addEventListener('input', (ev) => {
  const el = ev.target.closest('[data-in]'); if (el && inputs[el.dataset.in]) inputs[el.dataset.in](el, ev);
});
document.addEventListener('change', async (ev) => {
  if (ev.target.closest('[data-in]')) flushAll();
  const el = ev.target.closest('[data-ch]'); if (!el) return;
  const fn = actions[el.dataset.ch]; if (!fn) return;
  try { await fn(el, ev); } catch (e) { reportError(e); }
});
window.addEventListener('unhandledrejection', (ev) => reportError(ev.reason));
window.addEventListener('pagehide', () => flushAll());
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') return flushAll();
  const t = dkey(new Date()); // si cambió el día mientras la app estaba en segundo plano
  if (t !== S.ui.today) { if (S.ui.date === S.ui.today) S.ui.date = t; S.ui.today = t; render(); }
  if (navigator.serviceWorker) navigator.serviceWorker.getRegistration().then((r) => r && r.update()).catch(() => {});
});

/* ---------- Service worker (uso sin conexión y actualizaciones) ---------- */
function registerSW() {
  if (!('serviceWorker' in navigator)) return;
  const hadController = !!navigator.serviceWorker.controller;
  const offer = (w) => { waitingWorker = w; addNotice('update', '<div class="notice"><span>Hay una versión nueva de la app.</span><button data-a="applyUpdate">Actualizar</button></div>'); };
  navigator.serviceWorker.register('sw.js').then((reg) => {
    if (reg.waiting && hadController) offer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing; if (!w) return;
      w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w); });
    });
  }).catch((e) => console.warn('Service worker no registrado', e));
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloading) { reloading = true; location.reload(); } });
}

/* ---------- Arranque ---------- */
async function boot() {
  try { await load(); }
  catch (e) { $('view').innerHTML = `<div class="card err"><b>No se pudo abrir el almacenamiento.</b><p class="muted small">${esc(e.message || e)}</p><p class="muted small">Si estás en navegación privada, ábrela en una pestaña normal o instálala en la pantalla de inicio.</p></div>`; return; }
  try { if (navigator.storage && navigator.storage.persist) S.persisted = (await navigator.storage.persisted()) || (await navigator.storage.persist()); } catch (e) { S.persisted = null; }
  render();
  registerSW();
  if (!S.settings.onboarded && !S.habits.length) {
    openSheet(`<h3>Bienvenida</h3><p class="muted">Tus datos se guardan solo en este teléfono y la app funciona sin conexión. Haz copias de seguridad desde <b>Yo</b>.</p>
      <div class="btn-col"><button class="btn primary" data-a="loadSeed">Empezar con hábitos de ejemplo</button><button class="btn ghost" data-a="startEmpty">Empezar desde cero</button></div>`);
  }
}
boot();
