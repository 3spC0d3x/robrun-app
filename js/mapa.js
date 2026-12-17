// Pestaña MAPA: mapa de Leaflet con las imágenes del mapa de MetaForge (en directo),
// los golpes de la API como puntos, los distritos en el mapa de asentamientos y los puntos propios.
import { data, drawer, h, img, money, norm, rarClass, secs, short, store, toast } from './core.js';
import { USER_CATS, exportPins as exportFile, importPins as importFile, loadPins, savePins as savePinsStore } from './pins.js';

const TILES = 'https://static.metaforge.app/rob-run/';
// Configuración de cada zona, igual que la usa el mapa de metaforge.app (CRS simple con su transformación).
const ZONES = {
  'looty-bay': { name: 'Looty Bay', tiles: 'maptiles-game/looty-bay/tiles/{z}/{x}/{y}.webp', T: [0.3657142857142857, 272.45714285714286, -0.3657142857142857, 340.1142857142857], bounds: [[930, -745], [-467.265625, 652.265625]], nz: 4 },
  'sales-center': { name: 'Sales Center', tiles: 'maptiles-game/sales-center/tiles/{z}/{x}/{y}.webp', T: [0.4231404958677686, 253.88429752066116, -0.4231404958677686, 258.11570247933884], bounds: [[610, -600], [-597.63671875, 607.63671875]], nz: 4 },
  'lennys-motel': { name: "Lenny's Motel", tiles: 'maptiles-game/lennys-motel/tiles/{z}/{x}/{y}.webp', T: [1.8285714285714285, 274.2857142857143, -1.8285714285714285, 274.2857142857143], bounds: [[150, -150], [-129.453125, 129.453125]], nz: 3 },
  prison: { name: 'Prisión', tiles: 'maptiles/prison/{z}/{x}/{y}.webp', T: [5.688888888888889, 256, -5.688888888888889, 256], bounds: [[45, -45], [-44.82421875, 44.82421875]], nz: 3 },
  settlements: { name: 'Asentamientos', tiles: 'maptiles-game/settlements/20261123/tiles/{z}/{x}/{y}.webp', T: [5.12, 241.7664, -5.12, 256.3072], bounds: [[50.06, -47.22], [-49.7446875, 52.5846875]], nz: 4, fitMarkers: true },
};

// Tipos de golpe: nombre, color y símbolo.
const TYPES = {
  bank: ['Banco', '#f5b301', '🏦'], police: ['Comisaría', '#3a86ff', '🚓'], hotel: ['Hotel', '#c77dff', '🏨'],
  strip_club: ['Club', '#ff6bd6', '💃'], drug_house: ['Narcopiso', '#3ddc84', '💊'], gas_station: ['Gasolinera', '#ff7a45', '⛽'],
  jewellery_store: ['Joyería', '#55f6ff', '💎'], gallery: ['Galería', '#e9c46a', '🖼️'], cafe: ['Cafetería', '#c08552', '☕'],
  equipment_store: ['Ferretería', '#9aa3b5', '🧰'], electronics_store: ['Electrónica', '#4cc9f0', '📺'], mini_market: ['Supermercado', '#90be6d', '🛒'],
  pharmacy: ['Farmacia', '#ff405c', '➕'], gun_shop: ['Armería', '#e63946', '🔫'], house: ['Casa', '#adb5bd', '🏠'], mansion: ['Mansión', '#f5e642', '🏰'],
};

