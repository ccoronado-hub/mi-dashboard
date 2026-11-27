/* Pantalla YO: diario, aprendizaje, copia de seguridad, recordatorios y ajustes. */
import { S, saveJournal, setSetting, replaceAllData } from '../store.js';
import { CAT, dkey, addDays, monthStart, backupAgeDays, SCHEMA_VERSION } from '../domain/domain.js';
import { esc, fmtDateLong, fmtShort, rerender, autosaver, toast, openSheet, confirmSheet, icon } from './helpers.js';
import { calendar, dayNav } from './components.js';
import { LEARN_TYPES } from './items.js';
import { exportJson, exportCsv, exportIcs, validateImport, countsOf, snapshot } from '../data/backup.js';

const VERSION = '1.0.0';
const back = (t) => `<header class="top"><button class="btn small ghost" data-a="yoGo" data-v="menu">${icon('back')} Volver</button><h1>${t}</h1></header>`;
const standalone = () => !!(navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches));

function menu() {
  const it = (v, t, s) => `<button class="row" data-a="yoGo" data-v="${v}"><span class="row-main"><span class="row-name">${t}</span><span class="row-sub">${s}</span></span>${icon('next')}</button>`;
  return `<header class="top"><h1>Yo</h1></header><div class="card list">
    ${it('diario', 'Diario personal', 'Ánimo, energía, logros y reflexiones')}
    ${it('aprendizaje', 'Aprendizaje', 'Cursos, clases y objetivos')}
    ${it('backup', 'Copia de seguridad', 'Exportar, importar y estadísticas en CSV')}
    ${it('recordatorios', 'Recordatorios', 'Alarmas en Calendario de iPhone')}
    ${it('ajustes', 'Apariencia y ajustes', 'Tema, ejemplos y datos')}</div>`;
}

/* ---------- Diario ---------- */
const MOOD = ['Muy bajo', 'Bajo', 'Neutro', 'Bien', 'Muy bien'];
function diario() {
  const k = S.ui.diaryDate, j = S.journal.get(k) || {}, now = dkey(new Date());
  const month = S.ui.cal.diary || monthStart(k);
  const cal = calendar('diary', month, (d) => { const x = S.journal.get(d); return x && (x.mood || x.energy || x.wins || x.diff || x.reflection || x.learn) ? { dot: true } : null; }, k, 'diaryDay');
  const scale = (f, t) => `<div class="field"><span class="lbl">${t}</span><div class="scale">${[1, 2, 3, 4, 5].map((n) => `<button class="${j[f] === n ? 'on' : ''}" data-a="setScale" data-f="${f}" data-v="${n}" aria-label="${MOOD[n - 1]}">${n}</button>`).join('')}</div><span class="muted small">${j[f] ? MOOD[j[f] - 1] : '1 = muy bajo · 5 = muy alto'}</span></div>`;
  const ta = (f, t) => `<label>${t}<textarea rows="3" data-in="diaryField" data-f="${f}">${esc(j[f] || '')}</textarea></label>`;
  const recent = [...S.journal.values()].filter((x) => x.wins || x.diff || x.reflection || x.learn).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  return `${back('Diario')}${cal}
  <div class="daynav"><button class="icon-btn" data-a="diaryNav" data-d="-1" aria-label="Día anterior">${icon('back')}</button><span>${esc(fmtDateLong(k))}</span><button class="icon-btn" data-a="diaryNav" data-d="1" aria-label="Día siguiente">${icon('next')}</button></div>
  <div class="card" id="jform" data-date="${k}">${scale('mood', 'Estado de ánimo')}${scale('energy', 'Nivel de energía')}
    ${ta('wins', 'Logros del día')}${ta('diff', 'Dificultades')}${ta('reflection', 'Reflexiones')}${ta('learn', 'Aprendizajes')}<p class="muted small">Se guarda automáticamente.</p></div>
  ${recent.length ? `<h2>Entradas recientes</h2><div class="card list">${recent.map((x) => `<button class="row" data-a="diaryDay" data-v="${x.date}"><span class="row-main"><span class="row-sub">${esc(fmtShort(x.date))}</span><span class="row-name wrap">${esc((x.reflection || x.wins || x.diff || x.learn).slice(0, 90))}</span></span></button>`).join('')}</div>` : ''}`;
}

