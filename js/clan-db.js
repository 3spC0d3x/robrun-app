// CLAN (Firebase): crear/unirse con código, miembros, casas y timers compartidos en tiempo real.
// Usa Firebase (Firestore + inicio de sesión anónimo) con el SDK copiado en vendor/firebase (sin CDN).
// Configuración: firebase-config.json en la carpeta de la app (lo da la consola de Firebase; no es secreto,
// la seguridad la ponen las reglas de firestore.rules).
import { store } from './core.js';
import { local, MINE, setRemote } from './casas.js';

const ALPHA = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // sin 0/O/1/I para que no se confundan
const rnd = (n) => Array.from(crypto.getRandomValues(new Uint32Array(n)), (v) => ALPHA[v % ALPHA.length]).join('');
export const makeCode = (clanId, key) => `RR-${clanId}-${key}`;
export function parseCode(code) {
  const m = String(code).trim().toUpperCase().replace(/\s+/g, '').match(/^RR-([2-9A-HJ-NP-Z]{6})-([2-9A-HJ-NP-Z]{8})$/);
  return m ? { clanId: m[1], key: m[2] } : null;
}

let fb = null;       // módulos de Firebase
let fs = null;       // instancia de Firestore
let auth = null;
let uid = null;
let state = { status: 'off', error: null, clan: null, members: [], houses: [], timers: [] };
let unsubs = [];
const listeners = new Set();
const emit = () => listeners.forEach((f) => { try { f(); } catch (e) { console.error(e); } });
export const onChange = (f) => { listeners.add(f); return () => listeners.delete(f); };
export const getState = () => state;
export const myUid = () => uid;
const mine = () => store.get('clan', null); // { id, code }
const notifiedKey = 'clan.notified';

async function loadConfig() {
  try { const r = await fetch('firebase-config.json', { cache: 'no-store' }); if (!r.ok) return null; const c = await r.json(); return c?.apiKey && c?.projectId ? c : null; } catch { return null; }
}

/** Arranca Firebase si hay configuración. Devuelve el estado ('sin-config' | 'fuera' | 'dentro' | 'error'). */
export async function start() {
  if (state.status !== 'off') return state.status;
  const cfg = await loadConfig();
  if (!cfg) { state = { ...state, status: 'sin-config' }; emit(); return state.status; }
  state = { ...state, status: 'conectando' }; emit();
  try {
    const [appM, authM, fsM] = await Promise.all([import('../vendor/firebase/firebase-app.js'), import('../vendor/firebase/firebase-auth.js'), import('../vendor/firebase/firebase-firestore.js')]);
    fb = { ...appM, ...authM, ...fsM };
    const app = fb.initializeApp(cfg);
    auth = fb.getAuth(app);
    try { fs = fb.initializeFirestore(app, { localCache: fb.persistentLocalCache({ tabManager: fb.persistentMultipleTabManager() }) }); } catch { fs = fb.getFirestore(app); }
    if (cfg.emulator) { fb.connectAuthEmulator(auth, `http://${cfg.emulator.host}:${cfg.emulator.auth}`, { disableWarnings: true }); fb.connectFirestoreEmulator(fs, cfg.emulator.host, cfg.emulator.firestore); }
    const cred = await fb.signInAnonymously(auth);
    uid = cred.user.uid;
    setRemote(remoteApi);
    if (mine()) await listen(mine().id); else { state = { ...state, status: 'fuera' }; emit(); }
  } catch (e) {
    console.error(e);
    state = { ...state, status: 'error', error: e.message }; emit();
  }
  return state.status;
}

function stopListening() { unsubs.forEach((u) => u()); unsubs = []; }

