// ENVÍOS de Larry: marca lo que ya tienes desbloqueado y mira qué te falta.
import { data, h, img, money, norm, plain, rarClass, store } from './core.js';
import { ENVIO_CAT } from './es.js';

export async function render(view) {
  const sh = await data('shipments');
  const st = store.get('envios', { q: '', cat: '', show: 'todo' });
  let owned = new Set(store.get('envios.owned', []));
  const nodes = sh.nodes;
  const name = (id) => sh.items[id]?.name ?? nodes.find((n) => n.id === id)?.name ?? id;

  const q = h('input.input', { type: 'search', placeholder: 'Buscar envío…', value: st.q, 'aria-label': 'Buscar envío' });
  const cat = h('select.select', { 'aria-label': 'Categoría' }, h('option', { value: '' }, 'Todas las categorías'), sh.categories.map((c) => h('option', { value: c.id }, (ENVIO_CAT[c.id] ?? c.label))));
  const show = h('select.select', { 'aria-label': 'Mostrar' }, h('option', { value: 'todo' }, 'Todos'), h('option', { value: 'disponible' }, 'Disponibles ahora'), h('option', { value: 'pendiente' }, 'Me faltan'), h('option', { value: 'tengo' }, 'Ya los tengo'));
  cat.value = st.cat; show.value = st.show;
  const head = h('div.srv-head');
  const cols = h('div.cols');
  view.append(head, h('div.toolbar', {}, q, cat, show,
    h('button.btn', { type: 'button', style: { marginLeft: 'auto' }, onclick: () => { if (confirm('¿Desmarcar todos los envíos?')) { owned = new Set(); persist(); draw(); } } }, 'Reiniciar progreso')), cols);

  const persist = () => store.set('envios.owned', [...owned]);
  const available = (n) => !owned.has(n.id) && n.requires.every((r) => owned.has(r));

  function draw() {
    Object.assign(st, { q: q.value, cat: cat.value, show: show.value }); store.set('envios', st);
    const pending = nodes.filter((n) => !owned.has(n.id));
    head.replaceChildren(
      h('div.stat', { style: { flex: 1, minWidth: '240px' } }, h('div.label', {}, 'Progreso total'), h('div.v', {}, `${owned.size} / ${nodes.length}`),
        h('div.bar', { style: { marginTop: '6px', height: '8px' } }, h('i', { style: { width: `${(owned.size / nodes.length) * 100}%` } }))),
      h('div.stat', {}, h('div.label', {}, 'Disponibles ahora'), h('div.v', {}, nodes.filter(available).length)),
      h('div.stat', {}, h('div.label', {}, 'Te falta por pagar'), h('div.v.money', {}, money(pending.reduce((a, n) => a + (n.cost ?? 0), 0)))));
    const term = norm(st.q);
    cols.replaceChildren(...sh.categories.filter((c) => !st.cat || c.id === st.cat).map((c) => {
      const all = nodes.filter((n) => n.category === c.id);
      const mine = all.filter((n) => owned.has(n.id)).length;
      const list = all.filter((n) => (!term || norm(n.name).includes(term))
        && (st.show === 'todo' || (st.show === 'tengo' ? owned.has(n.id) : st.show === 'pendiente' ? !owned.has(n.id) : available(n))))
        .sort((a, b) => (a.tier ?? 0) - (b.tier ?? 0) || a.cost - b.cost);
      if (!list.length) return null;
      return h('section.panel.box', {},
        h('h3', {}, (ENVIO_CAT[c.id] ?? c.label), h('span.muted', { style: { float: 'right', fontWeight: 400 } }, `${mine}/${all.length}`)),
        h('div.bar', { style: { margin: '-2px 0 8px' } }, h('i', { style: { width: `${(mine / all.length) * 100}%` } })),
        list.map((n) => {
          const has = owned.has(n.id), canBuy = available(n);
          return h('label.node.' + rarClass(n.rarity), { style: { cursor: 'pointer', opacity: has ? 0.6 : 1 }, title: plain(sh.tips?.[n.item]?.description) },
            h('input', { type: 'checkbox', checked: has, 'aria-label': `Tengo ${n.name}`, onchange: (e) => { if (e.target.checked) owned.add(n.id); else owned.delete(n.id); persist(); draw(); } }),
            img(sh.items[n.item]?.icon ?? n.item, n.name, 'thumb'),
            h('div.t', {}, h('b', {}, n.name, canBuy ? h('span.chip', { style: { marginLeft: '6px', color: 'var(--green)' } }, 'disponible') : null),
              h('small', {}, [n.tier != null ? `Tier ${n.tier}` : null, n.years ? `${n.years} años` : null, n.requires.length ? `necesita: ${n.requires.map(name).join(', ')}` : 'sin requisitos'].filter(Boolean).join(' · '))),
            h('div', { style: { textAlign: 'right' } }, h('div.money', {}, money(n.cost)), n.buy ? h('small.muted', {}, 'compra ' + money(n.buy)) : null));
        }));
    }).filter(Boolean));
    if (!cols.children.length) cols.append(h('div.empty', {}, 'Nada coincide con el filtro.'));
  }
  q.addEventListener('input', draw); cat.addEventListener('change', draw); show.addEventListener('change', draw);
  draw();
}
