/* Hoja de registro de un hábito en una fecha (1-2 toques). Permite registrar días anteriores. */
import { S, setEntry } from '../store.js';
import { CAT, stateFromValue } from '../domain/domain.js';
import { esc, openSheet, closeSheet, rerender, toast, fmtDateLong } from './helpers.js';
import { unitOf } from './components.js';

const find = (id) => S.habits.find((h) => h.id === id);

export function openRegistro(hid, date) {
  const h = find(hid); if (!h) return;
  const e = S.entries.get(hid + '|' + date), st = e ? e.state : 'none';
  const da = `data-id="${hid}" data-date="${date}"`;
  let body = '';
  if (h.type === 'checkbox') {
    const opt = (v, t, s) => `<button class="opt ${st === v ? 'on' : ''}" data-a="setState" ${da} data-v="${v}"><b>${t}</b><span>${esc(s)}</span></button>`;
    body = `<div class="btn-col">${opt('full', 'Objetivo', h.idealText || 'Lo hice completo')}${opt('min', 'Versión mínima', h.minText || 'Una versión reducida')}${opt('none', 'No realizado', '')}</div>`;
  } else if (h.type === 'numeric' || h.type === 'duration') {
    const step = h.type === 'duration' ? 5 : h.unit === 'h' ? 0.5 : 1, u = unitOf(h);
    const hint = [h.goal ? `Objetivo: ${h.goal} ${u}` : '', h.minGoal ? `Mínimo: ${h.minGoal} ${u}` : ''].filter(Boolean).join(' · ');
    body = `<div class="stepper"><button class="btn" data-a="step" data-d="-${step}" aria-label="Menos">−</button>
      <input id="reg-val" type="number" inputmode="decimal" min="0" step="any" placeholder="0" value="${e && e.value != null ? esc(e.value) : ''}">
      <button class="btn" data-a="step" data-d="${step}" aria-label="Más">+</button></div>
      <p class="muted center">${esc(u)}${hint ? ' · ' + esc(hint) : ''}</p>
      <div class="btn-col"><button class="btn primary" data-a="saveVal" ${da}>Guardar</button>${e ? `<button class="btn ghost" data-a="clearEntry" ${da}>Borrar registro</button>` : ''}</div>`;
  } else if (h.type === 'scale') {
    body = `<div class="scale">${[1, 2, 3, 4, 5].map((n) => `<button class="${e && Number(e.value) === n ? 'on' : ''}" data-a="saveScale" ${da} data-v="${n}">${n}</button>`).join('')}</div>
      <p class="muted center">1 = muy bajo · 5 = muy alto</p>${e ? `<div class="btn-col"><button class="btn ghost" data-a="clearEntry" ${da}>Borrar registro</button></div>` : ''}`;
  } else {
    body = `<textarea id="reg-text" rows="5" placeholder="Escribe aquí">${esc(e && e.value ? e.value : '')}</textarea>
      <div class="btn-col"><button class="btn primary" data-a="saveText" ${da}>Guardar</button>${e ? `<button class="btn ghost" data-a="clearEntry" ${da}>Borrar registro</button>` : ''}</div>`;
  }
  const extra = [h.stack && 'Después de: ' + h.stack, h.intention].filter(Boolean).map(esc).join(' · ');
  openSheet(`<div class="sheet-head"><span class="dot" style="background:${CAT[h.cat].color}"></span><div><h3>${esc(h.name)}</h3><p class="muted">${esc(fmtDateLong(date))}${extra ? '<br>' + extra : ''}</p></div></div>${body}`);
}

const done = () => { closeSheet(); rerender(); };

export const actions = {
  reg: (el) => openRegistro(el.dataset.id, el.dataset.date),
  async quick(el) { // casilla: un toque alterna hecho / no hecho
    const { id, date } = el.dataset, cur = (S.entries.get(id + '|' + date) || {}).state || 'none';
    await setEntry(id, date, { state: cur === 'full' ? 'none' : 'full' }); rerender();
  },
  async setState(el) { await setEntry(el.dataset.id, el.dataset.date, { state: el.dataset.v }); done(); },
  step(el) {
    const i = document.getElementById('reg-val'); const v = Number(i.value || 0) + Number(el.dataset.d);
    i.value = Math.max(0, Math.round(v * 100) / 100);
  },
  async saveVal(el) {
    const h = find(el.dataset.id), raw = document.getElementById('reg-val').value;
    if (raw === '') return actions.clearEntry(el);
    const v = Number(raw); if (!(v >= 0)) return toast('Escribe un número válido');
    const state = stateFromValue(h, v);
    await setEntry(h.id, el.dataset.date, { state, value: v }); done();
    toast(state === 'full' ? 'Objetivo cumplido' : state === 'min' ? 'Versión mínima cumplida' : 'Guardado; aún no llega al mínimo');
  },
  async saveScale(el) { await setEntry(el.dataset.id, el.dataset.date, { state: 'full', value: Number(el.dataset.v) }); done(); },
  async saveText(el) {
    const h = find(el.dataset.id), t = document.getElementById('reg-text').value.trim();
    await setEntry(h.id, el.dataset.date, { state: stateFromValue(h, t), value: t || null }); done();
  },
  async clearEntry(el) { await setEntry(el.dataset.id, el.dataset.date, { state: 'none' }); done(); },
};
