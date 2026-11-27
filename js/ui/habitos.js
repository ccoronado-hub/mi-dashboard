/* Pantalla HÁBITOS: lista por categoría y formulario de alta/edición. */
import { S, saveHabit, deleteHabit } from '../store.js';
import { CATS, CAT, TYPES, DOW, DOW_ORDER, newHabit, dkey, addDays, summary, fmtPct } from '../domain/domain.js';
import { esc, openSheet, closeSheet, rerender, toast, confirmSheet } from './helpers.js';
import { pbar } from './components.js';

export const freqLabel = (h) => h.freq === 'daily' ? 'Todos los días' : h.freq === 'weekly' ? `${h.timesPerWeek} veces por semana` : DOW_ORDER.filter((d) => (h.days || []).includes(d)).map((d) => DOW[d]).join(' · ');

export function render() {
  const cat = S.ui.cat, list = S.habits.filter((h) => cat === 'all' || h.cat === cat);
  const now = dkey(new Date());
  const s = summary(list.filter((h) => h.status === 'active'), S.entries, addDays(now, -6), now);
  const row = (h) => `<button class="row hrow" style="--c:${CAT[h.cat].color}" data-a="editHabit" data-id="${h.id}">
    <span class="dot"></span><span class="row-main"><span class="row-name">${esc(h.name)}${h.priority ? ' ★' : ''}</span>
    <span class="row-sub">${esc([CAT[h.cat].name, freqLabel(h), h.time].filter(Boolean).join(' · '))}</span></span></button>`;
  const grp = (st, title) => { const l = list.filter((h) => h.status === st); return l.length ? `<h2>${title}</h2><div class="card list">${l.map(row).join('')}</div>` : ''; };
  return `<header class="top"><h1>Hábitos</h1></header>
  <div class="chips">${[{ id: 'all', name: 'Todas' }, ...CATS].map((c) => `<button class="chip ${cat === c.id ? 'on' : ''}" ${c.color ? `style="--c:${c.color}"` : ''} data-a="setCat" data-v="${c.id}">${c.name}</button>`).join('')}</div>
  <section class="card"><div class="split"><span>${cat === 'all' ? 'Todas las categorías' : CAT[cat].name} · últimos 7 días</span><b>${fmtPct(s.pct)}</b></div>${pbar(s.pct, cat === 'all' ? null : CAT[cat].color)}
    <p class="muted small">${s.scheduled ? `${s.done} de ${s.scheduled} registros programados cumplidos` : 'Sin datos todavía en este periodo.'}</p></section>
  <button class="btn primary wide" data-a="newHabit">+ Nuevo hábito</button>
  ${list.length ? '' : '<div class="card"><p class="muted">No hay hábitos en esta categoría.</p></div>'}
  ${grp('active', 'Activos')}${grp('paused', 'Pausados')}${grp('archived', 'Archivados')}`;
}

