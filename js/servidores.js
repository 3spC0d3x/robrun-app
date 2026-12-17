// Pestaña SERVIDORES: población, edad del servidor y cuenta atrás del próximo borrado programado.
import { data, dur, fecha, h, norm, num, store } from './core.js';
import { openServers } from './players.js';

const TYPE_NAMES = { "first-timers": "Novatos", veterans: "Veteranos" };
const tName = (t) => TYPE_NAMES[t.id] ?? t.name ?? t.id;

export async function render(view) {
  const srv = await data('servers');
  const open = openServers(srv);
  view.append(h('div.rr-strip', {}, h('div.s', {}, h('span.rr-dot'), h('div', {}, h('b', {}, `${num(open.total)} abiertos`), h('small', {}, Object.entries(open.byRegion).map(([r, n]) => `${(srv.regions[r]?.name ?? r)} ${n}`).join(' · '))))));
  const st = store.get('servidores', { region: 'eu', type: '', q: '', sort: 'occupancy' });
  let favs = new Set(store.get('servidores.favs', []));
  const regions = Object.keys(srv.regions);
  if (!regions.includes(st.region)) st.region = regions[0];

  const regionBtns = h('div.seg', {}, regions.map((r) => h('button.btn', { type: 'button', 'data-r': r, onclick: () => { st.region = r; draw(); } }, srv.regions[r].name)));
  const type = h('select.select', { 'aria-label': 'Tipo de servidor' }, h('option', { value: '' }, 'Todos los tipos'), srv.types.map((t) => h('option', { value: t.id }, tName(t))));
  const sort = h('select.select', { 'aria-label': 'Ordenar' },
    h('option', { value: 'occupancy' }, 'Más gente primero'), h('option', { value: 'young' }, 'Más nuevos primero'),
    h('option', { value: 'old' }, 'Más antiguos primero'), h('option', { value: 'name' }, 'Nombre A-Z'));
  const q = h('input.input', { type: 'search', placeholder: 'Buscar servidor…', 'aria-label': 'Buscar servidor' });
  type.value = st.type; sort.value = st.sort; q.value = st.q;
  const count = h('span.count');
  const head = h('div.srv-head');
  const tbody = h('tbody');
  view.append(head, h('div.toolbar', {}, regionBtns, type, sort, q, count),
    h('table.table', {}, h('thead', {}, h('tr', {}, h('th', {}, ''), h('th', {}, 'Servidor'), h('th', {}, 'Tipo'), h('th', {}, 'Ocupación'),
      h('th.num', {}, 'Pico'), h('th.num', {}, 'Borrados'), h('th.num', {}, 'Edad'), h('th', {}, 'Abierto desde'))), tbody),
    h('p.muted', { style: { fontSize: '12px' } }, `Datos del ${fecha(srv.updatedAt)}. Pulsa ACTUALIZAR.cmd para refrescarlos. La cuenta atrás es la del próximo borrado programado de la región.`));

  const ticking = [];
  function draw() {
    Object.assign(st, { type: type.value, sort: sort.value, q: q.value });
    store.set('servidores', st);
    for (const b of regionBtns.children) b.classList.toggle('on', b.dataset.r === st.region);
    const reg = srv.regions[st.region];
    const all = srv.servers.filter((s) => s.region === st.region);
    const typeName = Object.fromEntries(srv.types.map((t) => [t.id, tName(t)]));
    head.replaceChildren(...[
      h('div.stat', {}, h('div.label', {}, 'Próximo borrado programado'), h('div.v', { 'data-until': reg.nextScheduledTs }, '…'), h('div.muted', {}, reg.nextScheduledTs ? fecha(reg.nextScheduledTs) : 'Sin fecha')),
      h('div.stat', {}, h('div.label', {}, 'Servidores en ' + reg.name), h('div.v', {}, num(all.length))),
      h('div.stat', {}, h('div.label', {}, 'Favoritos'), h('div.v', {}, num(all.filter((s) => favs.has(key(s))).length))),
      srv.maintenance?.active ? h('div.stat', { style: { borderColor: 'var(--yellow)' } }, h('div.label', {}, 'Mantenimiento'), h('div.v', { style: { color: 'var(--yellow)' } }, 'ACTIVO')) : null,
    ].filter(Boolean));
    const term = norm(st.q);
    const by = { occupancy: (a, b) => (b.occupancy ?? 0) - (a.occupancy ?? 0), young: (a, b) => b.startTs - a.startTs, old: (a, b) => a.startTs - b.startTs, name: (a, b) => a.name.localeCompare(b.name, 'es') }[st.sort];
    const rows = all.filter((s) => (!st.type || s.type === st.type) && (!term || norm(s.name).includes(term)))
      .sort((a, b) => (favs.has(key(b)) - favs.has(key(a))) || by(a, b));
    count.textContent = `${rows.length} servidores`;
    const max = Math.max(1, ...all.map((s) => s.occupancy ?? 0));
    tbody.replaceChildren(...rows.map((s) => {
      const fav = favs.has(key(s));
      return h('tr' + (fav ? '.fav' : ''), {},
        h('td', {}, h('button.star' + (fav ? '.on' : ''), { type: 'button', 'aria-label': fav ? 'Quitar de favoritos' : 'Marcar como favorito', 'aria-pressed': String(fav), onclick: () => toggle(s) }, '★')),
        h('td', {}, h('b', {}, s.name), h('span.muted.mono', { style: { fontSize: '11px', marginLeft: '6px' } }, '#' + s.id)),
        h('td', {}, h('span.chip', {}, typeName[s.type] ?? s.type)),
        h('td', {}, h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } }, h('div.bar', {}, h('i', { style: { width: `${Math.round(((s.occupancy ?? 0) / max) * 100)}%` } })), h('span.mono', {}, num(s.occupancy)))),
        h('td.num', {}, num(s.peak)), h('td.num', {}, num(s.wipes)),
        h('td.num', { 'data-since': s.startTs }, dur(Date.now() - s.startTs)),
        h('td.muted', {}, fecha(s.startTs)));
    }));
    tick();
  }
  const key = (s) => `${s.region}:${s.id}`;
  function toggle(s) {
    const k = key(s);
    if (favs.has(k)) favs.delete(k); else favs.add(k);
    store.set('servidores.favs', [...favs]);
    draw();
  }
  function tick() {
    const now = Date.now();
    for (const el of view.querySelectorAll('[data-until]')) { const t = Number(el.dataset.until); el.textContent = t ? (t > now ? dur(t - now) : 'Ya pasó (actualiza)') : '—'; }
    for (const el of view.querySelectorAll('[data-since]')) el.textContent = dur(now - Number(el.dataset.since));
  }
  for (const el of [type, sort]) el.addEventListener('change', draw);
  q.addEventListener('input', draw);
  draw();
  const timer = setInterval(tick, 1000);
  ticking.push(timer);
  return () => ticking.forEach(clearInterval);
}
