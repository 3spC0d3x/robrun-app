// PLANIFICADOR DE GOLPES: lista de todos los golpes con su botín y, al abrir uno, el plan paso a paso
// (equipo, cómo conseguirlo, trueques), el botín, los puntos de botín, la seguridad y el reparto.
// Datos: /heists de la API pública de MetaForge (caché local). Nombres de objetos en inglés (los del juego).
import { data, field, h, img, money, rarClass, secs, short, store } from './core.js';
import { focusOnMap } from './pins.js';

const TILES = 'https://static.metaforge.app/rob-run/maptiles-game/looty-bay/tiles/';
const T = [0.3657142857142857, 272.45714285714286, -0.3657142857142857, 340.1142857142857];
const TIPO = { bank: 'Banco', police: 'Comisaría', hotel: 'Hotel', strip_club: 'Club de striptease', drug_house: 'Casa', gas_station: 'Gasolinera', jewellery_store: 'Joyería', gallery: 'Galería de arte', cafe: 'Cafetería', equipment_store: 'Tienda de equipo', electronics_store: 'Tienda de electrónica', mini_market: 'Supermercado', pharmacy: 'Farmacia', gun_shop: 'Armería', house: 'Casa', mansion: 'Mansión' };
const GRUPO = { grandes: ['bank', 'police', 'hotel', 'strip_club', 'gallery', 'mansion'], tiendas: ['gas_station', 'jewellery_store', 'cafe', 'equipment_store', 'electronics_store', 'mini_market', 'pharmacy', 'gun_shop'], casas: ['house', 'drug_house'] };
const SPOT = { bank_vault: 'Cámara acorazada', deposit_box: 'Caja de seguridad', safe: 'Caja fuerte', weapons: 'Armas', drugs: 'Drogas', container: 'Contenedor', gear: 'Equipo', jewellery: 'Joyas', alcohol: 'Alcohol', cash_register: 'Caja registradora', art: 'Arte', electronics: 'Electrónica', car_parts: 'Piezas de coche', medicine: 'Medicina' };
const ACCION = {
  'Hack bank deposit boxes that award points to keys.': 'Hackea cajas de seguridad del banco que dan puntos a llaves.',
  'Commit criminal actions at the required Notoriety level.': 'Comete delitos con el nivel de Notoriedad necesario.',
  'Hack computers in locked rooms.': 'Hackea ordenadores de salas cerradas.',
  'Crack safes in Looty Bay.': 'Revienta cajas fuertes en Looty Bay.',
};
const SEG = {
  camera: 'Como criminal, rompe las cámaras antes de que salte la alarma. En algunos edificios puedes reventar el cuadro eléctrico para apagar cámaras y alarma.',
  alarm: 'Un cuadro eléctrico. Revéntalo para apagar las cámaras y la alarma del edificio.',
};
const tipo = (x) => TIPO[x.type] ?? x.type.replace(/_/g, ' ');
const spotName = (t) => SPOT[t] ?? t.replace(/_/g, ' ');
const buyWhere = (p) => p.map(([who, note]) => `${who} (${note.replace('price ×3', 'precio ×3').replace('Citizens only', 'solo ciudadanos')})`).join(' · ');
const fixedHi = (x) => x.guaranteed?.value?.[1] ?? 0;
const fixedLo = (x) => x.guaranteed?.value?.[0] ?? 0;
const gearCost = (x) => (x.gear ?? []).reduce((a, g) => a + (g.buy ?? 0) + (g.barter ? g.barter.cash + g.barter.parts.reduce((b, p) => b + (p.fill?.buy ?? 0) * p.qty, 0) : 0), 0);
const barterCost = (x) => (x.gear ?? []).reduce((a, g) => a + (g.barter ? g.barter.parts.reduce((b, p) => b + (p.sell ?? 0) * p.qty, 0) : 0), 0);

// Recorte de mapa (teselas de Looty Bay) centrado en el golpe, sin cargar Leaflet.
function thumb(x, z = 3) {
  const k = 2 ** z, px = (T[0] * x.lng + T[1]) * k, py = (T[2] * x.lat + T[3]) * k, W = 200, H = 80;
  const inner = h('div.gp-thumb-in');
  for (let tx = Math.floor((px - W) / 512); tx <= Math.floor((px + W) / 512); tx++)
    for (let ty = Math.floor((py - H) / 512); ty <= Math.floor((py + H) / 512); ty++)
      inner.append(h('img', { src: `${TILES}${z}/${tx}/${ty}.webp`, alt: '', loading: 'lazy', style: { left: tx * 512 - px + 'px', top: ty * 512 - py + 'px' }, onerror: (e) => e.target.remove() }));
  return h('div.gp-thumb', {}, inner, h('span.gp-pin', { 'aria-hidden': 'true' }));
}