export function openHabitForm(id) {
  const h = id ? S.habits.find((x) => x.id === id) : newHabit({ cat: S.ui.cat !== 'all' ? S.ui.cat : 'salud', order: S.habits.length });
  if (!h) return;
  const sel = (o, v) => Object.entries(o).map(([k, t]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${esc(t)}</option>`).join('');
  const num = (v) => (v == null || v === '' ? '' : esc(v));
  openSheet(`<h3>${id ? 'Editar hábito' : 'Nuevo hábito'}</h3>
  <div id="hform" data-id="${id || ''}" data-type="${h.type}" data-freq="${h.freq}">
    <label>Nombre<input id="f-name" value="${esc(h.name)}" placeholder="Ej. Rutina facial de mañana"></label>
    <label>Categoría<select id="f-cat">${sel(Object.fromEntries(CATS.map((c) => [c.id, c.name])), h.cat)}</select></label>
    <label>Descripción (opcional)<input id="f-desc" value="${esc(h.desc)}"></label>
    <label>Tipo de registro<select id="f-type" data-ch="formAttr" data-attr="type">${sel(TYPES, h.type)}</select></label>
    <div class="only-q"><div class="two"><label>Meta (ideal)<input id="f-goal" type="number" inputmode="decimal" min="0" step="any" value="${num(h.goal)}"></label>
      <label>Mínimo<input id="f-mingoal" type="number" inputmode="decimal" min="0" step="any" value="${num(h.minGoal)}"></label></div>
      <label class="only-n">Unidad<input id="f-unit" value="${esc(h.unit)}" placeholder="vasos, h, comidas…"></label></div>
    <div class="only-c"><label>Versión mínima<input id="f-mintext" value="${esc(h.minText)}" placeholder="Qué cuenta en un día difícil"></label>
      <label>Versión ideal<input id="f-idealtext" value="${esc(h.idealText)}" placeholder="Qué cuenta como objetivo completo"></label></div>
    <label>Frecuencia<select id="f-freq" data-ch="formAttr" data-attr="freq">${sel({ daily: 'Todos los días', days: 'Días de la semana', weekly: 'Veces por semana (flexible)' }, h.freq)}</select></label>
    <div class="only-days chips">${DOW_ORDER.map((d) => `<label class="chip ck"><input type="checkbox" name="fd" value="${d}" ${(h.days || []).includes(d) ? 'checked' : ''}><span>${DOW[d]}</span></label>`).join('')}</div>
    <label class="only-weekly">Veces por semana<input id="f-tpw" type="number" inputmode="numeric" min="1" max="7" value="${h.timesPerWeek || 3}"></label>
    <div class="two"><label>Hora<input id="f-time" type="time" value="${esc(h.time)}"></label>
      <label>Duración (min)<input id="f-dur" type="number" inputmode="numeric" min="0" value="${num(h.duration)}"></label></div>
    <label>Después de… (encadenar con una rutina)<input id="f-stack" value="${esc(h.stack)}" placeholder="Ej. Después de cepillarme los dientes"></label>
    <label>Cuándo, dónde y cómo<input id="f-intent" value="${esc(h.intention)}" placeholder="Ej. En el baño, con el kit sobre el lavamanos"></label>
    <div class="two"><label>Fecha de inicio<input id="f-start" type="date" value="${esc(h.startDate)}"></label>
      <label>Estado<select id="f-status">${sel({ active: 'Activo', paused: 'Pausado', archived: 'Archivado' }, h.status)}</select></label></div>
    <label class="ckrow"><input id="f-prio" type="checkbox" ${h.priority ? 'checked' : ''}> Marcar como prioritario ★</label>
  </div>
  <div class="btn-col"><button class="btn primary" data-a="saveHabit">Guardar</button>
    ${id ? '<button class="btn danger-ghost" data-a="delHabit">Eliminar</button>' : ''}<button class="btn ghost" data-a="closeSheet">Cancelar</button></div>`);
}

const v = (id) => document.getElementById(id).value.trim();
const n = (id) => { const x = v(id); return x === '' ? null : Number(x); };

export const actions = {
  setCat(el) { S.ui.cat = el.dataset.v; rerender(); },
  newHabit: () => openHabitForm(null),
  editHabit: (el) => openHabitForm(el.dataset.id),
  async saveHabit() {
    const f = document.getElementById('hform'), old = f.dataset.id ? S.habits.find((x) => x.id === f.dataset.id) : null;
    const h = { ...(old || newHabit({ order: S.habits.length })) };
    h.name = v('f-name'); h.cat = v('f-cat'); h.desc = v('f-desc'); h.type = v('f-type'); h.freq = v('f-freq');
    h.days = [...document.querySelectorAll('input[name=fd]:checked')].map((i) => Number(i.value));
    h.timesPerWeek = n('f-tpw') || 1; h.time = v('f-time'); h.duration = n('f-dur');
    h.goal = n('f-goal'); h.minGoal = n('f-mingoal'); h.unit = v('f-unit');
    h.minText = v('f-mintext'); h.idealText = v('f-idealtext'); h.stack = v('f-stack'); h.intention = v('f-intent');
    h.startDate = v('f-start') || dkey(new Date()); h.status = v('f-status'); h.priority = document.getElementById('f-prio').checked;
    if (!h.name) return toast('Escribe un nombre para el hábito');
    if (h.freq === 'days' && !h.days.length) return toast('Elige al menos un día de la semana');
    if (h.freq === 'weekly' && (h.timesPerWeek < 1 || h.timesPerWeek > 7)) return toast('Las veces por semana deben estar entre 1 y 7');
    if ((h.goal != null && h.goal < 0) || (h.minGoal != null && h.minGoal < 0)) return toast('Las metas no pueden ser negativas');
    if (h.goal != null && h.minGoal != null && h.minGoal > h.goal) return toast('El mínimo no puede superar la meta');
    await saveHabit(h); closeSheet(); rerender(); toast('Hábito guardado');
  },
  async delHabit() {
    const f = document.getElementById('hform'), h = S.habits.find((x) => x.id === f.dataset.id); if (!h) return;
    const n = [...S.entries.values()].filter((e) => e.habitId === h.id).length;
    if (await confirmSheet({ title: `¿Eliminar "${esc(h.name)}"?`, text: `Se borrarán también sus ${n} registros y no se puede deshacer. Si solo quieres dejar de verlo, <b>archívalo</b>: conserva tu historial.`, ok: 'Eliminar definitivamente', danger: true })) { await deleteHabit(h.id); rerender(); toast('Hábito eliminado'); }
  },
  formAttr(el) { document.getElementById('hform').dataset[el.dataset.attr] = el.value; },
};
