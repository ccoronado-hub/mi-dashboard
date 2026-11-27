/* ============================================================
   DOMINIO: lógica pura (sin DOM ni almacenamiento).
   Aquí viven las reglas de programación y las métricas.
   Todo porcentaje se calcula a partir de registros reales;
   si no hay datos programados, el resultado es null ("sin datos").
   ============================================================ */

export const CATS = [
  { id: 'salud', name: 'Salud', color: '#2f9e8f' },
  { id: 'belleza', name: 'Belleza', color: '#d9658b' },
  { id: 'ejercicio', name: 'Ejercicio', color: '#e8833a' },
  { id: 'espiritualidad', name: 'Espiritualidad', color: '#8b6fd1' },
  { id: 'rito', name: 'Rito', color: '#b8860b' },
  { id: 'desarrollo', name: 'Desarrollo', color: '#3b82c4' },
];
export const CAT = Object.fromEntries(CATS.map((c) => [c.id, c]));
export const TYPES = { checkbox: 'Casilla', numeric: 'Cantidad', duration: 'Duración (min)', scale: 'Escala 1–5', text: 'Texto' };
export const DOW = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']; // índice = Date.getDay()
export const DOW_ORDER = [1, 2, 3, 4, 5, 6, 0]; // semana que inicia en lunes
export const DAYS_LONG = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const SCHEMA_VERSION = 1;

