// JUGADORES: cuántos hay conectados ahora, el máximo registrado y la evolución (historial propio).
import { data, fecha, h, num } from './core.js';
import { getPlayers, openServers, sparkline } from './players.js';

export async function render(view) {
  const [p, srv] = await Promise.all([getPlayers(), data('servers').catch(() => null)]);
  const open = openServers(srv);
  const occ = (srv?.servers ?? []).reduce((a, s) => a + (s.occupancy ?? 0), 0);
  view.append(
    h('h2', { style: { margin: '0 0 4px' } }, '👥 Jugadores'),
    h('p.muted', { style: { marginTop: 0 } }, p.live ? 'Dato en vivo de la API pública de MetaForge.' : 'Sin conexión con la API: se muestra la última copia guardada (ACTUALIZAR.cmd).'),
    h('div.cols', {},
      h('section.panel.box', {}, h('h3', {}, 'Ahora'), h('div.pl-big', {}, p.now != null ? num(p.now) : '—'), h('p.muted', {}, 'jugadores en ROB RUN')),
      h('section.panel.box', {}, h('h3', {}, 'Máximo registrado'), h('div.pl-big', {}, num(p.peak[1])), h('p.muted', {}, p.peak[0] ? `el ${fecha(p.peak[0])} · desde que la app guarda datos` : 'aún sin historial')),
      h('section.panel.box', {}, h('h3', {}, 'Servidores abiertos'), h('div.pl-big', {}, num(open.total)),
        h('p.muted', {}, Object.entries(open.byRegion).map(([r, n]) => `${r.toUpperCase()} ${n}`).join(' · ') + (occ ? ` · ${num(occ)} ocupación sumada` : '')))),
    h('section.panel.box', { style: { marginTop: '12px' } }, h('h3', {}, 'Evolución'),
      p.hist.length > 1 ? Object.assign(sparkline(p.hist, 900, 160), { style: 'width:100%;height:auto' }) : h('p.muted', {}, 'Todavía hay un solo dato. Cada vez que abras la app con internet (como mucho uno cada 5 min) o pulses ACTUALIZAR.cmd se guarda otro punto y aquí verás la gráfica.'),
      p.hist.length > 1 ? h('p.muted', {}, `${p.hist.length} datos · del ${fecha(p.hist[0][0])} al ${fecha(p.hist[p.hist.length - 1][0])}`) : null));
}