const pinIcon = (color, glyph, user = false) => L.divIcon({ className: '', html: `<div class="pin${user ? ' user' : ''}" style="--pc:${color}">${glyph}</div>`, iconSize: [26, 26], iconAnchor: [13, 13], popupAnchor: [0, -14] });
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export async function render(view) {
  const [heistData, realm] = await Promise.all([data('heists'), data('realm')]);
  const heists = heistData.heists;
  const st = store.get('mapa', { zone: 'looty-bay', off: {}, hidden: [], q: '' });
  let userPins = loadPins();
  let adding = false;

  // --- Panel lateral ---
  const zoneBtns = h('div.zones', {}, Object.entries(ZONES).map(([k, z]) => h('button.btn', { type: 'button', 'data-z': k, onclick: () => setZone(k) }, z.name)));
  const q = h('input.input', { type: 'search', placeholder: 'Buscar punto…', value: st.q, 'aria-label': 'Buscar punto en el mapa' });
  const filters = h('div.filters');
  const list = h('div.list');
  const addBtn = h('button.btn', { type: 'button', onclick: () => setAdding(!adding) }, '+ Añadir punto propio');
  const offLat = h('input.input', { type: 'number', step: '0.5', style: { width: '80px' }, 'aria-label': 'Ajuste vertical' });
  const offLng = h('input.input', { type: 'number', step: '0.5', style: { width: '80px' }, 'aria-label': 'Ajuste horizontal' });
  const fileIn = h('input', { type: 'file', accept: 'application/json', hidden: true, onchange: importPins });
  const offline = h('div.note-banner', { hidden: navigator.onLine }, 'Sin internet: el fondo del mapa se carga desde metaforge.app y necesita conexión. Los puntos sí funcionan.');
  const viewBtns = h('div.zones', {},
    h('button.btn', { type: 'button', 'data-v': 'mio', onclick: () => setFull(false) }, 'Mi mapa'),
    h('button.btn', { type: 'button', 'data-v': 'mf', onclick: () => setFull(true), title: 'El mapa de metaforge.app con todos sus puntos (necesita internet)' }, 'Mapa completo MetaForge'));
  const mineOnly = h('div', { style: { display: 'contents' } });
  const side = h('aside.side', {},
    h('div.label', {}, 'Vista'), viewBtns,
    h('div.label', {}, 'Zona'), zoneBtns, offline, mineOnly,
    q, h('div', {}, h('div.label', {}, 'Mostrar'), filters),
    h('div', {}, h('div.label', {}, 'Puntos'), list),
    h('div', {}, h('div.label', {}, 'Mis puntos'), h('div.toolbar', { style: { margin: '6px 0 0' } }, addBtn,
      h('button.btn', { type: 'button', onclick: exportPins }, 'Exportar'), h('button.btn', { type: 'button', onclick: () => fileIn.click() }, 'Importar'), fileIn)),
    h('details', {}, h('summary.label', { style: { cursor: 'pointer' } }, 'Calibrar posición de los puntos'),
      h('p.muted', { style: { fontSize: '12px' } }, 'Si los puntos de esta zona salen desplazados respecto al mapa, muévelos aquí (unidades del mapa).'),
      h('div.toolbar', {}, h('label', {}, 'Vertical ', offLat), h('label', {}, 'Horizontal ', offLng), h('button.btn', { type: 'button', onclick: () => { offLat.value = 0; offLng.value = 0; saveOff(); } }, 'Reset'))),
  );
  mineOnly.append(...[...side.children].slice([...side.children].indexOf(mineOnly) + 1));
  const frame = h('iframe', { title: 'Mapa completo de MetaForge', hidden: true, referrerPolicy: 'no-referrer', style: { border: 0, width: '100%', height: '100%', background: '#05070b' } });
  const mapEl = h('div', { id: 'map', role: 'application', 'aria-label': 'Mapa de Rob Run' });
  const wrap = h('div.mapwrap', {}, side, h('div', { style: { minHeight: 0, display: 'grid' } }, mapEl, frame));
  view.append(wrap);

  // --- Mapa ---
  const map = L.map(mapEl, { zoomSnap: 0.25, zoomControl: true, attributionControl: true, minZoom: 0, maxZoom: 7 });
  map.attributionControl.setPrefix(false);
  let tileLayer = null;
  const layer = L.layerGroup().addTo(map);
  const markers = []; // {marker, kind, type, name, data}

  function setZone(k) {
    if (!ZONES[k]) k = 'looty-bay';
    st.zone = k; save();
    const z = ZONES[k];
    for (const b of zoneBtns.children) b.classList.toggle('on', b.dataset.z === k);
    if (st.full) frame.src = `https://metaforge.app/rob-run/map/${k}`;
    // Cambiar el CRS requiere recrear la vista: se ajusta en el propio mapa.
    map.options.crs = L.extend({}, L.CRS.Simple, { transformation: new L.Transformation(...z.T) });
    if (tileLayer) map.removeLayer(tileLayer);
    tileLayer = L.tileLayer(TILES + z.tiles, { tileSize: 512, maxNativeZoom: z.nz, maxZoom: 7, minZoom: 0, noWrap: true, bounds: z.bounds, attribution: 'Mapa: <a href="https://metaforge.app/rob-run/map" target="_blank" rel="noopener">metaforge.app</a>' }).addTo(map);
    tileLayer.on('tileerror', () => { offline.hidden = false; });
    map.setMaxBounds(L.latLngBounds(z.bounds).pad(0.15));
    map.fitBounds(z.bounds);
    const off = st.off[k] ?? [0, 0];
    offLat.value = off[0]; offLng.value = off[1];
    buildMarkers();
    if (z.fitMarkers && markers.length) map.fitBounds(L.latLngBounds(markers.map((m) => m.marker.getLatLng())).pad(0.1));
  }

  function buildMarkers() {
    layer.clearLayers(); markers.length = 0;
    const z = st.zone, [dLat, dLng] = st.off[z] ?? [0, 0];
    if (z === 'looty-bay') {
      for (const hst of heists) {
        const [label, color, glyph] = TYPES[hst.type] ?? [hst.type, '#9aa3b5', '•'];
        const m = L.marker([hst.lat + dLat, hst.lng + dLng], { icon: pinIcon(color, glyph), title: hst.name, keyboard: true })
          .on('click', () => heistCard(hst, heistData));
        markers.push({ heistId: hst.id, marker: m, kind: 'heist', type: hst.type, label, color, glyph, name: hst.name, extra: short(hst.potential) });
      }
    }
    if (z === 'settlements') {
      // Coordenadas de realm: [x, y] → Leaflet [lat = y, lng = x].
      const tierSym = Object.fromEntries(realm.tiers.map((t) => [t.tier, t.symbol]));
      for (const d of realm.districts) {
        const [x, y] = d.center;
        const m = L.marker([y + dLat, x + dLng], { icon: L.divIcon({ className: 'dist-label', html: `${esc(d.name)} · ${tierSym[d.tier] ?? ''}`, iconSize: null }), title: d.name })
          .on('click', () => districtCard(d, realm));
        markers.push({ marker: m, kind: 'district', type: 'district', label: 'Distritos', color: '#f5e642', glyph: '⬢', name: d.name, extra: `Nivel ${tierSym[d.tier] ?? d.tier}` });
      }
      for (const b of realm.buildings) {
        const bt = realm.buildingTypes[b.type] ?? { name: b.type };
        const [x, y] = b.at;
        const m = L.marker([y + dLat, x + dLng], { icon: pinIcon('#55f6ff', '🏭'), title: bt.name })
          .bindPopup(`<b>${esc(bt.name)}</b><br><span style="color:#8b90a0">${esc(realm.districts.find((d) => d.id === b.district)?.name ?? '')}</span><br>${esc(bt.bonus ?? '')}`);
        markers.push({ marker: m, kind: 'building', type: 'building', label: 'Edificios', color: '#55f6ff', glyph: '🏭', name: bt.name, extra: '' });
      }
    }
    for (const p of userPins.filter((p) => p.zone === z)) {
      const [label, color, glyph] = USER_CATS[p.cat] ?? USER_CATS.otro;
      const m = L.marker([p.lat, p.lng], { icon: pinIcon(color, glyph, true), title: p.name, draggable: true })
        .bindPopup(() => userPopup(p))
        .on('dragend', (e) => { const ll = e.target.getLatLng(); p.lat = ll.lat; p.lng = ll.lng; savePins(); });
      markers.push({ pinId: p.id, marker: m, kind: 'user', type: 'user:' + p.cat, label: 'Mío · ' + label, color, glyph, name: p.name, extra: '' });
    }
    drawFilters(); applyFilter();
  }

  function drawFilters() {
    const types = new Map();
    for (const m of markers) { const t = types.get(m.type) ?? { ...m, n: 0 }; t.n++; types.set(m.type, t); }
    filters.replaceChildren(...(types.size ? [...types.entries()].sort((a, b) => a[1].label.localeCompare(b[1].label, 'es')).map(([type, t]) => {
      const cb = h('input', { type: 'checkbox', checked: !st.hidden.includes(type), onchange: () => { st.hidden = cb.checked ? st.hidden.filter((x) => x !== type) : [...st.hidden, type]; save(); applyFilter(); } });
      return h('label', {}, cb, h('span.dot', { style: { background: t.color } }), `${t.glyph} ${t.label}`, h('span.n', {}, t.n));
    }) : [h('p.muted', { style: { fontSize: '12px', margin: '4px 0' } }, 'La API de MetaForge solo trae puntos para Looty Bay (golpes) y Asentamientos (distritos y edificios). Aquí puedes añadir los tuyos.')]));
  }

  function applyFilter() {
    st.q = q.value; save();
    const term = norm(q.value);
    const shown = [];
    for (const m of markers) {
      const vis = !st.hidden.includes(m.type) && (!term || norm(m.name + ' ' + m.label).includes(term));
      if (vis) { layer.addLayer(m.marker); shown.push(m); } else layer.removeLayer(m.marker);
    }
    list.replaceChildren(...shown.sort((a, b) => a.name.localeCompare(b.name, 'es')).slice(0, 200).map((m) => h('button', { type: 'button', onclick: () => { map.setView(m.marker.getLatLng(), Math.max(map.getZoom(), 3)); m.marker.fire('click'); if (m.marker.getPopup()) m.marker.openPopup(); } },
      h('span.dot', { style: { background: m.color, width: '8px', height: '8px', borderRadius: '50%', flex: 'none' } }), h('span', { style: { flex: 1 } }, m.name), h('span.muted.mono', { style: { fontSize: '11px' } }, m.extra))));
    if (!shown.length) list.append(h('p.muted', { style: { fontSize: '12px' } }, 'Ningún punto.'));
  }

  // --- Puntos propios ---
  function setAdding(on) {
    adding = on;
    wrap.classList.toggle('adding', on);
    addBtn.classList.toggle('on', on);
    addBtn.textContent = on ? 'Haz clic en el mapa… (Esc cancela)' : '+ Añadir punto propio';
  }
  map.on('click', (e) => {
    if (!adding) return;
    setAdding(false);
    const p = { id: crypto.randomUUID(), zone: st.zone, lat: e.latlng.lat, lng: e.latlng.lng, name: 'Nuevo punto', note: '', cat: 'poi' };
    editPin(p, true);
  });
  const onKey = (e) => { if (e.key === 'Escape' && adding) setAdding(false); };
  document.addEventListener('keydown', onKey);

  function editPin(p, isNew = false) {
    const name = h('input.input', { value: p.name, maxLength: 80, 'aria-label': 'Nombre' });
    const cat = h('select.select', { 'aria-label': 'Categoría' }, Object.entries(USER_CATS).map(([k, [l, , g]]) => h('option', { value: k }, `${g} ${l}`)));
    cat.value = p.cat;
    const note = h('textarea.input', { rows: 4, maxLength: 1000, 'aria-label': 'Nota' }, p.note);
    const d = drawer(h('div.label', {}, isNew ? 'Nuevo punto' : 'Editar punto'), h('h2', {}, ZONES[p.zone].name),
      h('form.form', { onsubmit: (e) => {
        e.preventDefault();
        Object.assign(p, { name: name.value.trim() || 'Sin nombre', cat: cat.value, note: note.value.trim() });
        if (isNew) userPins.push(p);
        savePins(); buildMarkers(); d.remove(); toast('Punto guardado');
      } }, h('label.label', {}, 'Nombre'), name, h('label.label', {}, 'Categoría'), cat, h('label.label', {}, 'Nota'), note,
        h('div.toolbar', {}, h('button.btn.primary', { type: 'submit' }, 'Guardar'),
          !isNew ? h('button.btn', { type: 'button', onclick: () => { if (confirm(`¿Borrar "${p.name}"?`)) { userPins = userPins.filter((x) => x.id !== p.id); savePins(); buildMarkers(); d.remove(); } } }, 'Borrar') : null)));
    name.focus(); name.select();
  }
  function userPopup(p) {
    const el = h('div', {}, h('b', {}, p.name), h('div.muted', { style: { fontSize: '12px' } }, (USER_CATS[p.cat] ?? USER_CATS.otro)[0]),
      p.note ? h('p', { style: { margin: '6px 0', whiteSpace: 'pre-wrap' } }, p.note) : null,
      h('button.btn', { type: 'button', onclick: () => { map.closePopup(); editPin(p); } }, 'Editar'));
    return el;
  }
  function savePins() { savePinsStore(userPins); }
  function exportPins() { exportFile(userPins, 'puntos'); }
  async function importPins() {
    const f = fileIn.files[0]; fileIn.value = '';
    if (!f) return;
    await importFile(f); userPins = loadPins(); buildMarkers();
  }

  function saveOff() { st.off[st.zone] = [Number(offLat.value) || 0, Number(offLng.value) || 0]; save(); buildMarkers(); }
  offLat.addEventListener('change', saveOff); offLng.addEventListener('change', saveOff);
  function save() { store.set('mapa', st); }
  q.addEventListener('input', applyFilter);
  const onOnline = () => { offline.hidden = navigator.onLine; if (navigator.onLine) tileLayer?.redraw(); };
  window.addEventListener('online', onOnline); window.addEventListener('offline', onOnline);

  function setFull(on) {
    st.full = on; save();
    for (const b of viewBtns.children) b.classList.toggle('on', (b.dataset.v === 'mf') === on);
    mapEl.hidden = on; frame.hidden = !on; mineOnly.hidden = on;
    if (on) frame.src = `https://metaforge.app/rob-run/map/${st.zone}`;
    else { frame.removeAttribute('src'); map.invalidateSize(); }
  }

  // Foco pedido desde otra sección (Golpes, Puntos de botín)
  const focus = store.get('mapa.focus', null);
  store.set('mapa.focus', null);
  if (focus) { st.full = false; if (focus.zone) st.zone = focus.zone; }
  setZone(st.zone);
  setFull(!!st.full);
  if (focus?.lat != null) {
    map.setView([focus.lat, focus.lng], Math.max(map.getZoom(), 3));
    const m = markers.find((x) => (focus.pin && x.pinId === focus.pin) || (focus.heist && x.heistId === focus.heist));
    if (m) { if (m.marker.getPopup()) m.marker.openPopup(); else m.marker.fire('click'); }
  }
  if (focus?.add) setAdding(true);
  return () => { document.removeEventListener('keydown', onKey); window.removeEventListener('online', onOnline); window.removeEventListener('offline', onOnline); map.remove(); };
}

