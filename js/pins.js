// Puntos propios del mapa (también los usa la sección Puntos de botín).
import { h, store, toast } from './core.js';

export const ZONE_NAMES = { 'looty-bay': 'Looty Bay', 'sales-center': 'Sales Center', 'lennys-motel': "Lenny's Motel", prison: 'Prisión', settlements: 'Asentamientos' };
export const USER_CATS = {
  poi: ['Punto de interés', '#55f6ff', '📍'], botin: ['Botín', '#3ddc84', '💰'], cajas: ['Cajas', '#c08552', '📦'], caja: ['Caja fuerte', '#f5b301', '🧰'],
  cajero: ['Cajero / registradora', '#90be6d', '🏧'], tienda: ['Tienda', '#4cc9f0', '🏪'], coche: ['Coche', '#ff7a45', '🚗'], llave: ['Llave / acceso', '#f5e642', '🔑'],
  peligro: ['Peligro', '#ff405c', '⚠️'], escondite: ['Escondite', '#c77dff', '🏚️'], otro: ['Otro', '#9aa3b5', '•'],
};
export const LOOT_CATS = ['botin', 'cajas', 'caja', 'cajero', 'tienda', 'coche'];

export const loadPins = () => store.get('mapa.pins', []);
export const savePins = (p) => store.set('mapa.pins', p);

export function exportPins(pins = loadPins(), name = 'puntos') {
  const blob = new Blob([JSON.stringify({ app: 'GhostKit', version: 1, pins }, null, 2)], { type: 'application/json' });
  const a = h('a', { href: URL.createObjectURL(blob), download: `ghostkit-${name}-${new Date().toISOString().slice(0, 10)}.json` });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Importa desde un <input type=file>; añade solo los que no estaban. Devuelve cuántos. */
export async function importPins(file) {
  try {
    const j = JSON.parse(await file.text());
    const pins = (Array.isArray(j) ? j : j.pins ?? []).filter((p) => ZONE_NAMES[p.zone] && isFinite(p.lat) && isFinite(p.lng))
      .map((p) => ({ id: String(p.id || crypto.randomUUID()), zone: p.zone, lat: +p.lat, lng: +p.lng, name: String(p.name ?? 'Sin nombre').slice(0, 80), note: String(p.note ?? '').slice(0, 1000), cat: USER_CATS[p.cat] ? p.cat : 'otro' }));
    const cur = loadPins(), ids = new Set(cur.map((p) => p.id));
    const fresh = pins.filter((p) => !ids.has(p.id));
    savePins([...cur, ...fresh]);
    toast(`${fresh.length} puntos importados`);
    return fresh.length;
  } catch { toast('Ese archivo no es una exportación válida'); return 0; }
}

/** Pide al mapa que se centre en algo al abrirse. */
export function focusOnMap(f) { store.set('mapa.focus', f); location.hash = 'mapa'; }