async function listen(clanId) {
  stopListening();
  const base = fb.doc(fs, 'clans', clanId);
  const fail = (e) => {
    console.error(e);
    if (e.code === 'permission-denied') { store.set('clan', null); stopListening(); state = { ...state, status: 'fuera', clan: null, members: [], houses: [], timers: [], error: 'Ya no eres miembro de ese clan.' }; emit(); }
  };
  unsubs.push(fb.onSnapshot(base, (s) => { state = { ...state, status: 'dentro', clan: s.exists() ? { id: clanId, ...s.data() } : null }; emit(); }, fail));
  unsubs.push(fb.onSnapshot(fb.collection(base, 'members'), (s) => {
    state = { ...state, members: s.docs.map((d) => ({ uid: d.id, ...d.data() })) };
    if (!state.members.some((m) => m.uid === uid) && !s.metadata.fromCache && !s.metadata.hasPendingWrites) fail({ code: 'permission-denied' });
    emit();
  }, fail));
  unsubs.push(fb.onSnapshot(fb.collection(base, 'houses'), (s) => { state = { ...state, houses: s.docs.map((d) => ({ uid: d.id, ...d.data() })) }; emit(); }, fail));
  unsubs.push(fb.onSnapshot(fb.collection(base, 'timers'), (s) => { state = { ...state, timers: s.docs.map((d) => ({ id: d.id, ...d.data() })) }; emit(); }, fail));
  state = { ...state, status: 'dentro' }; emit();
}

const houseDoc = (h, name) => ({
  ownerName: String(name).slice(0, 32), name: String(h.name ?? `Casa de ${name}`).slice(0, 40),
  upgrades: h.upgrades ?? {}, base: h.base ?? {}, extra: h.extra ?? {}, updatedAt: Date.now(),
});

/** Crea un clan nuevo. Tú quedas como Jefe. Devuelve el código para compartir. */
export async function createClan(clanName, myName, level = 1) {
  if (!fs) throw new Error('Firebase no está listo');
  for (let tries = 0; tries < 5; tries++) {
    const clanId = rnd(6), key = rnd(8);
    const b = fb.writeBatch(fs);
    const base = fb.doc(fs, 'clans', clanId);
    b.set(base, { name: String(clanName).slice(0, 40), createdBy: uid, createdAt: Date.now() });
    b.set(fb.doc(base, 'private', 'key'), { key });
    b.set(fb.doc(base, 'members', uid), { name: String(myName).slice(0, 32), rank: 'jefe', level: Math.trunc(level) || 0, joinKey: key, joinedAt: Date.now() });
    b.set(fb.doc(base, 'houses', uid), houseDoc({ ...local.house(MINE), name: `Casa de ${myName}` }, myName));
    try { await b.commit(); } catch (e) { if (e.code === 'permission-denied' && tries < 4) continue; throw e; } // id ocupado: otro intento
    const code = makeCode(clanId, key);
    store.set('clan', { id: clanId, code });
    await listen(clanId);
    return code;
  }
  throw new Error('No se pudo crear el clan');
}

/** Se une a un clan con su código. */
export async function joinClan(code, myName, level = 1) {
  const p = parseCode(code);
  if (!p) throw new Error('El código no es válido. Tiene esta forma: RR-XXXXXX-XXXXXXXX');
  const base = fb.doc(fs, 'clans', p.clanId);
  try {
    await fb.setDoc(fb.doc(base, 'members', uid), { name: String(myName).slice(0, 32), rank: 'miembro', level: Math.trunc(level) || 0, joinKey: p.key, joinedAt: Date.now() });
  } catch (e) { if (e.code === 'permission-denied') throw new Error('Código incorrecto o el clan no existe.'); throw e; }
  await fb.setDoc(fb.doc(base, 'houses', uid), houseDoc({ ...local.house(MINE), name: `Casa de ${myName}` }, myName));
  store.set('clan', { id: p.clanId, code: makeCode(p.clanId, p.key) });
  await listen(p.clanId);
}