/* ---------- Aprendizaje ---------- */
function aprendizaje() {
  const f = S.ui.learnFilter, all = S.items.filter((i) => i.kind === 'learning');
  const list = all.filter((i) => f === 'all' || (f === 'done' ? i.status === 'done' : i.status !== 'done')).sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));
  const done = all.filter((i) => i.status === 'done').length;
  return `${back('Aprendizaje')}
  <div class="chips">${[['open', 'Pendientes'], ['done', 'Completados'], ['all', 'Todos']].map(([k, t]) => `<button class="chip ${f === k ? 'on' : ''}" data-a="learnFilter" data-v="${k}">${t}</button>`).join('')}</div>
  <p class="muted">${all.length ? `${done} de ${all.length} completados` : 'Aún no has agregado nada.'}</p>
  <button class="btn primary wide" data-a="newItem" data-kind="learning">+ Agregar curso, clase u objetivo</button>
  ${list.length ? `<div class="card list">${list.map((i) => `<div class="row" style="--c:${CAT.desarrollo.color}"><button class="chk ${i.status === 'done' ? 'full' : 'none'}" data-a="toggleItem" data-id="${i.id}" aria-label="Marcar completado">${i.status === 'done' ? icon('check') : ''}</button>
    <button class="row-main" data-a="editItem" data-kind="learning" data-id="${i.id}"><span class="row-name">${esc(i.title)}</span><span class="row-sub">${esc([LEARN_TYPES[i.type], i.status === 'doing' ? 'En curso' : '', i.measurable, i.due ? 'hasta ' + fmtShort(i.due) : ''].filter(Boolean).join(' · '))}</span></button></div>`).join('')}</div>` : '<div class="card"><p class="muted">Nada en esta lista.</p></div>'}`;
}

/* ---------- Copia de seguridad ---------- */
function backup() {
  const d = backupAgeDays(S.settings.lastBackup), c = countsOf(snapshot());
  const st = d === null ? { t: 'Aún no has guardado una copia de seguridad.', c: 'warn' } : d >= 7 ? { t: `Última copia: hace ${d} días.`, c: 'warn' } : { t: d === 0 ? 'Última copia: hoy.' : `Última copia: hace ${d} día(s).`, c: 'ok' };
  const per = S.persisted === true ? 'Protegido contra borrado automático.' : S.persisted === false ? 'iOS podría liberar estos datos si falta espacio: haz copias con frecuencia.' : 'No se pudo comprobar la protección de almacenamiento.';
  return `${back('Copia de seguridad')}
  <section class="card ${st.c}"><b>${st.t}</b><p class="muted small">Guarda el archivo en Archivos o iCloud Drive. Si eliminas el ícono de la app, se borran sus datos: la copia es tu seguro.</p></section>
  <div class="btn-col"><button class="btn primary" data-a="expJson">Exportar todos los datos (JSON)</button>
    <button class="btn" data-a="pickImport">Importar copia (JSON)</button>
    <button class="btn" data-a="expCsv" data-v="registros">Exportar registros (CSV)</button>
    <button class="btn" data-a="expCsv" data-v="resumen">Exportar resumen diario (CSV)</button></div>
  <input id="impfile" type="file" accept=".json,application/json" hidden data-ch="importFile">
  <section class="card"><h2 class="inl">Estado</h2>
    <div class="stat-row"><span>Hábitos</span><b>${c.habits}</b></div><div class="stat-row"><span>Registros</span><b>${c.entries}</b></div><div class="stat-row"><span>Diario y revisiones</span><b>${c.journal + c.reviews}</b></div>
    <p class="muted small">${per}</p>
    <p class="muted small">${standalone() ? 'Estás usando la app instalada: es la correcta.' : 'Estás en una pestaña de Safari. Los datos de aquí son distintos a los del ícono de la pantalla de inicio; usa siempre el ícono.'}</p></section>`;
}

/* ---------- Recordatorios ---------- */
function recordatorios() {
  const n = S.habits.filter((h) => h.status === 'active' && h.freq !== 'weekly' && /^\d{2}:\d{2}$/.test(h.time || '')).length;
  return `${back('Recordatorios')}
  <section class="card"><p>iOS no permite que una app web programe notificaciones a una hora fija sin conexión. La alternativa es llevar tus horarios al Calendario del iPhone, que sí funciona sin Internet.</p>
  <p class="muted">Se exportarán <b>${n}</b> hábito(s) activos con hora, como eventos repetitivos con alarma. Los hábitos de "veces por semana" no tienen horario fijo y no se incluyen.</p></section>
  <button class="btn primary wide" data-a="expIcs">Exportar recordatorios (.ics)</button>
  <section class="card"><h2 class="inl">Cómo usarlo</h2><p class="muted">Guarda el archivo en Archivos, ábrelo y elige añadir los eventos al calendario. Conviene crear un calendario nuevo (por ejemplo "Hábitos") para poder borrarlos juntos. Si cambias un horario en la app, borra ese calendario y vuelve a importar.</p></section>`;
}

