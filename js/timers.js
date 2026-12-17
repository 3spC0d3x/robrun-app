// Temporizadores (Mesas y Cargo) sobre la capa de datos de casas.js: avisan con sonido + notificación
// aunque estés en otra pestaña de la app. Cada timer pertenece a una casa y guarda quién lo puso.
import { dur, h, toast } from './core.js';
import { db, endsAt, kindOf, MINE, selected } from './casas.js';

const view = (t) => ({ ...t, kind: kindOf(t), startedAt: t.start, endsAt: endsAt(t) });

export const timers = {
  list: () => db.timers().map(view),
  add(t) { const r = db.addTimer(t); askNotify(); return r; },
  remove: (id) => db.removeTimer(id),
  clearDone(kind) { for (const t of timers.list()) if (t.kind === kind && t.endsAt <= Date.now()) db.removeTimer(t.id); },
  restart: (id) => db.updateTimer(id, { start: Date.now(), notified: false }),
};

export function askNotify() {
  if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
}

let audio;
function beep() {
  try {
    audio ??= new AudioContext();
    const t0 = audio.currentTime;
    for (let i = 0; i < 3; i++) {
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = 'square'; o.frequency.value = i === 2 ? 1320 : 880;
      g.gain.setValueAtTime(0.0001, t0 + i * 0.25); g.gain.exponentialRampToValueAtTime(0.15, t0 + i * 0.25 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.25 + 0.2);
      o.connect(g).connect(audio.destination); o.start(t0 + i * 0.25); o.stop(t0 + i * 0.25 + 0.22);
    }
  } catch { /* sin audio */ }
}

const houseName = (id) => db.house(id)?.name ?? 'Casa';
const fullLabel = (t) => `${t.label}${t.houseId && t.houseId !== MINE ? ` · ${houseName(t.houseId)}` : ''}`;

/** Vigila los temporizadores en toda la app (se llama una vez al arrancar). */
export function startWatcher() {
  setInterval(() => {
    const now = Date.now();
    const due = db.timers().filter((t) => !t.notified && endsAt(t) <= now);
    if (!due.length) return;
    for (const t of due) db.updateTimer(t.id, { notified: true });
    beep();
    for (const t of due) {
      toast(`⏰ Listo: ${fullLabel(t)}`);
      if ('Notification' in window && Notification.permission === 'granted') new Notification('Rob Run · listo', { body: fullLabel(t), tag: t.id });
    }
    document.title = `⏰ ${fullLabel(due[0])} · Rob Run`;
    setTimeout(() => { document.title = 'Rob Run · GhostKit'; }, 15000);
  }, 1000);
}

/** Selector de casa ("Mi casa", la de un colega…) con añadir/renombrar/borrar. onchange(house). */
export function houseBar(onchange) {
  const box = h('div.house-bar');
  const draw = () => {
    const cur = selected.get();
    const sel = h('select.select', { 'aria-label': 'Casa', onchange: (e) => { selected.set(e.target.value); } },
      db.houses().map((x) => h('option', { value: x.id, selected: x.id === cur }, x.id === MINE ? `🏠 ${x.name}` : `🏚️ ${x.name}${x.owner && x.owner !== x.name ? ` (${x.owner})` : ''}`)));
    box.replaceChildren(...[h('span.label', {}, 'Casa'), sel,
      h('button.btn', { type: 'button', title: 'Añadir la casa de un colega (sus mejoras)', onclick: () => {
        const name = prompt('Nombre de la casa (ej. Casa de Pepico):'); if (!name?.trim()) return;
        const hs = db.addHouse(name.trim().slice(0, 40), prompt('¿De quién es? (nombre en el juego)', '')?.trim().slice(0, 32) || '');
        selected.set(hs.id);
      } }, '+ Casa'),
      cur !== MINE ? h('button.btn', { type: 'button', onclick: () => { const x = db.house(cur); const n = prompt('Nuevo nombre:', x.name); if (n?.trim()) db.saveHouse({ ...x, name: n.trim().slice(0, 40) }); } }, 'Renombrar') : null,
      cur !== MINE ? h('button.btn', { type: 'button', onclick: () => { if (confirm('¿Borrar esta casa y sus temporizadores?')) { db.removeHouse(cur); selected.set(MINE); } } }, 'Borrar') : null,
      h('small.muted', {}, 'Las mejoras y los tiempos se calculan con las de la casa elegida.')].filter(Boolean));
  };
  draw();
  let last = selected.get();
  const off = db.subscribe(() => { draw(); const now = selected.get(); if (now !== last) { last = now; onchange?.(db.house(now)); } });
  return { el: box, stop: off };
}

/** Lista de temporizadores de un tipo, actualizada cada segundo. Devuelve {el, stop}. */
export function timerList(kind) {
  const body = h('div');
  const el = h('section.panel.box', {}, h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } }, h('h3', { style: { margin: 0 } }, 'Temporizadores'),
    h('button.btn', { type: 'button', style: { marginLeft: 'auto' }, onclick: () => timers.clearDone(kind) }, 'Quitar terminados')), body);
  const draw = () => {
    const now = Date.now();
    const l = timers.list().filter((t) => t.kind === kind).sort((a, b) => a.endsAt - b.endsAt);
    body.replaceChildren(...(l.length ? l.map((t) => {
      const left = t.endsAt - now, total = t.duration || 1, done = left <= 0;
      return h('div.node', {},
        h('div.t', {}, h('b', {}, t.label),
          h('small', {}, `${t.houseId === MINE ? '🏠' : '🏚️'} ${houseName(t.houseId)} · puesto por ${t.createdBy ?? '—'} · `, done ? '¡Listo!' : `termina a las ${new Date(t.endsAt).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}`),
          h('div.bar', { style: { marginTop: '4px' } }, h('i', { style: { width: `${Math.min(100, ((total - Math.max(0, left)) / total) * 100)}%`, background: done ? 'var(--green)' : 'var(--red)' } }))),
        h('b.mono', { style: { color: done ? 'var(--green)' : 'var(--text)', minWidth: '70px', textAlign: 'right' } }, done ? 'LISTO' : dur(left)),
        h('button.btn', { type: 'button', title: 'Volver a empezar', 'aria-label': 'Volver a empezar', onclick: () => timers.restart(t.id) }, '↻'),
        h('button.btn', { type: 'button', title: 'Borrar', 'aria-label': 'Borrar', onclick: () => timers.remove(t.id) }, '✕'));
    }) : [h('p.muted', {}, 'No hay temporizadores. Empieza uno arriba.')]));
  };
  draw();
  const off = db.subscribe(draw);
  const iv = setInterval(draw, 1000);
  return { el, stop: () => { clearInterval(iv); off(); } };
}