export async function leaveClan() {
  const m = mine(); if (!m) return;
  const base = fb.doc(fs, 'clans', m.id);
  await fb.deleteDoc(fb.doc(base, 'houses', uid)).catch(() => {});
  await fb.deleteDoc(fb.doc(base, 'members', uid)).catch(() => {});
  stopListening(); store.set('clan', null);
  state = { ...state, status: 'fuera', clan: null, members: [], houses: [], timers: [] }; emit();
}

export const updateMe = (patch) => fb.updateDoc(fb.doc(fs, 'clans', mine().id, 'members', uid), patch);
export const setRank = (memberUid, rank) => fb.updateDoc(fb.doc(fs, 'clans', mine().id, 'members', memberUid), { rank });
export const kick = async (memberUid) => {
  const base = fb.doc(fs, 'clans', mine().id);
  await fb.deleteDoc(fb.doc(base, 'members', memberUid));
  await fb.deleteDoc(fb.doc(base, 'houses', memberUid)).catch(() => {});
};
export const myCode = () => mine()?.code ?? null;
export const myMember = () => state.members.find((m) => m.uid === uid);

// ---- Lo que usa casas.js (mismas funciones que el almacén local) ----
const remoteApi = {
  ready: () => state.status === 'dentro' && !!mine(),
  myHouseId: () => `clan:${uid}`,
  myName: () => myMember()?.name ?? local.me(),
  houses: () => state.houses.map((h) => ({ id: `clan:${h.uid}`, owner: h.ownerName, name: h.name, upgrades: h.upgrades ?? {}, base: h.base ?? {}, extra: h.extra ?? {} })),
  saveHouse(h) {
    const u = h.id.replace(/^clan:/, '');
    fb.setDoc(fb.doc(fs, 'clans', mine().id, 'houses', u), houseDoc(h, h.owner ?? remoteApi.myName())).catch((e) => console.error('casa', e));
  },
  timers: () => state.timers.map((t) => ({ ...t, id: `clan:${t.id}`, houseId: `clan:${t.houseId}`, createdBy: t.createdByName })),
  addTimer(t) {
    const data = { houseId: String(t.houseId).replace(/^clan:/, ''), workbench: String(t.workbench ?? ''), item: String(t.item ?? '').slice(0, 80), label: String(t.label ?? '').slice(0, 120),
      start: Date.now(), duration: Math.max(1, Math.round(t.duration)), createdBy: uid, createdByName: remoteApi.myName() };
    const ref = fb.doc(fb.collection(fs, 'clans', mine().id, 'timers'));
    fb.setDoc(ref, data).catch((e) => console.error('timer', e));
    return { id: `clan:${ref.id}`, ...data };
  },
  updateTimer(id, patch) {
    const p = {}; if ('start' in patch) p.start = patch.start; if ('done' in patch) { p.done = !!patch.done; p.doneBy = uid; }
    if (Object.keys(p).length) fb.updateDoc(fb.doc(fs, 'clans', mine().id, 'timers', id.replace(/^clan:/, '')), p).catch((e) => console.error('timer', e));
  },
  removeTimer(id) { fb.deleteDoc(fb.doc(fs, 'clans', mine().id, 'timers', id.replace(/^clan:/, ''))).catch((e) => console.error('timer', e)); },
  // "Ya avisado" es de cada PC (cada uno recibe su aviso).
  // La clave incluye el inicio: si alguien reinicia el timer, vuelve a avisar.
  isNotified: (id, start) => store.get(notifiedKey, []).includes(`${id}@${start}`),
  setNotified(id, v) {
    const t = remoteApi.timers().find((x) => x.id === id); if (!t) return;
    const s = new Set(store.get(notifiedKey, [])); const k = `${id}@${t.start}`; if (v) s.add(k); else s.delete(k); store.set(notifiedKey, [...s].slice(-500));
  },
  canEdit(id) { const u = String(id).replace(/^clan:/, ''); const me = myMember(); return u === uid || (me && ['jefe', 'admin'].includes(me.rank)); },
  subscribe: (f) => onChange(f),
};