/* ---------- Fechas: siempre día local en texto AAAA-MM-DD ---------- */
export const pad = (n) => String(n).padStart(2, '0');
export const dkey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (k, n) => { const d = parseKey(k); d.setDate(d.getDate() + n); return dkey(d); };
export const weekStart = (k) => { const d = parseKey(k); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return dkey(d); }; // lunes
export const monthStart = (k) => k.slice(0, 8) + '01';
export const addMonths = (k, n) => { const d = parseKey(monthStart(k)); d.setMonth(d.getMonth() + n); return dkey(d); };
export const monthEnd = (k) => addDays(addMonths(k, 1), -1);
export const daysBetween = (a, b) => Math.round((parseKey(b) - parseKey(a)) / 86400000);
export const uid = () => (globalThis.crypto && crypto.randomUUID ? crypto.randomUUID() : 'id' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
export const fmtPct = (x) => (x == null ? '—' : Math.round(x * 100) + '%');
export const greeting = (h) => (h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches');

/* ---------- Hábitos ---------- */
export function newHabit(o = {}) {
  return {
    id: uid(), name: '', cat: 'salud', desc: '', type: 'checkbox',
    freq: 'daily', days: [], timesPerWeek: 3, time: '', duration: null,
    unit: '', goal: null, minGoal: null, minText: '', idealText: '',
    startDate: dkey(new Date()), status: 'active', stack: '', intention: '',
    priority: false, tag: '', order: 0, createdAt: Date.now(), ...o,
  };
}

/** ¿El hábito (de frecuencia diaria o por días) toca en la fecha k? Los "semanales flexibles" nunca son diarios. */
export function scheduledOn(h, k, E) {
  if (h.freq === 'weekly') return false;
  if (k < (h.startDate || '0000-00-00')) return false;
  const base = h.freq === 'daily' || (h.freq === 'days' && (h.days || []).includes(parseKey(k).getDay()));
  if (!base) return false;
  if (h.status !== 'active') return E.has(h.id + '|' + k); // pausado/archivado: solo cuenta el historial ya registrado
  return true;
}

/** Estado derivado de un valor registrado: 'none' | 'min' | 'full' */
export function stateFromValue(h, value) {
  if (h.type === 'scale') return value ? 'full' : 'none';
  if (h.type === 'text') return String(value || '').trim() ? 'full' : 'none';
  const v = Number(value);
  if (!(v > 0)) return 'none';
  if (!h.goal) return 'full';
  if (v >= h.goal) return 'full';
  if (h.minGoal) return v >= h.minGoal ? 'min' : 'none';
  return 'min';
}

export const entryState = (E, h, k) => (E.get(h.id + '|' + k) || {}).state || 'none';

/** Resultado de un día (solo hábitos diarios/por días). El versión mínima cuenta como cumplido. */
export function dayStats(habits, E, k) {
  let scheduled = 0, full = 0, min = 0; const items = [];
  for (const h of habits) {
    if (!scheduledOn(h, k, E)) continue;
    const st = entryState(E, h, k);
    scheduled++; if (st === 'full') full++; else if (st === 'min') min++;
    items.push({ h, st });
  }
  return { date: k, scheduled, full, min, done: full + min, pct: scheduled ? (full + min) / scheduled : null, items };
}

/** Avance semanal de un hábito "N veces por semana" */
export function flexProgress(h, E, k) {
  const ws = weekStart(k); let done = 0;
  for (let i = 0; i < 7; i++) if (entryState(E, h, addDays(ws, i)) !== 'none') done++;
  return { done, target: h.timesPerWeek || 1 };
}

/** Cumplimiento de un hábito en un rango. Los semanales flexibles se evalúan por semanas completas dentro del rango. */
export function habitRange(h, E, from, to) {
  let scheduled = 0, full = 0, min = 0;
  if (h.freq === 'weekly') {
    const n = h.timesPerWeek || 1;
    for (let ws = weekStart(from); ws <= to; ws = addDays(ws, 7)) {
      const we = addDays(ws, 6);
      if (ws < from || we > to || we < (h.startDate || '')) continue;
      let f = 0, m = 0;
      for (let i = 0; i < 7; i++) { const st = entryState(E, h, addDays(ws, i)); if (st === 'full') f++; else if (st === 'min') m++; }
      if (h.status !== 'active' && f + m === 0) continue;
      const cf = Math.min(f, n);
      scheduled += n; full += cf; min += Math.min(m, n - cf);
    }
  } else {
    for (let k = from; k <= to; k = addDays(k, 1)) {
      if (!scheduledOn(h, k, E)) continue;
      scheduled++;
      const st = entryState(E, h, k); if (st === 'full') full++; else if (st === 'min') min++;
    }
  }
  return { habit: h, scheduled, full, min, done: full + min, rate: scheduled ? (full + min) / scheduled : null };
}

/** Resumen de un rango: global, por categoría, por hábito y minutos reales de actividades con duración. */
export function summary(habits, E, from, to) {
  const perHabit = habits.map((h) => habitRange(h, E, from, to)).filter((r) => r.scheduled > 0);
  let s = 0, f = 0, m = 0; const byCat = {};
  for (const r of perHabit) {
    s += r.scheduled; f += r.full; m += r.min;
    const c = byCat[r.habit.cat] || (byCat[r.habit.cat] = { scheduled: 0, full: 0, min: 0 });
    c.scheduled += r.scheduled; c.full += r.full; c.min += r.min;
  }
  for (const c of Object.values(byCat)) c.pct = (c.full + c.min) / c.scheduled;
  const minutes = {};
  for (const h of habits) {
    if (h.type !== 'duration') continue;
    for (let k = from; k <= to; k = addDays(k, 1)) {
      const e = E.get(h.id + '|' + k);
      if (e && Number(e.value) > 0) minutes[h.cat] = (minutes[h.cat] || 0) + Number(e.value);
    }
  }
  const totalMinutes = Object.values(minutes).reduce((a, b) => a + b, 0);
  return { from, to, scheduled: s, full: f, min: m, done: f + m, pct: s ? (f + m) / s : null, byCat, perHabit, minutes, totalMinutes };
}

export function dailySeries(habits, E, from, to) {
  const out = [];
  for (let k = from; k <= to; k = addDays(k, 1)) { const d = dayStats(habits, E, k); out.push({ date: k, scheduled: d.scheduled, done: d.done, pct: d.pct }); }
  return out;
}

/** Más constantes y más descuidados (mínimo 3 oportunidades para no sacar conclusiones de muy pocos datos). */
export function rankHabits(perHabit, minSample = 3) {
  const el = perHabit.filter((r) => r.scheduled >= minSample).sort((a, b) => b.rate - a.rate);
  return { best: el.slice(0, 3), neglected: el.filter((r) => r.rate < 0.5).sort((a, b) => a.rate - b.rate).slice(0, 3), eligible: el.length };
}

export function weekdayStats(habits, E, from, to) {
  const acc = Array.from({ length: 7 }, (_, i) => ({ dow: i, scheduled: 0, done: 0 }));
  for (let k = from; k <= to; k = addDays(k, 1)) { const d = dayStats(habits, E, k); const a = acc[parseKey(k).getDay()]; a.scheduled += d.scheduled; a.done += d.done; }
  return acc.map((a) => ({ ...a, pct: a.scheduled ? a.done / a.scheduled : null }));
}

/** Últimas n semanas (lunes a domingo); la semana en curso se evalúa hasta hoy. */
export function weeksSeries(habits, E, endKey, n = 8) {
  const ws = weekStart(endKey); const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const start = addDays(ws, -7 * i); const end = addDays(start, 6); const to = end > endKey ? endKey : end;
    const s = summary(habits, E, start, to); out.push({ start, end, pct: s.pct, scheduled: s.scheduled });
  }
  return out;
}

export function backupAgeDays(iso, now = Date.now()) {
  if (!iso) return null;
  const t = Date.parse(iso); if (isNaN(t)) return null;
  return Math.floor((now - t) / 86400000);
}
