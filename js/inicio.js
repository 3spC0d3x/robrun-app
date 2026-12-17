// INICIO estilo ROB RUN: franja con jugadores y servidores, y tarjetas grandes con arte propio
// (recortes de nuestras teselas de mapa, iconos de objetos de la caché y emblemas SVG hechos aquí).
import { data, h, num, store } from './core.js';
import { loadPins, LOOT_CATS } from './pins.js';
import { timers } from './timers.js';
import { CARGO } from './guia.js';
import { getPlayers, openServers, sparkline } from './players.js';

const TILES = 'https://static.metaforge.app/rob-run/maptiles-game/looty-bay/tiles/';
const T = [0.3657142857142857, 272.45714285714286, -0.3657142857142857, 340.1142857142857];
const GRAD = {
  amber: 'radial-gradient(circle at 50% 35%, #8a4a1f, #2a1610 60%, #120b0a)',
  teal: 'radial-gradient(circle at 50% 35%, #1f5a5a, #10222a 60%, #0a0f12)',
  red: 'radial-gradient(circle at 50% 35%, #7a1f24, #2a1013 60%, #120a0b)',
  green: 'radial-gradient(circle at 50% 35%, #2e6a33, #12241a 60%, #0a120c)',
  purple: 'radial-gradient(circle at 50% 35%, #55307a, #1d1229 60%, #0e0a12)',
  steel: 'radial-gradient(circle at 50% 35%, #3f4652, #191c22 60%, #0c0d10)',
  gold: 'radial-gradient(circle at 50% 35%, #8f7420, #2b230e 60%, #120f08)',
};
const SVG = {
  carcel: '<svg viewBox="0 0 100 100" fill="none" stroke="#e9c98a" stroke-width="6" stroke-linecap="round"><rect x="14" y="12" width="72" height="76" rx="6"/><path d="M32 12v76M50 12v76M68 12v76M14 40h72"/></svg>',
  ruleta: '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="#1c1210" stroke="#e9c98a" stroke-width="4"/>' + Array.from({ length: 12 }, (_, i) => `<path d="M50 50 L${50 + 40 * Math.cos((i * 30 * Math.PI) / 180)} ${50 + 40 * Math.sin((i * 30 * Math.PI) / 180)} A40 40 0 0 1 ${50 + 40 * Math.cos(((i + 1) * 30 * Math.PI) / 180)} ${50 + 40 * Math.sin(((i + 1) * 30 * Math.PI) / 180)} Z" fill="${i % 2 ? '#b3262e' : '#191313'}"/>`).join('') + '<circle cx="50" cy="50" r="12" fill="#e9c98a"/><circle cx="72" cy="30" r="4" fill="#fff"/></svg>',
  servidores: '<svg viewBox="0 0 100 100" fill="none" stroke="#e9c98a" stroke-width="5"><rect x="18" y="14" width="64" height="20" rx="4"/><rect x="18" y="40" width="64" height="20" rx="4"/><rect x="18" y="66" width="64" height="20" rx="4"/><g fill="#7bd88f" stroke="none"><circle cx="30" cy="24" r="4"/><circle cx="30" cy="50" r="4"/><circle cx="30" cy="76" r="4"/></g></svg>',
  distritos: '<svg viewBox="0 0 100 100" fill="#2a1d14" stroke="#e9c98a" stroke-width="4">' + [[50, 28], [30, 50], [70, 50], [50, 72]].map(([x, y]) => `<path d="M${x} ${y - 16} L${x + 14} ${y - 8} L${x + 14} ${y + 8} L${x} ${y + 16} L${x - 14} ${y + 8} L${x - 14} ${y - 8} Z"/>`).join('') + '</svg>',
  jugadores: '<svg viewBox="0 0 100 100" fill="#e9c98a"><circle cx="36" cy="36" r="13"/><path d="M12 82c2-16 12-26 24-26s22 10 24 26Z"/><circle cx="66" cy="32" r="11" opacity=".6"/><path d="M48 58c5-6 11-9 18-9 11 0 20 9 22 25H62c-2-7-7-13-14-16Z" opacity=".6"/></svg>',
};

