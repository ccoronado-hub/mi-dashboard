/* Pantalla PROGRESO: analítica, revisión semanal y revisión mensual. Todo se calcula con registros reales. */
import { S, saveReview } from '../store.js';
import { CATS, CAT, DOW, DOW_ORDER, dkey, addDays, addMonths, monthStart, monthEnd, weekStart, summary, dailySeries, dayStats, rankHabits, weekdayStats, weeksSeries, fmtPct, parseKey, TYPES } from '../domain/domain.js';
import { esc, fmtShort, fmtMonth, cap, fmtMin, rerender, autosaver, toast } from './helpers.js';
import { barChart } from './charts.js';
import { pbar, calendar, levelOf, ringSvg } from './components.js';

const rows = (list, color) => list.map((r) => `<div class="stat-row"><span>${esc(r.habit.name)}</span><b>${fmtPct(r.rate)}</b><small>${r.done}/${r.scheduled}</small></div>`).join('') || '<p class="muted small">Aún no hay suficientes datos (mínimo 3 oportunidades por hábito).</p>';
const catBars = (s) => CATS.filter((c) => s.byCat[c.id]).map((c) => `<div class="catbar"><span>${c.name}</span><b>${fmtPct(s.byCat[c.id].pct)}</b>${pbar(s.byCat[c.id].pct, c.color)}</div>`).join('') || '<p class="muted small">Sin datos en este periodo.</p>';
const minutesBlock = (s) => s.totalMinutes ? `<div class="card"><div class="split"><span>Tiempo registrado</span><b>${fmtMin(s.totalMinutes)}</b></div>${CATS.filter((c) => s.minutes[c.id]).map((c) => `<div class="stat-row"><span>${c.name}</span><b>${fmtMin(s.minutes[c.id])}</b></div>`).join('')}<p class="muted small">Suma solo de hábitos de tipo duración.</p></div>` : '';

function diff(cur, prev, unit) {
  if (cur == null || prev == null) return `Sin datos suficientes de ${unit} anterior para comparar.`;
  const d = Math.round((cur - prev) * 100);
  return d === 0 ? `Igual que ${unit} anterior.` : `${d > 0 ? '+' : ''}${d} puntos frente a ${unit} anterior.`;
}

function journalAvg(from, to) {
  let m = 0, mn = 0, e = 0, en = 0;
  for (let k = from; k <= to; k = addDays(k, 1)) { const j = S.journal.get(k); if (!j) continue; if (j.mood) { m += j.mood; mn++; } if (j.energy) { e += j.energy; en++; } }
  return { mood: mn ? m / mn : null, moodN: mn, energy: en ? e / en : null, energyN: en };
}

function summaryText(cur, prev, unit, j) {
  if (!cur.scheduled) return 'No hay registros programados en este periodo, así que no se puede generar un resumen.';
  const r = rankHabits(cur.perHabit, 2), out = [];
  out.push(`Cumpliste ${cur.done} de ${cur.scheduled} registros programados (${fmtPct(cur.pct)}): ${cur.full} al objetivo y ${cur.min} con versión mínima.`);
  out.push(diff(cur.pct, prev.pct, unit));
  if (r.best[0]) out.push(`Hábito más constante: ${r.best[0].habit.name} (${fmtPct(r.best[0].rate)}).`);
  if (r.neglected[0]) out.push(`Más descuidado: ${r.neglected[0].habit.name} (${fmtPct(r.neglected[0].rate)}).`);
  if (j.mood != null) out.push(`Ánimo promedio ${j.mood.toFixed(1)}/5 en ${j.moodN} día(s) con diario${j.energy != null ? `; energía ${j.energy.toFixed(1)}/5` : ''}.`);
  return out.join(' ');
}

function tabs() { return `<div class="seg">${[['resumen', 'Resumen'], ['semana', 'Semana'], ['mes', 'Mes']].map(([k, t]) => `<button class="${S.ui.progSub === k ? 'on' : ''}" data-a="progSub" data-v="${k}">${t}</button>`).join('')}</div>`; }