/* ---------- Ajustes ---------- */
function ajustes() {
  const t = S.settings.theme || 'auto';
  return `${back('Ajustes')}
  <section class="card"><h2 class="inl">Apariencia</h2><div class="seg">${[['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Oscuro']].map(([k, l]) => `<button class="${t === k ? 'on' : ''}" data-a="setTheme" data-v="${k}">${l}</button>`).join('')}</div></section>
  <section class="card"><h2 class="inl">Hábitos de ejemplo</h2><p class="muted small">Agrega la lista de ejemplo a tus hábitos actuales (editables).</p><button class="btn" data-a="loadSeed">Agregar ejemplos</button></section>
  <section class="card"><h2 class="inl">Datos</h2><p class="muted small">Borra todo lo guardado en este dispositivo. Exporta una copia antes.</p><button class="btn danger-ghost" data-a="wipe">Borrar todos los datos</button></section>
  <p class="muted small center">Versión ${VERSION} · esquema de datos ${SCHEMA_VERSION}</p>`;
}

export function render() {
  const f = { menu, diario, aprendizaje, backup, recordatorios, ajustes }[S.ui.yo] || menu;
  return f();
}

/* ---------- Eventos ---------- */
const saveDiary = autosaver(async () => {
  const f = document.getElementById('jform'); if (!f) return;
  const k = f.dataset.date, j = { ...(S.journal.get(k) || { id: k, date: k }) };
  f.querySelectorAll('[data-f]').forEach((t) => { if (t.tagName === 'TEXTAREA') j[t.dataset.f] = t.value; });
  await saveJournal(j);
});

export const inputs = { diaryField: () => saveDiary.schedule() };
export const actions = {
  yoGo(el) { S.ui.yo = el.dataset.v; rerender(); },
  diaryDay(el) { S.ui.diaryDate = el.dataset.v; rerender(); },
  diaryNav(el) { S.ui.diaryDate = addDays(S.ui.diaryDate, Number(el.dataset.d)); rerender(); },
  async setScale(el) {
    await saveDiary.flush();
    const k = S.ui.diaryDate, j = { ...(S.journal.get(k) || { id: k, date: k }) }, v = Number(el.dataset.v);
    j[el.dataset.f] = j[el.dataset.f] === v ? null : v; await saveJournal(j); rerender();
  },
  learnFilter(el) { S.ui.learnFilter = el.dataset.v; rerender(); },
  async expJson() { if (await exportJson()) { toast('Copia guardada'); rerender(); } },
  async expCsv(el) { if (await exportCsv(el.dataset.v)) toast('Archivo CSV listo'); },
  async expIcs() { const r = await exportIcs(); if (r === null) toast('Ningún hábito activo tiene hora definida'); else if (r) toast('Archivo de recordatorios listo'); },
  pickImport() { document.getElementById('impfile').click(); },
  async importFile(el) {
    const file = el.files && el.files[0]; if (!file) return;
    let obj; try { obj = JSON.parse(await file.text()); } catch (e) { el.value = ''; return openSheet('<h3>No se pudo leer el archivo</h3><p class="muted">No es un JSON válido. No se cambió nada.</p><div class="btn-col"><button class="btn" data-a="closeSheet">Cerrar</button></div>'); }
    el.value = '';
    const v = validateImport(obj);
    if (!v.data) return openSheet(`<h3>Respaldo no válido</h3><p class="muted">No se cambió nada.</p><ul>${v.errors.map((e) => `<li>${esc(e)}</li>`).join('')}</ul><div class="btn-col"><button class="btn" data-a="closeSheet">Cerrar</button></div>`);
    const a = countsOf(snapshot()), b = countsOf(v.data);
    const ok = await confirmSheet({
      title: '¿Reemplazar tus datos?', ok: 'Reemplazar todo', danger: true,
      text: `Se <b>reemplazarán por completo</b> los datos actuales (${a.habits} hábitos, ${a.entries} registros) por los del archivo (${b.habits} hábitos, ${b.entries} registros).${obj.exportedAt ? ` Copia creada el ${esc(obj.exportedAt.slice(0, 10))}.` : ''}`,
      extra: `${v.warnings.map((w) => `<p class="warnline">${esc(w)}</p>`).join('')}<button class="btn small" data-a="expJson">Guardar copia de lo actual primero</button>`,
    });
    if (!ok) return;
    await replaceAllData(v.data); toast('Copia restaurada'); rerender();
  },
  async setTheme(el) { await setSetting('theme', el.dataset.v); rerender(); },
  async wipe() {
    if (await confirmSheet({ title: '¿Borrar todos los datos?', text: 'Se eliminarán hábitos, registros, diario y revisiones de este dispositivo. No se puede deshacer.', ok: 'Borrar todo', danger: true })) {
      await replaceAllData({}); toast('Datos borrados'); rerender();
    }
  },
};
