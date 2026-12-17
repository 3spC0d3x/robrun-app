// MESAS DE TRABAJO: calcula cuánto tarda cada mesa con sus mejoras (porcentajes de la API) y lanza temporizadores.
import { data, dur, field, formulaSelect, h, img, money, speedTime, stat, statNum, store, unconfirmed } from './core.js';
import { houseBar, timerList, timers } from './timers.js';
import { db, selected, setBase, setUps, ups as houseUps } from './casas.js';

// Mesas y qué mejoras aceptan (iconos de la API de MetaForge). base = minutos por defecto.
const BENCHES = [
  { key: 'grow', name: 'Mesa de cultivo (Grow Table)', icon: 'cargo_charge_workbench_garden_bed', base: 60, confirmed: false, ups: ['fan_1', 'water_pump_2', 'uv_lamp_3'] },
  { key: 'freezer1', name: 'Congelador industrial I', icon: 'cargo_charge_workbench_lab_freezer_1', base: 60, confirmed: false, ups: ['cargo_charge_workbench_upgrade_evaporator_1', 'cargo_charge_workbench_upgrade_refrigerant_1'] },
  { key: 'freezer2', name: 'Congelador industrial II', icon: 'cargo_charge_workbench_lab_freezer_2', base: 60, confirmed: false, ups: ['cargo_charge_workbench_upgrade_evaporator_1', 'cargo_charge_workbench_upgrade_refrigerant_1'] },
  { key: 'freezer3', name: 'Congelador industrial III', icon: 'cargo_charge_workbench_lab_freezer_3', base: 60, confirmed: false, ups: ['cargo_charge_workbench_upgrade_evaporator_1', 'cargo_charge_workbench_upgrade_refrigerant_1'] },
  { key: 'reactor1', name: 'Reactor químico I', icon: 'cargo_production_workbench_1', reactor: true, ups: [] },
  { key: 'reactor2', name: 'Reactor químico II', icon: 'cargo_production_workbench_2', reactor: true, ups: [] },
  { key: 'reactor3', name: 'Reactor químico III', icon: 'cargo_production_workbench_3', reactor: true, ups: [] },
  { key: 'contraband', name: 'Mesa de contrabando', icon: 'cargo_exchange_workbench_speedup_upgrade_1', base: 30, confirmed: false, exclusive: true, ups: ['cargo_exchange_workbench_speedup_upgrade_1', 'cargo_exchange_workbench_speedup_upgrade_2'] },
];

export async function render(view) {
  const { items } = await data('items');
  const byIcon = new Map(items.map((i) => [i.icon, i]));
  const st = store.get('mesas', { label: {} }); st.label ??= {};
  const hb = houseBar(() => draw());
  const cards = h('div.cols');
  const tl = timerList('mesa');
  view.append(hb.el,
    h('div.toolbar', {}, formulaSelect(() => draw()), unconfirmed('Los % de las mejoras vienen de la API. El tiempo base de cada mesa (salvo los reactores) no lo publica nadie: ponlo tú y se guarda.'),
      h('span.muted', { style: { fontSize: '12px' } }, 'Avisa con sonido y notificación aunque estés en otra pestaña de la app.')),
    cards, h('div', { style: { marginTop: '12px' } }, tl.el));

  function draw() {
    store.set('mesas', st);
    const house = db.house(selected.get());
    cards.replaceChildren(...BENCHES.map((b) => {
      const it = byIcon.get(b.icon);
      const ups = b.ups.map((ic) => byIcon.get(ic)).filter(Boolean);
      const sel = houseUps(house, b.key);
      let baseMs, note;
      if (b.reactor) {
        const cyc = statNum(stat(it, 'Cycle length')), n = statNum(stat(it, 'Cycles'));
        baseMs = cyc * n * 1000; note = `${n} ciclos × ${cyc} s (dato de la API)`;
      } else baseMs = (house.base?.[b.key] ?? b.base) * 60000;
      const pcts = ups.filter((u) => sel.includes(u.icon)).map((u) => statNum(stat(u, 'Speedup')));
      const final = speedTime(baseMs, pcts);
      const baseIn = b.reactor ? null : h('input.input', { type: 'number', min: 1, max: 1440, value: house.base?.[b.key] ?? b.base, disabled: !db.canEdit(house.id), style: { width: '90px' }, onchange: (e) => { setBase(house, b.key, Math.max(1, Number(e.target.value) || b.base)); draw(); } });
      const label = h('input.input', { value: st.label[b.key] ?? '', placeholder: 'Etiqueta (ej. Base norte)', maxLength: 40, style: { width: '100%' }, onchange: (e) => { st.label[b.key] = e.target.value; store.set('mesas', st); } });
      const slots = stat(it, 'Cargo slots');
      return h('section.panel.box', {},
        h('div', { style: { display: 'flex', gap: '10px', alignItems: 'center' } }, it ? img(it.icon, b.name, 'thumb') : null,
          h('div', {}, h('h3', { style: { margin: 0 } }, b.name), h('small.muted', {}, [slots ? `${slots} huecos` : null, it?.buy ? `compra ${money(it.buy)}` : null].filter(Boolean).join(' · ')))),
        h('div.toolbar', { style: { margin: '10px 0' } }, b.reactor ? h('span.muted', {}, note) : field('Tiempo base (min)', baseIn), b.reactor || b.confirmed ? null : unconfirmed()),
        ups.length ? h('div', {}, h('div.label', {}, 'Mejoras'), ups.map((u) => h('label', { style: { display: 'flex', gap: '8px', alignItems: 'center', padding: '3px 0', cursor: 'pointer' } },
          h('input', { type: 'checkbox', checked: sel.includes(u.icon), disabled: !db.canEdit(house.id), title: db.canEdit(house.id) ? null : 'Solo el dueño de la casa o Jefe/Admin', onchange: (e) => {
            let next = e.target.checked ? [...sel, u.icon] : sel.filter((x) => x !== u.icon);
            if (b.exclusive && e.target.checked) next = [u.icon]; // solo cabe una de este tipo
            setUps(house, b.key, next); draw();
          } }), img(u.icon, u.name, 'upic'), h('span', { style: { flex: 1 } }, u.name), h('b.mono', {}, stat(u, 'Speedup'))))) : null,
        h('div', { style: { display: 'flex', alignItems: 'center', gap: '10px', marginTop: '10px' } },
          h('div', {}, h('div.label', {}, 'Tarda'), h('div', { style: { font: '700 22px var(--mono)' } }, dur(final))),
          h('button.btn.primary', { type: 'button', style: { marginLeft: 'auto' }, onclick: () => timers.add({ houseId: house.id, workbench: `mesa:${b.key}`, item: b.name, label: `${b.name}${st.label[b.key] ? ' · ' + st.label[b.key] : ''}`, duration: final }) }, '▶ Empezar')),
        h('div', { style: { marginTop: '6px' } }, label));
    }));
  }
  draw();
  return () => { tl.stop(); hb.stop(); };
}
