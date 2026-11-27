/* Componentes de interfaz reutilizables (devuelven HTML). */
import { S } from '../store.js';
import { CAT, dkey, parseKey, pad, fmtPct } from '../domain/domain.js';
import { esc, fmtMonth, icon } from './helpers.js';

export const unitOf = (h) => (h.type === 'duration' ? 'min' : h.unit || '');

export function ringSvg(p, size = 128) {
  const r = size / 2 - 9, c = 2 * Math.PI * r, off = p == null ? c : c * (1 - p), m = size / 2;
  return `<svg class="ring" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="Cumplimiento ${fmtPct(p)}">
    <circle class="ring-bg" cx="${m}" cy="${m}" r="${r}" fill="none" stroke-width="10"/>
    <circle class="ring-fg" cx="${m}" cy="${m}" r="${r}" fill="none" stroke-width="10" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${off}" transform="rotate(-90 ${m} ${m})"/>
    <text class="ring-t" x="${m}" y="${m + 8}" text-anchor="middle">${fmtPct(p)}</text></svg>`;
}

export const pbar = (p, color) => `<div class="pbar"><i style="width:${p == null ? 0 : Math.round(p * 100)}%;${color ? `background:${color}` : ''}"></i></div>`;

export function detailText(h, e) {
  if (h.type === 'numeric' || h.type === 'duration') {
    const u = unitOf(h);
    if (e && e.value != null) return h.goal ? `${e.value} / ${h.goal} ${u}` : `${e.value} ${u}`;
    return h.goal ? `Meta ${h.goal} ${u}` : 'Registrar ' + u;
  }
  if (h.type === 'scale') return e && e.value ? `Valor ${e.value} de 5` : 'Escala 1–5';
  if (h.type === 'text') return e && e.value ? String(e.value).slice(0, 42) : 'Texto';
  return e && e.state === 'min' && h.minText ? 'Mín: ' + h.minText : h.idealText || '';
}

/** Fila de hábito: el círculo registra en un toque (casilla) o abre el registro (otros tipos); el nombre siempre abre el registro. */
export function habitRow(h, date) {
  const e = S.entries.get(h.id + '|' + date), st = e ? e.state : 'none';
  const sub = [h.time, detailText(h, e)].filter(Boolean).join(' · ');
  const da = `data-id="${h.id}" data-date="${date}"`;
  return `<div class="row" style="--c:${CAT[h.cat].color}">
    <button class="chk ${st}" data-a="${h.type === 'checkbox' ? 'quick' : 'reg'}" ${da} aria-label="${esc(h.name)}">${st === 'full' ? icon('check') : ''}</button>
    <button class="row-main" data-a="reg" ${da}><span class="row-name">${esc(h.name)}${h.priority ? ' ★' : ''}</span><span class="row-sub">${esc(sub)}</span></button>
    ${st === 'none' ? '' : `<span class="pill ${st}">${st === 'min' ? 'Mínimo' : 'Hecho'}</span>`}</div>`;
}

/** Calendario mensual. mark(k) devuelve { level: 1-4 | null, dot: bool } */
export function calendar(id, month, mark, selected, action) {
  const first = parseKey(month), lead = (first.getDay() + 6) % 7;
  const dim = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate(), today = dkey(new Date());
  let cells = '<span></span>'.repeat(lead);
  for (let d = 1; d <= dim; d++) {
    const k = `${month.slice(0, 8)}${pad(d)}`, m = mark(k) || {};
    const cls = ['day', m.level ? 'h' + m.level : '', k === selected ? 'sel' : '', k === today ? 'today' : ''].filter(Boolean).join(' ');
    cells += `<button class="${cls}" data-a="${action}" data-v="${k}" aria-label="${k}">${d}${m.dot ? '<i></i>' : ''}</button>`;
  }
  return `<div class="cal"><div class="cal-head"><button class="icon-btn" data-a="calNav" data-id="${id}" data-d="-1" aria-label="Mes anterior">${icon('back')}</button>
    <strong>${esc(fmtMonth(month))}</strong><button class="icon-btn" data-a="calNav" data-id="${id}" data-d="1" aria-label="Mes siguiente">${icon('next')}</button></div>
    <div class="cal-grid"><b>L</b><b>M</b><b>M</b><b>J</b><b>V</b><b>S</b><b>D</b>${cells}</div></div>`;
}

export const levelOf = (p) => (p == null ? null : p >= 1 ? 4 : p >= 0.67 ? 3 : p >= 0.34 ? 2 : 1);

export const dayNav = (date, label) => `<div class="daynav"><button class="icon-btn" data-a="dayNav" data-d="-1" aria-label="Día anterior">${icon('back')}</button>
  <span>${esc(label)}</span><button class="icon-btn" data-a="dayNav" data-d="1" aria-label="Día siguiente">${icon('next')}</button></div>`;
