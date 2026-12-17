// Utilitários de interface: ícones, folhas (modais), gráficos SVG, formatação.
import { Money, MK } from './core.js';

const P = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
  card: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6.5 15h4"/>',
  debt: '<path d="M3 3v18h18"/><path d="m7 9 4 4 3-3 6 6"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  camera: '<path d="M14.5 4h-5L7.5 6.5H4a2 2 0 0 0-2 2V18a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8.5a2 2 0 0 0-2-2h-3.5z"/><circle cx="12" cy="13" r="3.5"/>',
  bell: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M3 3l18 18M10.6 5.1A10.9 10.9 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.1M6.6 6.6A17.4 17.4 0 0 0 2 12s3.5 7 10 7a9.8 9.8 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  bars: '<path d="M4 20V14M10 20V9M16 20V4"/>',
  cal: '<rect x="3" y="4.5" width="18" height="16.5" rx="2"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>',
  chevR: '<path d="m9 6 6 6-6 6"/>',
  chevL: '<path d="m15 6-6 6 6 6"/>',
  alert: '<circle cx="12" cy="12" r="9.5"/><path d="M12 7.5v5M12 16.5h.01"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  checkCircle: '<circle cx="12" cy="12" r="9.5"/><path d="m8 12.5 3 3 5.5-6"/>',
  bank: '<path d="M3 10h18M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 21h18M12 3 3 8h18z"/>',
  phone: '<rect x="6.5" y="2.5" width="11" height="19" rx="2"/><path d="M11 18.5h2"/>',
  tv: '<rect x="2.5" y="6" width="19" height="13" rx="2"/><path d="m8 2.5 4 3.5 4-3.5"/>',
  cart: '<circle cx="9" cy="20" r="1.3"/><circle cx="18" cy="20" r="1.3"/><path d="M2.5 3h2.6l2.5 12h11l2-8.5H6.2"/>',
  food: '<path d="M7 2.5v8a2.5 2.5 0 0 0 5 0v-8M9.5 2.5V21M17.5 2.5c-1.7 1.4-2.5 3.6-2.5 6.5v4h2.5V21"/>',
  house: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/>',
  car: '<path d="M5 17h14M5 17v2.5M19 17v2.5M3.5 12.5 5.5 7a2 2 0 0 1 1.9-1.3h9.2A2 2 0 0 1 18.5 7l2 5.5V17h-17z"/><circle cx="7.5" cy="14" r=".8"/><circle cx="16.5" cy="14" r=".8"/>',
  fuel: '<path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h12M14 10h2a2 2 0 0 1 2 2v4a1.5 1.5 0 0 0 3 0V8.5L18 5.5M4 10h10"/>',
  game: '<path d="M6 11h4M8 9v4M15 12h.01M18 10h.01"/><rect x="2" y="6" width="20" height="12" rx="6"/>',
  health: '<path d="M12 21s-8-5.2-8-11.2A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 2.8C20 15.8 12 21 12 21z"/>',
  bag: '<path d="M5 8h14l-1 13H6zM9 8V6a3 3 0 0 1 6 0v2"/>',
  repeat: '<path d="m17 2 4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3"/>',
  laptop: '<rect x="4" y="4" width="16" height="11" rx="1.5"/><path d="M2 19h20"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5zM4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
  dots: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  brief: '<rect x="2.5" y="7" width="19" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M2.5 13h19"/>',
  cam2: '<path d="M14.5 4h-5L7.5 6.5H4a2 2 0 0 0-2 2V18a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8.5a2 2 0 0 0-2-2h-3.5z"/><circle cx="12" cy="13" r="3.5"/>',
  money: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>',
  scan: '<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 12h10"/>',
  file: '<path d="M14 2.5H6.5a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V8z"/><path d="M14 2.5V8h5.5M8.5 13h7M8.5 17h7"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
  upload: '<path d="M12 21V9M7 14l5-5 5 5M4 3h16"/>',
  lock: '<rect x="4" y="10.5" width="16" height="10.5" rx="2"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/>',
  wand: '<path d="m15 4 5 5L9 20H4v-5zM13 6l5 5"/>',
  text: '<path d="M4 6h16M4 12h16M4 18h10"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M5.5 7l1 13a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1l1-13M9 7V4h6v3"/>',
  clip: '<path d="m21 11-8.5 8.5a5 5 0 0 1-7-7L14 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L15 7"/>',
  tag: '<path d="M20.5 13.5 13.5 20.5a2 2 0 0 1-2.8 0L3 12.8V3h9.8l7.7 7.7a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.3"/>',
  inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5h13L22 12v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6z"/>',
  face: '<path d="M7 3H5a2 2 0 0 0-2 2v2M17 3h2a2 2 0 0 1 2 2v2M7 21H5a2 2 0 0 1-2-2v-2M17 21h2a2 2 0 0 0 2-2v-2M9 9v1.5M15 9v1.5M12 9v4h-1M9 16a4.5 4.5 0 0 0 6 0"/>',
  pix: '<path d="m12 2.5 4 4-4 4-4-4zM12 13.5l4 4-4 4-4-4zM2.5 12l4-4 4 4-4 4zM13.5 12l4-4 4 4-4 4z"/>',
  barcode: '<path d="M3 5v14M7 5v14M10 5v14M14 5v14M17 5v14M21 5v14"/>',
  transfer: '<path d="M4 8h15l-4-4M20 16H5l4 4"/>',
};
export function icon(name, cls = '') {
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${P[name] || P.tag}</svg>`;
}
export const ICON_CHOICES = ['food', 'house', 'car', 'fuel', 'game', 'health', 'bag', 'repeat', 'laptop', 'book', 'phone', 'tv', 'cart', 'brief', 'cam2', 'money', 'bank', 'card', 'dots', 'tag'];
export const COLOR_CHOICES = ['#F97316', '#EF4444', '#EC4899', '#A855F7', '#6366F1', '#0EA5E9', '#14B8A6', '#22C55E', '#CA8A04', '#64748B', '#8E8E93', '#B91C1C'];
export const METHOD_ICON = { credito: 'card', debito: 'card', pix: 'pix', dinheiro: 'money', boleto: 'barcode', transferencia: 'transfer', outro: 'dots' };

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const pad = (n) => String(n).padStart(2, '0');
export const fmt = {
  day: (d) => { d = new Date(d); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`; },
  short: (d) => { d = new Date(d); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`; },
  time: (d) => { d = new Date(d); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; },
  dayTime: (d) => `${fmt.day(d)} ${fmt.time(d)}`,
  dayHeader: (d) => new Date(d).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }),
  pct: (v) => `${Math.round(v * 100)}%`,
  relative(d) {
    d = new Date(d); const t = new Date(); const y = new Date(); y.setDate(t.getDate() - 1);
    const same = (a, b) => a.toDateString() === b.toDateString();
    if (same(d, t)) return `Hoje, ${fmt.time(d)}`;
    if (same(d, y)) return `Ontem, ${fmt.time(d)}`;
    return `${fmt.short(d)}, ${fmt.time(d)}`;
  },
  inputDateTime: (d) => { d = new Date(d); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; },
  inputDate: (d) => { d = new Date(d); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; },
};
export const fromInputDate = (s, h = 12) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, h, 0); };
export const fromInputDateTime = (s) => { const [a, b] = s.split('T'); const [y, m, d] = a.split('-').map(Number); const [h, mi] = (b || '12:00').split(':').map(Number); return new Date(y, m - 1, d, h, mi); };

// ---------- Folhas (modais) ----------
const stack = [];
export function openSheet({ title, body, saveLabel, onSave, onMount, cancelLabel = 'Cancelar', full = false }) {
  const bg = document.createElement('div');
  bg.className = 'sheet-bg';
  bg.innerHTML = `<div class="sheet" style="${full ? 'height:92vh' : ''}">
    <div class="sheet-head"><button class="cancel">${esc(cancelLabel)}</button><h2>${esc(title)}</h2>
    <button class="save ${saveLabel ? '' : 'hidden'}">${esc(saveLabel || '')}</button></div>
    <div class="sheet-body">${body}</div></div>`;
  document.body.appendChild(bg);
  const api = {
    el: bg, body: bg.querySelector('.sheet-body'),
    close() { bg.remove(); const i = stack.indexOf(api); if (i >= 0) stack.splice(i, 1); },
    setBody(html) { api.body.innerHTML = html; },
    saveBtn: bg.querySelector('.save'),
  };
  stack.push(api);
  bg.querySelector('.cancel').onclick = () => api.close();
  bg.addEventListener('click', (e) => { if (e.target === bg) api.close(); });
  if (onSave) api.saveBtn.onclick = async () => { const ok = await onSave(api); if (ok !== false) api.close(); };
  onMount?.(api);
  return api;
}
export const closeAllSheets = () => { while (stack.length) stack[stack.length - 1].close(); };

export function toast(msg, ms = 2600) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t);
  setTimeout(() => t.remove(), ms);
}

export function confirmSheet(title, message, actions) {
  return new Promise((resolve) => {
    const s = openSheet({
      title, cancelLabel: 'Fechar',
      body: `<p class="muted" style="margin:0">${esc(message)}</p>` + actions.map((a, i) =>
        `<button class="btn btn-block ${a.danger ? 'btn-secondary expense' : 'btn-primary'}" data-i="${i}">${esc(a.label)}</button>`).join(''),
      onMount(api) { $$('[data-i]', api.body).forEach((b) => (b.onclick = () => { api.close(); resolve(actions[+b.dataset.i].value); })); },
    });
    s.el.querySelector('.cancel').addEventListener('click', () => resolve(null));
  });
}

// ---------- Gráficos ----------
export function barChart(data, { height = 150, strongMax = true, labels = true, valueFmt = Money.compact } = {}) {
  const w = 320, top = 18, bottom = 20, h = height - top - bottom;
  const max = Math.max(1, ...data.map((d) => d.value));
  const n = data.length, slot = w / n, bw = slot * 0.62;
  const bars = data.map((d, i) => {
    const bh = Math.max(d.value > 0 ? 3 : 0, (d.value / max) * h);
    const x = i * slot + (slot - bw) / 2, y = top + h - bh;
    const strong = strongMax && d.value === max && d.value > 0;
    return `<rect x="${x}" y="${y}" width="${bw}" height="${bh}" rx="4" fill="${d.color || (strong ? 'var(--bar-strong)' : 'var(--bar)')}"/>
      ${labels ? `<text x="${x + bw / 2}" y="${y - 5}" text-anchor="middle">${esc(valueFmt(d.value))}</text>` : ''}
      <text x="${x + bw / 2}" y="${height - 4}" text-anchor="middle">${esc(d.label)}</text>`;
  }).join('');
  return `<div class="chart"><svg viewBox="0 0 ${w} ${height}">${bars}</svg></div>`;
}

export function groupedBars(data, { height = 170 } = {}) {
  const w = 320, top = 8, bottom = 20, h = height - top - bottom;
  const max = Math.max(1, ...data.flatMap((d) => [d.a, d.b]));
  const n = data.length, slot = w / n, bw = slot * 0.3;
  return `<div class="chart"><svg viewBox="0 0 ${w} ${height}">${data.map((d, i) => {
    const x = i * slot + slot * 0.18;
    const ha = (d.a / max) * h, hb = (d.b / max) * h;
    return `<rect x="${x}" y="${top + h - ha}" width="${bw}" height="${ha}" rx="3" fill="var(--expense)"/>
      <rect x="${x + bw + 3}" y="${top + h - hb}" width="${bw}" height="${hb}" rx="3" fill="var(--income)"/>
      <text x="${x + bw + 1.5}" y="${height - 4}" text-anchor="middle">${esc(d.label)}</text>`;
  }).join('')}</svg></div>
  <div class="row small" style="gap:16px;margin-top:6px"><span><span class="legend-sw" style="display:inline-block;width:10px;height:10px;border-radius:50%;background:var(--expense)"></span> Despesas</span>
  <span><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:var(--income)"></span> Receitas</span></div>`;
}

