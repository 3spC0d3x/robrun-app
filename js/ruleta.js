// RULETA: calculadora de pagos y probabilidades. Solo informativa.
import { data, field, h, img, money, store, unconfirmed } from './core.js';
import { RULETA } from './guia.js';

export async function render(view) {
  const { items } = await data('items');
  const chips = items.filter((i) => i.type === 'Casino Chip');
  let st = store.get('ruleta', { slots: RULETA.slots, bets: structuredClone(RULETA.bets), stake: 100 });
  const slots = h('input.input', { type: 'number', min: 2, max: 100, value: st.slots, style: { width: '90px' } });
  const stake = h('input.input', { type: 'number', min: 1, value: st.stake, style: { width: '120px' } });
  const tbody = h('tbody');
  view.append(
    h('section.panel.box', {}, h('h3', {}, 'Calculadora de apuestas ', unconfirmed('Plantilla de ruleta europea. Edita casillas, números cubiertos y pago si el juego paga distinto.')),
      h('p.muted', {}, 'Escribe cuánto apuestas y verás cuánto ganas en cada tipo de apuesta, la probabilidad de acertar y lo que pierdes de media. Es solo informativo.'),
      h('div.toolbar', {}, field('Apuesta', stake), field('Casillas de la ruleta', slots),
        h('button.btn', { type: 'button', style: { alignSelf: 'end' }, onclick: () => { st.bets.push({ name: 'Nueva apuesta', covers: 1, pays: 1 }); draw(); } }, '+ Fila'),
        h('button.btn', { type: 'button', style: { alignSelf: 'end' }, onclick: () => { st = { slots: RULETA.slots, bets: structuredClone(RULETA.bets), stake: st.stake }; slots.value = st.slots; draw(); } }, 'Restaurar plantilla')),
      h('table.table', {}, h('thead', {}, h('tr', {}, ['Apuesta', 'Números', 'Paga', 'Prob. de acertar', 'Si aciertas cobras', 'Media por apuesta', ''].map((t, i) => h('th' + (i > 0 && i < 6 ? '.num' : ''), {}, t)))), tbody)),
    chips.length ? h('section.panel.box', { style: { marginTop: '12px' } }, h('h3', {}, 'Fichas del juego'),
      h('div.mini', {}, chips.map((c) => h('span.it', {}, img(c.icon, c.name, ''), `${c.icon.replace('roulette_chip_', '')} · ${c.text}`)))) : null);

  function draw() {
    st.slots = Math.max(2, Number(slots.value) || RULETA.slots); st.stake = Math.max(1, Number(stake.value) || 1);
    store.set('ruleta', st);
    tbody.replaceChildren(...st.bets.map((b, idx) => {
      const p = Math.min(1, b.covers / st.slots);
      const ev = p * (b.pays + 1) * st.stake - st.stake;
      const inp = (k, w, type = 'number') => h('input.input', { type, value: b[k], style: { width: w, padding: '4px 6px' }, 'aria-label': k, onchange: (e) => { b[k] = type === 'number' ? Math.max(0, Number(e.target.value) || 0) : e.target.value; draw(); } });
      return h('tr', {}, h('td', {}, inp('name', '220px', 'text')), h('td.num', {}, inp('covers', '70px')), h('td.num', {}, h('span', {}, inp('pays', '70px'), ' :1')),
        h('td.num', {}, `${(p * 100).toFixed(1).replace('.', ',')} %`), h('td.num.money', {}, money(st.stake * (b.pays + 1))),
        h('td.num', { style: { color: ev < 0 ? 'var(--red)' : 'var(--green)' } }, `${ev < 0 ? '−' : '+'}${money(Math.abs(Math.round(ev)))}`),
        h('td', {}, h('button.btn', { type: 'button', 'aria-label': 'Quitar fila', onclick: () => { st.bets.splice(idx, 1); draw(); } }, '✕')));
    }));
  }
  slots.addEventListener('input', draw); stake.addEventListener('input', draw);
  draw();
}