function mapArt() {
  const z = 2, k = 2 ** z, lat = 180, lng = -40, px = (T[0] * lng + T[1]) * k, py = (T[2] * lat + T[3]) * k;
  const box = h('div.rr-map');
  const inner = h('div', { style: { position: 'absolute', left: '50%', top: '50%' } });
  for (let tx = Math.floor((px - 400) / 512); tx <= Math.floor((px + 400) / 512); tx++)
    for (let ty = Math.floor((py - 200) / 512); ty <= Math.floor((py + 200) / 512); ty++)
      inner.append(h('img', { src: `${TILES}${z}/${tx}/${ty}.webp`, alt: '', loading: 'lazy', style: { left: tx * 512 - px + 'px', top: ty * 512 - py + 'px' }, onerror: (e) => e.target.remove() }));
  box.append(inner);
  return box;
}
const icons = (list) => h('div.rr-icons', {}, list.map((i) => h('img.' + `rar-${i.rarity ?? 0}`, { src: `https://static.metaforge.app/rob-run/items/${i.icon}.webp`, alt: '', loading: 'lazy', onerror: (e) => e.target.remove() })));
const big = (icon) => h('div.rr-big', {}, h('img', { src: `https://static.metaforge.app/rob-run/items/${icon}.webp`, alt: '', loading: 'lazy' }));
const emblem = (k) => { const d = h('div.rr-big'); d.innerHTML = SVG[k]; return d; };

