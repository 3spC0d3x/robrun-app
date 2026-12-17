// COLECCIONES: los objetos coleccionables agrupados por serie; marca los que tienes.
import { data, h, img, money, rarClass, store } from './core.js';

const SERIES = { comics: 'Cómics', picture_fake: 'Cuadros', picture_tube: 'Cuadros enrollados', vinyl: 'Discos', baseball_card: 'Cromos', poker_cards: 'Barajas', antique: 'Antigüedades', toy: 'Figuras', antique_set: 'Piezas de colección', blade: 'Cuchillos de colección', journal: 'Revistas', figurine: 'Figuritas' };
const serie = (i) => i.icon.replace(/_?\d+$/, '');

export async function render(view) {
  const { items } = await data('items');
  const col = items.filter((i) => i.type === 'Collectible');
  const owned = new Set(store.get('colecciones.owned', []));
  const groups = {};
  for (const i of col) (groups[serie(i)] ??= []).push(i);
  const total = h('b');
  const body = h('div');
  const draw = () => {
    store.set('colecciones.owned', [...owned]);
    const have = col.filter((i) => owned.has(i.slug));
    total.textContent = `${have.length} de ${col.length} · ${money(have.reduce((a, i) => a + (i.sell ?? 0), 0))} de ${money(col.reduce((a, i) => a + (i.sell ?? 0), 0))}`;
    body.replaceChildren(...Object.entries(groups).sort((a, b) => b[1].length - a[1].length).map(([k, list]) => {
      const n = list.filter((i) => owned.has(i.slug)).length;
      return h('section.panel.box.co-set', {},
        h('div.co-head', {}, h('h3', { style: { margin: 0 } }, SERIES[k] ?? k), h('span.muted', {}, `${n}/${list.length}`), h('div.bar', {}, h('i', { style: { width: (n / list.length) * 100 + '%' } })), n === list.length ? h('span.chip', { style: { color: 'var(--green)' } }, '✓ completa') : null),
        h('div.co-items', {}, list.sort((a, b) => (a.sell ?? 0) - (b.sell ?? 0)).map((i) => h('button.co-it.' + rarClass(i.rarity) + (owned.has(i.slug) ? '.own' : ''), { type: 'button', 'aria-pressed': owned.has(i.slug), title: i.text ?? '',
          onclick: () => { owned.has(i.slug) ? owned.delete(i.slug) : owned.add(i.slug); draw(); } },
          owned.has(i.slug) ? h('span.ok', {}, '✓') : null, img(i.icon, i.name, ''), h('b', {}, i.name), h('small.money', {}, money(i.sell))))));
    }));
  };
  draw();
  view.append(h('h2', { style: { margin: '0 0 4px' } }, '🏺 Colecciones'),
    h('p.muted', { style: { marginTop: 0 } }, 'Toca un objeto para marcarlo como conseguido. Se guarda en tu PC.'),
    h('div.toolbar', {}, total, h('button.btn', { type: 'button', style: { marginLeft: 'auto' }, onclick: () => { if (confirm('¿Desmarcar todas?')) { owned.clear(); draw(); } } }, 'Desmarcar todo')), body);
}
