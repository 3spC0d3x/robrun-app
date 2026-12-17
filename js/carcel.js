// CALCULADORA DE CÁRCEL en 9 pasos: lo que te confiscarían en este estado y cuántos años te caen.
// Reglas del juego: cada $500.000 completos = 1 año (el resto se pierde); máx. 40 años por estado;
// pagar la deuda de Lenny ($1.000.000) suma +10 años extra por encima del tope; máx. 40 años al día
// (sin contar el extra) y 1.200 en total. Propiedades, terrenos y vehículos cuentan al 40 % de lo pagado
// (su precio de venta); efectivo, banco, cargo e investigación de envíos cuentan enteros.
import { data, h, img, money, norm, rarClass, store, toast } from './core.js';
import { CARGO } from './guia.js';
import { CATEGORIA, ENVIO_CAT } from './es.js';

const YEAR = 500000, PER_STATE = 40, PER_DAY = 40, TOTAL_MAX = 1200, LENNY = 10;
const STEPS = ['Tu historial', 'Envíos', 'Vehículos', 'Base', 'Cargo', 'Terrenos', 'Dinero y alijo', 'Otros tratos', 'Entregarse'];
const CAT_ES = ENVIO_CAT;
const STASH_CATS = Object.fromEntries(['weapons', 'ammo-grenades', 'armor-bags', 'medicine', 'keys-tools', 'drugs', 'valuables'].map((k) => [k, CATEGORIA[k]]));
const BASE_TYPES = [['Structure', 'Estructuras'], ['Furniture', 'Mobiliario'], ['Workbench Upgrade', 'Mejoras de mesas'], ['Security & Raids', 'Seguridad y asaltos']];
const isTitle = (i) => /^(plot_sale|settlement_sale)_/.test(i.icon);
const value = (i) => i.sell ?? Math.round((i.buy ?? 0) * 0.4);
const fresh = () => ({ step: 1, rec: { name: '', zone: '', total: 0, last24: 0, type: 'voluntaria' }, ship: [], veh: {}, base: {}, baseMode: 'items', baseTotal: 0, cargo: {}, cargoOther: 0, land: {}, cash: 0, bank: 0, stash: {}, stashMode: 'items', stashTotal: 0, clans: 0, bribes: 0, lenny: false, murders: 0, contraband: 0 });
const clampInt = (v, a, b) => Math.max(a, Math.min(b, Math.floor(Number(v) || 0)));

