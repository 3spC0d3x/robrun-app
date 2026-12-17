// CAPA DE DATOS de casas y temporizadores.
// Hoy todo se guarda en local (localStorage). Mañana, el "almacén del clan" tendrá la misma forma
// (mismas funciones), así Mesas, Cargo y los avisos no tendrán que cambiar.
//
// casa:  { id, owner, name, upgrades: { [mesa]: [iconos de mejora] }, base: { [mesa]: minutos }, extra: { [mesa]: % } }
// timer: { id, houseId, workbench, item, label, start, duration, createdBy, notified }
//   workbench = 'mesa:<clave>' o 'cargo'; kind ('mesa' | 'cargo') se deduce de ahí.
import { store } from './core.js';

const K_HOUSES = 'casas', K_TIMERS = 'timers', K_ME = 'casas.yo', K_SEL = 'casas.sel';
export const MINE = 'mine';
const subs = new Set();
const emit = () => subs.forEach((f) => { try { f(); } catch (e) { console.error(e); } });

// ---- Migración desde v0.3 (mesas/cargo guardaban las mejoras sueltas y los timers con startedAt/endsAt) ----
function migrate() {
  if (store.get(K_HOUSES, null)) return;
  const m = store.get('mesas', {}), c = store.get('cargo', {});
  const mine = { id: MINE, owner: store.get(K_ME, 'Yo'), name: 'Mi casa', upgrades: { ...(m.ups ?? {}) }, base: { ...(m.base ?? {}) }, extra: {} };
  if (c.ups?.length) mine.upgrades.cargo = [...c.ups];
  if (c.extra) mine.extra.cargo = c.extra;
  store.set(K_HOUSES, [mine]);
  const old = store.get(K_TIMERS, []);
  store.set(K_TIMERS, old.map((t) => (t.start != null ? t : {
    id: t.id ?? crypto.randomUUID(), houseId: MINE, workbench: t.kind === 'cargo' ? 'cargo' : 'mesa:?', item: t.label, label: t.label,
    start: t.startedAt ?? Date.now(), duration: Math.max(0, (t.endsAt ?? Date.now()) - (t.startedAt ?? Date.now())), createdBy: mine.owner, notified: !!t.notified,
  })));
}
migrate();

// ---- Almacén local (la versión "clan" implementará lo mismo) ----
export const local = {
  me: () => store.get(K_ME, 'Yo'),
  setMe(name) { store.set(K_ME, String(name).slice(0, 32) || 'Yo'); emit(); },
  houses: () => store.get(K_HOUSES, []),
  house: (id) => store.get(K_HOUSES, []).find((x) => x.id === id) ?? store.get(K_HOUSES, [])[0],
  saveHouse(hs) { const l = store.get(K_HOUSES, []); const i = l.findIndex((x) => x.id === hs.id); if (i >= 0) l[i] = hs; else l.push(hs); store.set(K_HOUSES, l); emit(); },
  addHouse(name, owner) { const hs = { id: crypto.randomUUID(), owner: owner || name, name, upgrades: {}, base: {}, extra: {} }; this.saveHouse(hs); return hs; },
  removeHouse(id) { if (id === MINE) return; store.set(K_HOUSES, store.get(K_HOUSES, []).filter((x) => x.id !== id)); store.set(K_TIMERS, store.get(K_TIMERS, []).filter((t) => t.houseId !== id)); emit(); },
  timers: () => store.get(K_TIMERS, []),
  addTimer(t) { const full = { id: crypto.randomUUID(), start: Date.now(), createdBy: this.me(), notified: false, houseId: MINE, ...t }; store.set(K_TIMERS, [...store.get(K_TIMERS, []), full]); emit(); return full; },
  updateTimer(id, patch) { store.set(K_TIMERS, store.get(K_TIMERS, []).map((t) => (t.id === id ? { ...t, ...patch } : t))); emit(); },
  removeTimer(id) { store.set(K_TIMERS, store.get(K_TIMERS, []).filter((t) => t.id !== id)); emit(); },
  subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
};

// ---- Almacén combinado: local + clan (si estás en uno) ----
// El clan (clan-db.js) se engancha con setRemote(). Sus casas llevan id "clan:<uid>" y sus timers "clan:<id>".
// Tu propia casa del clan se muestra como "Mi casa" (id "mine") y se sincroniza sola.
let remote = null;
const isRemote = (id) => String(id).startsWith('clan:');
export function setRemote(r) { remote = r; emit(); r?.subscribe?.(emit); }
export const inClan = () => !!remote?.ready?.();
const toRemoteHouse = (id) => (id === MINE ? remote.myHouseId() : id);
const fromRemoteHouse = (id) => (remote && id === remote.myHouseId() ? MINE : id);
export const db = {
  me: () => (inClan() ? remote.myName() : local.me()),
  setMe: (n) => local.setMe(n),
  houses: () => [...local.houses(), ...(inClan() ? remote.houses().filter((x) => x.id !== remote.myHouseId()) : [])],
  house(id) { if (isRemote(id) && inClan()) return remote.houses().find((x) => x.id === id) ?? local.house(MINE); return local.house(id); },
  saveHouse(hs) {
    if (isRemote(hs.id)) { if (inClan()) remote.saveHouse(hs); return; }
    local.saveHouse(hs);
    if (hs.id === MINE && inClan()) remote.saveHouse({ ...hs, id: remote.myHouseId(), name: 'Casa de ' + remote.myName(), owner: remote.myName() });
  },
  canEdit: (id) => !isRemote(id) || (inClan() && remote.canEdit(id)),
  addHouse: (name, owner) => local.addHouse(name, owner),
  removeHouse: (id) => (isRemote(id) ? null : local.removeHouse(id)),
  timers: () => [...local.timers(), ...(inClan() ? remote.timers().map((t) => ({ ...t, houseId: fromRemoteHouse(t.houseId), shared: true, notified: remote.isNotified(t.id, t.start) })) : [])],
  addTimer(t) {
    if (inClan() && (isRemote(t.houseId) || t.houseId === MINE || t.houseId == null) && t.share !== false) return remote.addTimer({ ...t, houseId: toRemoteHouse(t.houseId ?? MINE) });
    const { share, ...rest } = t; return local.addTimer(rest);
  },
  updateTimer(id, patch) {
    if (isRemote(id) && inClan()) { if ('notified' in patch) remote.setNotified(id, patch.notified); const { notified, ...rest } = patch; if (Object.keys(rest).length) remote.updateTimer(id, rest); return; }
    local.updateTimer(id, patch);
  },
  removeTimer: (id) => (isRemote(id) ? inClan() && remote.removeTimer(id) : local.removeTimer(id)),
  subscribe: (fn) => local.subscribe(fn),
};

// Casa elegida en Mesas/Cargo (se recuerda).
export const selected = { get: () => (db.house(store.get(K_SEL, MINE)) ?? db.house(MINE))?.id ?? MINE, set: (id) => { store.set(K_SEL, id); emit(); } };

// Helpers
export const endsAt = (t) => t.start + t.duration;
export const kindOf = (t) => (String(t.workbench).startsWith('mesa') ? 'mesa' : 'cargo');
export const ups = (house, bench) => house?.upgrades?.[bench] ?? [];
export function setUps(house, bench, list) { db.saveHouse({ ...house, upgrades: { ...house.upgrades, [bench]: list } }); }
export function setBase(house, bench, mins) { db.saveHouse({ ...house, base: { ...house.base, [bench]: mins } }); }
export function setExtra(house, bench, pct) { db.saveHouse({ ...house, extra: { ...house.extra, [bench]: pct } }); }
