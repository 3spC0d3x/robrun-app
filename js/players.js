// Jugadores conectados: intenta leer el dato en vivo de la API pública (/players, vía el servidor local) y, si no se puede,
// usa la copia de data/players.json. Guarda un historial propio (localStorage + el de ACTUALIZAR.cmd).
import { data, store } from './core.js';

const LIVE = null; // web publicada: sin servidor local, se usa la copia // lo pide el servidor local (tools/servir.mjs) a la API pública
let cache = null;

export async function getPlayers() {
  if (cache && Date.now() - cache.at < 60000) return cache;
  let now = null, live = false;
  if (LIVE) try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 4000);
    const r = await fetch(LIVE, { signal: ctl.signal }); clearTimeout(t);
    if (r.ok) { const j = await r.json(); if (typeof j.players === 'number') { now = j.players; live = true; } }
  } catch { /* sin conexión o bloqueado: se usa la copia */ }
  if (now == null) now = (await data('players').catch(() => null))?.players ?? null;
  const fileHist = await data('players-history').catch(() => []);
  let hist = store.get('players.hist', []);
  if (live && (!hist.length || Date.now() - hist[hist.length - 1][0] > 5 * 60000)) { hist.push([Date.now(), now]); hist = hist.slice(-2000); store.set('players.hist', hist); }
  const all = [...(Array.isArray(fileHist) ? fileHist : []), ...hist].sort((a, b) => a[0] - b[0]);
  const peak = all.reduce((m, p) => (p[1] > m[1] ? p : m), [0, 0]);
  cache = { at: Date.now(), now, live, hist: all, peak };
  return cache;
}

export function sparkline(points, w = 240, h = 48, color = '#f2a03d') {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`); svg.setAttribute('width', w); svg.setAttribute('height', h); svg.setAttribute('class', 'rr-spark');
  svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Historial de jugadores');
  if (points.length < 2) return svg;
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const X = (x) => ((x - x0) / (x1 - x0 || 1)) * (w - 4) + 2, Y = (y) => h - 3 - ((y - y0) / (y1 - y0 || 1)) * (h - 6);
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join(' ');
  const area = document.createElementNS(ns, 'path'); area.setAttribute('d', `${d} L${X(x1)} ${h} L${X(x0)} ${h} Z`); area.setAttribute('fill', color); area.setAttribute('opacity', '.18');
  const line = document.createElementNS(ns, 'path'); line.setAttribute('d', d); line.setAttribute('fill', 'none'); line.setAttribute('stroke', color); line.setAttribute('stroke-width', '2');
  svg.append(area, line);
  return svg;
}

// Servidores abiertos ahora (según la última copia de /servers).
export function openServers(srv) {
  const now = Date.now();
  const list = (srv?.servers ?? []).filter((s) => !s.scheduled && (!s.startTs || s.startTs <= now));
  const byRegion = {};
  for (const s of list) byRegion[s.region] = (byRegion[s.region] ?? 0) + 1;
  return { total: list.length, byRegion };
}
