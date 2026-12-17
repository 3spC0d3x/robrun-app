// PUNTOS DE BOTÍN: los puntos que apuntas tú (o tu banda) en el mapa, por tipo. Exportar/importar para compartir.
import { h, norm, toast } from './core.js';
import { exportPins, focusOnMap, importPins, loadPins, LOOT_CATS, savePins, USER_CATS, ZONE_NAMES } from './pins.js';

export async function render(view) {
  const q = h('input.input', { type: 'search', placeholder: 'Buscar punto…', 'aria-label': 'Buscar punto de botín' });
  const zone = h('select.select', { 'aria-label': 'Zona' }, h('option', { value: '' }, 'Todas las zonas'), Object.entries(ZONE_NAMES).map(([k, v]) => h('option', { value: k }, v)));
  const onlyLoot = h('input', { type: 'checkbox', checked: true });
  const fileIn = h('input', { type: 'file', accept: 'application/json', hidden: true, onchange: async () => { const f = fileIn.files[0]; fileIn.value = ''; if (f) { await importPins(f); draw(); } } });
  const body = h('div');
  view.append(
    h('p.muted', { style: { marginTop: 0 } }, 'Apunta dónde hay cajas, cajas fuertes, cajeros, tiendas o coches. Se añaden en el Mapa con "+ Añadir punto propio" y se guardan en este PC. Exporta el archivo para pasárselo a tu banda.'),
    h('div.toolbar', {}, q, zone, h('label', { style: { display: 'flex', gap: '6px', alignItems: 'center' } }, onlyLoot, 'Solo tipos de botín'),
      h('button.btn.primary', { type: 'button', onclick: () => focusOnMap({ add: true }) }, '+ Añadir en el mapa'),
      h('button.btn', { type: 'button', onclick: () => { const l = visible(); if (!l.length) return toast('No hay puntos que exportar'); exportPins(l, 'botin'); } }, 'Exportar'),
      h('button.btn', { type: 'button', onclick: () => fileIn.click() }, 'Importar'), fileIn),
    body);

  const visible = () => {
    const term = norm(q.value);
    return loadPins().filter((p) => (!onlyLoot.checked || LOOT_CATS.includes(p.cat)) && (!zone.value || p.zone === zone.value) && (!term || norm(p.name + ' ' + p.note).includes(term)));
  };
  function draw() {
    const all = loadPins(), list = visible();
    if (!all.length) {
      body.replaceChildren(h('div.empty', {}, h('div', { style: { fontSize: '32px' } }, '📦'), h('p', {}, 'Todavía no tienes puntos de botín.'),
        h('p.muted', {}, 'Ve al Mapa, pulsa "+ Añadir punto propio", haz clic donde esté y elige el tipo (Cajas, Caja fuerte, Cajero, Tienda, Coche…). O importa el archivo que te pase tu banda.')));
      return;
    }
    const cats = (onlyLoot.checked ? LOOT_CATS : Object.keys(USER_CATS));
    body.replaceChildren(h('div.srv-head', {}, cats.map((c) => { const [l, color, g] = USER_CATS[c]; return h('div.stat', { style: { minWidth: '130px', borderColor: color } }, h('div.label', {}, `${g} ${l}`), h('div.v', {}, list.filter((p) => p.cat === c).length)); })),
      list.length ? h('div.cols', {}, cats.map((c) => {
        const items = list.filter((p) => p.cat === c);
        if (!items.length) return null;
        const [l, color, g] = USER_CATS[c];
        return h('section.panel.box', {}, h('h3', { style: { color } }, `${g} ${l}`), items.map((p) => h('div.node', {},
          h('div.t', {}, h('b', {}, p.name), h('small', {}, ZONE_NAMES[p.zone] + (p.note ? ` · ${p.note}` : ''))),
          h('button.btn', { type: 'button', onclick: () => focusOnMap({ zone: p.zone, lat: p.lat, lng: p.lng, pin: p.id }) }, '📍'),
          h('button.btn', { type: 'button', 'aria-label': `Borrar ${p.name}`, onclick: () => { if (confirm(`¿Borrar "${p.name}"?`)) { savePins(loadPins().filter((x) => x.id !== p.id)); draw(); } } }, '✕'))));
      }).filter(Boolean)) : h('div.empty', {}, 'Ningún punto con ese filtro.'));
  }
  q.addEventListener('input', draw); zone.addEventListener('change', draw); onlyLoot.addEventListener('change', draw);
  draw();
}