function resumen() {
  const now = dkey(new Date()), n = S.ui.range, from = addDays(now, -(n - 1));
  const s = summary(S.habits, S.entries, from, now), rk = rankHabits(s.perHabit);
  const sn = Math.min(n, 30), ser = dailySeries(S.habits, S.entries, addDays(now, -(sn - 1)), now);
  const chart = barChart(ser.map((d) => ({ label: String(parseKey(d.date).getDate()), value: d.pct, title: d.date })), { labelEvery: sn > 14 ? 5 : 1, h: 140 });
  const wk = weeksSeries(S.habits, S.entries, now, 8);
  const wchart = barChart(wk.map((w, i) => ({ label: fmtShort(w.start).replace(' ', ' '), value: w.pct, title: 'Semana del ' + w.start, hl: i === wk.length - 1 })), { labelEvery: 2, h: 140 });
  const wd = weekdayStats(S.habits, S.entries, addDays(now, -55), now), el = wd.filter((x) => x.scheduled >= 3);
  const bestD = el.length ? el.reduce((a, b) => (b.pct > a.pct ? b : a)) : null, worstD = el.length ? el.reduce((a, b) => (b.pct < a.pct ? b : a)) : null;
  const month = S.ui.cal.prog || monthStart(now);
  const cal = calendar('prog', month, (k) => (k > now ? null : { level: levelOf(dayStats(S.habits, S.entries, k).pct) }), S.ui.date, 'goDayHoy');
  const hab = new Map(S.habits.map((h) => [h.id, h]));
  const hist = [...S.entries.values()].sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt - a.updatedAt).slice(0, 20);
  return `<div class="chips">${[7, 28, 90].map((r) => `<button class="chip ${n === r ? 'on' : ''}" data-a="setRange" data-v="${r}">${r} días</button>`).join('')}</div>
  <section class="card hero"><div>${ringSvg(s.pct, 112)}</div><div class="stats"><div><b>${s.full}</b><span>Objetivo</span></div><div><b>${s.min}</b><span>Mínimo</span></div><div><b>${Math.max(0, s.scheduled - s.done)}</b><span>Sin hacer</span></div></div></section>
  ${s.scheduled ? '' : '<div class="card"><p class="muted">Todavía no hay hábitos programados en este periodo. Las gráficas aparecerán cuando registres actividad.</p></div>'}
  <section class="card"><h2 class="inl">Cumplimiento diario</h2>${chart}</section>
  <section class="card"><h2 class="inl">Comparación entre semanas</h2>${wchart}<p class="muted small">Cada barra es una semana (lunes a domingo); la última llega hasta hoy.</p></section>
  <section class="card"><h2 class="inl">Por categoría</h2>${catBars(s)}</section>
  <section class="card"><h2 class="inl">Más constantes</h2>${rows(rk.best)}<h2 class="inl gap">Los estoy descuidando</h2>${rows(rk.neglected)}</section>
  <section class="card"><h2 class="inl">Constancia por día de la semana</h2>${barChart(DOW_ORDER.map((d) => ({ label: DOW[d], value: wd[d].pct, title: DOW[d] })), { h: 130 })}
    <p class="muted small">${bestD ? `Más constante: ${DOW[bestD.dow]} (${fmtPct(bestD.pct)}). Menos constante: ${DOW[worstD.dow]} (${fmtPct(worstD.pct)}). Últimas 8 semanas.` : 'Faltan datos para comparar días (mínimo 3 oportunidades por día).'}</p></section>
  ${minutesBlock(s)}
  <section class="card"><h2 class="inl">Calendario</h2>${cal}<p class="muted small">Toca un día para verlo o registrarlo. Más color = más cumplimiento; sin color = sin hábitos programados.</p></section>
  <section><h2>Historial de registros</h2><div class="card list">${hist.length ? hist.map((e) => { const h = hab.get(e.habitId); return `<div class="row"><span class="row-main"><span class="row-name">${esc(h ? h.name : '(eliminado)')}</span><span class="row-sub">${esc(fmtShort(e.date))}${e.value != null && h && h.type !== 'text' ? ' · ' + e.value : ''}</span></span><span class="pill ${e.state}">${e.state === 'full' ? 'Hecho' : e.state === 'min' ? 'Mínimo' : 'Parcial'}</span></div>`; }).join('') : '<p class="muted">Aún no hay registros.</p>'}</div></section>`;
}

const WQ = [['q1', '¿Qué hice bien?'], ['q2', '¿Qué hábitos mantuve?'], ['q3', '¿Qué actividades descuidé?'], ['q4', '¿Qué dificultades tuve?'], ['q5', '¿Qué quiero mejorar?'], ['q6', '¿Qué objetivos estableceré para la próxima semana?']];
const MQ = [['m1', '¿Qué aprendí este mes?'], ['m2', '¿Qué funcionó y qué no?'], ['m3', 'Objetivos del próximo mes']];
const form = (id, qs) => { const r = S.reviews.get(id) || {}; return `<div id="rform" data-id="${id}">${qs.map(([f, q]) => `<label>${esc(q)}<textarea rows="3" data-in="reviewField" data-f="${f}">${esc(r[f] || '')}</textarea></label>`).join('')}</div>`; };

