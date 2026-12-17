// Pestaña LARRY / DISTRITOS: árbol de envíos de Larry y datos de distritos (realm).
import { data, h, img, money, norm, plain, rarClass } from './core.js';
import { ENVIO_CAT } from './es.js';

export async function render(view) {
  const [sh, realm] = await Promise.all([data('shipments'), data('realm')]);
  const sub = h('div.toolbar');
  const body = h('div');
  const tabs = [['larry', 'Envíos de Larry'], ['distritos', 'Distritos'], ['edificios', 'Edificios y bonus'], ['conquista', 'Conquista']];
  let cur = 'larry';
  const go = (k) => { cur = k; for (const b of sub.querySelectorAll('button')) b.classList.toggle('on', b.dataset.k === k); body.replaceChildren(...{ larry, distritos, edificios, conquista }[k]()); };
  sub.append(...tabs.map(([k, t]) => h('button.btn', { type: 'button', 'data-k': k, onclick: () => go(k) }, t)));
  view.append(sub, body);

  // --- Envíos de Larry ---
  function larry() {
    const name = (id) => sh.items[id]?.name ?? id;
    const q = h('input.input', { type: 'search', placeholder: 'Buscar envío…', 'aria-label': 'Buscar envío' });
    const cols = h('div.cols');
    const draw = () => {
      const term = norm(q.value);
      cols.replaceChildren(...sh.categories.map((c) => {
        const nodes = sh.nodes.filter((n) => n.category === c.id && (!term || norm(n.name).includes(term))).sort((a, b) => a.tier - b.tier || a.cost - b.cost);
        if (!nodes.length) return null;
        return h('section.panel.box', {}, h('h3', {}, (ENVIO_CAT[c.id] ?? c.label), h('span.muted', { style: { float: 'right', fontWeight: 400 } }, nodes.length)),
          nodes.map((n) => {
            const it = sh.items[n.item] ?? {};
            const tip = sh.tips?.[n.item];
            return h('div.node.' + rarClass(n.rarity), { title: plain(tip?.description) },
              img(it.icon ?? n.item, n.name, 'thumb'),
              h('div.t', {}, h('b', {}, n.name, n.isNew ? h('span.chip', { style: { marginLeft: '6px', color: 'var(--yellow)' } }, 'nuevo') : null),
                h('small', {}, [n.tier != null ? `Tier ${n.tier}` : 'Sin tier'].join('') + (n.years ? ` · ${n.years} años` : '') + (n.requires.length ? ` · necesita: ${n.requires.map(name).join(', ')}` : ''))),
              h('div', { style: { textAlign: 'right' } }, h('div.money', {}, money(n.cost)), n.buy ? h('small.muted', {}, 'compra ' + money(n.buy)) : null));
          }));
      }).filter(Boolean));
    };
    q.addEventListener('input', draw); draw();
    return [h('p.muted', {}, plain(sh.larry?.text)), h('div.toolbar', {}, q), cols];
  }

  // --- Distritos ---
  function distritos() {
    const tiers = h('table.table', {}, h('thead', {}, h('tr', {}, ['Nivel', 'Asentamientos', 'Parcela', 'Asentamiento', 'Imp. suelo', 'Imp. distrito', 'Blanqueo', 'Apuesta mín.'].map((t, i) => h('th' + (i ? '.num' : ''), {}, t)))),
      h('tbody', {}, realm.tiers.map((t) => h('tr', { title: t.description }, h('td', {}, h('b', {}, `${t.symbol} · ${t.name}`)), h('td.num', {}, t.settlements),
        h('td.num', {}, money(t.plotPrice)), h('td.num', {}, t.canBuySettlement ? money(t.settlementPrice) : '—'), h('td.num', {}, pct(t.landTax)),
        h('td.num', {}, pct(t.districtTax)), h('td.num', {}, pct(t.laundering)), h('td.num', {}, money(t.clanBetMin))))));
    const tierName = Object.fromEntries(realm.tiers.map((t) => [t.tier, `${t.symbol}`]));
    const list = h('div.cols', {}, realm.districts.map((d) => h('section.panel.box', {}, h('h3', {}, `${d.name} `, h('span.muted', {}, `Nivel ${tierName[d.tier] ?? d.tier}`)),
      h('table.kv', {}, h('tr', {}, h('td', {}, 'Parcelas (hexágonos)'), h('td', {}, d.hexes?.length ?? 0)),
        h('tr', {}, h('td', {}, 'Comisión del perista'), h('td', {}, pct(d.fence))),
        h('tr', {}, h('td', {}, 'Edificios'), h('td', {}, realm.buildings.filter((b) => b.district === d.id).map((b) => realm.buildingTypes[b.type]?.name ?? b.type).join(', ') || '—')),
        h('tr', {}, h('td', {}, 'Vecinos'), h('td', {}, (d.neighbours ?? []).map((n) => realm.districts.find((x) => x.id === n)?.name ?? n).join(', ') || '—'))))));
    return [h('div.label', {}, 'Niveles de distrito'), tiers, h('div.label', { style: { margin: '16px 0 8px' } }, `Distritos (${realm.districts.length}) · máximo ${realm.maxOwnedSettlements ?? '—'} asentamientos por clan`), list];
  }

  // --- Edificios ---
  function edificios() {
    return [h('p.muted', {}, realm.text?.building ?? ''), h('div.cols', {}, Object.entries(realm.buildingTypes).map(([k, b]) => h('section.panel.box', {}, h('h3', {}, b.name),
      h('p', { style: { margin: '0 0 6px' } }, b.bonus || '—'),
      h('small.muted', {}, `${realm.buildings.filter((x) => x.type === k).length} en el mapa`), b.live === false ? h('span.chip', { style: { marginLeft: '6px' } }, 'en desarrollo') : null)))];
  }

  // --- Conquista ---
  function conquista() {
    return [h('table.table', {}, h('thead', {}, h('tr', {}, ['Lugar', 'Equipos', 'Apuesta mín.', 'Premio', 'Preparación', 'Combate'].map((t, i) => h('th' + (i > 1 ? '.num' : ''), {}, t)))),
      h('tbody', {}, (realm.conquest ?? []).map((c) => h('tr', { title: c.description }, h('td', {}, h('b', {}, c.name), h('div.muted', { style: { fontSize: '12px' } }, c.description)),
        h('td', {}, c.teams), h('td.num', {}, money(c.betMin)), h('td.num', {}, money(c.cashReward)),
        h('td.num', {}, mins(c.phases?.prepare)), h('td.num', {}, mins(c.phases?.fight))))))];
  }
  go(cur);
}

const pct = (v) => (v == null ? '—' : `${Math.round(v * 1000) / 10} %`);
const mins = (ms) => (ms == null ? '—' : `${Math.round(ms / 60000)} min`);
