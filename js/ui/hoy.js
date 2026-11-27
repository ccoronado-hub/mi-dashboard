/* Pantalla HOY: resumen del día, hábitos programados y acceso rápido. */
import { S } from '../store.js';
import { CATS, CAT, dkey, addDays, weekStart, dayStats, flexProgress, fmtPct, greeting, summary, dailySeries, backupAgeDays, parseKey } from '../domain/domain.js';
import { esc, fmtDateLong, fmtShort, rerender, openSheet, closeSheet } from './helpers.js';
import { habitRow, ringSvg, pbar, dayNav } from './components.js';
import { barChart } from './charts.js';
import { openHabitForm } from './habitos.js';

const FOCUS = [
  'Hoy basta con cumplir lo esencial.', 'Un paso pequeño también cuenta.', 'Constancia antes que perfección.',
  'Empieza por lo más fácil y deja que el impulso haga el resto.', 'Cuida tu energía: lo mínimo también es avanzar.',
  'Tu versión mínima de hoy ya es un buen día.', 'Hazlo simple y hazlo hoy.',
];

export function render() {
  const date = S.ui.date, now = dkey(new Date()), isToday = date === now;
  if (!S.habits.length) return `<header class="top"><h1>Hola</h1><p class="muted">Aún no tienes hábitos.</p></header>
    <div class="card center"><p>Empieza con una lista de ejemplo (puedes editarla) o crea tus propios hábitos.</p>
    <div class="btn-col"><button class="btn primary" data-a="loadSeed">Cargar hábitos de ejemplo</button><button class="btn ghost" data-a="qNewHabit">Crear mi primer hábito</button></div></div>`;

  const ds = dayStats(S.habits, S.entries, date);
  const firstStart = S.habits.filter((h) => h.status === 'active').map((h) => h.startDate || '').sort()[0] || '';
  const items = ds.items.slice().sort((a, b) => (a.h.time || '99:99').localeCompare(b.h.time || '99:99') || a.h.order - b.h.order);
  const flex = S.habits.filter((h) => h.status === 'active' && h.freq === 'weekly' && date >= h.startDate);
  const prio = items.filter((i) => i.h.priority && i.st === 'none');
  const byCat = CATS.map((c) => { const l = items.filter((i) => i.h.cat === c.id); return { c, n: l.length, d: l.filter((i) => i.st !== 'none').length }; }).filter((x) => x.n);
  const days = backupAgeDays(S.settings.lastBackup);
  const nag = S.entries.size > 0 && (days === null || days >= 7)
    ? `<div class="card warn"><p>${days === null ? 'Aún no has guardado una copia de seguridad.' : `Hace ${days} días que no guardas una copia de seguridad.`}</p><button class="btn small" data-a="goBackup">Hacer copia ahora</button></div>` : '';

  const ws = weekStart(date), we = addDays(ws, 6), upTo = we > now ? now : we;
  const wk = summary(S.habits, S.entries, ws, upTo);
  const ser = dailySeries(S.habits, S.entries, ws, we);
  const letters = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  const chart = barChart(ser.map((d, i) => ({ label: letters[i], value: d.date > now ? null : d.pct, title: d.date, hl: d.date === date })), { h: 120 });

  return `${nag}
  <header class="top"><p class="muted">${isToday ? greeting(new Date().getHours()) : 'Estás viendo otro día'}</p>
    <h1>${esc(fmtDateLong(date))}</h1>
    ${isToday ? `<p class="focus">${FOCUS[parseKey(date).getDate() % FOCUS.length]}</p>` : `<button class="btn small" data-a="goToday">Volver a hoy</button>`}
    ${dayNav(date, isToday ? 'Hoy' : 'Registro retroactivo')}</header>
  <section class="card hero"><div>${ringSvg(ds.pct)}</div>
    <div class="stats">${ds.scheduled ? `<div><b>${ds.full}</b><span>Objetivo</span></div><div><b>${ds.min}</b><span>Mínimo</span></div><div><b>${ds.scheduled - ds.done}</b><span>Pendientes</span></div>`
      : `<p class="muted">${date < firstStart ? `Tus hábitos empiezan el ${esc(fmtShort(firstStart))}. Para registrar días anteriores, cambia la fecha de inicio del hábito (en Hábitos).` : 'No hay hábitos programados este día.'}</p>`}</div></section>
  ${prio.length ? `<section><h2>Prioridades del día</h2><div class="card list">${prio.map((i) => habitRow(i.h, date)).join('')}</div></section>` : ''}
  ${byCat.length ? `<section><h2>Por categoría</h2><div class="cats">${byCat.map((x) => `<button class="catcard" style="--c:${x.c.color}" data-a="goCat" data-v="${x.c.id}"><span>${x.c.name}</span><b>${x.d}/${x.n}</b>${pbar(x.d / x.n, x.c.color)}</button>`).join('')}</div></section>` : ''}
  <section><h2>Hábitos programados</h2>${items.length ? `<div class="card list">${items.map((i) => habitRow(i.h, date)).join('')}</div>` : '<div class="card"><p class="muted">Nada programado. Disfruta el descanso o registra algo extra desde "Registrar".</p></div>'}</section>
  ${flex.length ? `<section><h2>Metas de la semana</h2><div class="card list">${flex.map((h) => { const p = flexProgress(h, S.entries, date); return `<div class="wk" style="--c:${CAT[h.cat].color}"><button class="row-main" data-a="reg" data-id="${h.id}" data-date="${date}"><span class="row-name">${esc(h.name)}</span><span class="row-sub">${p.done} de ${p.target} esta semana</span></button>${pbar(Math.min(1, p.done / p.target), CAT[h.cat].color)}</div>`; }).join('')}</div></section>` : ''}
  <section class="card"><div class="split"><h2 class="inl">Esta semana</h2><b>${fmtPct(wk.pct)}</b></div>${chart}
    <p class="muted small">Cada barra es el cumplimiento del día. Sin barra = día sin hábitos programados o aún no llega.</p></section>
  <button class="fab" data-a="quickMenu">+ Registrar</button>`;
}

export const actions = {
  dayNav(el) { S.ui.date = addDays(S.ui.date, Number(el.dataset.d)); rerender(); },
  goToday() { S.ui.date = dkey(new Date()); rerender(); },
  goCat(el) { S.ui.tab = 'habitos'; S.ui.cat = el.dataset.v; rerender(); },
  goBackup() { S.ui.tab = 'yo'; S.ui.yo = 'backup'; rerender(); },
  quickMenu() {
    openSheet(`<h3>Registrar</h3><div class="btn-col">
      <button class="btn" data-a="qDiary">Diario del día</button>
      <button class="btn" data-a="qNewHabit">Nuevo hábito</button>
      <button class="btn" data-a="qWeekly">Revisión semanal</button>
      <button class="btn ghost" data-a="closeSheet">Cerrar</button></div>`);
  },
  qDiary() { closeSheet(); S.ui.tab = 'yo'; S.ui.yo = 'diario'; S.ui.diaryDate = S.ui.date; rerender(); },
  qNewHabit() { closeSheet(); openHabitForm(null); },
  qWeekly() { closeSheet(); S.ui.tab = 'progreso'; S.ui.progSub = 'semana'; S.ui.week = weekStart(dkey(new Date())); rerender(); },
};
