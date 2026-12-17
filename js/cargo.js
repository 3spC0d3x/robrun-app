// CARGO: cajas de la mesa de cargamento con sus tiempos, mejoras y varios temporizadores a la vez.
import { data, dur, field, formulaSelect, h, img, money, norm, speedTime, stat, statNum, store, unconfirmed } from './core.js';
import { CARGO } from './guia.js';
import { houseBar, timerList, timers } from './timers.js';
import { db, selected, setExtra, setUps, ups as houseUps } from './casas.js';

export async function render(view) {
  const { items } = await data('items');
  const byIcon = new Map(items.map((i) => [i.icon, i]));
  const ups = ['cargo_workbench_toolbox_1', 'cargo_workbench_circular_saw_1'].map((ic) => byIcon.get(ic)).filter(Boolean);
  const sheets = items.filter((i) => i.type === 'Cargo Sheet');
  const st = store.get('cargo', { mins: {}, qty: 1, where: '', q: '' });
  const house = () => db.house(selected.get());
  const hb = houseBar((hs) => { extra.value = hs.extra?.cargo ?? 0; draw(); });
  const q = h('input.input', { type: 'search', placeholder: 'Buscar caja…', value: st.q, 'aria-label': 'Buscar caja' });
  const extra = h('input.input', { type: 'number', min: 0, max: 90, value: house().extra?.cargo ?? 0, style: { width: '80px' }, title: '% extra si tu mesa va más rápida por otra cosa' });
  const qty = h('input.input', { type: 'number', min: 1, max: 20, value: st.qty, style: { width: '70px' } });
  const where = h('input.input', { value: st.where, placeholder: 'Mesa / base (opcional)', maxLength: 40, style: { width: '200px' } });
  const upBox = h('div.toolbar');
  const tbody = h('tbody');
  const tl = timerList('cargo');
  view.append(hb.el,
    h('section.panel.box', {}, h('h3', {}, 'Mesa de cargamento de la casa'),
      upBox, h('div.toolbar', {}, field('% extra', extra), field('Cantidad', qty), field('Dónde', where), h('div', { style: { alignSelf: 'end' } }, formulaSelect(() => draw())))),
    h('div', { style: { margin: '12px 0' } }, tl.el),
    h('div.toolbar', {}, q, unconfirmed('Tiempos y valores de guías de la comunidad (los mismos que tu bot). Haz clic en los minutos para cambiarlos.')),
    h('table.table', {}, h('thead', {}, h('tr', {}, ['Caja', 'Base', 'Con mejoras', 'Valor aprox.', ''].map((t, i) => h('th' + (i && i < 4 ? '.num' : ''), {}, t)))), tbody),
    sheets.length ? h('section.panel.box', { style: { marginTop: '12px' } }, h('h3', {}, 'Hojas de cargamento (Cargo Sheet)'),
      h('p.muted', {}, sheets[0].text), h('div.mini', {}, sheets.map((s) => h('span.it', {}, img(s.icon, s.name, ''), s.icon.includes('full') ? 'Llena' : 'Vacía', s.sell ? h('span.money', {}, money(s.sell)) : null)))) : null);

  const pcts = () => [...ups.filter((u) => houseUps(house(), 'cargo').includes(u.icon)).map((u) => statNum(stat(u, 'Speedup'))), house().extra?.cargo ?? 0];
  function draw() {
    const ex = Math.max(0, Math.min(90, Number(extra.value) || 0)); if (ex !== (house().extra?.cargo ?? 0)) setExtra(house(), 'cargo', ex);
    Object.assign(st, { q: q.value, qty: Math.max(1, Math.min(20, Number(qty.value) || 1)), where: where.value });
    store.set('cargo', st);
    upBox.replaceChildren(h('span.label', {}, 'Mejoras:'), ...ups.map((u) => h('label', { style: { display: 'flex', gap: '6px', alignItems: 'center', cursor: 'pointer' } },
      h('input', { type: 'checkbox', checked: houseUps(house(), 'cargo').includes(u.icon), disabled: !db.canEdit(house().id), onchange: (e) => { const cur = houseUps(house(), 'cargo'); setUps(house(), 'cargo', e.target.checked ? [...cur, u.icon] : cur.filter((x) => x !== u.icon)); draw(); } }),
      img(u.icon, u.name, 'upic'), u.name, h('b.mono', {}, stat(u, 'Speedup')))));
    const term = norm(st.q);
    tbody.replaceChildren(...CARGO.filter((c) => !term || norm(c.es + ' ' + c.en).includes(term)).map((c) => {
      const base = st.mins[c.key] ?? c.min;
      const fin = speedTime(base * 60000, pcts());
      return h('tr', {}, h('td', {}, h('b', {}, c.es), h('div.muted', { style: { fontSize: '12px' } }, c.en)),
        h('td.num', {}, h('input.input', { type: 'number', min: 1, max: 600, value: base, 'aria-label': `Minutos de ${c.es}`, style: { width: '70px', padding: '4px 6px' }, onchange: (e) => { st.mins[c.key] = Math.max(1, Number(e.target.value) || c.min); draw(); } }), ' min'),
        h('td.num', {}, h('b', {}, dur(fin))), h('td.num.money', {}, money(c.value)),
        h('td', {}, h('button.btn.primary', { type: 'button', onclick: () => timers.add({ houseId: house().id, workbench: 'cargo', item: c.key, label: `${st.qty > 1 ? st.qty + '× ' : ''}${c.es}${st.where ? ' · ' + st.where : ''}`, duration: fin }) }, '▶ Abrir')));
    }));
  }
  q.addEventListener('input', draw); for (const el of [extra, qty, where]) el.addEventListener('change', draw);
  draw();
  return () => { tl.stop(); hb.stop(); };
}
