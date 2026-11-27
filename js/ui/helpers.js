/* Utilidades de interfaz: escape de HTML, iconos, hoja inferior, avisos y fechas legibles. */
import { DAYS_LONG, MONTHS, parseKey } from '../domain/domain.js';

export const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* Puente para que las pantallas pidan un nuevo dibujado sin importar app.js */
let renderFn = () => {};
export const setRender = (f) => { renderFn = f; };
export const rerender = () => renderFn();

export const fmtDateLong = (k) => { const d = parseKey(k); return `${DAYS_LONG[d.getDay()]}, ${d.getDate()} de ${MONTHS[d.getMonth()]}`; };
export const fmtShort = (k) => { const d = parseKey(k); return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`; };
export const fmtMonth = (k) => { const d = parseKey(k); return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`; };
export const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const fmtMin = (m) => (m >= 60 ? `${Math.floor(m / 60)} h ${Math.round(m % 60)} min` : `${Math.round(m)} min`);

const P = {
  hoy: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  habitos: '<path d="M9 6h12M9 12h12M9 18h12"/><path d="M3.5 6l1 1 2-2M3.5 12l1 1 2-2M3.5 18l1 1 2-2"/>',
  rito: '<circle cx="6.5" cy="10" r="1.8"/><circle cx="10.5" cy="6.5" r="1.8"/><circle cx="14.5" cy="6.5" r="1.8"/><circle cx="18" cy="10" r="1.8"/><path d="M12.5 11.5c-3 0-5.5 3-5.5 5.3 0 1.5 1.5 2.2 3 2.2 1 0 1.6-.5 2.5-.5s1.5.5 2.5.5c1.5 0 3-.7 3-2.2 0-2.3-2.5-5.3-5.5-5.3z"/>',
  progreso: '<path d="M6 20v-7M12 20V5M18 20v-10M3 20h18"/>',
  yo: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  next: '<path d="M9 5l7 7-7 7"/>',
};
export const icon = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ''}</svg>`;

/* ---------- Hoja inferior (formularios y confirmaciones) ---------- */
let pendingConfirm = null;
export function openSheet(html) {
  const s = document.getElementById('sheet');
  document.getElementById('sheetBody').innerHTML = html;
  s.hidden = false; document.getElementById('sheetBody').scrollTop = 0;
}
export function closeSheet() {
  document.getElementById('sheet').hidden = true;
  if (pendingConfirm) { pendingConfirm(false); pendingConfirm = null; }
}
export function resolveConfirm(v) {
  const f = pendingConfirm; pendingConfirm = null;
  document.getElementById('sheet').hidden = true;
  if (f) f(v);
}
export function confirmSheet({ title, text, ok = 'Confirmar', danger = false, extra = '' }) {
  return new Promise((resolve) => {
    pendingConfirm = resolve;
    openSheet(`<h3>${esc(title)}</h3><p class="muted">${text}</p>${extra}
      <div class="btn-col"><button class="btn ${danger ? 'danger' : 'primary'}" data-a="confirmYes">${esc(ok)}</button>
      <button class="btn ghost" data-a="confirmNo">Cancelar</button></div>`);
  });
}

export function toast(msg, ms = 2600) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), ms);
}

/* Guardado automático de textos: se programa al escribir y se vacía al cambiar de pantalla o cerrar la app,
   para no perder lo escrito. fn() lee los campos desde la pantalla en el momento de guardar. */
const savers = [];
export function autosaver(fn, ms = 700) {
  let t = null;
  const o = {
    schedule() { clearTimeout(t); t = setTimeout(() => { t = null; fn(); }, ms); },
    flush() { if (t) { clearTimeout(t); t = null; return fn(); } },
  };
  savers.push(o); return o;
}
export const flushAll = () => Promise.all(savers.map((s) => s.flush()));
