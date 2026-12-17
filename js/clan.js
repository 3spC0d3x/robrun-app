// PESTAÑA CLAN: crear un clan o unirse con un código, ver miembros (rango y nivel), sus casas y los timers compartidos.
import { h, store, toast } from './core.js';
import * as clan from './clan-db.js';
import { db, local } from './casas.js';
import { timerList } from './timers.js';

const RANK = { jefe: '👑 Jefe', admin: '⭐ Admin', miembro: 'Miembro' };

export async function render(view) {
  const root = h('div');
  view.append(h('h2', { style: { margin: '0 0 4px' } }, '🛡️ Clan'),
    h('p.muted', { style: { marginTop: 0 } }, 'Comparte timers y las mejoras de las casas con tu gente: si pones un timer en casa de un colega, le salta también en su app.'), root);
  let tlMesa = null, tlCargo = null;
  const stopTl = () => { tlMesa?.stop(); tlCargo?.stop(); tlMesa = tlCargo = null; };

  function draw() {
    stopTl();
    const st = clan.getState();
    if (st.status === 'off' || st.status === 'conectando') return root.replaceChildren(h('div.empty', {}, 'Conectando con el clan…'));
    if (st.status === 'sin-config') return root.replaceChildren(noConfig());
    if (st.status === 'error') return root.replaceChildren(h('section.panel.box', {}, h('h3', {}, 'No se pudo conectar'), h('p.muted', {}, st.error ?? ''), h('p', {}, 'Revisa tu conexión a internet y firebase-config.json. Tu app sigue funcionando en local.')));
    if (st.status === 'fuera' || !st.clan) return root.replaceChildren(outside(st));
    root.replaceChildren(inside(st));
  }

  function noConfig() {
    return h('section.panel.box', {}, h('h3', {}, 'Clan sin configurar'),
      h('p', {}, 'Falta el archivo firebase-config.json en la carpeta de la app. Pídeselo a quien te pasó la app (es la configuración web del proyecto de Firebase del clan) y esta pestaña se activa sola.'),
      h('p.muted', {}, 'Mientras tanto todo lo demás funciona igual, y puedes añadir casas de colegas a mano en Mesas o Cargo (+ Casa).'));
  }

  function outside(st) {
    const name = h('input.input', { value: local.me() === 'Yo' ? '' : local.me(), placeholder: 'Tu nombre en el juego', maxLength: 32 });
    const level = h('input.input', { type: 'number', min: 0, max: 9999, value: store.get('clan.nivel', 1), style: { width: '90px' } });
    const clanName = h('input.input', { placeholder: 'Nombre del clan', maxLength: 40 });
    const code = h('input.input', { placeholder: 'RR-XXXXXX-XXXXXXXX', maxLength: 20, style: { textTransform: 'uppercase' } });
    const who = () => {
      const n = name.value.trim(); if (!n) { toast('Pon tu nombre en el juego'); name.focus(); return null; }
      local.setMe(n); store.set('clan.nivel', Number(level.value) || 0); return { n, lv: Number(level.value) || 0 };
    };
    const busy = (btn, fn) => async () => { btn.disabled = true; try { await fn(); } catch (e) { toast(e.message); } finally { btn.disabled = false; } };
    const bCreate = h('button.btn.primary', { type: 'button' }, 'Crear clan');
    bCreate.onclick = busy(bCreate, async () => { const w = who(); if (!w) return; if (!clanName.value.trim()) { toast('Pon un nombre al clan'); return; } const c = await clan.createClan(clanName.value.trim(), w.n, w.lv); toast(`Clan creado. Código: ${c}`); });
    const bJoin = h('button.btn.primary', { type: 'button' }, 'Unirme');
    bJoin.onclick = busy(bJoin, async () => { const w = who(); if (!w) return; await clan.joinClan(code.value, w.n, w.lv); toast('¡Dentro del clan!'); });
    return h('div', {},
      st.error ? h('p.note-banner', {}, st.error) : null,
      h('section.panel.box', {}, h('h3', {}, 'Tú'), h('div.toolbar', {}, h('label', {}, h('div.label', {}, 'Nombre en el juego'), name), h('label', {}, h('div.label', {}, 'Nivel'), level))),
      h('div.cols', { style: { marginTop: '12px' } },
        h('section.panel.box', {}, h('h3', {}, 'Crear un clan'), h('p.muted', {}, 'Serás el Jefe. Te dará un código para pasárselo a tu gente.'), h('div.toolbar', {}, clanName, bCreate)),
        h('section.panel.box', {}, h('h3', {}, 'Unirme a un clan'), h('p.muted', {}, 'Pide el código al Jefe del clan.'), h('div.toolbar', {}, code, bJoin))));
  }

  function inside(st) {
    const me = clan.myMember();
    const boss = me && ['jefe', 'admin'].includes(me.rank);
    const code = clan.myCode();
    const codeEl = h('b.mono', {}, '•••• oculto ••••');
    const housesOf = new Map(st.houses.map((x) => [x.uid, x]));
    const nUps = (hs) => Object.values(hs?.upgrades ?? {}).reduce((a, l) => a + (l?.length ?? 0), 0);
    tlMesa = timerList('mesa'); tlCargo = timerList('cargo');
    const editMe = () => {
      const n = prompt('Tu nombre en el juego:', me?.name ?? ''); if (n == null) return;
      const lv = Number(prompt('Tu nivel:', me?.level ?? 1));
      clan.updateMe({ name: n.trim().slice(0, 32) || me.name, level: Number.isFinite(lv) ? Math.max(0, Math.min(9999, Math.trunc(lv))) : me.level }).catch((e) => toast(e.message));
    };
    return h('div', {},
      h('section.panel.box', {},
        h('div', { style: { display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' } },
          h('div', { style: { flex: 1 } }, h('div.label', {}, 'Clan'), h('h2', { style: { margin: '2px 0' } }, st.clan.name), h('small.muted', {}, `${st.members.length} miembro(s) · tú eres ${RANK[me?.rank] ?? '—'}`)),
          h('div', {}, h('div.label', {}, 'Código para unirse'), h('div.toolbar', { style: { margin: 0 } }, codeEl,
            h('button.btn', { type: 'button', onclick: () => { codeEl.textContent = codeEl.textContent.startsWith('•') ? code : '•••• oculto ••••'; } }, '👁'),
            h('button.btn', { type: 'button', onclick: () => navigator.clipboard?.writeText(code).then(() => toast('Código copiado'), () => prompt('Copia el código:', code)) }, 'Copiar'))),
          h('button.btn', { type: 'button', onclick: editMe }, 'Editar mi ficha'),
          h('button.btn', { type: 'button', onclick: () => { if (confirm(me?.rank === 'jefe' && st.members.length > 1 ? 'Eres el Jefe. Si sales, nombra antes a otro Jefe. ¿Salir igualmente?' : '¿Salir del clan?')) clan.leaveClan().catch((e) => toast(e.message)); } }, 'Salir del clan')),
        h('p.muted', { style: { margin: '8px 0 0', fontSize: '12px' } }, 'Pasa el código solo a gente de confianza: con él cualquiera puede entrar.')),
      h('section.panel.box', { style: { marginTop: '12px' } }, h('h3', {}, 'Miembros'),
        h('table.gp-table', {}, h('thead', {}, h('tr', {}, ['Nombre', 'Rango', 'Nivel', 'Casa', ''].map((t) => h('th', {}, t)))),
          h('tbody', {}, st.members.sort((a, b) => ['jefe', 'admin', 'miembro'].indexOf(a.rank) - ['jefe', 'admin', 'miembro'].indexOf(b.rank) || a.name.localeCompare(b.name)).map((m) => {
            const isMe = m.uid === clan.myUid();
            const canKick = !isMe && (me?.rank === 'jefe' || (boss && m.rank === 'miembro'));
            return h('tr', {},
              h('td', {}, h('b', {}, m.name), isMe ? h('span.chip', { style: { marginLeft: '6px' } }, 'tú') : null),
              h('td', {}, me?.rank === 'jefe' && !isMe
                ? h('select.select', { 'aria-label': `Rango de ${m.name}`, onchange: (e) => clan.setRank(m.uid, e.target.value).catch((er) => toast(er.message)) }, ['miembro', 'admin', 'jefe'].map((r) => h('option', { value: r, selected: m.rank === r }, RANK[r])))
                : RANK[m.rank] ?? m.rank),
              h('td', {}, m.level ?? '—'),
              h('td', {}, housesOf.has(m.uid) ? `${nUps(housesOf.get(m.uid))} mejoras` : '—'),
              h('td', {}, canKick ? h('button.btn', { type: 'button', onclick: () => { if (confirm(`¿Expulsar a ${m.name}?`)) clan.kick(m.uid).catch((e) => toast(e.message)); } }, 'Expulsar') : null));
          })))),
      h('section.panel.box', { style: { marginTop: '12px' } }, h('h3', {}, 'Cómo se usa'),
        h('ol.jt-rules', {},
          h('li', {}, 'Tus mejoras de Mesas y Cargo ("Mi casa") se comparten solas con el clan.'),
          h('li', {}, 'En Mesas o Cargo, elige arriba la casa de un colega: el tiempo se calcula con SUS mejoras.'),
          h('li', {}, 'Pulsa ▶ y el timer les sale a todos, con quién lo puso. Al acabar, suena en todas las apps abiertas.'),
          h('li', {}, boss ? 'Como Jefe/Admin puedes cambiar las mejoras de cualquier casa.' : 'Solo puedes cambiar las mejoras de tu casa (Jefe y Admin pueden cambiar todas).'))),
      h('div.cols', { style: { marginTop: '12px' } }, wrap('Mesas', tlMesa.el), wrap('Cargo', tlCargo.el)));
  }
  const wrap = (t, el) => h('div', {}, h('div.label', { style: { margin: '0 0 6px' } }, t), el);

  const off = clan.onChange(draw);
  const offDb = db.subscribe(() => {});
  clan.start();
  draw();
  return () => { off(); offDb(); stopTl(); };
}
