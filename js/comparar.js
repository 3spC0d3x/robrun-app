// COMPARAR ARMAS: elige 2 o 3 armas y mira sus estadísticas en barras, lado a lado.
import { data, h, img, money, store } from './core.js';
import { TIPO, es } from './es.js';

const COLORS = ['#f2a03d', '#7bd88f', '#6cb6ff'];
const STATS = [
  ['Daño por disparo', (w) => w.damage * (w.pellets || 1), (w) => (w.pellets > 1 ? `${w.damage}×${w.pellets}` : `${w.damage}`), 'max'],
  ['Daño por segundo', (w) => (w.cooldownMs ? Math.round((w.damage * (w.pellets || 1) * 1000) / w.cooldownMs) : 0), null, 'max'],
  ['Disparos por minuto', (w) => (w.cooldownMs ? Math.round(60000 / w.cooldownMs) : 0), null, 'max'],
  ['Cargador', (w) => w.magazine ?? 0, null, 'max'],
  ['Alcance de daño completo', (w) => w.fullRange ?? 0, null, 'max'],
  ['Multiplicador a la cabeza', (w) => w.head ?? 0, (w) => `×${w.head}`, 'max'],
  ['Recarga', (w) => (w.reloadMs ?? 0) / 1000, (w) => `${((w.reloadMs ?? 0) / 1000).toLocaleString('es-ES')} s`, 'min'],
  ['Apuntar', (w) => (w.aimMs ?? 0) / 1000, (w) => `${((w.aimMs ?? 0) / 1000).toLocaleString('es-ES')} s`, 'min'],
  ['Desenfundar', (w) => (w.drawMs ?? 0) / 1000, (w) => `${((w.drawMs ?? 0) / 1000).toLocaleString('es-ES')} s`, 'min'],
  ['Precio de venta', (w) => w.sell ?? 0, (w) => (w.sell ? money(w.sell) : '—'), 'max'],
];

export async function render(view) {
  const [{ weapons }, { items }] = await Promise.all([data('weapons'), data('items')]);
  const sell = new Map(items.map((i) => [i.slug, i.sell]));
  const list = weapons.map((w) => ({ ...w, sell: sell.get(w.slug) ?? null })).sort((a, b) => a.type.localeCompare(b.type) || a.name.localeCompare(b.name));
  const other = list.find((w) => w.type !== list[0]?.type && w.rarity >= 5) ?? list[1];
  const st = store.get('comparar', { picks: [list.filter((w) => w.type === list[0]?.type).at(-1)?.id, other?.id, ''] });
  const out = h('div');
  const selects = [0, 1, 2].map((k) => {
    const s = h('select.select', { 'aria-label': `Arma ${k + 1}`, style: { width: '100%' } }, h('option', { value: '' }, k === 2 ? '— (opcional) —' : '— elige —'),
      ...Object.entries(Object.groupBy(list, (w) => w.type)).map(([t, ws]) => h('optgroup', { label: es(TIPO, t) }, ws.map((w) => h('option', { value: w.id, selected: st.picks[k] === w.id }, w.name)))));
    s.addEventListener('change', () => { st.picks[k] = s.value; store.set('comparar', st); draw(); });
    return s;
  });
  function draw() {
    const ws = st.picks.map((id) => list.find((w) => w.id === id)).filter(Boolean);
    if (ws.length < 2) { out.replaceChildren(h('p.empty', {}, 'Elige al menos dos armas.')); return; }
    const n = ws.length;
    out.replaceChildren(
      h('div.cmp-row', { style: { '--n': n, borderBottom: 0 } }, h('span'), ...ws.map((w, k) => h('div.cmp-col', {}, img(w.icon, w.name, ''), h('b', { style: { color: COLORS[k] } }, w.name), h('div.muted', {}, `${es(TIPO, w.type)} · tier ${w.tier ?? '—'}${w.automatic ? ' · automática' : ''}`)))),
      ...STATS.map(([label, val, fmt, better]) => {
        const vs = ws.map(val), top = Math.max(...vs, 0.0001);
        const best = better === 'max' ? Math.max(...vs) : Math.min(...vs.filter((v) => v > 0));
        return h('div.cmp-row', { style: { '--n': n } }, h('span.muted', {}, label), ...ws.map((w, k) => h('div.cmp-val' + (vs[k] === best && vs.filter((v) => v === best).length < n ? '.best' : ''), { style: { '--c': COLORS[k] } },
          h('b', {}, fmt ? fmt(w) : vs[k].toLocaleString('es-ES')), h('div.bar', {}, h('i', { style: { width: (vs[k] / top) * 100 + '%' } })))));
      }),
      h('p.muted', {}, 'En verde lima, la mejor de cada fila (en recarga, apuntar y desenfundar, la más rápida).'));
  }
  draw();
  view.append(h('h2', { style: { margin: '0 0 4px' } }, '⚖️ Comparar armas'), h('p.muted', { style: { marginTop: 0 } }, 'Elige dos o tres armas.'),
    h('section.panel.box', {}, h('div.cmp-pick', {}, selects)), h('section.panel.box', { style: { marginTop: '12px' } }, out));
}
