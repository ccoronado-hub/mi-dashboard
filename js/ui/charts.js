/* Gráficas SVG propias (sin librerías). Un valor null significa "sin datos": no se dibuja barra, nunca un cero inventado. */
import { esc } from './helpers.js';

export function barChart(data, { labelEvery = 1, h = 150 } = {}) {
  const W = 320, padL = 28, padB = 20, padT = 8, plotH = h - padB - padT;
  const n = data.length || 1, slot = (W - padL - 4) / n, bw = Math.min(26, slot * 0.66);
  let g = '';
  [0, 0.5, 1].forEach((v) => {
    const y = padT + plotH * (1 - v);
    g += `<line class="g-grid" x1="${padL}" x2="${W}" y1="${y}" y2="${y}"/><text class="g-txt" x="${padL - 5}" y="${y + 3}" text-anchor="end">${v * 100}</text>`;
  });
  data.forEach((d, i) => {
    const x = padL + slot * i + (slot - bw) / 2, base = padT + plotH;
    if (d.value == null) g += `<rect class="g-none" x="${x}" y="${base - 2}" width="${bw}" height="2" rx="1"><title>${esc(d.title || d.label)}: sin datos</title></rect>`;
    else { const bh = Math.max(2, d.value * plotH); g += `<rect class="g-bar${d.hl ? ' hl' : ''}" x="${x}" y="${base - bh}" width="${bw}" height="${bh}" rx="3"><title>${esc(d.title || d.label)}: ${Math.round(d.value * 100)}%</title></rect>`; }
    if (i % labelEvery === 0 || i === n - 1) g += `<text class="g-txt" x="${x + bw / 2}" y="${h - 5}" text-anchor="middle">${esc(d.label)}</text>`;
  });
  return `<svg class="chart" viewBox="0 0 ${W} ${h}" role="img" aria-label="Gráfica de cumplimiento">${g}</svg>`;
}
