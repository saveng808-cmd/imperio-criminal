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
    bag: svg('<path d="M7 6h10v13a1.500 1.500 0 0 1-1.500 1.500h-7A1.500 1.500 0 0 1 7 19z"/><path d="M6 3.500h12V6H6zM10 11h4"/>'),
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

  // La cita más cercana con un cliente, si toca ir saliendo o ya estás allí. En casa, primero la bolsa
  function meeting(state, v) {
    const list = IC.Stash.board(state);
    if (!list.length) return null;
    const { msg: m, a, how } = list[0];
    const strain = (x) => (IC.Catalog.WEED_STRAINS[x.a.strainId] || { name: 'hierba' }).name;
    const undone = list.find((x) => x.how === 'casa');
    if (undone && IC.Stash.atHome(state)) return { text: `Prepara la bolsa de ${first(undone.msg.sender)}: ${undone.a.grams} g de ${strain(undone)} para las ${hm(undone.msg.meetAtV)}`, label: 'Embolsar', action: 'open-bags', id: undone.msg.id };
    const left = (m.meetAtV || 0) - v;
    const learning = (state.tutorialStep || 0) < 3;
    if (left > SOON && !learning) return null;
    const late = left <= 0;
    if (how === 'casa') return { text: late ? `${first(m.sender)} te está esperando y no llevas su bolsa` : `${first(m.sender)} te espera a las ${hm(m.meetAtV)} y su bolsa está por hacer`, label: 'Ir al piso', action: 'go-bag', id: m.id, hot: late };
    if (how === 'espera') return goTo('piso', `La bolsa de ${first(m.sender)} ya está hecha y te espera en el piso. La cita es a las ${hm(m.meetAtV)}`, { label: 'Ir al piso', hot: late });
    if (how === 'nada' && state.street.location !== 'trastero') return goTo('trastero', `No tienes los ${a.grams} g de ${strain(list[0])} de ${first(m.sender)}. Es a las ${hm(m.meetAtV)}`, { label: 'Ir a Proveedores', hot: late });
    if (state.street.location === m.locationId) return { text: left > 0 ? `${first(m.sender)} llega aquí a las ${hm(m.meetAtV)}` : `${first(m.sender)} ha llegado. Haz el pase` };
    return goTo(m.locationId, left > 0 ? `${first(m.sender)} te espera a las ${hm(m.meetAtV)} en ${place(m.locationId)}` : `${first(m.sender)} te está esperando en ${place(m.locationId)}`, { hot: left <= 0 });
  }

  // Quien te ha escrito y aún no tiene respuesta
  function unread(state) {
    const m = state.phone.messages.filter((x) => x.kind === 'client_order' && x.status === 'unread' && !x.promised).sort((a, b) => (a.expiresAtV || 1e12) - (b.expiresAtV || 1e12))[0];
    return m ? { text: `${first(m.sender)} te ha escrito`, label: 'Contestar', action: 'rival-chat', id: m.contactId || m.sender } : null;
  }

  // Con todo suelto no se puede vender nada en la calle. Se dice hasta que haces los primeros chivatos
  function loose(state) {
    if (state.street.packed > 1 || !IC.Stash.atHome(state) || IC.Stash.list(state, 'home').some((l) => l.pack && l.pack <= IC.Stash.POCKET)) return null;
    return { text: 'Toda tu hierba está sin embolsar. Hazte unos chivatos para la calle', label: 'Embolsar', action: 'open-bags' };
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
    if (state.cash < debt) return { text: `Le debes ${IC.State.dots(debt)} € a El Tuerto. Vende lo que te queda y págale` };
    return st.location === 'trastero'
      ? { text: `Págale a El Tuerto los ${IC.State.dots(debt)} € que le debes`, label: 'Pagar', action: 'open-dealer', id: 'tuerto' }
      : goTo('trastero', `Ya puedes pagarle a El Tuerto los ${IC.State.dots(debt)} € que le debes`);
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
      IC.QuestsUI.urgent(state) ||
      (IC.State.getTotalGrams(state) > 0
        ? loose(state)
        : st.location === 'trastero'
        ? { text: 'No te queda hierba. Compra algo para vender' }
        : goTo('trastero', 'No te queda hierba para vender', { label: 'Ir a Proveedores' })) ||
      IC.QuestsUI.line(state) ||
      IC.BarrioUI.line(state) ||
      IC.RoadUI.line(state)
    );
  }

  // --- DESDE LA ERA II ---
  // Alguien de tu gente, o El Pirri, espera que le contestes
  function asked(state) {
    const v = Math.floor(state.worldMinutes || 0);
    const issue = ((state.crew && state.crew.issues) || []).slice().sort((a, b) => a.untilV - b.untilV)[0];
    const msg = issue && state.phone.messages.find((m) => m.issueId === issue.id); // A quien juega contigo no le llegan
    if (msg) return { text: `${first(msg.sender)} espera tu respuesta`, label: 'Contestar', action: 'rival-chat', id: msg.contactId, hot: issue.untilV - v < 120 };
    const talk = state.era === 1 && state.pirri && state.pirri.conv;
    return talk && talk.live && talk.type === 'pide' ? { text: 'El Pirri espera tu respuesta', label: 'Contestar', action: 'rival-chat', id: IC.PirriData.ID } : null;
  }

  // Lo que está parado y se arregla con un toque
  const LACKS = { semillas: 'faltan semillas', lleno: 'la cosecha no cabe en el almacén', remedio: 'falta un remedio para la planta' };
  function stuck(state) {
    const S = IC.Staff;
    const rooms = IC.Rooms.all();
    const go = (id, text, label) => ({ text: `${IC.Rooms.label(state, id)}: ${text}`, label, action: 'open-grow-room', id });
    // Las plantas que llevas tú
    const mine = rooms.filter((id) => state.grow[id] && !S.isKept(state, id));
    const has = (test) => mine.find((id) => test(state.grow[id]));
    const bag = has((b) => b.status === 'ready_bag');
    if (bag) return go(bag, 'lista para embolsar', 'Embolsar');
    const cut = has((b) => b.status === 'ready_harvest');
    if (cut) return go(cut, 'lista para cortar', 'Cortar');
    const sick = has((b) => b.status === 'growing' && b.diseaseId);
    if (sick) return go(sick, 'la planta está enferma', 'Curar');
    const dry = has((b) => b.status === 'growing' && (b.hydration || 0) <= 30);
    if (dry) return go(dry, 'la planta tiene sed', 'Regar');
    // Las que lleva tu gente y no pueden seguir
    const kept = rooms.filter((id) => S.isKept(state, id)).map((id) => ({ id, lack: S.lackIn(state, id) })).find((x) => x.lack && LACKS[x.lack.kind]);
    if (kept) return go(kept.id, LACKS[kept.lack.kind], 'Ver');
    const cash = state.henchmen.reduce((n, h) => n + (h.life && h.life.off && h.life.off.why === 'jail' ? 0 : Math.floor(h.pendingCash || 0)), 0);
    if (state.staff && state.staff.dryV && state.cash >= 100 && S.count(state, 'chaval')) return { text: 'Tu gente no tiene nada que vender', label: 'Comprar', action: 'crew-view', id: 'comprar' };
    const desk = IC.Lab.isOpen(state) ? (state.lab.desks || []).slice(0, IC.Lab.deskCount(state)).findIndex((d) => !d.batch && IC.Lab.chemistOf(state, d) && !IC.Lab.chemistOf(state, d).life.off) : -1;
    if (desk >= 0) return { text: `${first(IC.Lab.chemistOf(state, state.lab.desks[desk]).name)} no tiene nada que hacer en el laboratorio`, label: 'Ir', action: 'goto-lab', id: String(desk) };
    // Con un contable, el dinero llega solo
    if (cash >= 200 && !S.count(state, 'contable')) return { text: `Tu gente te guarda ${money(cash)}`, label: 'Cobrar', action: 'collect-all-worker-cash' };
    if (!rooms.some((id) => state.grow[id])) {
      const free = rooms.find((id) => !IC.Actions.getMissingGrowGear(state, id).length);
      if (free) return go(free, 'vacío. Planta algo', 'Plantar');
    }
    // Un sitio que ya tiene quien lo cuide y solo espera el equipo
    const cost = (id) => IC.Actions.getMissingGrowGear(state, id).reduce((n, m) => n + m.cost, 0);
    const bare = rooms.find((id) => S.isKept(state, id) && !state.grow[id] && cost(id) > 0 && state.cash >= cost(id) + 200);
    return bare ? go(bare, `montarlo cuesta ${money(cost(bare))}`, 'Montar') : null;
  }

  function later(state) {
    const jail = state.street.jailUntilV;
    if (jail > Math.floor(state.worldMinutes || 0)) return { text: `Estás en el calabozo. Sales a las ${hm(jail)}` };
    const now = IC.BarrioUI.urgent(state) || asked(state) || IC.TeamUI.urgent(state) || IC.FoeUI.urgent(state) || IC.LiveUI.urgent(state) || IC.QuestsUI.urgent(state) || IC.DealsUI.urgent(state);
    if (now) return now;
    const goal = IC.Climb.active(state) ? IC.ClimbUI.line(state) : null;
    const work = goal && goal.gift ? goal : stuck(state) || goal;
    if (work) return work;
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
    const html = n.action ? `<button class="${cls}" data-action="${n.action}" ${n.id ? `data-id="${esc(n.id)}"` : ''} ${n.role ? `data-role="${n.role}"` : ''}>${inner}</button>` : `<p class="${cls}">${inner}</p>`;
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
    const todo = IC.Stash.board(state).filter((x) => x.how === 'casa').length;
    const theirs = todo ? null : IC.Coop.mates(state).find((x) => x.how === 'casa');
    const shared = IC.State.sharedClock(); // Con el reloj de todos no pasa el rato
    // En los primeros pasos solo sale lo que ya sirve de algo
    const now = (useful, html) => ((state.tutorialStep || 0) >= 3 || useful ? html : '');
    return (
      now(IC.State.getTotalGrams(state) > 0, spot(71, 75, 'open-bags', 'bag', 'Embolsar', todo ? `${todo === 1 ? '1 bolsa' : `${todo} bolsas`} por hacer` : theirs ? `${esc(theirs.name)} necesita una bolsa` : 'chivatos de 1 g a 1 kg', 'Preparar los encargos y hacer chivatos')) +
      now(state.energy < 75, spot(19, 64, 'rest-piso', 'bed', 'Descansar', `${shared ? '' : '45 min, '}+${gain} de energía`, `${shared ? 'Recuperas' : 'Pasan 45 minutos y recuperas'} ${gain} de energía`)) +
      now(state.energy < 75 || IC.State.getDayPhase(state.worldMinutes).id === 'noche', spot(19, 77, 'sleep-morning', 'moon', 'Dormir', 'hasta las 09:00', 'Hasta las 09:00: toda la energía y 10 % menos de calor')) +
      now(state.cash >= 50 || state.street.mattressCash > 0, spot(45, 72, 'open-stash', 'cash', 'Escondite', `${money(state.street.mattressCash)} a salvo`, 'Esconder dinero o sacarlo'))
    );
  }

  // =========================================================================
  // LO QUE LLEVAS
  // =========================================================================
  function bag(state) {
    const st = state.street;
    const out = state.era === 0 && st.location !== 'piso';
    const chip = (l) => IC.View.util.weedChip(l.strainId, l.qualityId, l.grams);
    const mine = IC.Stash.lots(state, out ? 'out' : 'home');
    const bags = out ? IC.Stash.orders(state).filter((m) => m.bag).map((m) => Object.assign({ who: first(m.sender) }, m.bag)) : [];
    const chips = bags.map(chip).concat(mine.map(chip), out ? [] : IC.State.getContrabandSlots(state).map((x) => IC.View.util.slotChip(state, x.sl)));
    const home = out ? IC.Stash.lots(state, 'home').reduce((n, l) => n + l.grams, 0) : 0;
    if (!chips.length && !home) return ''; // Vacía no dice nada que no diga ya la barra de arriba
    const left = chips.length - 4;
    const all = IC.State.formatWeight(out ? IC.Police.carriedGrams(state) : IC.State.getTotalGrams(state));
    return `
      <button class="card hm-bag" data-action="open-backpack">
        <span class="hm-head"><strong>${state.era > 0 ? 'Almacén' : out ? 'Llevas encima' : 'Tu alijo'}</strong><em>${out && home ? `${chips.length ? all : 'nada'}, y ${IC.State.formatWeight(home)} en casa` : all}</em></span>
        ${chips.length ? `<span class="backpack-strip">${chips.slice(0, 4).join('')}${left > 0 ? `<em class="hm-more">y ${left} más</em>` : ''}</span>` : ''}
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
        .map((n) => `<button class="btn btn-secondary" data-action="${action}" data-id="${n}" ${max < n ? 'disabled' : ''}>${IC.State.dots(n)} €</button>`)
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
