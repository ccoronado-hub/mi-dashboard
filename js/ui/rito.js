/* Pantalla RITO: paseos, cuidados, veterinario, observaciones e historial. */
import { S } from '../store.js';
import { CAT, dkey, addDays, dayStats, summary, fmtPct, flexProgress } from '../domain/domain.js';
import { esc, fmtDateLong, fmtShort, fmtMin, rerender } from './helpers.js';
import { habitRow, dayNav, pbar } from './components.js';
import { VET_TYPES } from './items.js';

export function render() {
  const date = S.ui.date, now = dkey(new Date()), isToday = date === now;
  const hs = S.habits.filter((h) => h.cat === 'rito');
  const act = hs.filter((h) => h.status === 'active');
  const ds = dayStats(act, S.entries, date);
  const flex = act.filter((h) => h.freq === 'weekly' && date >= h.startDate);
  const paseos = act.filter((h) => h.tag === 'paseo');
  const pDone = paseos.filter((h) => ((S.entries.get(h.id + '|' + date) || {}).state || 'none') !== 'none').length;
  const pMin = paseos.reduce((a, h) => a + (Number((S.entries.get(h.id + '|' + date) || {}).value) || 0), 0);
  const w = summary(act, S.entries, addDays(now, -6), now);
  const vets = S.items.filter((i) => i.kind === 'vet').sort((a, b) => (a.status === 'done') - (b.status === 'done') || (a.date || '9999').localeCompare(b.date || '9999'));
  const notes = S.items.filter((i) => i.kind === 'ritonote').sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  const hist = []; for (let k = now; hist.length < 10 && k >= addDays(now, -30); k = addDays(k, -1)) { const d = dayStats(act, S.entries, k); if (d.scheduled && k !== date) hist.push({ k, d }); }

  const body = !hs.length ? '<div class="card"><p class="muted">Aún no tienes hábitos de Rito. Créalos en la pestaña Hábitos (categoría Rito) o carga los ejemplos desde Hoy.</p></div>' : `
  <section class="card"><div class="split"><span>Paseos de ${isToday ? 'hoy' : 'este día'}</span><b>${paseos.length ? `${pDone} de ${paseos.length}` : '—'}</b></div>
    ${paseos.length ? pbar(pDone / paseos.length, CAT.rito.color) : ''}<p class="muted small">${paseos.length ? `${fmtMin(pMin)} registrados` : 'Marca un hábito de Rito como paseo para contarlo aquí.'}</p>
    <div class="split"><span>Cumplimiento de Rito · 7 días</span><b>${fmtPct(w.pct)}</b></div>${pbar(w.pct, CAT.rito.color)}</section>
  <h2>Cuidados del día</h2>${ds.items.length ? `<div class="card list">${ds.items.sort((a, b) => (a.h.time || '99').localeCompare(b.h.time || '99')).map((i) => habitRow(i.h, date)).join('')}</div>` : '<div class="card"><p class="muted">Nada programado para este día.</p></div>'}
  ${flex.length ? `<div class="card list">${flex.map((h) => { const p = flexProgress(h, S.entries, date); return `<div class="wk"><button class="row-main" data-a="reg" data-id="${h.id}" data-date="${date}"><span class="row-name">${esc(h.name)}</span><span class="row-sub">${p.done} de ${p.target} esta semana</span></button></div>`; }).join('')}</div>` : ''}`;

  return `<header class="top"><h1>Rito</h1><p class="muted">${esc(fmtDateLong(date))}</p>${dayNav(date, isToday ? 'Hoy' : 'Registro retroactivo')}</header>${body}
  <div class="split"><h2 class="inl">Veterinario y cuidados</h2><button class="btn small" data-a="newItem" data-kind="vet">+ Agregar</button></div>
  ${vets.length ? `<div class="card list">${vets.map((i) => `<div class="row"><button class="chk ${i.status === 'done' ? 'full' : 'none'}" style="--c:${CAT.rito.color}" data-a="toggleItem" data-id="${i.id}" aria-label="Marcar realizado">${i.status === 'done' ? '✓' : ''}</button>
    <button class="row-main" data-a="editItem" data-kind="vet" data-id="${i.id}"><span class="row-name">${esc(i.title)}</span><span class="row-sub">${esc([VET_TYPES[i.type], i.date ? fmtShort(i.date) : 'sin fecha'].join(' · '))}</span></button></div>`).join('')}</div>` : '<div class="card"><p class="muted">Sin citas ni cuidados registrados.</p></div>'}
  <div class="split"><h2 class="inl">Observaciones</h2><button class="btn small" data-a="newItem" data-kind="ritonote">+ Agregar</button></div>
  ${notes.length ? `<div class="card list">${notes.map((i) => `<button class="row" data-a="editItem" data-kind="ritonote" data-id="${i.id}"><span class="row-main"><span class="row-sub">${esc(fmtShort(i.date))}</span><span class="row-name wrap">${esc(i.notes)}</span></span></button>`).join('')}</div>` : '<div class="card"><p class="muted">Sin observaciones todavía.</p></div>'}
  ${hist.length ? `<h2>Historial reciente</h2><div class="card list">${hist.map(({ k, d }) => `<button class="row" data-a="goDay" data-v="${k}"><span class="row-main"><span class="row-name">${esc(fmtShort(k))}</span><span class="row-sub">${d.done} de ${d.scheduled} cuidados</span></span><span class="pill ${d.pct >= 1 ? 'full' : d.pct > 0 ? 'min' : ''}">${fmtPct(d.pct)}</span></button>`).join('')}</div>` : ''}`;
}

export const actions = { goDay(el) { S.ui.date = el.dataset.v; window.scrollTo(0, 0); rerender(); } };
