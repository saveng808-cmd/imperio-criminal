// Imperio Criminal — ui/home.js
// Lo que ves al abrir el juego: la línea «Ahora» con lo más urgente y un botón para hacerlo, lo que llevas encima
// y la ventana del escondite. Los estilos están en home.css.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const esc = (s) => IC.View.util.esc(s);
  const glue = (s) => esc(s).replace(/(\d) (g|€|t)(?![\wáéíóú])/g, '$1\u00a0$2'); // «5 g» no se parte en dos líneas
  const money = (n) => `${String(Math.floor(n)).replace(/\B(?=(\d{3})+$)/g, '.')} €`;
  const svg = (d) => `<svg class="hm-ico" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const ICONS = {
    bed: svg('<path d="M3 19v-6.500h18V19M3 16.500h18M5 12.500V8.500A1.500 1.500 0 0 1 6.500 7h11A1.500 1.500 0 0 1 19 8.500v4M8 12.500V10.500h3.500v2"/>'),
    moon: svg('<path d="M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z"/>'),
    cash: svg('<rect x="3" y="7" width="18" height="11" rx="2"/><circle cx="12" cy="12.500" r="2.600"/><path d="M6.500 10.500v4M17.500 10.500v4"/>'),
  };

  // =========================================================================
  // AHORA: qué tienes que hacer
  // =========================================================================
  const first = (name) => IC.State.firstName(name);
  const place = (id) => ((IC.Catalog.STREET_LOCATIONS[id] || {}).name || '').split(' /')[0];
  const hm = (v) => IC.State.formatVirtualHM(v);
  const SOON = 60; // Con menos de una hora, la cita es lo primero

  const goTo = (id, text, more) => Object.assign({ text, label: 'Ir', action: 'travel-loc', id }, more);

  // La cita más cercana con un cliente, si toca ir saliendo o ya estás allí
  function meeting(state, v) {
    const m = state.phone.messages.filter((x) => x.kind === 'client_order' && x.status === 'accepted').sort((a, b) => (a.meetAtV || 0) - (b.meetAtV || 0))[0];
    if (!m) return null;
    const left = (m.meetAtV || 0) - v;
    const learning = (state.tutorialStep || 0) < 3;
    if (left > SOON && !learning) return null;
    if (state.street.location === m.locationId) return { text: left > 0 ? `${first(m.sender)} llega aquí a las ${hm(m.meetAtV)}` : `${first(m.sender)} ha llegado. Haz el pase` };
    return goTo(m.locationId, left > 0 ? `${first(m.sender)} te espera a las ${hm(m.meetAtV)} en ${place(m.locationId)}` : `${first(m.sender)} te está esperando en ${place(m.locationId)}`, { hot: left <= 0 });
  }

  // Quien te ha escrito y aún no tiene respuesta
  function unread(state) {
    const m = state.phone.messages.filter((x) => x.kind === 'client_order' && x.status === 'unread' && !x.promised).sort((a, b) => (a.expiresAtV || 1e12) - (b.expiresAtV || 1e12))[0];
    return m ? { text: `${first(m.sender)} te ha escrito`, label: 'Contestar', action: 'rival-chat', id: m.contactId || m.sender } : null;
  }

  // Los tres primeros pasos
  function lesson(state, v) {
    const st = state.street;
    const step = state.tutorialStep || 0;
    if (step === 0) {
      return st.location === 'trastero'
        ? { text: 'El Tuerto te fía tus primeros 5 g. Habla con él', label: 'Hablar', action: 'open-dealer', id: 'tuerto' }
        : { text: 'El Tuerto te fía tus primeros 5 g. Está en Proveedores', label: 'Abrir el mapa', action: 'open-map' };
    }
    if (step === 1 && IC.Coop.isGuest()) return { text: 'Tu anfitrión está cerrando el primer pase. Échale una mano' };
    const now = meeting(state, v) || unread(state);
    if (now) return now;
    if (step === 1) return { text: 'Ya tienes la hierba. Tu primer cliente está a punto de escribirte' };
    const { debt } = st.employers.tuerto;
    if (state.cash < debt) return { text: `Le debes ${debt} € a El Tuerto. Vende lo que te queda y págale` };
    return st.location === 'trastero'
      ? { text: `Págale a El Tuerto los ${debt} € que le debes`, label: 'Pagar', action: 'open-dealer', id: 'tuerto' }
      : goTo('trastero', `Ya puedes pagarle a El Tuerto los ${debt} € que le debes`);
  }

  function next(state) {
    const v = Math.floor(state.worldMinutes || 0);
    const st = state.street;
    if (st.jailUntilV > v) return { text: `Estás en el calabozo. Sales a las ${hm(st.jailUntilV)}` };
    if (st.travelingTo) return { text: `Vas hacia ${place(st.travelingTo.locationId)}` };
    if ((state.tutorialStep || 0) < 3) return lesson(state, v);
    const boss = IC.RoadUI.urgent(state);
    return (
      IC.BarrioUI.urgent(state) ||
      meeting(state, v) ||
      (boss && boss.soon && boss) ||
      unread(state) ||
      boss ||
      (IC.State.getTotalGrams(state) > 0
        ? null
        : st.location === 'trastero'
        ? { text: 'No te queda hierba. Compra algo para vender' }
        : goTo('trastero', 'No te queda hierba para vender', { label: 'Ir a Proveedores' })) ||
      IC.BarrioUI.line(state) ||
      IC.RoadUI.line(state)
    );
  }

  // Desde la Era II solo dice qué falta para la siguiente
  function later(state) {
    if (IC.Climb.active(state)) return IC.ClimbUI.line(state);
    const n = IC.Road.nextEra(state);
    if (n) return { text: `Para la Era IV: tu local a nivel ${n.local}${state.respect < n.respect ? ` y ${Math.floor(state.respect)} de ${n.respect} de respeto` : ''}` };
    return { text: `Has exportado ${state.exports.totalTonsExported.toFixed(1).replace('.', ',')} t por ${money(state.exports.totalExportRevenue)}` };
  }

  let painted = null;
  function renderNow(state) {
    const box = document.getElementById('era-progress-strip');
    const n = state.era === 0 ? next(state) : later(state);
    const cls = `hm-now ${n.action ? '' : 'later'} ${n.hot ? 'hot' : ''} ${n.gift ? 'gift' : ''}`;
    const inner = `<span>${glue(n.text)}</span>${n.action ? `<b>${esc(n.label)}</b>` : ''}`;
    const html = n.action ? `<button class="${cls}" data-action="${n.action}" ${n.id ? `data-id="${esc(n.id)}"` : ''}>${inner}</button>` : `<p class="${cls}">${inner}</p>`;
    if (html === painted && box.firstElementChild) return;
    painted = html;
    IC.Paint.into(box, html);
  }

  // =========================================================================
  // TU PISO: los botones de la escena
  // =========================================================================
  function spot(x, y, action, icon, name, sub, title) {
    return `
      <button class="bldg-hotspot sk-spot" style="left:${x}%;top:${y}%" data-action="${action}" title="${esc(title)}">
        <div class="bldg-pin-card"><span class="bldg-lvl-shield">${ICONS[icon]}</span><span class="bldg-pin-name">${name} <small>${sub}</small></span></div>
      </button>`;
  }
  function flatSpots(state) {
    const gain = IC.Skills.restGain(state.stats.fuerza);
    return (
      spot(19, 64, 'rest-piso', 'bed', 'Descansar', `45 min, +${gain} de energía`, `Pasan 45 minutos y recuperas ${gain} de energía`) +
      spot(19, 77, 'sleep-morning', 'moon', 'Dormir', 'hasta las 09:00', 'Hasta las 09:00: toda la energía y 10 % menos de calor') +
      spot(45, 72, 'open-stash', 'cash', 'Escondite', `${money(state.street.mattressCash)} a salvo`, 'Esconder dinero o sacarlo')
    );
  }

  // =========================================================================
  // LO QUE LLEVAS
  // =========================================================================
  function bag(state, chips) {
    if (chips.length === 0) return ''; // Vacía no dice nada que no diga ya la barra de arriba
    const st = state.street;
    const left = chips.length - 4;
    const out = st.atHome && st.location !== 'piso' ? `Encima llevas ${IC.State.formatWeight(IC.Police.carriedGrams(state))}, el resto está en casa` : IC.State.formatWeight(IC.State.getTotalGrams(state));
    return `
      <button class="card hm-bag" data-action="open-backpack">
        <span class="hm-head"><strong>${state.era > 0 ? 'Almacén' : 'Tu mochila'}</strong><em>${out}</em></span>
        <span class="backpack-strip">${chips.slice(0, 4).join('')}${left > 0 ? `<em class="hm-more">y ${left} más</em>` : ''}</span>
      </button>`;
  }

  // =========================================================================
  // EL ESCONDITE
  // =========================================================================
  const modal = () => document.getElementById('modal-stash');
  const isOpen = () => !modal().classList.contains('hidden');

  function renderStash(state) {
    const hand = Math.floor(state.cash);
    const home = Math.floor(state.street.mattressCash || 0);
    const row = (label, action, max) => `
      <div class="hm-row"><span>${label}</span>${[50, 100]
        .map((n) => `<button class="btn btn-secondary" data-action="${action}" data-id="${n}" ${max < n ? 'disabled' : ''}>${n} €</button>`)
        .join('')}<button class="btn btn-amber" data-action="${action}" data-id="all" ${max < 1 ? 'disabled' : ''}>Todo</button></div>`;
    IC.Paint.into(document.getElementById('stash-body'), `
      <p>Lo que escondes en Tu Piso no te lo quita ni la policía ni nadie. También cuenta para tu cártel.</p>
      <div class="hm-two"><div><span>Escondido</span><strong>${money(home)}</strong></div><div><span>Llevas encima</span><strong>${money(hand)}</strong></div></div>
      ${row('Esconder', 'stash-mattress', hand)}
      ${row('Sacar', 'withdraw-mattress', home)}`);
  }
  function openStash(state) {
    renderStash(state);
    modal().classList.remove('hidden');
  }
  const closeStash = () => modal().classList.add('hidden');
  function refresh(state) {
    if (!isOpen()) return;
    if (state.era === 0 && state.street.location === 'piso') renderStash(state);
    else closeStash();
  }

  IC.HomeUI = { next, renderNow, flatSpots, bag, openStash, closeStash, refresh };
})(window);
