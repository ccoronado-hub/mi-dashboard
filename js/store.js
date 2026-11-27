/* ============================================================
   ESTADO: copia en memoria de los datos + escritura inmediata a IndexedDB.
   Las pantallas leen de S y modifican mediante estas funciones.
   ============================================================ */
import * as db from './data/db.js';
import { dkey } from './domain/domain.js';

const today = dkey(new Date());
export const S = {
  habits: [], entries: new Map(), items: [], journal: new Map(), reviews: new Map(), settings: {},
  persisted: null, // resultado de navigator.storage.persist()
  ui: { tab: 'hoy', today, date: today, cat: 'all', progSub: 'resumen', range: 28, week: null, month: null, yo: 'menu', diaryDate: today, learnFilter: 'open', cal: {} },
};

const byOrder = (a, b) => (a.order - b.order) || (a.createdAt - b.createdAt);

export async function load() {
  const d = await db.loadAll();
  S.habits = d.habits.sort(byOrder);
  S.entries = new Map(d.entries.map((e) => [e.id, e]));
  S.items = d.items;
  S.journal = new Map(d.journal.map((j) => [j.id, j]));
  S.reviews = new Map(d.reviews.map((r) => [r.id, r]));
  S.settings = Object.fromEntries(d.settings.map((s) => [s.id, s.value]));
}

export async function saveHabit(h) {
  h.updatedAt = Date.now();
  await db.put('habits', h);
  const i = S.habits.findIndex((x) => x.id === h.id);
  if (i >= 0) S.habits[i] = h; else S.habits.push(h);
  S.habits.sort(byOrder);
}

export async function saveHabits(list) { // varias a la vez (ejemplos iniciales)
  for (const h of list) await saveHabit(h);
}

export async function deleteHabit(id) {
  const ids = [...S.entries.values()].filter((e) => e.habitId === id).map((e) => e.id);
  await db.delMany('entries', ids);
  await db.del('habits', id);
  ids.forEach((k) => S.entries.delete(k));
  S.habits = S.habits.filter((h) => h.id !== id);
}

/** Crea, actualiza o elimina el registro de un hábito en una fecha. state: none | min | full */
export async function setEntry(habitId, date, { state, value = null, note = '' }) {
  const id = habitId + '|' + date;
  const empty = state === 'none' && (value === null || value === '') && !note;
  if (empty) { if (S.entries.has(id)) { await db.del('entries', id); S.entries.delete(id); } return; }
  const e = { id, habitId, date, state, value, note, updatedAt: Date.now() };
  await db.put('entries', e);
  S.entries.set(id, e);
}

export async function saveJournal(j) { j.updatedAt = Date.now(); await db.put('journal', j); S.journal.set(j.id, j); }
export async function saveReview(r) { r.updatedAt = Date.now(); await db.put('reviews', r); S.reviews.set(r.id, r); }

export async function saveItem(it) {
  it.updatedAt = Date.now(); await db.put('items', it);
  const i = S.items.findIndex((x) => x.id === it.id);
  if (i >= 0) S.items[i] = it; else S.items.push(it);
}
export async function deleteItem(id) { await db.del('items', id); S.items = S.items.filter((x) => x.id !== id); }

export async function setSetting(id, value) { await db.put('settings', { id, value }); S.settings[id] = value; }

/** Sustituye todos los datos (importación) y recarga el estado. */
export async function replaceAllData(data) { await db.replaceAll(data); await load(); }