export async function render(view) {
  const [it, he, sh, w, srv, realm] = await Promise.all(['items', 'heists', 'shipments', 'weapons', 'servers', 'realm'].map((n) => data(n).catch(() => null)));
  const items = it?.items ?? [];
  const pick = (pred, n = 4) => items.filter(pred).sort((a, b) => (b.rarity ?? 0) - (a.rarity ?? 0)).slice(0, n);
  const byIcon = (ics) => ics.map((ic) => items.find((i) => i.icon === ic) ?? { icon: ic });
  const pins = loadPins();
  const active = (k) => timers.list().filter((t) => t.kind === k && t.endsAt > Date.now()).length;
  const open = openServers(srv);
  const col = items.filter((i) => i.type === 'Collectible');
  const players = h('b', {}, '…'), peak = h('span', {}, h('b', {}, '…')), spark = h('div');

  const cards = [
    { tab: 'mapa', title: 'Mapas interactivos', sub: 'Looty Bay y más zonas', badge: `5 mapas · ${he?.heists.length ?? 0} golpes`, art: mapArt(), bg: GRAD.teal },
    { tab: 'objetos', title: 'Base de datos', sub: 'Objetos, precios y estadísticas', badge: `${items.length} objetos`, art: icons(pick((i) => i.category === 'valuables' && i.rarity >= 5)), bg: GRAD.purple },
    { tab: 'golpes', title: 'Planificador de golpes', sub: 'Equipo, plan y botín', badge: `${he?.heists.length ?? 0} golpes`, art: big('drill_1'), bg: GRAD.red },
    { tab: 'envios', title: 'Envíos de Larry', sub: 'Árbol de desbloqueos', badge: `${store.get('envios.owned', []).length}/${sh?.nodes.length ?? 0} envíos`, art: icons(pick((i) => i.type === 'Car')), bg: GRAD.steel },
    { tab: 'carcel', title: 'Calculadora de cárcel', sub: 'Cuántos años te caen', badge: `${store.get('carcel2', { rec: { total: 0 } }).rec?.total ?? 0} años`, art: emblem('carcel'), bg: GRAD.amber },
    { tab: 'botin', title: 'Puntos de botín', sub: 'Tus sitios marcados', badge: `${pins.filter((p) => LOOT_CATS.includes(p.cat)).length} tuyos`, art: big('gold_bar_1'), bg: GRAD.gold },
    { tab: 'ruleta', title: 'Ruleta', sub: 'Probabilidad y pagos', badge: 'calculadora', art: emblem('ruleta'), bg: GRAD.red },
    { tab: 'mesas', title: 'Mesas de trabajo', sub: 'Tiempos y mejoras', badge: `${active('mesa')} en marcha`, art: icons(byIcon(['fan_1', 'water_pump_2', 'uv_lamp_3'])), bg: GRAD.green },
    { tab: 'cargo', title: 'Cargo', sub: 'Cajas y temporizadores', badge: `${CARGO.length} cajas · ${active('cargo')} abriendo`, art: icons(byIcon(['cargo_workbench_1', 'cargo_workbench_toolbox_1', 'cargo_workbench_circular_saw_1'])), bg: GRAD.amber },
    { tab: 'colecciones', title: 'Colecciones', sub: 'Marca lo que tienes', badge: `${store.get('colecciones.owned', []).length}/${col.length} piezas`, art: icons(pick((i) => i.type === 'Collectible')), bg: GRAD.purple },
    { tab: 'armas', title: 'Armas', sub: 'Tabla completa', badge: `${w?.weapons.length ?? 0} armas`, art: icons((w?.weapons ?? []).filter((x) => x.rarity >= 5).slice(0, 3)), bg: GRAD.steel },
    { tab: 'comparar', title: 'Comparar armas', sub: 'Dos o tres, lado a lado', badge: 'comparador', art: icons((w?.weapons ?? []).filter((x) => x.rarity >= 5).slice(3, 5)), bg: GRAD.red },
    { tab: 'servidores', title: 'Servidores', sub: 'Lista y favoritos', badge: `${open.total} abiertos`, art: emblem('servidores'), bg: GRAD.teal },
    { tab: 'jugadores', title: 'Jugadores', sub: 'Conectados y evolución', badge: 'en vivo', art: emblem('jugadores'), bg: GRAD.green },
    { tab: 'larry', title: 'Distritos y Larry', sub: 'Asentamientos y bonus', badge: `${realm?.districts.length ?? 0} distritos`, art: emblem('distritos'), bg: GRAD.gold },
  ];
  view.append(
    h('div.rr-hero', {}, h('div.label', {}, 'GhostKit · centro de mando local'), h('h1', {}, 'ROB ', h('span', {}, 'RUN'))),
    h('div.rr-strip', {},
      h('div.s', {}, h('span.rr-dot'), h('div', {}, players, h('small', {}, 'jugadores ahora'))),
      h('div.s', {}, h('div', {}, peak, h('small', {}, 'máximo registrado'))),
      h('div.s', {}, h('div', {}, h('b', {}, num(open.total)), h('small', {}, `servidores abiertos · ${Object.entries(open.byRegion).map(([r, n]) => `${r.toUpperCase()} ${n}`).join(' · ')}`))),
      h('div.s', {}, spark)),
    h('div.rr-grid', {}, cards.map((c) => h('a.rr-card', { href: '#' + c.tab },
      h('div.rr-art', { style: { background: c.bg } }, c.art),
      h('span.rr-badge', {}, c.badge),
      h('div.rr-title', {}, c.title, h('small', {}, c.sub))))));

  getPlayers().then((p) => {
    players.textContent = p.now != null ? num(p.now) : '—';
    peak.replaceChildren(h('b', {}, num(p.peak[1])));
    spark.replaceChildren(p.hist.length > 1 ? sparkline(p.hist, 140, 34) : h('small.muted', {}, p.live ? 'dato en vivo' : 'copia guardada'));
    const badge = view.querySelector('a[href="#jugadores"] .rr-badge');
    if (badge && p.now != null) badge.textContent = `${num(p.now)} ahora`;
  });
}