export function donut(items, centerTop, centerBottom) {
  const total = items.reduce((a, b) => a + b.value, 0) || 1;
  const r = 52, c = 2 * Math.PI * r; let off = 0;
  const segs = items.map((it) => {
    const len = (it.value / total) * c; const gap = items.length > 1 ? 2 : 0;
    const s = `<circle cx="70" cy="70" r="${r}" fill="none" stroke="${it.color}" stroke-width="18" stroke-dasharray="${Math.max(len - gap, 0)} ${c}" stroke-dashoffset="${-off}" transform="rotate(-90 70 70)"/>`;
    off += len; return s;
  }).join('');
  return `<div class="chart" style="max-width:180px;margin:0 auto"><svg viewBox="0 0 140 140">
    <circle cx="70" cy="70" r="${r}" fill="none" stroke="var(--track)" stroke-width="18"/>${segs}
    <text x="70" y="68" text-anchor="middle" style="fill:var(--text);font-size:14px;font-weight:700">${esc(centerTop)}</text>
    <text x="70" y="84" text-anchor="middle">${esc(centerBottom)}</text></svg></div>`;
}

export function lineChart(points, { height = 140 } = {}) {
  const w = 320, top = 10, bottom = 20, h = height - top - bottom;
  const vals = points.map((p) => p.value); const min = Math.min(0, ...vals), max = Math.max(1, ...vals);
  const x = (i) => (points.length === 1 ? w / 2 : (i / (points.length - 1)) * (w - 16) + 8);
  const y = (v) => top + h - ((v - min) / (max - min || 1)) * h;
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
  const area = d + ` L${x(points.length - 1)},${top + h} L${x(0)},${top + h} Z`;
  const zero = min < 0 ? `<line x1="0" x2="${w}" y1="${y(0)}" y2="${y(0)}" stroke="var(--expense)" stroke-dasharray="3 3" stroke-width="1"/>` : '';
  const lbl = points.map((p, i) => (i % 2 === 0 ? `<text x="${x(i)}" y="${height - 4}" text-anchor="middle">${esc(p.label)}</text>` : '')).join('');
  return `<div class="chart"><svg viewBox="0 0 ${w} ${height}">${zero}<path d="${area}" fill="var(--accent)" opacity=".12"/>
    <path d="${d}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round"/>${lbl}</svg></div>`;
}

export const monthLabel = (k) => MK.short(k).slice(0, 3).replace(/^./, (c) => c.toUpperCase());
