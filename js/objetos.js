// Pestaña OBJETOS: base de datos de objetos con imágenes locales.
import { data, drawer, h, img, money, norm, plain, RAREZA, rarClass, store } from './core.js';
import { CATEGORIA, TIPO, STAT, es, esValor } from './es.js';

export async function render(view) {
  const { categories: catsEn, items } = await data('items');
  const categories = Object.fromEntries(Object.entries(catsEn).map(([k, v]) => [k, CATEGORIA[k] ?? v]));
  const st = store.get('objetos', { q: '', cat: '', rar: '', tier: '', sort: 'name' });

  const q = h('input.input', { type: 'search', placeholder: 'Buscar objeto…', value: st.q, 'aria-label': 'Buscar objeto' });
  const cat = h('select.select', { 'aria-label': 'Categoría' }, h('option', { value: '' }, 'Todas las categorías'),
    Object.entries(categories).map(([k, v]) => h('option', { value: k }, `${v} (${items.filter((i) => i.category === k).length})`)));
  const rars = [...new Set(items.map((i) => i.rarity).filter((r) => r != null))].sort();
  const rar = h('select.select', { 'aria-label': 'Rareza' }, h('option', { value: '' }, 'Toda rareza'), rars.map((r) => h('option', { value: r }, `${RAREZA[r]} (R${r})`)));
  const tier = h('select.select', { 'aria-label': 'Tier' }, h('option', { value: '' }, 'Todo tier'), [1, 2, 3].map((t) => h('option', { value: t }, `Tier ${t}`)));
  const sort = h('select.select', { 'aria-label': 'Ordenar' },
    h('option', { value: 'name' }, 'Nombre A-Z'), h('option', { value: 'sell-desc' }, 'Venta: mayor primero'),
    h('option', { value: 'sell-asc' }, 'Venta: menor primero'), h('option', { value: 'buy-desc' }, 'Compra: mayor primero'),
    h('option', { value: 'rar-desc' }, 'Rareza: mayor primero'));
  cat.value = st.cat; rar.value = st.rar; tier.value = st.tier; sort.value = st.sort;
  const count = h('span.count');
  const grid = h('div.grid');
  view.append(h('div.toolbar', {}, q, cat, rar, tier, sort, count), grid);

  const draw = () => {
    Object.assign(st, { q: q.value, cat: cat.value, rar: rar.value, tier: tier.value, sort: sort.value });
    store.set('objetos', st);
    const term = norm(st.q);
    let list = items.filter((i) => (!st.cat || i.category === st.cat) && (!st.rar || String(i.rarity) === st.rar)
      && (!st.tier || String(i.tier) === st.tier) && (!term || norm(i.name + ' ' + (i.type ?? '') + ' ' + (TIPO[i.type] ?? '')).includes(term)));
    const by = {
      name: (a, b) => a.name.localeCompare(b.name, 'es'),
      'sell-desc': (a, b) => (b.sell ?? -1) - (a.sell ?? -1), 'sell-asc': (a, b) => (a.sell ?? Infinity) - (b.sell ?? Infinity),
      'buy-desc': (a, b) => (b.buy ?? -1) - (a.buy ?? -1), 'rar-desc': (a, b) => (b.rarity ?? 0) - (a.rarity ?? 0),
    }[st.sort];
    list = list.sort(by);
    count.textContent = `${list.length} de ${items.length}`;
    grid.replaceChildren(...(list.length ? list.map((i) => h('button.card.' + rarClass(i.rarity), { type: 'button', onclick: () => detail(i, categories) },
      img(i.icon, i.name),
      h('div.name', {}, i.name),
      h('div.meta', {}, h('span', {}, i.tier ? `T${i.tier}` : es(TIPO, i.type) ?? ''), h('span.money', {}, i.sell ? money(i.sell) : '')))) : [h('div.empty', {}, 'Nada coincide con la búsqueda.')]));
  };
  for (const el of [cat, rar, tier, sort]) el.addEventListener('change', draw);
  q.addEventListener('input', draw);
  draw();
}

function detail(i, categories) {
  const rows = [
    ['Categoría', categories[i.category] ?? i.category], ['Tipo', es(TIPO, i.type)], ['Tier', i.tier], ['Rareza', i.rarity ? `${RAREZA[i.rarity]} (R${i.rarity})` : null],
    ['Tamaño', i.size], ['Apila', i.stack], ['Venta', i.sell != null ? money(i.sell) : null], ['Compra', i.buy != null ? money(i.buy) : null],
  ].filter(([, v]) => v != null && v !== '');
  drawer(
    h('div.hero', {}, h('div.' + rarClass(i.rarity), {}, img(i.icon, i.name)), h('div', {}, h('div.label', {}, categories[i.category] ?? ''), h('h2', {}, i.name))),
    plain(i.description) ? h('p.muted', {}, plain(i.description)) : null,
    i.note ? h('p.note-banner', {}, i.note) : null,
    h('table.kv', {}, rows.map(([k, v]) => h('tr', {}, h('td', {}, k), h('td', {}, v)))),
    i.stats?.length ? h('div.sec', {}, h('div.label', {}, 'Estadísticas'), h('table.kv', {}, i.stats.map(([k, v]) => h('tr', {}, h('td', {}, es(STAT, k)), h('td', {}, esValor(v)))))) : null,
    i.shipment ? h('div.sec', {}, h('div.label', {}, 'Envío de Larry'), h('table.kv', {},
      h('tr', {}, h('td', {}, 'Precio del envío'), h('td', {}, money(i.shipment.price))),
      i.shipment.tier ? h('tr', {}, h('td', {}, 'Nivel'), h('td', {}, i.shipment.tier)) : null,
      i.shipment.years ? h('tr', {}, h('td', {}, 'Años requeridos'), h('td', {}, i.shipment.years)) : null)) : null,
    h('p.muted', { style: { fontSize: '12px' } }, 'Más info en ', h('a', { href: 'https://metaforge.app/rob-run/database', target: '_blank', rel: 'noopener' }, 'metaforge.app')),
  );
}
