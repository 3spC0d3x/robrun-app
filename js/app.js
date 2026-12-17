// Arranque y navegación entre pestañas.
import { data, fecha, h } from './core.js';
import { startWatcher } from './timers.js';

const TABS = {
  inicio: () => import('./inicio.js'),
  mapa: () => import('./mapa.js'),
  golpes: () => import('./golpes.js'),
  envios: () => import('./envios.js'),
  carcel: () => import('./carcel.js'),
  botin: () => import('./botin.js'),
  ruleta: () => import('./ruleta.js'),
  mesas: () => import('./mesas.js'),
  cargo: () => import('./cargo.js'),
  objetos: () => import('./objetos.js'),
  colecciones: () => import('./colecciones.js'),
  armas: () => import('./armas.js'),
  comparar: () => import('./comparar.js'),
  jugadores: () => import('./jugadores.js'),
  servidores: () => import('./servidores.js'),
  larry: () => import('./larry.js'),
  clan: () => import('./clan.js'),
};
const view = document.getElementById('view');
let cleanup = null;

async function show(tab) {
  if (!TABS[tab]) tab = 'inicio';
  for (const b of document.querySelectorAll('[data-tab]')) {
    if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  }
  document.querySelector('.drawer')?.remove();
  if (typeof cleanup === 'function') cleanup();
  cleanup = null;
  view.replaceChildren(h('div.empty', {}, 'Cargando…'));
  view.className = 'view' + (tab === 'mapa' ? ' full' : '');
  try {
    const mod = await TABS[tab]();
    view.replaceChildren();
    cleanup = await mod.render(view);
  } catch (e) {
    console.error(e);
    view.replaceChildren(h('div.empty', {}, '⚠ ', e.message));
  }
}

for (const b of document.querySelectorAll('[data-tab]')) {
  b.addEventListener('click', () => { if (location.hash !== '#' + b.dataset.tab) location.hash = b.dataset.tab; else show(b.dataset.tab); });
}
window.addEventListener('hashchange', () => show(location.hash.slice(1).split('?')[0]));
show(location.hash.slice(1).split('?')[0] || 'inicio');
startWatcher();
import('./clan-db.js').then((m) => m.start()).catch((e) => console.error('clan', e));

data('meta').then((m) => {
  document.getElementById('updated').textContent = `Última actualización: ${fecha(m.updatedAt)}`;
}).catch(() => {
  document.getElementById('updated').textContent = 'Sin datos: ejecuta ACTUALIZAR.cmd';
});
