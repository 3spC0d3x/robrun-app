// Pestaña ARMAS: armas y chalecos con sus estadísticas.
import { data, h, img, money, norm, RAREZA, rarClass } from './core.js';
import { TIPO, es } from './es.js';

const COLS = [
  { k: 'name', t: 'Arma', v: (w) => w.name },
  { k: 'type', t: 'Tipo', v: (w) => es(TIPO, w.type) },
  { k: 'tier', t: 'Tier', v: (w) => w.tier, num: true },
  { k: 'damage', t: 'Daño', v: (w) => (w.pellets > 1 ? w.damage * w.pellets : w.damage), f: (w) => (w.pellets > 1 ? `${w.damage}×${w.pellets}` : w.damage), num: true },
  { k: 'rpm', t: 'Disp./min', v: (w) => (w.cooldownMs ? Math.round(60000 / w.cooldownMs) : null), num: true },
  { k: 'dps', t: 'DPS', v: (w) => (w.cooldownMs ? Math.round((w.damage * (w.pellets || 1) * 1000) / w.cooldownMs) : null), num: true },
  { k: 'magazine', t: 'Cargador', v: (w) => w.magazine, num: true },
  { k: 'fullRange', t: 'Alcance', v: (w) => w.fullRange, num: true },
  { k: 'head', t: 'Cabeza', v: (w) => w.head, f: (w) => (w.head ? '×' + w.head : '—'), num: true },
  { k: 'reloadMs', t: 'Recarga', v: (w) => w.reloadMs, f: (w) => (w.reloadMs ? (w.reloadMs / 1000).toLocaleString('es-ES') + ' s' : '—'), num: true },
  { k: 'sell', t: 'Venta', v: (w) => w.sell, f: (w) => (w.sell ? money(w.sell) : '—'), num: true },
];

export async function render(view) {
  const [{ weapons, armor }, { items }] = await Promise.all([data('weapons'), data('items')]);
  const bySlug = new Map(items.map((i) => [i.slug, i]));
  const list = weapons.map((w) => ({ ...w, sell: bySlug.get(w.slug)?.sell ?? null }));
  let sortK = 'damage', dir = -1;
  const q = h('input.input', { type: 'search', placeholder: 'Buscar arma…', 'aria-label': 'Buscar arma' });
  const types = [...new Set(list.map((w) => w.type))].sort();
  const type = h('select.select', { 'aria-label': 'Tipo' }, h('option', { value: '' }, 'Todos los tipos'), types.map((t) => h('option', { value: t }, es(TIPO, t))));
  const count = h('span.count');
  const tbody = h('tbody');
  const thead = h('thead', {}, h('tr', {}, COLS.map((c) => h('th' + (c.num ? '.num' : ''), {
    scope: 'col', tabindex: 0, onclick: () => resort(c.k), onkeydown: (e) => e.key === 'Enter' && resort(c.k),
  }, c.t))));
  const resort = (k) => { dir = sortK === k ? -dir : (k === 'name' || k === 'type' ? 1 : -1); sortK = k; draw(); };

  const draw = () => {
    const term = norm(q.value), col = COLS.find((c) => c.k === sortK);
    const rows = list.filter((w) => (!type.value || w.type === type.value) && (!term || norm(w.name + ' ' + w.type).includes(term)))
      .sort((a, b) => { const x = col.v(a), y = col.v(b); return (typeof x === 'string' ? x.localeCompare(y, 'es') : (x ?? -1) - (y ?? -1)) * dir; });
    count.textContent = `${rows.length} armas`;
    for (const th of thead.querySelectorAll('th')) th.removeAttribute('aria-sort');
    thead.querySelectorAll('th')[COLS.indexOf(col)].setAttribute('aria-sort', dir > 0 ? 'ascending' : 'descending');
    tbody.replaceChildren(...rows.map((w) => h('tr', {}, COLS.map((c) => h('td' + (c.num ? '.num' : ''), {},
      c.k === 'name' ? h('div.wname.' + rarClass(w.rarity), { title: RAREZA[w.rarity] ?? '' }, img(w.icon, w.name, 'thumb'), h('b', {}, w.name), w.automatic ? h('span.chip', {}, 'auto') : null)
        : (c.f ? c.f(w) : c.v(w) ?? '—'))))));
  };
  q.addEventListener('input', draw); type.addEventListener('change', draw);

  const vests = h('div.sec', {}, h('div.label', {}, 'Chalecos'),
    h('table.table', { style: { marginTop: '6px', maxWidth: '640px' } },
      h('thead', {}, h('tr', {}, h('th', {}, 'Chaleco'), h('th.num', {}, 'Capacidad'), h('th.num', {}, 'Resistencia'))),
      h('tbody', {}, armor.map((a) => h('tr', {}, h('td', {}, h('div.wname', {}, img(a.id, a.name, 'thumb'), h('b', {}, a.name))),
        h('td.num', {}, a.capacity), h('td.num', {}, a.resist ? Math.round(a.resist * 100) + ' %' : '0 %'))))));

  view.append(h('div.toolbar', {}, q, type, count), h('table.table', {}, thead, tbody), vests,
    h('p.muted', { style: { fontSize: '12px' } }, 'DPS = daño por disparo × proyectiles ÷ tiempo entre disparos (sin contar recargas). Pulsa una columna para ordenar.'));
  draw();
}