export async function render(view) {
  const [{ heists }, realm] = await Promise.all([data('heists'), data('realm').catch(() => ({}))]);
  const fence = Math.max(0, ...(realm.districts ?? []).map((d) => d.fence ?? 0));
  const ranked = [...heists].sort((a, b) => b.potential - a.potential);
  const usbSpots = heists.filter((y) => y.usb > 0).sort((a, b) => b.usb - a.usb).slice(0, 4);
  const st = store.get('golpes', { sel: null, crew: 2, cut: 0, check: {}, grupo: '', sort: 'botin' });
  const save = () => store.set('golpes', st);
  let map = null;
  const killMap = () => { map?.remove(); map = null; };

  function draw() {
    killMap();
    const x = heists.find((y) => y.id === st.sel);
    view.replaceChildren(x ? detail(x) : list());
    view.scrollTop = 0;
  }
  const open = (id) => { st.sel = id; save(); draw(); };

  // ---------- LISTA ----------
  function list() {
    const grid = h('div.gp-grid');
    const chips = h('div.toolbar');
    const sort = h('select.select', { 'aria-label': 'Ordenar' }, [['botin', 'Mayor botín'], ['fijo', 'Mayor botín fijo'], ['nombre', 'Nombre'], ['tiempo', 'Menos tiempo'], ['equipo', 'Menos equipo']].map(([v, l]) => h('option', { value: v, selected: st.sort === v }, l)));
    const drawGrid = () => {
      chips.replaceChildren(...[['', `Todos (${heists.length})`], ['grandes', 'Grandes'], ['tiendas', 'Tiendas'], ['casas', 'Casas'], ['sin', 'Sin equipo']].map(([k, l]) =>
        h('button.btn' + (st.grupo === k ? '.on' : ''), { type: 'button', onclick: () => { st.grupo = k; save(); drawGrid(); } }, l)), sort);
      const by = { botin: (a, b) => b.potential - a.potential, fijo: (a, b) => fixedHi(b) - fixedHi(a), nombre: (a, b) => a.name.localeCompare(b.name), tiempo: (a, b) => a.openSeconds - b.openSeconds, equipo: (a, b) => (a.gear?.length ?? 0) - (b.gear?.length ?? 0) }[st.sort];
      const ls = heists.filter((x) => !st.grupo || (st.grupo === 'sin' ? !x.gear?.length : GRUPO[st.grupo]?.includes(x.type))).sort(by);
      const maxPot = Math.max(...heists.map((x) => x.potential));
      grid.replaceChildren(...ls.map((x) => h('button.gp-card', { type: 'button', onclick: () => open(x.id) }, thumb(x),
        h('div.gp-body', {},
          h('div.gp-title', {}, h('b', {}, x.name), h('span.muted', {}, tipo(x))),
          h('div.gp-money', {}, fixedHi(x) ? `${short(fixedLo(x))} – ${short(fixedHi(x))}` : 'Sin botín fijo', h('small.muted', {}, ' fijo')),
          h('div.gp-bar', { title: `Fijo ${money(fixedHi(x))} · posible ${money(x.potential)}` }, h('i.pot', { style: { width: (x.potential / maxPot) * 100 + '%' } }), h('i.fix', { style: { width: (fixedHi(x) / maxPot) * 100 + '%' } })),
          h('div.gp-meta', {}, h('span', { title: 'Tiempo de apertura' }, '⏱ ', secs(x.openSeconds)), h('span', { title: 'Cámaras' }, '📷 ', x.security?.cameras ?? 0), h('span', { title: 'Alarmas' }, '🚨 ', x.security?.alarms ?? 0)),
          h('div.gp-gear', {}, x.gear?.length ? x.gear.map((g) => img(g.icon, g.name, 'gp-gi ' + rarClass(g.rarity))) : h('small.muted', {}, 'No necesita equipo'))))));
    };
    sort.addEventListener('change', () => { st.sort = sort.value; save(); drawGrid(); });
    drawGrid();
    return h('div', {}, h('h2', { style: { margin: '0 0 4px' } }, '🎯 Planificador de golpes'),
      h('p.muted', { style: { marginTop: 0 } }, 'Elige un golpe para ver qué equipo necesitas, cómo conseguirlo, el botín y el reparto. La barra: verde = botín fijo, naranja = lo máximo que puede salir.'),
      chips, grid);
  }

  // ---------- DETALLE ----------
  function detail(x) {
    const rank = ranked.indexOf(x) + 1;
    const gear = x.gear ?? [];
    const g = x.guaranteed ?? {};
    const checks = (st.check[x.id] ??= {});
    const i = heists.indexOf(x), prev = heists[(i - 1 + heists.length) % heists.length], next = heists[(i + 1) % heists.length];
    const statBox = (k, v, sub) => h('div.gp-stat', {}, h('div.label', {}, k), h('b', {}, v), sub ? h('small.muted', {}, sub) : null);

    // Mapa pequeño
    const mapEl = h('div.gp-map');
    requestAnimationFrame(() => {
      if (!window.L || !mapEl.isConnected) return;
      map = L.map(mapEl, { crs: L.extend({}, L.CRS.Simple, { transformation: new L.Transformation(...T) }), zoomControl: true, attributionControl: false, minZoom: 1, maxZoom: 6 });
      L.tileLayer(TILES + '{z}/{x}/{y}.webp', { tileSize: 512, maxNativeZoom: 4, maxZoom: 6, noWrap: true }).addTo(map);
      L.circleMarker([x.lat, x.lng], { radius: 9, color: '#fff', weight: 2, fillColor: '#ff405c', fillOpacity: 1 }).addTo(map).bindTooltip(x.name);
      map.setView([x.lat, x.lng], 3);
    });

    // Tu plan
    const progress = h('b');
    const updProgress = () => { progress.textContent = `${gear.filter((it) => checks[it.id]).length} de ${gear.length} listo`; };
    const planStep = (n, it) => {
      const uso = it.spots ? `para ${it.spots} punto${it.spots > 1 ? 's' : ''}` : it.opens?.door ? 'abre una puerta' : it.opens?.safe ? 'abre una caja fuerte' : '';
      const how = [];
      if (it.buy) how.push(h('li', {}, `Cómprala por ${money(it.buy)}`, it.purchase?.length ? ` en ${buyWhere(it.purchase)}` : ''));
      if (it.shipmentTier) how.push(h('li', {}, `Se desbloquea con un envío de Larry de tier ${it.shipmentTier}.`));
      if (it.barter) how.push(h('li', {}, 'Trueque: entrega ',
        ...it.barter.parts.flatMap((p, k) => [k ? ' + ' : '', h('span.gp-chip.' + rarClass(p.rarity), {}, img(p.icon, p.name, ''), `${p.qty}× ${p.name}`)]),
        it.barter.cash ? ` + ${money(it.barter.cash)}` : '',
        h('ol.gp-sub', {}, it.barter.parts.filter((p) => p.fill).map((p) => h('li', {},
          `${p.name} llena: compra la vacía${p.fill.buy ? ` por ${money(p.fill.buy)}` : ''}${p.fill.purchase?.length ? ` (${buyWhere(p.fill.purchase)})` : ''} y llénala (${p.fill.toFill} puntos): ${ACCION[p.fill.action] ?? p.fill.action}`, /usb/.test(p.id) ? h('div.mini', { style: { marginTop: '4px' } }, h('small', {}, 'Por ejemplo: '), usbSpots.map((y) => h('span.gp-chip', {}, `${y.name} +${y.usb}`))) : null)))));
      if (!how.length) how.push(h('li.muted', {}, 'Se encuentra como botín (no se compra).'));
      return h('li.gp-step' + (checks[it.id] ? '.done' : ''), {},
        h('label.gp-step-head', {}, h('input', { type: 'checkbox', checked: !!checks[it.id], onchange: (e) => { checks[it.id] = e.target.checked; save(); e.target.closest('.gp-step').classList.toggle('done', e.target.checked); updProgress(); } }),
          h('span.gp-n', {}, n), img(it.icon, it.name, 'upic ' + rarClass(it.rarity)),
          h('span', { style: { flex: 1 } }, h('b', {}, it.name), h('small.muted', { style: { display: 'block' } }, [it.role === 'key' ? 'Llave' : 'Herramienta', uso].filter(Boolean).join(' · '))),
          h('span.money', {}, it.buy ? money(it.buy) : it.barter ? 'trueque' : '')),
        it.why ? h('p.muted', { style: { margin: '4px 0 0 40px' } }, it.why) : null,
        h('ul.gp-how', {}, how));
    };
    updProgress();

    // Botín
    const items = g.items ?? [];
    const itemsVal = items.reduce((a, r) => a + (r.sell ?? 0) * r.qty[1], 0);
    const bars = [['Botín fijo', fixedHi(x), '#2f9e44'], ['Lo máximo que puede salir', x.potential, '#ff8a1f'], ['Equipo a comprar', gearCost(x), '#ff405c'], ['Entregado en trueques', barterCost(x), '#8b90a0']];
    const maxBar = Math.max(1, ...bars.map((b) => b[1]));

    // Reparto (calculadora que ya había)
    const crew = h('input.input', { type: 'number', min: 1, max: 8, value: st.crew, style: { width: '90px' } });
    const cut = h('input.input', { type: 'number', min: 0, max: 90, value: st.cut, style: { width: '90px' }, title: 'Parte para la banda o el jefe antes de repartir' });
    const out = h('div');
    const calc = () => {
      st.crew = Math.max(1, Math.min(8, Number(crew.value) || 1)); st.cut = Math.max(0, Math.min(90, Number(cut.value) || 0)); save();
      const split = (v) => money(Math.round((v * (1 - st.cut / 100)) / st.crew));
      const cost = gearCost(x);
      out.replaceChildren(h('table.kv', {},
        h('tr', {}, h('td', {}, `Por persona (${st.crew}${st.cut ? `, −${st.cut} % banda` : ''}) · fijo`), h('td', {}, fixedHi(x) ? `${split(fixedLo(x))} – ${split(fixedHi(x))}` : '—')),
        h('tr', {}, h('td', {}, 'Por persona · si sale todo'), h('td.money', {}, split(x.potential))),
        cost ? h('tr', {}, h('td', {}, 'Por persona descontando el equipo'), h('td', {}, split(Math.max(0, x.potential - cost)))) : null));
    };
    crew.addEventListener('input', calc); cut.addEventListener('input', calc); calc();

    return h('div.gp-detail', {},
      h('div.toolbar', {}, h('button.btn', { type: 'button', onclick: () => { st.sel = null; save(); draw(); } }, '← Todos los golpes')),
      h('section.panel.box.gp-head', {},
        h('div', { style: { flex: 1, minWidth: '260px' } },
          h('div.label', {}, `${tipo(x)} · Looty Bay · #${rank} de ${heists.length} por botín`),
          h('h2', { style: { margin: '4px 0' } }, x.name), h('p.muted', { style: { margin: 0 } }, x.description)),
        h('div.gp-stats', {},
          statBox('Botín fijo', fixedHi(x) ? `${money(fixedLo(x))} – ${money(fixedHi(x))}` : '—', x.bestFind ? `Mejor hallazgo: ${x.bestFind.name} (${money(x.bestFind.sell)})` : null),
          statBox('Tiempo abriendo', secs(x.openSeconds), 'sumando cajas, taladros y cerraduras'),
          statBox('Cámaras', x.security?.cameras ?? 0), statBox('Alarmas', x.security?.alarms ?? 0))),
      h('div.gp-cols', {},
        h('div', {},
          h('section.panel.box', {}, h('div.gp-sec-head', {}, h('h3', {}, 'Tu plan'), progress),
            h('ol.gp-plan', {}, ...gear.map((it, k) => planStep(k + 1, it)),
              h('li.gp-step.gp-final', {}, h('div.gp-step-head', {}, h('span.gp-n', {}, gear.length + 1), h('span', { style: { fontSize: '22px' } }, '💰'),
                h('span', { style: { flex: 1 } }, h('b', {}, 'Róbalo'), h('small.muted', { style: { display: 'block' } }, `Unos ${secs(x.openSeconds)} abriendo todo${x.security?.cameras ? ` · ${x.security.cameras} cámara(s)` : ''}${x.usb ? ` · el ordenador de aquí da ${x.usb} puntos a una USB Hacking Tool: lleva una` : ''}`)))))),
          h('section.panel.box', {}, h('h3', {}, 'Puntos de botín'),
            h('div', { style: { overflowX: 'auto' } }, h('table.gp-table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Punto'), h('th', {}, 'Cuántos'), h('th', {}, 'Cómo se abre'), h('th', {}, 'Botín'))),
              h('tbody', {}, (x.spots ?? []).map((s) => h('tr', {},
                h('td', {}, h('b', {}, spotName(s.type))),
                h('td', {}, s.random ? `${s.count - s.random} fijos + ${s.random} al azar` : `${s.count}`),
                h('td', {}, [s.drill ? `${s.drill.item.name} · ${secs(s.drill.sec)}` : null, ...(s.tools ?? []).map((t) => t.name), ...(s.keys ?? []).map((t) => t.name), s.unlockSec ? `${secs(s.unlockSec)} abriendo` : null].filter(Boolean).join(' · ') || 'A mano'),
                h('td', {}, h('div.mini', {}, (s.loot ?? []).map((l) => h('span.it.' + rarClass(l.rarity), {}, img(l.icon, l.name, ''), l.name, l.sell ? h('span.muted', {}, short(l.sell)) : null)))))))))),
          h('section.panel.box', {}, h('h3', {}, 'Seguridad'),
            h('p', {}, h('b', {}, `📷 ${x.security?.cameras ?? 0} cámara(s). `), h('span.muted', {}, SEG.camera)),
            h('p', {}, h('b', {}, `🚨 ${x.security?.alarms ?? 0} cuadro(s) de alarma. `), h('span.muted', {}, SEG.alarm)))),
        h('div', {},
          h('section.panel.box', {}, mapEl, h('button.btn', { type: 'button', style: { marginTop: '8px', width: '100%' }, onclick: () => focusOnMap({ zone: 'looty-bay', lat: x.lat, lng: x.lng, heist: x.id }) }, '📍 Abrir en el mapa')),
          h('section.panel.box', {}, h('h3', {}, 'Botín'),
            bars.map(([k, v, c]) => h('div.gp-hbar', {}, h('div', {}, h('span', {}, k), h('b', {}, money(v))), h('div.gp-track', {}, h('i', { style: { width: (v / maxBar) * 100 + '%', background: c } })))),
            h('table.kv', { style: { marginTop: '10px' } },
              g.cash ? h('tr', {}, h('td', {}, '💵 Efectivo'), h('td', {}, `${money(g.cash[0])} – ${money(g.cash[1])}`)) : null,
              ...items.map((r) => h('tr', {}, h('td', {}, h('span.gp-chip.' + rarClass(r.item.rarity), {}, img(r.item.icon, r.item.name, ''), `${r.qty[0] === r.qty[1] ? r.qty[1] : `${r.qty[0]}–${r.qty[1]}`}× ${r.item.name}`)), h('td', {}, r.sell ? money(r.sell * r.qty[1]) : '—'))),
              h('tr', {}, h('td', {}, h('b', {}, 'Botín fijo total')), h('td.money', {}, fixedHi(x) ? `${money(fixedLo(x))} – ${money(fixedHi(x))}` : '—')),
              fence && itemsVal ? h('tr', {}, h('td', {}, `Con el perista al máximo (+${Math.round(fence * 100)} % en objetos)`), h('td', {}, money(Math.round(fixedHi(x) + itemsVal * fence)))) : null),
            x.possible?.length ? h('div', { style: { marginTop: '10px' } }, h('div.label', {}, 'También podrías encontrar'),
              h('div.mini', {}, x.possible.map((p) => h('span.it.' + rarClass(p.rarity), {}, img(p.icon, p.name, ''), p.name, h('span.muted', {}, short(p.sell)))))) : null),
          h('section.panel.box', {}, h('h3', {}, 'Reparto'), h('div.toolbar', {}, field('Personas', crew), field('% para la banda', cut)), out))),
      h('div.gp-prevnext', {},
        h('button.btn', { type: 'button', onclick: () => open(prev.id) }, `← ${prev.name}`),
        h('button.btn', { type: 'button', onclick: () => open(next.id) }, `${next.name} →`)));
  }

  draw();
  return killMap;
}