export async function render(view) {
  const [{ items }, sh] = await Promise.all([data('items'), data('shipments')]);
  const nodeById = new Map(sh.nodes.map((n) => [n.id, n]));
  const veh = items.filter((i) => i.category === 'vehicles' || i.category === 'car-upgrades').sort((a, b) => value(a) - value(b));
  const base = items.filter((i) => i.category === 'base' && !isTitle(i)).sort((a, b) => value(a) - value(b));
  const land = items.filter(isTitle).sort((a, b) => value(a) - value(b));
  const stashItems = items.filter((i) => STASH_CATS[i.category] && value(i) > 0).sort((a, b) => value(b) - value(a));
  const key = (i) => i.slug + '|' + i.icon;

  // Estado: enlace compartido (#carcel?s=...) o el guardado.
  let st = Object.assign(fresh(), store.get('carcel2', {}));
  const shared = new URLSearchParams(location.hash.split('?')[1] ?? '').get('s');
  if (shared) { try { st = Object.assign(fresh(), JSON.parse(decodeURIComponent(escape(atob(shared))))); toast('Cálculo cargado desde el enlace'); } catch { toast('El enlace no es válido'); } history.replaceState(null, '', '#carcel'); }
  const save = () => store.set('carcel2', st);

  // ---- Cálculo ----
  const sumMap = (map, list) => list.reduce((a, i) => a + (map[key(i)] ?? 0) * value(i), 0);
  function totals() {
    const ships = st.ship.reduce((a, id) => a + (nodeById.get(id)?.cost ?? 0), 0);
    const vehicles = sumMap(st.veh, veh);
    const properties = st.baseMode === 'total' ? Math.round(st.baseTotal * 0.4) : sumMap(st.base, base);
    const cargo = CARGO.reduce((a, c) => a + (st.cargo[c.key] ?? 0) * c.value, 0) + st.cargoOther;
    const landV = sumMap(st.land, land);
    const stash = st.stashMode === 'total' ? st.stashTotal : sumMap(st.stash, stashItems);
    const possessions = stash + cargo + st.cash;
    const total = possessions + vehicles + properties + st.bank + landV + st.clans + ships + st.bribes;
    const raw = Math.floor(total / YEAR);
    const capState = Math.min(PER_STATE, raw);
    const daily = Math.min(capState, Math.max(0, PER_DAY - st.rec.last24));
    const bonus = st.lenny ? LENNY : 0;
    const final = Math.min(daily + bonus, Math.max(0, TOTAL_MAX - st.rec.total));
    const notes = [];
    if (raw > PER_STATE) notes.push(`Tope por estado: ${raw} → ${PER_STATE} años.`);
    if (daily < capState) notes.push(`Límite diario: te quedan ${Math.max(0, PER_DAY - st.rec.last24)} años hoy.`);
    if (bonus) notes.push('+10 años extra por pagar la deuda de Lenny.');
    if (final < daily + bonus) notes.push(`Límite de ${TOTAL_MAX} años en total: solo te caben ${final}.`);
    return { ships, vehicles, properties, cargo, land: landV, stash, possessions, total, raw, final, notes, perStep: [null, ships, vehicles, properties, cargo, landV, stash + st.cash + st.bank, st.clans + st.bribes, null] };
  }

  // ---- Estructura ----
  const stepper = h('nav.jt-steps', { 'aria-label': 'Pasos' });
  const main = h('div.jt-main');
  const header = h('div.jt-head', {},
    h('div', {}, h('h2', { style: { margin: 0 } }, '⛓️ Calculadora de cárcel'), h('p.muted', { style: { margin: '2px 0 0' } }, `$500.000 por año · ${PER_STATE} años por estado · ${PER_DAY} al día · ${TOTAL_MAX} en total`)),
    h('div.toolbar', { style: { margin: 0 } },
      h('button.btn', { type: 'button', onclick: copyLink }, '🔗 Copiar enlace'),
      h('button.btn', { type: 'button', onclick: () => { if (confirm('¿Empezar de cero? Se mantiene tu historial de años.')) { const rec = st.rec; st = fresh(); st.rec = rec; save(); draw(); } } }, '↺ Reiniciar')));
  view.append(header, h('div.jt', {}, stepper, main));

  function copyLink() {
    const url = `${location.origin}/#carcel?s=${btoa(unescape(encodeURIComponent(JSON.stringify(st))))}`;
    navigator.clipboard?.writeText(url).then(() => toast('Enlace copiado'), () => prompt('Copia el enlace:', url));
  }
  const go = (n) => { st.step = Math.max(1, Math.min(9, n)); save(); draw(); main.scrollTop = 0; view.scrollTop = 0; };
  const nav = () => h('div.jt-nav', {},
    st.step > 1 ? h('button.btn', { type: 'button', onclick: () => go(st.step - 1) }, '← Atrás') : h('span'),
    st.step < 9 ? h('button.btn.primary', { type: 'button', onclick: () => go(st.step + 1) }, `Siguiente: ${STEPS[st.step]} →`) : null);
  const title = (sub) => [h('div.label', { style: { color: 'var(--red)' } }, `Paso ${st.step} de 9`), h('h2', { style: { margin: '2px 0' } }, STEPS[st.step - 1]), h('p.muted', { style: { marginTop: 0 } }, sub)];

  function drawStepper(t) {
    stepper.replaceChildren(...STEPS.map((name, i) => {
      const n = i + 1, v = n === 1 ? `${st.rec.total} años` : t.perStep[i] ? money(t.perStep[i]) : null;
      return h('button.jt-step' + (n === st.step ? '.on' : '') + (n < st.step ? '.done' : ''), { type: 'button', onclick: () => go(n), 'aria-current': n === st.step ? 'step' : null },
        h('span.jt-num', {}, n < st.step ? '✓' : n), h('span', {}, h('b', {}, name), v ? h('small', {}, v) : null));
    }));
  }

  // ---- Widgets ----
  function moneyInput(get, set, steps) {
    const inp = h('input.input', { type: 'number', min: 0, step: 1000, value: get() || '', placeholder: '0', style: { flex: 1, minWidth: '120px' } });
    inp.addEventListener('change', () => { set(Math.max(0, Math.floor(Number(inp.value) || 0))); refresh(); });
    return h('div', { style: { display: 'flex', gap: '6px', alignItems: 'center' } }, h('span.muted', {}, '$'), inp,
      ...steps.map((s) => h('button.btn', { type: 'button', onclick: () => { set(get() + s); inp.value = get(); refresh(); } }, '+' + short(s))));
  }
  const short = (n) => (n >= 1e6 ? `${n / 1e6}M` : `${n / 1e3}k`);
  function counter(get, set, max = 999) {
    const out = h('b.mono', { style: { minWidth: '28px', textAlign: 'center' } }, get());
    const upd = (d) => { set(clampInt(get() + d, 0, max)); out.textContent = get(); refresh(); };
    return h('div.jt-counter', {}, h('button', { type: 'button', 'aria-label': 'Menos', onclick: () => upd(-1) }, '−'), out, h('button', { type: 'button', 'aria-label': 'Más', onclick: () => upd(1) }, '+'));
  }
  function itemGrid(list, map) {
    return h('div.jt-grid', {}, list.map((i) => h('div.jt-item.' + rarClass(i.rarity), {}, img(i.icon, i.name, 'upic'),
      h('div.t', {}, h('b', {}, i.name), h('small.money', {}, money(value(i)))),
      counter(() => map[key(i)] ?? 0, (v) => { if (v) map[key(i)] = v; else delete map[key(i)]; }))));
  }
  const group = (label, list, map) => { const sub = h('span.muted'); const g = h('section.jt-group', {}, h('div.label', {}, label, ' · ', sub), itemGrid(list, map)); groupSubs.push(() => { sub.textContent = money(sumMap(map, list)); }); return g; };
  let groupSubs = [];
  const modeToggle = (get, set) => h('div.jt-seg', {}, h('button' + (get() === 'items' ? '.on' : ''), { type: 'button', onclick: () => { set('items'); draw(); } }, 'Elegir objetos'), h('button' + (get() === 'total' ? '.on' : ''), { type: 'button', onclick: () => { set('total'); draw(); } }, 'Poner un total'));

  // ---- Pasos ----
  const stepsUI = {
    1() {
      const r = st.rec;
      const txt = (k, ph) => { const i = h('input.input', { value: r[k], placeholder: ph, maxLength: 40, style: { width: '100%' } }); i.addEventListener('input', () => { r[k] = i.value; save(); }); return i; };
      return [...title('Quién va a juicio y cuánto llevas cumplido'),
        h('div.jt-cards', {},
          h('div.panel.box', {}, h('div.label', {}, 'Acusado'), txt('name', 'Tu nombre en el juego')),
          h('div.panel.box', {}, h('div.label', {}, 'Escena del crimen'), txt('zone', 'El estado en el que estás')),
          h('div.panel.box.jt-row', {}, h('div', {}, h('b', {}, 'Años de cárcel en total'), h('small.muted', { style: { display: 'block' } }, `Lo que pone tu perfil, máx. ${TOTAL_MAX}`)), counterBig(() => r.total, (v) => { r.total = v; }, TOTAL_MAX)),
          h('div.panel.box.jt-row', {}, h('div', {}, h('b', {}, 'Años en las últimas 24 h'), h('small.muted', { style: { display: 'block' } }, `Máx. ${PER_DAY} al día, sin contar los extra`)), counterBig(() => r.last24, (v) => { r.last24 = v; }, PER_DAY))),
        h('div.panel.box', { style: { marginTop: '12px' } }, h('div.label', {}, 'Tipo de condena'),
          h('div.jt-seg', {}, [['voluntaria', 'Entrega voluntaria'], ['arresto', 'Arresto']].map(([k, l]) => h('button' + (r.type === k ? '.on' : ''), { type: 'button', onclick: () => { r.type = k; draw(); } }, l))),
          h('small.muted', {}, 'Hoy las dos dan la misma condena: entregarte no te quita años.')),
        h('div.panel.box', { style: { marginTop: '12px' } }, h('h3', {}, 'Cómo cuenta el juez'),
          h('ol.jt-rules', {}, ['Todo lo que te confiscan en este estado cuenta a precio de venta: propiedades, terrenos y vehículos al 40 % de lo que pagaste; efectivo, dinero blanqueado, cargo e investigación de envíos enteros.',
            'Cada $500.000 completos son 1 año. El resto se pierde.', `Un estado da como mucho ${PER_STATE} años ($20.000.000).`,
            'Pagar la deuda de $1.000.000 de Lenny suma 10 años extra por encima de ese tope.', `Un personaje gana como mucho ${PER_DAY} años al día (sin los extra) y ${TOTAL_MAX} en total.`].map((t) => h('li', {}, t))))];
    },
    2() { return [...title('Toca los envíos que tienes investigados. Al elegir uno se eligen también los anteriores. Los que piden más años de cárcel de los que tienes están bloqueados.'), shipTree()]; },
    3() { return [...title('Coches, helicóptero y sus mejoras (cuentan al 40 % de lo pagado)'), group('Vehículos', veh.filter((i) => i.category === 'vehicles'), st.veh), group('Mejoras de coche', veh.filter((i) => i.category === 'car-upgrades'), st.veh)]; },
    4() {
      return [...title('Casa, edificios, mobiliario, mejoras de mesas y seguridad'), modeToggle(() => st.baseMode, (v) => { st.baseMode = v; }),
        ...(st.baseMode === 'total' ? [h('div.panel.box', {}, h('b', {}, 'Lo que pagaste por tu base'), h('p.muted', {}, 'Todo lo que pusiste. El juez cuenta el 40 %.'), moneyInput(() => st.baseTotal, (v) => { st.baseTotal = v; }, [100000, 1000000, 10000000]), live((t) => `Cuenta el juez: ${money(t.properties)}`))]
          : BASE_TYPES.map(([type, label]) => group(label, base.filter((i) => i.type === type), st.base)))];
    },
    5() {
      return [...title('Cargo, plantas y cajas que aún no has vendido (cuentan enteros)'),
        h('section.jt-group', {}, h('div.label', {}, 'Cajas y cargamentos'), h('div.jt-grid', {}, CARGO.map((c) => h('div.jt-item', {}, h('span', { style: { fontSize: '20px' } }, '📦'),
          h('div.t', {}, h('b', {}, c.es), h('small.money', {}, money(c.value))), counter(() => st.cargo[c.key] ?? 0, (v) => { if (v) st.cargo[c.key] = v; else delete st.cargo[c.key]; }))))),
        h('div.panel.box', {}, h('b', {}, 'Otro cargo (plantas, laboratorio…)'), h('p.muted', {}, 'La API no trae los precios de plantas ni del laboratorio: pon aquí lo que valgan.'), moneyInput(() => st.cargoOther, (v) => { st.cargoOther = v; }, [10000, 100000, 1000000]))];
    },
    6() { return [...title('Títulos de parcelas y asentamientos (cuentan al 40 % de su precio)'), group('Títulos', land, st.land)]; },
    7() {
      const q = h('input.input', { type: 'search', placeholder: 'Buscar objetos…', style: { width: '100%' } });
      let cat = '', limit = 40;
      const grid = h('div');
      const chips = h('div.toolbar');
      const drawStash = () => {
        const term = norm(q.value);
        const list = stashItems.filter((i) => (!cat || i.category === cat) && (!term || norm(i.name).includes(term)));
        chips.replaceChildren(...[['', 'Todo'], ...Object.entries(STASH_CATS)].map(([k, l]) => h('button.btn' + (cat === k ? '.on' : ''), { type: 'button', onclick: () => { cat = k; limit = 40; drawStash(); } }, l)));
        grid.replaceChildren(itemGrid(list.slice(0, limit), st.stash), list.length > limit ? h('button.btn', { type: 'button', style: { width: '100%', marginTop: '8px' }, onclick: () => { limit += 60; drawStash(); } }, `Mostrar ${Math.min(60, list.length - limit)} más`) : null);
      };
      q.addEventListener('input', () => { limit = 40; drawStash(); });
      if (st.stashMode === 'items') drawStash();
      return [...title('Dinero sucio, tu cuenta del banco y todo lo que guardas'),
        h('div.jt-cards', {},
          h('div.panel.box', {}, h('b', {}, 'Dinero sucio'), h('p.muted', {}, 'Encima, en el alijo y en los coches. Cuenta entero.'), moneyInput(() => st.cash, (v) => { st.cash = v; }, [10000, 100000, 1000000])),
          h('div.panel.box', {}, h('b', {}, 'Cuenta del banco'), h('p.muted', {}, 'Dinero blanqueado. Cuenta entero.'), moneyInput(() => st.bank, (v) => { st.bank = v; }, [10000, 100000, 1000000]))),
        h('div.panel.box', { style: { marginTop: '12px' } }, h('b', {}, 'Objetos en tu alijo · ', live((t) => money(t.stash))), h('p.muted', {}, 'Armas, botín y todo lo demás, a lo que paga un comerciante.'),
          modeToggle(() => st.stashMode, (v) => { st.stashMode = v; }),
          st.stashMode === 'total' ? moneyInput(() => st.stashTotal, (v) => { st.stashTotal = v; }, [10000, 100000, 1000000]) : h('div', {}, q, chips, grid))];
    },
    8() {
      return [...title('Dinero a clanes, sobornos y Lenny'),
        h('div.jt-cards', {},
          h('div.panel.box', {}, h('b', {}, 'Financiar clanes criminales'), h('p.muted', {}, 'Todo lo que donaste a clanes en este estado.'), moneyInput(() => st.clans, (v) => { st.clans = v; }, [10000, 100000, 1000000])),
          h('div.panel.box', {}, h('b', {}, 'Sobornos a funcionarios'), h('p.muted', {}, 'Lo que pagaste a la policía, de $10.000 en $10.000.'), moneyInput(() => st.bribes, (v) => { st.bribes = Math.round(v / 10000) * 10000; }, [10000, 50000, 200000]))),
        h('label.panel.box.jt-row', { style: { marginTop: '12px', cursor: 'pointer' } },
          h('div', {}, h('b', {}, 'Deuda de Lenny pagada'), h('small.muted', { style: { display: 'block' } }, `Pagar $1.000.000 en dinero limpio suma ${LENNY} años por encima del tope de ${PER_STATE}. Cuenta para el límite de ${TOTAL_MAX}.`)),
          h('input.jt-switch', { type: 'checkbox', checked: st.lenny, onchange: (e) => { st.lenny = e.target.checked; refresh(); } }), h('b', { style: { color: 'var(--green)' } }, `+${LENNY} años`)),
        h('div.panel.box', { style: { marginTop: '12px' } }, h('b', {}, 'Cargos'), h('p.muted', {}, 'Salen en la sentencia, pero el tribunal siempre ve pruebas insuficientes.'),
          h('div.jt-cards', {}, h('div.jt-row', {}, h('span', {}, 'Asesinatos'), counter(() => st.murders, (v) => { st.murders = v; })), h('div.jt-row', {}, h('span', {}, 'Contrabando'), counter(() => st.contraband, (v) => { st.contraband = v; }))))];
    },
    9() {
      const bar = h('i');
      let timer = null, t0 = 0;
      const stop = () => { cancelAnimationFrame(timer); timer = null; bar.style.width = '0%'; };
      const tick = () => { const p = Math.min(1, (performance.now() - t0) / 1200); bar.style.width = `${p * 100}%`; if (p >= 1) { stop(); ruling(); } else timer = requestAnimationFrame(tick); };
      const btn = h('button.jt-surrender', { type: 'button', onpointerdown: (e) => { e.preventDefault(); t0 = performance.now(); timer = requestAnimationFrame(tick); }, onpointerup: stop, onpointerleave: stop,
        onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ruling(); } } }, h('span.jt-fill', {}, bar), h('span', { style: { position: 'relative' } }, 'ENTREGARSE A LAS AUTORIDADES ', h('small', {}, '(mantén pulsado)')));
      return [...title('Entrégate y escucha el veredicto'),
        h('div.panel.box.jt-surrender-card', {}, h('div', { style: { fontSize: '56px' } }, '🚔'), h('h3', {}, 'Entregarse a los federales'),
          h('p.muted', {}, 'Si te entregas, te confiscan todo lo que tienes en este estado y te cae una condena de cárcel.'), btn,
          live((t) => `Ahora mismo: ${money(t.total)} → ${t.final} años`))];
    },
  };
  function counterBig(get, set, max) {
    const inp = h('input.input', { type: 'number', min: 0, max, value: get(), style: { width: '80px', textAlign: 'center' } });
    const upd = (v) => { set(clampInt(v, 0, max)); inp.value = get(); refresh(); };
    inp.addEventListener('change', () => upd(inp.value));
    return h('div.jt-counter', {}, h('button', { type: 'button', 'aria-label': 'Menos', onclick: () => upd(get() - 1) }, '−'), inp, h('button', { type: 'button', 'aria-label': 'Más', onclick: () => upd(get() + 1) }, '+'));
  }

  // ---- Árbol de envíos ----
  function shipTree() {
    const selected = new Set(st.ship);
    const locked = (n) => (n.years ?? 0) > st.rec.total;
    const ancestors = (id, acc = new Set()) => { for (const r of nodeById.get(id)?.requires ?? []) if (!acc.has(r)) { acc.add(r); ancestors(r, acc); } return acc; };
    const children = new Map(); for (const n of sh.nodes) for (const r of n.requires) (children.get(r) ?? children.set(r, []).get(r)).push(n.id);
    const descendants = (id, acc = new Set()) => { for (const c of children.get(id) ?? []) if (!acc.has(c)) { acc.add(c); descendants(c, acc); } return acc; };
    const L = sh.layout, NS = 64, OX = 1700, OY = 1250;
    const P = (x, y) => [x + OX, y + OY];
    const lines = [];
    const xs = sh.categories.map((c) => c.x);
    lines.push(`M${P(Math.min(...xs), 0)} L${P(Math.max(...xs), 0)}`);
    for (const c of sh.categories) {
      const busY = c.up ? L.up.bus : L.down.bus;
      const roots = sh.nodes.filter((n) => n.category === c.id && !n.requires.length);
      const rx = roots.map((n) => n.x);
      lines.push(`M${P(c.x, 0)} L${P(c.x, busY)}`, `M${P(Math.min(c.x, ...rx), busY)} L${P(Math.max(c.x, ...rx), busY)}`);
      for (const n of roots) lines.push(`M${P(n.x, busY)} L${P(n.x, n.y + (c.up ? NS / 2 : -NS / 2))}`);
    }
    for (const n of sh.nodes) for (const r of n.requires) {
      const p = nodeById.get(r); if (!p) continue;
      const up = n.y < p.y, mid = (n.y + p.y) / 2;
      lines.push(`M${P(p.x, p.y + (up ? -NS / 2 : NS / 2))} L${P(p.x, mid)} L${P(n.x, mid)} L${P(n.x, n.y + (up ? NS / 2 : -NS / 2))}`);
    }
    const W = 4900, H = 2700;
    const svg = `<svg width="${W}" height="${H}" style="position:absolute;inset:0;pointer-events:none"><path d="${lines.join(' ')}" fill="none" stroke="#3a3f4f" stroke-width="3"/></svg>`;
    const world = h('div.jt-world', { style: { width: W + 'px', height: H + 'px' } });
    world.innerHTML = svg;
    for (const c of sh.categories) {
      const [x, y] = P(c.x, 0);
      world.append(h('div.jt-hub', { style: { left: x - 55 + 'px', top: y - 22 + 'px' } }, CAT_ES[c.id] ?? c.label));
    }
    { const [x, y] = P(sh.larry?.x ?? -30, 0); world.append(h('div.jt-hub.larry', { style: { left: x - 40 + 'px', top: y - 22 + 'px' } }, 'Larry')); }
    const els = new Map();
    for (const n of sh.nodes) {
      const [x, y] = P(n.x, n.y);
      const it = sh.items[n.item] ?? {};
      const el = h('button.jt-node.' + rarClass(n.rarity), { type: 'button', style: { left: x - NS / 2 + 'px', top: y - NS / 2 + 'px' }, title: `${n.name} · ${money(n.cost)}${n.years ? ` · necesita ${n.years} años de cárcel` : ''}`,
        onclick: () => {
          if (locked(n)) return toast(`Necesitas ${n.years} años de cárcel para ${n.name}`);
          if (selected.has(n.id)) { selected.delete(n.id); for (const d of descendants(n.id)) selected.delete(d); }
          else { selected.add(n.id); for (const a of ancestors(n.id)) if (!locked(nodeById.get(a))) selected.add(a); }
          sync();
        },
        onmouseenter: () => { info.textContent = `${n.name} · ${money(n.cost)}${n.years ? ` · ${n.years} años` : ''}`; } },
        Object.assign(img(it.icon ?? n.item, n.name, ''), { loading: 'eager' }), n.years ? h('span.jt-lock', {}, locked(n) ? '🔒' : n.years) : null);
      els.set(n.id, el); world.append(el);
    }
    const counterEl = h('b');
    const info = h('div.jt-info', {}, 'Pasa el ratón por un envío');
    function sync() {
      st.ship = [...selected]; refresh();
      for (const [id, el] of els) { el.classList.toggle('sel', selected.has(id)); el.classList.toggle('locked', locked(nodeById.get(id))); }
      counterEl.textContent = `${selected.size} investigados · ${money(st.ship.reduce((a, id) => a + (nodeById.get(id)?.cost ?? 0), 0))}`;
    }
    // Pan y zoom
    const vp = h('div.jt-viewport');
    let z = 0.35, px = 0, py = 0;
    const apply = () => { world.style.transform = `translate(${px}px, ${py}px) scale(${z})`; };
    const zoomAt = (f, cx = vp.clientWidth / 2, cy = vp.clientHeight / 2) => { const nz = Math.max(0.15, Math.min(1.6, z * f)); px = cx - ((cx - px) * nz) / z; py = cy - ((cy - py) * nz) / z; z = nz; apply(); };
    const focusCat = (cid) => {
      const ns = sh.nodes.filter((n) => n.category === cid); const c = sh.categories.find((k) => k.id === cid);
      const minX = Math.min(c.x, ...ns.map((n) => n.x)) - 80, maxX = Math.max(c.x, ...ns.map((n) => n.x)) + 80, minY = Math.min(0, ...ns.map((n) => n.y)) - 80, maxY = Math.max(0, ...ns.map((n) => n.y)) + 80;
      z = Math.max(0.15, Math.min(1.2, Math.min(vp.clientWidth / (maxX - minX), vp.clientHeight / (maxY - minY))));
      px = vp.clientWidth / 2 - (P((minX + maxX) / 2, 0)[0]) * z; py = 24 + (vp.clientHeight - 24) / 2 - (P(0, (minY + maxY) / 2)[1]) * z; apply();
    };
    let drag = null;
    vp.addEventListener('pointerdown', (e) => { if (e.target.closest('.jt-node, .jt-ctrl')) return; drag = { x: e.clientX - px, y: e.clientY - py }; vp.setPointerCapture(e.pointerId); });
    vp.addEventListener('pointermove', (e) => { if (drag) { px = e.clientX - drag.x; py = e.clientY - drag.y; apply(); } });
    vp.addEventListener('pointerup', () => { drag = null; });
    vp.addEventListener('wheel', (e) => { e.preventDefault(); const r = vp.getBoundingClientRect(); zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    const tabs = h('div.jt-tabs', {}, sh.categories.map((c) => h('button.btn', { type: 'button', onclick: () => focusCat(c.id) }, CAT_ES[c.id] ?? c.label)));
    vp.append(world, tabs, info, h('div.jt-ctrl', {},
      h('button.btn', { type: 'button', 'aria-label': 'Acercar', onclick: () => zoomAt(1.25) }, '+'), h('button.btn', { type: 'button', 'aria-label': 'Alejar', onclick: () => zoomAt(0.8) }, '−'),
      h('button.btn', { type: 'button', 'aria-label': 'Pantalla completa', onclick: () => (document.fullscreenElement ? document.exitFullscreen() : vp.requestFullscreen?.()) }, '⛶')));
    const wrap = h('div', {}, h('div.toolbar', {}, counterEl,
      h('button.btn', { type: 'button', style: { marginLeft: 'auto' }, onclick: () => { for (const n of sh.nodes) if (!locked(n)) selected.add(n.id); sync(); } }, 'Seleccionar todo lo disponible'),
      h('button.btn', { type: 'button', onclick: () => { selected.clear(); sync(); } }, 'Quitar todo')), vp);
    requestAnimationFrame(() => { focusCat(sh.categories[0].id); });
    sync();
    return wrap;
  }

  // ---- Sentencia ----
  function ruling() {
    const t = totals(), r = st.rec;
    const row = (k, v, cls = '') => h('div.jt-line', {}, h('span', {}, k), h('i'), h('span' + cls, {}, v));
    const close = () => { ov.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    const ov = h('div.jt-overlay', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Sentencia del tribunal' },
      h('div.jt-paper', {},
        h('div.jt-paper-head', {}, h('span.jt-bars'), h('h2', {}, 'SENTENCIA DEL TRIBUNAL'), h('span.jt-bars')),
        h('div.jt-meta', {}, h('div', {}, 'ACUSADO: ', h('b', {}, r.name || 'Desconocido')), h('div', {}, 'ESCENA DEL CRIMEN: ', h('b', {}, (r.zone || 'desconocida').toUpperCase())),
          h('div', {}, 'TIPO DE CONDENA: ', h('b', {}, r.type === 'arresto' ? 'ARRESTO' : 'ENTREGA VOLUNTARIA'))),
        h('h3', {}, 'CARGOS'), row(`Asesinatos (${st.murders} personas)`, 'Pruebas insuficientes'), row(`Contrabando (${st.contraband} cargamentos)`, 'Pruebas insuficientes'),
        h('h3', {}, 'CONFISCADO'), row('Posesiones', money(t.possessions)), row('Vehículos', money(t.vehicles)), row('Propiedades', money(t.properties)), row('Cuenta del banco', money(st.bank)), row('Terrenos', money(t.land)),
        h('h3', {}, 'OPERACIONES ILEGALES'), row('Financiar clanes criminales', money(st.clans)), row('Lazos criminales (envíos)', money(t.ships)), row('Sobornos a funcionarios', money(st.bribes)),
        h('div.jt-line.jt-total', {}, h('span', {}, 'TOTAL:'), h('i'), h('span', {}, money(t.total))),
        h('div.jt-verdict', {}, h('div', {}, h('div', {}, 'CONDENA FINAL'), h('div.jt-years', {}, `${t.final} AÑOS`),
          t.notes.length ? h('ul', {}, t.notes.map((n) => h('li', {}, n))) : h('small', {}, `${money(t.total)} ÷ $500.000 = ${t.raw} años`)),
          h('div.jt-seal', { 'aria-hidden': 'true' }, h('span', {}, 'TRIBUNAL · GHOSTKIT · ROB RUN ·'), h('b', {}, '⚖'), h('em', {}, 'Juez Ghost'))),
        h('div.jt-actions', {}, h('button.btn', { type: 'button', onclick: () => { close(); go(1); } }, 'RECURRIR'),
          h('button.btn.primary', { type: 'button', onclick: () => {
            const daily = Math.max(0, t.final - (st.lenny ? Math.min(LENNY, t.final) : 0));
            r.total = Math.min(TOTAL_MAX, r.total + t.final); r.last24 = Math.min(PER_DAY, r.last24 + daily); save(); close(); toast(`+${t.final} años sumados a tu historial (${r.total} en total)`); draw();
          } }, 'ACEPTAR'))));
    document.body.append(ov); document.addEventListener('keydown', onKey);
    ov.querySelector('.btn.primary').focus();
  }

  // ---- Dibujo ----
  let lives = [];
  function live(fn) { const el = h('span'); lives.push(() => { el.textContent = fn(totals()); }); return el; }
  function refresh() { save(); const t = totals(); drawStepper(t); groupSubs.forEach((f) => f()); lives.forEach((f) => f()); }
  function draw() {
    groupSubs = []; lives = [];
    main.replaceChildren(h('div', {}, ...stepsUI[st.step]()), nav());
    refresh();
  }
  draw();
  return () => document.querySelector('.jt-overlay')?.remove();
}
