/* ============================================================
   COPIAS DE SEGURIDAD: exportar/importar JSON, CSV y recordatorios .ics
   ============================================================ */
import { S, setSetting } from '../store.js';
import { CAT, TYPES, SCHEMA_VERSION, dkey, addDays, dayStats, parseKey, pad } from '../domain/domain.js';

const APP_ID = 'life-dashboard';
const SKIP_SETTINGS = ['lastBackup', 'installDismissed'];

/* ---------- JSON ---------- */
export function fnv(str) { // suma de verificación simple para detectar archivos dañados
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}

export function snapshot() {
  return {
    habits: S.habits, entries: [...S.entries.values()], items: S.items,
    journal: [...S.journal.values()], reviews: [...S.reviews.values()],
    settings: Object.entries(S.settings).filter(([k]) => !SKIP_SETTINGS.includes(k)).map(([id, value]) => ({ id, value })),
  };
}

export function buildExport() {
  const data = snapshot();
  return { app: APP_ID, schema: SCHEMA_VERSION, exportedAt: new Date().toISOString(), checksum: fnv(JSON.stringify(data)), data };
}

export const countsOf = (d) => ({ habits: (d.habits || []).length, entries: (d.entries || []).length, items: (d.items || []).length, journal: (d.journal || []).length, reviews: (d.reviews || []).length });

/** Valida el contenido de un respaldo antes de tocar los datos reales. */
export function validateImport(obj) {
  const errors = [], warnings = [];
  if (!obj || typeof obj !== 'object' || obj.app !== APP_ID || typeof obj.data !== 'object' || !obj.data) return { errors: ['El archivo no es un respaldo de esta aplicación.'], warnings, data: null };
  if (typeof obj.schema !== 'number' || obj.schema > SCHEMA_VERSION) errors.push('El respaldo viene de una versión más nueva de la app. Actualiza la app e inténtalo de nuevo.');
  const d = {};
  for (const s of ['habits', 'entries', 'items', 'journal', 'reviews', 'settings']) {
    const v = obj.data[s] === undefined ? [] : obj.data[s];
    if (!Array.isArray(v)) errors.push(`La sección "${s}" no tiene el formato esperado.`); else d[s] = v;
  }
  if (errors.length) return { errors, warnings, data: null };
  const date = /^\d{4}-\d{2}-\d{2}$/;
  d.habits.forEach((h, i) => {
    if (!h || !h.id || !h.name) errors.push(`Hábito #${i + 1} sin id o nombre.`);
    else if (!CAT[h.cat] || !TYPES[h.type] || !['daily', 'days', 'weekly'].includes(h.freq)) errors.push(`Hábito "${h.name}" con categoría, tipo o frecuencia no válidos.`);
  });
  d.entries.forEach((e, i) => { if (!e || !e.id || !e.habitId || !date.test(e.date || '') || !['none', 'min', 'full'].includes(e.state)) errors.push(`Registro #${i + 1} no válido.`); });
  for (const s of ['items', 'journal', 'reviews', 'settings']) d[s].forEach((r, i) => { if (!r || !r.id) errors.push(`Elemento #${i + 1} de "${s}" sin id.`); });
  if (!errors.length && obj.checksum && obj.checksum !== fnv(JSON.stringify(obj.data))) warnings.push('La suma de verificación no coincide: el archivo pudo haberse modificado o dañado.');
  if (!obj.checksum) warnings.push('El archivo no incluye suma de verificación.');
  return { errors: errors.slice(0, 5), warnings, data: errors.length ? null : d };
}

