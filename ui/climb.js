// Imperio Criminal — ui/climb.js
// El camino de la Era II: la tarjeta con las metas, la línea de arriba y la pantalla con la que se despide El Pirri.
// Comparte piezas y estilos con el de la Era I (ui/road.js y road.css). Las reglas están en core/climb.js.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const { svg, bar, money, portrait, CHECK, GIFT } = IC.RoadUI.kit;

  const esc = (s) => IC.View.util.esc(s);

  const ICONS = {
    jardin: svg('<path d="M4 12h9v7H5.500zM13 14.500l5.500-4.500M17 8l3.500 3M7 12c0-3 2-4.500 5-4.500"/><path d="M19 15v.1M20.500 18v.1M17.500 18.500v.1"/>'),
    calle: svg('<path d="M5 8.500h14l-1 11.500H6zM9 8.500V7a3 3 0 0 1 6 0v1.500"/><path d="M9 13.500h6"/>'),
    coche: svg('<path d="M3.500 16.500v-4l2-.8 2-4.200h8l3 4.200 2 .8v4z"/><circle cx="7.500" cy="17" r="1.900"/><circle cx="16.500" cy="17" r="1.900"/><path d="M5.500 11.700h13"/>'),
    labo: svg('<path d="M9.500 4h5M10.500 4v5.500L5.500 18a1.500 1.500 0 0 0 1.300 2.300h10.400a1.500 1.500 0 0 0 1.300-2.300l-5-8.500V4M8 15h8"/>'),
    kilo: svg('<path d="M4.500 8.500 12 5l7.500 3.500v7.500L12 19.500 4.500 16zM4.500 8.500 12 12l7.500-3.500M12 12v7.500"/>'),
    salto: svg('<path d="M4 20V10h5v10M9 20V5h6v15M15 20v-8h5v8M3 20h18M11 8.500h2M11 12h2"/>'),
  };

  let picked = ''; // La meta que has tocado
  let gone = 0; // El cierre de era que ya has leído en esta pantalla

  const units = (g, n) => (g.unit === 'g' ? (g.need >= 1000 ? `${money(n)} g` : `${money(n)} g`) : String(n));
  const progress = (g) => `${units(g, g.now)} de ${units(g, g.need)}`;

  // El botón que te lleva a lo que falta para la meta. short: en la línea de arriba
  const WANTED = {
    jardinero: { text: 'busca a alguien que riegue', card: 'Buscar jardinero' },
    chaval: { text: 'necesitas a alguien que venda', card: 'Buscar chaval' },
    quimico: { text: 'busca a un químico', card: 'Buscar químico' },
  };
  const WAYS = {
    fichar: (t) => ({ text: WANTED[t.role].text, label: 'Buscar', card: WANTED[t.role].card, action: 'crew-view', id: 'contratar', role: t.role }),
    cuidar: (t) => ({ text: `dale una habitación a ${t.name}`, label: 'Elegir', card: 'Elegir habitación', action: 'open-grow-room', id: t.id }),
    crece: (t) => ({ text: t.status === 'growing' ? `la planta va por el ${t.pct} %` : t.status === 'ready_harvest' ? 'toca cortar la planta' : t.status === 'drying' ? 'la cosecha se está secando' : 'la cosecha está casi embolsada', label: 'Ver', card: 'Ver la planta', action: 'open-grow-room', id: t.id }),
    coche: () => ({ text: 'compra el primero de la empresa', label: 'Ver', card: 'Ver los coches', action: 'crew-view', id: 'negocios' }),
    laboratorio: () => ({ text: 'compra el laboratorio', label: 'Ver', card: 'Ver el laboratorio', action: 'goto-lab', id: '' }),
    mesa: () => ({ text: '', label: 'Ir', card: 'Ir al laboratorio', action: 'goto-lab', id: '' }),
    negocios: () => ({ text: '', label: 'Ver', card: 'Ver los negocios', action: 'crew-view', id: 'negocios' }),
  };
  function way(state) {
    const t = IC.Climb.todo(state);
    return t ? WAYS[t.kind](t) : null;
  }

  function leapPanel(state, g) {
    const i = IC.Climb.leapInfo(state);
    const guest = IC.Coop.isGuest();
    const row = (label, have, need) => `<div><span>${label}</span><strong>${have} de ${need}</strong>${bar(Math.min(1, have / Math.max(1, need)))}</div>`;
    return `
      <div class="rd-goal last">
        <div class="rd-say">
          <h4>${esc(g.title)}</h4>
          <p>Al otro lado están el mapa, las otras bandas y los distritos. El Pirri se irá a sus negocios: hasta entonces, aprovéchalo.</p>
          <div class="rd-two">
            ${row('Nivel de tu local', Math.min(i.local, i.needLocal), i.needLocal)}
            ${row('Respeto', i.respect, i.needRespect)}
            ${i.strict ? row('Metas cumplidas', i.total - i.left, i.total) : ''}
            ${i.foe ? row('Ganarle a El Franquicias', 0, 1) : ''}
          </div>
        </div>
        <button class="btn btn-amber" data-action="leap-era" ${i.ready && !guest ? '' : 'disabled'}>${i.ready && guest ? 'Lo da el anfitrión' : 'Dar el salto'}</button>
      </div>`;
  }

  function panel(state, g) {
    if (g.last) return leapPanel(state, g);
    const face = `<figure>${portrait(g.who, g.name, 92, g.done ? 'happy' : 'neutral')}</figure>`;
    if (g.ready) {
      return `
        <div class="rd-goal ready">
          ${face}
          <div class="rd-say"><h4>${esc(g.title)}</h4><p class="rd-quote">${esc(g.say)}</p><p class="rd-prize">${GIFT}<span>${esc(g.prize)}</span></p></div>
          <button class="btn btn-amber" data-action="goal-claim" data-id="${g.id}">Recoger</button>
        </div>`;
    }
    if (g.paid) return `<div class="rd-goal">${face}<div class="rd-say"><h4>${esc(g.title)}</h4><p>Conseguida. ${esc(g.opens)}.</p></div></div>`;
    const go = g.id === IC.Climb.current(state).id ? way(state) : null;
    return `
      <div class="rd-goal">
        ${face}
        <div class="rd-say">
          <h4>${esc(g.title)}</h4>
          <p>${esc(g.how)}</p>
          <div class="rd-count">${bar(g.share)}<strong>${progress(g)}</strong></div>
          <p class="rd-prize">${GIFT}<span>${esc(g.prize)}. ${esc(g.opens)}</span></p>
        </div>
        ${go ? `<button class="btn btn-secondary" data-action="${go.action}" data-id="${esc(go.id)}" ${go.role ? `data-role="${go.role}"` : ''}>${go.card}</button>` : ''}
      </div>`;
  }

  function card(state) {
    if (!IC.Climb.active(state)) return '';
    const list = IC.Climb.goals(state);
    const next = IC.Climb.leapInfo(state).ready ? list[list.length - 1] : IC.Climb.current(state);
    const g = list.find((x) => x.id === picked) || list.find((x) => x.ready) || next;
    const done = list.filter((x) => x.done).length;
    const reached = list.findIndex((x) => x.id === next.id);
    return `
      <section class="card rd" id="road-card" aria-label="Tu camino">
        <header><h3>Tu camino</h3><span>${done} de ${list.length - 1} metas</span></header>
        <ol class="rd-path" style="--done:${reached / (list.length - 1)}">
          ${list
            .map((x) => {
              const cls = x.ready ? 'ready' : x.done ? 'done' : x.id === next.id ? 'now' : '';
              return `<li class="${cls} ${x.id === g.id ? 'sel' : ''}"><button data-action="road-goal" data-id="${x.id}" aria-label="${esc(x.title)}${x.ready ? ', premio por recoger' : x.done ? ', conseguida' : ''}" aria-pressed="${x.id === g.id}" title="${esc(x.title)}">${x.ready ? GIFT : x.done ? CHECK : ICONS[x.id]}</button></li>`;
            })
            .join('')}
        </ol>
        ${panel(state, g)}
        ${IC.FoeUI.panel(state)}
      </section>`;
  }

  // La línea de arriba: lo que corre prisa, el premio que espera o la meta que toca
  const HERE = { label: 'Ver', action: 'goto-road' };
  function line(state) {
    const i = IC.Climb.leapInfo(state);
    if (i.ready) return Object.assign({ text: 'Ya puedes dar el salto a la ciudad', gift: true }, HERE);
    const prize = IC.Climb.waiting(state)[0];
    if (prize) return { text: `Tienes un premio: ${prize.title}`, label: 'Recoger', action: 'goal-claim', id: prize.id, gift: true };
    const g = IC.Climb.current(state);
    if (!g.last && i.strict) {
      const go = way(state);
      return go ? { text: `${g.title}: ${go.text || progress(g)}`, label: go.label, action: go.action, id: go.id, role: go.role } : Object.assign({ text: `${g.title}: ${progress(g)}` }, HERE);
    }
    if (i.foe && i.local >= i.needLocal && i.respect >= i.needRespect) return Object.assign({ text: 'Para la Era III: ganarle a El Franquicias' }, HERE);
    return Object.assign({ text: `Para la Era III: ${i.local < i.needLocal ? `tu local a nivel ${i.needLocal}` : ''}${i.local < i.needLocal && i.respect < i.needRespect ? ' y ' : ''}${i.respect < i.needRespect ? `${i.respect} de ${i.needRespect} de respeto` : ''}` }, HERE);
  }

  const select = (id) => {
    picked = id;
  };

  // =========================================================================
  // EL CIERRE DE LA ERA II
  // =========================================================================
  let open = false;
  const root = () => document.getElementById('modal-chapter');

  function chapter(state) {
    const e = state.climb.end;
    const c = IC.ClimbData.CHAPTER;
    const stat = (n, label) => `<div><strong>${n}</strong><span>${label}</span></div>`;
    root().innerHTML = `
      <div class="rd-end">
        <div class="rd-end-face">${portrait(IC.PirriData.ID, IC.PirriData.NAME, 170, e.bond === 'mal' ? 'neutral' : 'happy')}</div>
        <h2 id="chapter-title">${esc(c.title)}</h2>
        <p>${esc(c.text[e.bond] || c.text.normal)}</p>
        <div class="rd-end-stats">${stat(e.days, e.days === 1 ? 'día' : 'días')}${stat(IC.State.formatWeight(e.sold), 'vendidos por tu gente')}${stat(e.deals, e.deals === 1 ? 'negocio con El Pirri' : 'negocios con El Pirri')}${stat(e.people, 'en la banda')}${stat(`${money(e.money)} €`, 'en la caja')}</div>
        <p class="rd-end-next">${esc(c.next)}</p>
        <button class="btn btn-amber" id="chapter-go">Salir a la ciudad</button>
      </div>`;
    root().classList.remove('hidden');
    if (IC.FX) IC.FX.playSfx('upgrade');
  }

  function refresh(state, onSeen) {
    const e = state.climb && state.climb.end;
    const guest = IC.Coop.isGuest();
    // Cada uno la cierra cuando la ha leído: el invitado no depende de lo que haga el anfitrión
    const due = !!e && state.era > 1 && gone !== e.v && (guest ? state.worldMinutes - e.v < 720 : !e.seen) && !IC.JobsUI.isOpen() && !IC.PoliceUI.isOpen();
    if (due && !open) {
      open = true;
      IC.Phone.toggle(false);
      IC.DealsUI.close();
      chapter(state);
      document.getElementById('chapter-go').addEventListener('click', () => {
        gone = e.v;
        if (guest) refresh(state, onSeen);
        else onSeen();
      });
    } else if (open && !due) hide();
  }
  function hide() {
    open = false;
    root().classList.add('hidden');
    root().innerHTML = '';
  }

  IC.ClimbUI = { card, line, select, refresh, hide, isOpen: () => open };
})(window);
