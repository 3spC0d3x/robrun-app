// Utilidades comunes de la app.

const cache = new Map();
/** Carga un JSON de data/ (una sola vez). */
export function data(name) {
  if (!cache.has(name)) {
    cache.set(name, fetch(`data/${name}.json`).then((r) => {
      if (!r.ok) throw new Error(`Falta data/${name}.json. Ejecuta ACTUALIZAR.cmd.`);
      return r.json();
    }));
  }
  return cache.get(name);
}

/** Crea un elemento: h('div.clase', {attrs}, ...hijos). */
export function h(tag, attrs = {}, ...kids) {
  const [name, ...cls] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (cls.length) el.className = cls.join(' ');
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className += (el.className ? ' ' : '') + v;
    else if (k === 'style' && typeof v === 'object') for (const [sk, sv] of Object.entries(v)) { if (sk.startsWith('--')) el.style.setProperty(sk, sv); else el.style[sk] = sv; }
    else if (k in el && k !== 'list') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(Infinity)) if (kid != null && kid !== false) el.append(kid instanceof Node ? kid : String(kid));
  return el;
}

const nf = new Intl.NumberFormat('es-ES');
export const num = (n) => (n == null ? '—' : nf.format(n));
export const money = (n) => (n == null ? '—' : '$' + nf.format(n));
export const short = (n) => {
  if (n == null) return '—';
  const a = Math.abs(n);
  if (a >= 1e6) return '$' + (n / 1e6).toFixed(a >= 1e7 ? 0 : 1).replace('.', ',') + 'M';
  if (a >= 1e3) return '$' + Math.round(n / 1e3) + 'k';
  return '$' + n;
};

/** Duración legible: 1d 4h, 3h 12m, 4m 05s. */
export function dur(ms) {
  if (ms == null || !isFinite(ms)) return '—';
  const neg = ms < 0; ms = Math.abs(ms);
  const s = Math.floor(ms / 1000), d = Math.floor(s / 86400), hh = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
  const out = d ? `${d}d ${hh}h` : hh ? `${hh}h ${String(m).padStart(2, '0')}m` : `${m}m ${String(ss).padStart(2, '0')}s`;
  return neg ? '-' + out : out;
}
export const secs = (s) => (s == null ? '—' : s >= 60 ? `${Math.floor(s / 60)} min ${s % 60 ? (s % 60) + ' s' : ''}`.trim() : `${s} s`);
export const fecha = (ts) => new Date(ts).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' });

export const RAREZA = { 1: 'Común', 2: 'Poco común', 3: 'Rara', 4: 'Rara', 5: 'Épica', 6: 'Legendaria' };
export const rarClass = (r) => `rar-${r ?? 0}`;

/** Imagen local de un objeto (descargada por ACTUALIZAR). */
export function img(icon, alt = '', cls = 'thumb') {
  const el = h('img.' + cls, { src: `https://static.metaforge.app/rob-run/items/${icon}.webp`, alt, loading: 'lazy', decoding: 'async' });
  el.addEventListener('error', () => { el.style.visibility = 'hidden'; }, { once: true });
  return el;
}

/** Ficha lateral (cierra con Esc o con la X). */
export function drawer(...content) {
  document.querySelector('.drawer')?.remove();
  const close = () => { d.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  const d = h('aside.drawer', { role: 'dialog', 'aria-modal': 'false', tabindex: '-1' },
    h('button.btn.close', { type: 'button', onclick: close, 'aria-label': 'Cerrar' }, '✕'), ...content);
  document.body.append(d);
  document.addEventListener('keydown', onKey);
  d.focus();
  return d;
}

export function toast(msg) {
  const t = h('div.toast', { role: 'status' }, msg);
  document.body.append(t);
  setTimeout(() => t.remove(), 2600);
}

/** localStorage con JSON y valor por defecto. */
export const store = {
  get(k, def) { try { const v = localStorage.getItem('gk.' + k); return v == null ? def : JSON.parse(v); } catch { return def; } },
  set(k, v) { localStorage.setItem('gk.' + k, JSON.stringify(v)); },
};

/** Normaliza texto para buscar sin tildes ni mayúsculas. */
export const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Texto de la API ([{t:'...'}]) a texto plano. */
export const plain = (d) => (Array.isArray(d) ? d.map((p) => p.t ?? '').join('') : d ?? '');

/** Tiempo final con mejoras de velocidad (los % de la API, p. ej. +20 %).
 *  modo 'resta': tiempo × (1 − suma %)   ·   modo 'velocidad': tiempo ÷ (1 + suma %). */
export function speedTime(baseMs, pcts, modo = store.get('formula', 'resta')) {
  const sum = pcts.reduce((a, b) => a + b, 0) / 100;
  return modo === 'velocidad' ? baseMs / (1 + sum) : Math.max(0, baseMs * (1 - sum));
}
/** Selector de fórmula (compartido por Mesas y Cargo). */
export function formulaSelect(onchange) {
  const s = h('select.select', { 'aria-label': 'Cómo se aplican las mejoras', title: 'El juego no publica la fórmula exacta' },
    h('option', { value: 'resta' }, 'Mejoras: restar % al tiempo'), h('option', { value: 'velocidad' }, 'Mejoras: dividir por velocidad'));
  s.value = store.get('formula', 'resta');
  s.addEventListener('change', () => { store.set('formula', s.value); onchange?.(); });
  return s;
}
/** Número de un texto de la API: "+11,7%" → 11.7, "900 s" → 900. */
export const statNum = (v) => parseFloat(String(v).replace(',', '.').replace(/[^\d.-]/g, '')) || 0;
export const stat = (item, label) => item?.stats?.find(([k]) => k === label)?.[1];
/** Campo numérico con etiqueta. */
export function field(label, input) { return h('label', { style: { display: 'grid', gap: '4px' } }, h('span.label', {}, label), input); }
export const unconfirmed = (txt = 'Sin confirmar: edítalo si en el juego ves otro valor.') => h('span.chip', { title: txt, style: { color: 'var(--yellow)', borderColor: 'color-mix(in srgb, var(--yellow) 40%, transparent)' } }, 'sin confirmar');