/* ---------- Entrega de archivos (hoja de compartir en iPhone; descarga como alternativa) ---------- */
async function deliver(text, name, type) {
  const file = new File([text], name, { type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return true; }
    catch (e) { if (e && e.name === 'AbortError') return false; /* otro error: se intenta descargar */ }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return true;
}

export async function exportJson() {
  const text = JSON.stringify(buildExport());
  const ok = await deliver(text, `respaldo-dashboard-${dkey(new Date())}.json`, 'application/json');
  if (ok) await setSetting('lastBackup', new Date().toISOString());
  return ok;
}

/* ---------- CSV ---------- */
const q = (v) => { let s = String(v == null ? '' : v); if (/^[=+\-@]/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const ST = { none: 'No realizado', min: 'Versión mínima', full: 'Objetivo' };
const csv = (rows) => '\uFEFF' + rows.map((r) => r.map(q).join(',')).join('\r\n');

export function csvRegistros() {
  const hab = new Map(S.habits.map((h) => [h.id, h]));
  const rows = [['fecha', 'categoria', 'habito', 'tipo', 'estado', 'valor', 'unidad', 'nota']];
  [...S.entries.values()].sort((a, b) => a.date.localeCompare(b.date)).forEach((e) => {
    const h = hab.get(e.habitId);
    rows.push([e.date, h ? CAT[h.cat].name : '', h ? h.name : '(hábito eliminado)', h ? TYPES[h.type] : '', ST[e.state], e.value == null ? '' : e.value, h ? (h.type === 'duration' ? 'min' : h.unit) : '', e.note || '']);
  });
  return csv(rows);
}

export function csvResumen() {
  const rows = [['fecha', 'programados', 'objetivo', 'minimo', 'pendientes', 'cumplimiento_pct']];
  const dates = [...S.entries.values()].map((e) => e.date).sort();
  const today = dkey(new Date());
  for (let k = dates[0] || today; k <= today; k = addDays(k, 1)) {
    const d = dayStats(S.habits, S.entries, k);
    if (!d.scheduled) continue;
    rows.push([k, d.scheduled, d.full, d.min, d.scheduled - d.done, Math.round(d.pct * 100)]);
  }
  return csv(rows);
}

export async function exportCsv(kind) {
  const text = kind === 'resumen' ? csvResumen() : csvRegistros();
  return deliver(text, `${kind === 'resumen' ? 'resumen-diario' : 'registros'}-${dkey(new Date())}.csv`, 'text/csv');
}

/* ---------- Recordatorios: archivo de calendario (.ics) con eventos recurrentes y alarma ---------- */
const BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const icsEsc = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

export function buildIcs() {
  const today = dkey(new Date());
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Life Dashboard//ES', 'CALSCALE:GREGORIAN'];
  let n = 0;
  for (const h of S.habits) {
    if (h.status !== 'active' || h.freq === 'weekly' || !/^\d{2}:\d{2}$/.test(h.time || '')) continue;
    let start = h.startDate > today ? h.startDate : today;
    for (let i = 0; i < 7; i++) { // primera fecha que coincide con los días del hábito
      if (h.freq === 'daily' || (h.days || []).includes(parseKey(start).getDay())) break;
      start = addDays(start, 1);
    }
    const [hh, mm] = h.time.split(':');
    const rule = h.freq === 'daily' ? 'FREQ=DAILY' : 'FREQ=WEEKLY;BYDAY=' + (h.days || []).map((d) => BYDAY[d]).join(',');
    const desc = [h.minText && 'Mínimo: ' + h.minText, h.idealText && 'Ideal: ' + h.idealText, h.intention].filter(Boolean).join(' | ');
    out.push('BEGIN:VEVENT', `UID:${h.id}@life-dashboard`, `DTSTAMP:${stamp}`,
      `DTSTART:${start.replace(/-/g, '')}T${hh}${mm}00`, `DURATION:PT${h.duration || 15}M`, `RRULE:${rule}`,
      `SUMMARY:${icsEsc(h.name)}`, ...(desc ? [`DESCRIPTION:${icsEsc(desc)}`] : []),
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc(h.name)}`, 'TRIGGER:PT0S', 'END:VALARM', 'END:VEVENT');
    n++;
  }
  out.push('END:VCALENDAR');
  return n ? out.join('\r\n') : null;
}

export async function exportIcs() {
  const text = buildIcs();
  if (!text) return null;
  return deliver(text, 'recordatorios-habitos.ics', 'text/calendar');
}