// --- Fichas ---
function itemChip(it, extra = '') {
  return h('span.it.' + rarClass(it.rarity), { title: it.why ?? '' }, img(it.icon, it.name, ''), it.name, extra ? h('span.muted', {}, extra) : null);
}

function heistCard(hst, all) {
  const [label, color, glyph] = TYPES[hst.type] ?? [hst.type, '#9aa3b5', '•'];
  const keys = hst.gear.filter((g) => g.role === 'key'), tools = hst.gear.filter((g) => g.role !== 'key');
  const g = hst.guaranteed;
  drawer(
    h('div.label', { style: { color } }, `${glyph} ${label}`), h('h2', {}, hst.name),
    h('p.muted', {}, hst.description),
    h('table.kv', {},
      h('tr', {}, h('td', {}, 'Botín posible'), h('td.money', {}, money(hst.potential))),
      g?.value ? h('tr', {}, h('td', {}, 'Valor asegurado'), h('td', {}, `${short(g.value[0])} – ${short(g.value[1])}`)) : null,
      g?.cash ? h('tr', {}, h('td', {}, 'Efectivo'), h('td', {}, `${short(g.cash[0])} – ${short(g.cash[1])}`)) : null,
      h('tr', {}, h('td', {}, 'Tiempo de apertura'), h('td', {}, secs(hst.openSeconds))),
      h('tr', {}, h('td', {}, 'Cámaras / alarmas'), h('td', {}, `${hst.security?.cameras ?? 0} / ${hst.security?.alarms ?? 0}`)),
      hst.usb ? h('tr', {}, h('td', {}, 'USB de hackeo'), h('td', {}, hst.usb)) : null,
      hst.bestFind ? h('tr', {}, h('td', {}, 'Mejor hallazgo'), h('td', {}, `${hst.bestFind.name} (${short(hst.bestFind.sell)})`)) : null),
    keys.length ? h('div.sec', {}, h('div.label', {}, 'Llaves necesarias'), h('div.mini', {}, keys.map((k) => itemChip(k)))) : null,
    keys.some((k) => k.why) ? h('ul.muted', { style: { fontSize: '12px', paddingLeft: '18px' } }, keys.filter((k) => k.why).map((k) => h('li', {}, `${k.name}: ${k.why}`))) : null,
    tools.length ? h('div.sec', {}, h('div.label', {}, 'Equipo'), h('div.mini', {}, tools.map((k) => itemChip(k)))) : null,
    hst.spots?.length ? h('div.sec', {}, h('div.label', {}, 'Puntos de botín'), hst.spots.map((s) => h('div', { style: { margin: '8px 0' } },
      h('b', {}, `${s.count}× ${s.type.replace(/_/g, ' ')}`), s.random ? h('span.muted', {}, ` (${s.random} aleatorios)`) : null,
      s.unlockSec ? h('span.muted', {}, ` · ${secs(s.unlockSec)}`) : null,
      [...(s.keys ?? []), ...(s.tools ?? [])].length ? h('div.mini', {}, [...(s.keys ?? []), ...(s.tools ?? [])].map((k) => itemChip(k))) : null,
      s.loot?.length ? h('div.mini', {}, s.loot.map((l) => itemChip(l, l.sell ? short(l.sell) : ''))) : null))) : null,
    hst.security && (hst.security.cameras || hst.security.alarms) && all.securityText ? h('p.muted', { style: { fontSize: '12px' } }, all.securityText.camera) : null,
  );
}

function districtCard(d, realm) {
  const t = realm.tiers.find((x) => x.tier === d.tier);
  drawer(h('div.label', {}, `Distrito · ${t ? t.name : 'Nivel ' + d.tier}`), h('h2', {}, d.name), t ? h('p.muted', {}, t.description) : null,
    h('table.kv', {}, h('tr', {}, h('td', {}, 'Parcelas'), h('td', {}, d.hexes?.length ?? 0)),
      t ? h('tr', {}, h('td', {}, 'Precio parcela'), h('td', {}, money(t.plotPrice))) : null,
      t?.canBuySettlement ? h('tr', {}, h('td', {}, 'Precio asentamiento'), h('td', {}, money(t.settlementPrice))) : null,
      h('tr', {}, h('td', {}, 'Comisión del perista'), h('td', {}, `${Math.round((d.fence ?? 0) * 100)} %`)),
      h('tr', {}, h('td', {}, 'Edificios'), h('td', {}, realm.buildings.filter((b) => b.district === d.id).map((b) => realm.buildingTypes[b.type]?.name ?? b.type).join(', ') || '—'))));
}