function semana() {
  const now = dkey(new Date()), ws = S.ui.week || weekStart(now), we = addDays(ws, 6), to = we > now ? now : we;
  const cur = summary(S.habits, S.entries, ws, to), pw = addDays(ws, -7), prev = summary(S.habits, S.entries, pw, addDays(ws, -1));
  const rk = rankHabits(cur.perHabit, 2), j = journalAvg(ws, to);
  return `<div class="daynav"><button class="icon-btn" data-a="weekNav" data-d="-1" aria-label="Semana anterior">‹</button><span>${esc(fmtShort(ws))} – ${esc(fmtShort(we))}</span><button class="icon-btn" data-a="weekNav" data-d="1" aria-label="Semana siguiente">›</button></div>
  <section class="card hero"><div>${ringSvg(cur.pct, 112)}</div><div class="stats"><div><b>${cur.full}</b><span>Objetivo</span></div><div><b>${cur.min}</b><span>Mínimo</span></div><div><b>${Math.max(0, cur.scheduled - cur.done)}</b><span>Sin hacer</span></div></div></section>
  <section class="card"><h2 class="inl">Resumen de la semana</h2><p>${esc(summaryText(cur, prev, 'la semana', j))}</p>${we > now ? '<p class="muted small">La semana aún no termina: el resumen llega hasta hoy.</p>' : ''}</section>
  <section class="card"><h2 class="inl">Por categoría</h2>${catBars(cur)}</section>
  <section class="card"><h2 class="inl">Mejor cumplidos</h2>${rows(rk.best)}<h2 class="inl gap">Descuidados</h2>${rows(rk.neglected)}</section>
  ${minutesBlock(cur)}
  <section><h2>Tu revisión</h2><div class="card">${form('W' + ws, WQ)}<p class="muted small">Se guarda automáticamente.</p></div></section>`;
}

function mes() {
  const now = dkey(new Date()), ms = S.ui.month || monthStart(now), me = monthEnd(ms), to = me > now ? now : me;
  const cur = summary(S.habits, S.entries, ms, to), pm = addMonths(ms, -1), prev = summary(S.habits, S.entries, pm, monthEnd(pm));
  const rk = rankHabits(cur.perHabit, 2), j = journalAvg(ms, to);
  const wk = weeksSeries(S.habits, S.entries, to, 5);
  return `<div class="daynav"><button class="icon-btn" data-a="monthNav" data-d="-1" aria-label="Mes anterior">‹</button><span>${esc(cap(fmtMonth(ms)))}</span><button class="icon-btn" data-a="monthNav" data-d="1" aria-label="Mes siguiente">›</button></div>
  <section class="card hero"><div>${ringSvg(cur.pct, 112)}</div><div class="stats"><div><b>${fmtPct(prev.pct)}</b><span>Mes anterior</span></div><div><b>${cur.done}</b><span>Cumplidos</span></div><div><b>${cur.scheduled}</b><span>Programados</span></div></div></section>
  <section class="card"><h2 class="inl">Resumen del mes</h2><p>${esc(summaryText(cur, prev, 'el mes', j))}</p></section>
  <section class="card"><h2 class="inl">Tendencia por semanas</h2>${barChart(wk.map((w) => ({ label: fmtShort(w.start).replace(' ', ' '), value: w.pct, title: 'Semana del ' + w.start })), { h: 130 })}</section>
  <section class="card"><h2 class="inl">Por categoría</h2>${catBars(cur)}<h2 class="inl gap">Frente al mes anterior</h2>${CATS.filter((c) => cur.byCat[c.id]).map((c) => `<div class="stat-row"><span>${c.name}</span><b>${fmtPct(cur.byCat[c.id].pct)}</b><small>${prev.byCat[c.id] ? 'antes ' + fmtPct(prev.byCat[c.id].pct) : 'sin dato previo'}</small></div>`).join('') || '<p class="muted small">Sin datos.</p>'}</section>
  <section class="card"><h2 class="inl">Mejor cumplidos</h2>${rows(rk.best)}<h2 class="inl gap">Descuidados</h2>${rows(rk.neglected)}</section>
  ${minutesBlock(cur)}
  <section><h2>Reflexión y objetivos</h2><div class="card">${form('M' + ms, MQ)}<p class="muted small">Se guarda automáticamente.</p></div></section>`;
}

export function render() {
  const body = S.ui.progSub === 'semana' ? semana() : S.ui.progSub === 'mes' ? mes() : resumen();
  return `<header class="top"><h1>Progreso</h1></header>${tabs()}${body}`;
}

const saveForm = autosaver(async () => {
  const f = document.getElementById('rform'); if (!f) return;
  const r = { ...(S.reviews.get(f.dataset.id) || { id: f.dataset.id, kind: f.dataset.id[0] === 'W' ? 'weekly' : 'monthly' }) };
  f.querySelectorAll('[data-f]').forEach((t) => { r[t.dataset.f] = t.value; });
  await saveReview(r);
});

export const inputs = { reviewField: () => saveForm.schedule() };
export const actions = {
  progSub(el) { S.ui.progSub = el.dataset.v; if (S.ui.progSub === 'semana' && !S.ui.week) S.ui.week = weekStart(dkey(new Date())); if (S.ui.progSub === 'mes' && !S.ui.month) S.ui.month = monthStart(dkey(new Date())); rerender(); },
  setRange(el) { S.ui.range = Number(el.dataset.v); rerender(); },
  weekNav(el) { S.ui.week = addDays(S.ui.week || weekStart(dkey(new Date())), 7 * Number(el.dataset.d)); rerender(); },
  monthNav(el) { S.ui.month = addMonths(S.ui.month || monthStart(dkey(new Date())), Number(el.dataset.d)); rerender(); },
  goDayHoy(el) { S.ui.date = el.dataset.v; S.ui.tab = 'hoy'; rerender(); },
};
