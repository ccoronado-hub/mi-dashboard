/* Elementos genéricos: citas veterinarias (vet), observaciones de Rito (ritonote) y aprendizaje (learning). */
import { S, saveItem, deleteItem } from '../store.js';
import { uid, dkey } from '../domain/domain.js';
import { esc, openSheet, closeSheet, rerender, toast, confirmSheet } from './helpers.js';

export const LEARN_TYPES = { curso: 'Curso', clase: 'Clase', lectura: 'Lectura', habilidad: 'Habilidad', objetivo: 'Objetivo de aprendizaje' };
export const VET_TYPES = { cita: 'Cita veterinaria', vacuna: 'Vacuna', tratamiento: 'Tratamiento', cuidado: 'Cuidado' };
const STATUS = { pending: 'Pendiente', doing: 'En curso', done: 'Completado' };
const opts = (o, sel) => Object.entries(o).map(([k, v]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${esc(v)}</option>`).join('');

export function openItem(kind, id) {
  const it = id ? S.items.find((x) => x.id === id) : { id: '', kind, title: '', type: kind === 'vet' ? 'cita' : 'curso', status: 'pending', date: kind === 'ritonote' ? S.ui.date : '', due: '', measurable: '', notes: '' };
  if (!it) return;
  let f = '';
  if (kind === 'vet') f = `<label>¿Qué es?<input id="i-title" value="${esc(it.title)}" placeholder="Ej. Control anual"></label>
    <label>Tipo<select id="i-type">${opts(VET_TYPES, it.type)}</select></label>
    <label>Fecha<input id="i-date" type="date" value="${esc(it.date)}"></label>
    <label>Estado<select id="i-status">${opts({ pending: 'Pendiente', done: 'Realizado' }, it.status)}</select></label>
    <label>Notas<textarea id="i-notes" rows="3">${esc(it.notes)}</textarea></label>`;
  else if (kind === 'ritonote') f = `<label>Fecha<input id="i-date" type="date" value="${esc(it.date)}"></label>
    <label>Observación<textarea id="i-notes" rows="5" placeholder="Comportamiento, apetito, energía, salud…">${esc(it.notes)}</textarea></label>`;
  else f = `<label>Título<input id="i-title" value="${esc(it.title)}" placeholder="Ej. Curso de analítica web"></label>
    <label>Tipo<select id="i-type">${opts(LEARN_TYPES, it.type)}</select></label>
    <label>Estado<select id="i-status">${opts(STATUS, it.status)}</select></label>
    <label>Meta medible (opcional)<input id="i-meas" value="${esc(it.measurable)}" placeholder="Ej. 20 horas, 8 módulos"></label>
    <label>Fecha límite (opcional)<input id="i-due" type="date" value="${esc(it.due)}"></label>
    <label>Notas<textarea id="i-notes" rows="3">${esc(it.notes)}</textarea></label>`;
  const title = { vet: 'Veterinario y cuidados', ritonote: 'Observación de Rito', learning: 'Aprendizaje' }[kind];
  openSheet(`<h3>${title}</h3><div id="iform" data-kind="${kind}" data-id="${it.id}">${f}</div>
    <div class="btn-col"><button class="btn primary" data-a="saveItem">Guardar</button>
    ${it.id ? '<button class="btn danger-ghost" data-a="delItem">Eliminar</button>' : ''}<button class="btn ghost" data-a="closeSheet">Cancelar</button></div>`);
}

const val = (id) => { const e = document.getElementById(id); return e ? e.value.trim() : ''; };

export const actions = {
  newItem: (el) => openItem(el.dataset.kind),
  editItem: (el) => openItem(el.dataset.kind, el.dataset.id),
  async saveItem() {
    const f = document.getElementById('iform'), kind = f.dataset.kind;
    const old = f.dataset.id ? S.items.find((x) => x.id === f.dataset.id) : null;
    const it = { ...(old || { id: uid(), kind, createdAt: Date.now() }), kind };
    if (kind === 'ritonote') { it.date = val('i-date') || dkey(new Date()); it.notes = val('i-notes'); if (!it.notes) return toast('Escribe la observación'); }
    else {
      it.title = val('i-title'); if (!it.title) return toast('Escribe un título');
      it.type = val('i-type'); it.status = val('i-status'); it.notes = val('i-notes');
      if (kind === 'vet') it.date = val('i-date'); else { it.measurable = val('i-meas'); it.due = val('i-due'); }
      if (it.status === 'done' && !it.completedAt) it.completedAt = dkey(new Date());
      if (it.status !== 'done') it.completedAt = '';
    }
    await saveItem(it); closeSheet(); rerender(); toast('Guardado');
  },
  async delItem() {
    const id = document.getElementById('iform').dataset.id;
    if (await confirmSheet({ title: '¿Eliminar este elemento?', text: 'Esta acción no se puede deshacer.', ok: 'Eliminar', danger: true })) { await deleteItem(id); rerender(); }
  },
  async toggleItem(el) {
    const it = S.items.find((x) => x.id === el.dataset.id); if (!it) return;
    it.status = it.status === 'done' ? 'pending' : 'done'; it.completedAt = it.status === 'done' ? dkey(new Date()) : '';
    await saveItem(it); rerender();
  },
};
