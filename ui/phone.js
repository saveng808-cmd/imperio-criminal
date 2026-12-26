// Imperio Criminal — ui/phone.js
// Tu móvil: inicio, mensajes (con el hilo y la oferta que escribes), encargos, contactos con su ficha, mapa, proveedores, precios y expediente.
// Todo lo que pinta sale del estado; aquí solo se recuerda qué hay abierto y la oferta que estás preparando.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const { esc, formatRichChatText, formatClock } = IC.View.util;

  let openThread = null; // Conversación abierta
  let openPerson = null; // Ficha abierta (se puede llegar desde la agenda o desde un chat)
  let hold = null; // { key, shown }: has escrito y la respuesta aún no se enseña ("escribiendo...")
  let lastHtml = '';
  let lastView = '';
  const drafts = {}; // Oferta que preparas en cada conversación, por id de mensaje

  // --- ICONOS ---
  const PATHS = {
    chat: '<path d="M4 5h16v11H10l-4 4v-4H4z"/>',
    people: '<circle cx="9" cy="8" r="3.4"/><path d="M2.8 19.5c.4-3.6 2.8-5.5 6.2-5.5s5.8 1.9 6.2 5.5M15.6 5a3.2 3.2 0 0 1 0 6.1M17.8 14.4c2 .8 3.2 2.5 3.5 5.1"/>',
    map: '<path d="M3.5 6.5 9 4l6 2.5L20.500 4v13.500L15 20l-6-2.500L3.500 20zM9 4v13.500M15 6.500V20"/>',
    box: '<path d="M3.500 8 12 3.500 20.500 8v8.500L12 21l-8.500-4.500zM3.500 8 12 12.500 20.500 8M12 12.500V21"/>',
    tag: '<path d="M4 4h8l8.500 8.500-8 8L4 12z"/><circle cx="8.300" cy="8.300" r="1.300"/>',
    book: '<path d="M5 4h12.500a1.500 1.500 0 0 1 1.500 1.500V20H6.500A1.500 1.500 0 0 1 5 18.500zM5 18.500A1.500 1.500 0 0 1 6.500 17H19M9 8h6"/>',
    clip: '<path d="M8.500 5H5.500v15.500h13V5h-3M8.500 3.500h7v3.500h-7zM8.500 13.500l2.500 2.500 4.500-5"/>',
    flag: '<path d="M6 21V4M6 5c4-2.500 7 2 12 0v9c-5 2-8-2.500-12 0"/>',
    home: '<path d="M4 11.500 12 4.500l8 7M6 10v9.500h12V10"/>',
    back: '<path d="M14.500 5 8 12l6.500 7"/>',
    send: '<path d="M4 12 20 4.500 15 20l-3.500-6.500z"/>',
    clock: '<circle cx="12" cy="12" r="8.300"/><path d="M12 7.500V12l3 2"/>',
    leaf: '<path d="M12 21v-7M12 14c-4-1-6-4-6.500-8C9 6.500 11 9 12 14zM12 14c4-1 6-4 6.500-8C15 6.500 13 9 12 14z"/>',
    coin: '<circle cx="12" cy="12" r="8.300"/><path d="M14.800 9.300a3.600 3.600 0 1 0 0 5.400M7.800 11h4.500M7.800 13h4.500"/>',
    calendar: '<path d="M4.500 6h15v14h-15zM4.500 10.500h15M8.500 3.500V7M15.500 3.500V7"/>',
    pin: '<path d="M12 21c4.500-4.800 6.500-8.200 6.500-11a6.500 6.500 0 0 0-13 0c0 2.800 2 6.200 6.500 11z"/><circle cx="12" cy="10" r="2.300"/>',
    camera: '<path d="M3.500 8h4L9 5.500h6L16.500 8h4v11h-17z"/><circle cx="12" cy="13" r="3.500"/>',
    grid: '<path d="M4 4h6.500v6.500H4zM13.500 4H20v6.500h-6.500zM4 13.500h6.500V20H4zM13.500 13.500H20V20h-6.500z"/>',
    lock: '<path d="M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3"/>',
    eye: '<path d="M3 12c2.500-4 5.500-6 9-6s6.500 2 9 6c-2.500 4-5.500 6-9 6s-6.500-2-9-6z"/><circle cx="12" cy="12" r="2.600"/>',
    scale: '<path d="M4 8.500h16M12 8.500v3M5 20l1.500-8.500h11L19 20zM9.500 16h5M7 8.500 6 5h12l-1 3.500"/>',
    // Las macetas colgadas en la pared de un patio
    patio: '<path d="M3 4.500h18M4.500 8.500h5l-.800 4.500H5.300zM14.500 8.500h5l-.800 4.500h-3.400zM9.500 16h5l-.800 4.500h-3.400z"/><path d="M7 8.500c0-1.500-.600-2.300-1.600-2.600M7 8.500c0-1.500.600-2.300 1.600-2.600M17 8.500c0-1.500-.600-2.300-1.600-2.600M17 8.500c0-1.500.600-2.300 1.600-2.600M12 16c0-1.700-.700-2.600-1.800-3M12 16c0-1.700.700-2.600 1.800-3"/>',
    heart: '<path d="M12 20C6 15.500 3.500 12.500 3.500 9A4.300 4.300 0 0 1 12 7.500 4.300 4.300 0 0 1 20.500 9c0 3.500-2.500 6.500-8.500 11z"/>',
  };
  const ico = (name) => `<svg class="ph-ico" viewBox="0 0 24 24" aria-hidden="true">${PATHS[name]}</svg>`;

  // --- PIEZAS COMUNES ---
  const avatar = (seed, name, size, tone) =>
    `<span class="ph-av ${tone ? `tone-${tone}` : ''}">${IC.Portraits.renderPortrait(seed, { size, name })}</span>`;

  const vNow = (state) => Math.floor(state.worldMinutes || 570);
  const isNote = (m) => m.kind === 'boss_note' || m.kind === 'crew_note' || m.kind === 'war_note' || ((m.kind === 'deal' || m.kind === 'pirri_ask' || m.kind === 'quest') && !m.wait);
  const isOpen = (m) => m.status === 'unread' || m.status === 'accepted';
  // Has abierto el chat para ofrecerle algo y aún no le has mandado nada
  const isDraft = (m) => m.isOutgoing && m.status === 'unread' && !m.rounds;
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const firstName = (name) => IC.State.firstName(name);
  const strainName = (id) => (IC.Catalog.WEED_STRAINS[id] || { name: 'hierba' }).name;
  const placeName = (id) => ((IC.Catalog.STREET_LOCATIONS[id] || {}).name || '').split(' /')[0];

  function threadKey(m) {
    if (!m) return '';
    if (m.contactId) return String(m.contactId).toLowerCase();
    const s = String(m.sender || '').trim().toLowerCase();
    if (s.includes('tuerto')) return 'tuerto';
    if (s.includes('sonia') || s.includes('puerto')) return 'puerto';
    if (s.includes('rafa') || s.includes('perro')) return 'perros';
    return s;
  }

  function whenLabel(v, vCurr) {
    const day = IC.State.getVirtualDay(v);
    const today = IC.State.getVirtualDay(vCurr);
    if (day === today) return IC.State.formatVirtualHM(v);
    return day === today - 1 ? 'Ayer' : `Día ${day}`;
  }

  function trustTone(t) {
    if (t >= 70) return { color: '#e9b949', label: 'Se fía de ti a ciegas' };
    if (t >= 48) return { color: '#7fc79a', label: 'Se fía de ti' };
    if (t >= 30) return { color: '#8fb3c9', label: 'Te conoce de vista' };
    return { color: '#d9776a', label: 'No se fía' };
  }

  // Quién está al otro lado: cliente, submundo o proveedor
  function whoIs(state, key, msg) {
    const phone = state.phone;
    const client = (phone.contacts || []).find((c) => c.id === key);
    if (client) {
      const d = IC.People.describe(state, client);
      const dead = client.blockedByPlayer ? 'Bloqueado' : client.ghosted ? 'Ya no quiere saber de ti' : '';
      return { kind: 'client', name: client.name, trust: Math.round(client.trust || 0), client, life: d, sub: dead || (d.now ? d.now.text : client.relation), tone: dead ? 'off' : d.now ? d.now.tone : '' };
    }
    if (key === IC.PirriData.ID) {
      const p = IC.DealsUI.who(state);
      return { kind: 'pirri', name: IC.PirriData.NAME, trust: p ? p.rel : null, sub: p ? p.sub : IC.PirriData.AWAY, tone: p ? p.tone : 'off' };
    }
    const uw = (phone.underworldContacts || []).find((u) => u.id === key);
    if (uw) return { kind: 'underworld', name: uw.name, trust: Math.round(uw.trust || 40), uw, sub: uw.specialty || 'Submundo', tone: 'off' };
    const mate = IC.Crew.byFace(state, key);
    if (mate && mate.life) {
      const now = IC.Crew.nowOf(state, mate);
      return { kind: 'crew', name: mate.name, trust: null, mate, sub: now.text, tone: now.tone === 'bad' ? 'bad' : now.tone };
    }
    if (key === IC.CrewData.LAWYER.id) return { kind: 'lawyer', name: IC.CrewData.LAWYER.name, trust: null, sub: IC.CrewData.LAWYER.role, tone: 'off' };
    const rival = IC.War.byFace(key);
    if (rival) {
      const truce = IC.War.truceOf(state, rival);
      const mood = IC.War.moodOf(state, rival);
      return { kind: 'rival', name: IC.War.bossOf(rival).name, trust: null, rival, sub: truce ? `Tregua hasta ${IC.War.when(state, truce).replace('hoy a ', '')}` : `${IC.Catalog.FACTIONS[rival].name}. ${mood.label}`, tone: truce || mood.tone === 'good' ? 'ok' : mood.tone === 'mid' ? 'off' : 'bad' };
    }
    const gone = state.crew && state.crew.gone.find((g) => g.face === key);
    if (gone) return { kind: 'gone', name: gone.name, trust: null, sub: 'Ya no está en tu banda', tone: 'off' };
    const dealer = IC.Catalog.STREET_EMPLOYERS[key];
    if (dealer) {
      const rel = (state.street.employers || {})[key] || { trust: 0, debt: 0 };
      const house = dealer.name.split(' (')[0];
      const mood = IC.Road.moodFor(state, key);
      const sub = rel.debt > 0 ? `Le debes ${IC.State.dots(rel.debt)}€` : mood ? mood.label : rel.out ? 'Ya no está en el barrio' : IC.Road.closed(state, key) ? 'Ya no te vende' : rel.meet ? 'Quiere conocerte' : rel.rank === 2 ? IC.Supplier.titleOf(state, dealer) : house === dealer.dealerName ? 'Tu primer proveedor' : house;
      return { kind: 'dealer', name: dealer.dealerName, trust: Math.round(rel.trust || 0), dealer, sub, tone: rel.debt > 0 ? 'hot' : mood ? { bien: 'ok', vigila: 'off', mosca: 'hot' }[mood.id] || 'bad' : '' };
    }
    return { kind: 'new', name: msg ? msg.sender : key, trust: null, sub: msg ? msg.roleTag || 'Número desconocido' : '', tone: '' };
  }

  // --- LA OFERTA QUE PREPARAS ---
  const unitPrice = (d) => IC.Catalog.getStreetPricePerGram(d.strainId, d.qualityId);
  // Lo que vale en la calle: de uno en uno sale más caro
  const fairPrice = (d, qualityId) => Math.max(2, Math.round(d.grams * IC.Catalog.fairUnit(d.strainId, qualityId || d.qualityId, d.grams)));
  const tierOf = (qualityId) => (IC.Catalog.WEED_QUALITIES[qualityId] || { tier: 0 }).tier;
  // Lo bueno se enseña; lo flojo, solo si tú quieres
  const withPhoto = (msg, lot) => tierOf(lot.qualityId) >= 2 && !IC.Chat.hasSeen(msg, lot);
  const toneFor = (qualityId) => (tierOf(qualityId) >= 2 ? 'premium' : 'normal');

  function getOrInitDraft(state, msg) {
    const inv = state.street.inventory || [];
    if (inv.length === 0) return null;
    let d = drafts[msg.id];
    const q = msg.ask ? msg.ask.n : 0;
    const co = msg.counterOffer;
    // Te ha contestado algo nuevo: la oferta que preparas parte de ahí, no de la que ya le mandaste
    const turn = q || co ? `${q ? msg.ask.kind + q : 0}/${co ? msg.rounds : 0}` : '';
    if (d && turn && d.turn !== turn) d = null;
    const lot = d && inv.find((l) => l.strainId === d.strainId && l.qualityId === d.qualityId);
    if (lot) {
      if (d.grams > lot.grams) d.grams = Math.max(1, lot.grams);
      return d;
    }
    const asked = msg.requestedStrainId || 'og_kush';
    // De entrada, la que más te compensa con esta persona: la que pide si la llevas y, si no, la que mejor le encaja
    const tried = (msg.offered || []).concat(msg.denied ? asked : []);
    const wanted = inv.filter((l) => l.strainId === asked);
    const fresh = inv.filter((l) => !tried.includes(l.strainId));
    const last = IC.Chat.lastOffer(msg);
    const same = (co || (q && msg.ask.kind === 'price')) && last && inv.find((l) => l.strainId === last.strainId && l.qualityId === last.qualityId);
    const chose = !!msg.picked && wanted.length > 0 && !IC.Chat.saidNo(msg, asked); // Te ha preguntado por esa
    const match = same || IC.Chat.bestLot(state, msg, chose ? wanted : q && fresh.length ? fresh : !msg.isOutgoing && wanted.length ? wanted : inv) || inv[0];
    d = { turn, strainId: match.strainId, qualityId: match.qualityId, grams: Math.max(1, Math.min(match.grams, msg.requestedGrams || 2)), pitchTone: toneFor(match.qualityId), shortMode: 'white_lie', photo: withPhoto(msg, match) };
    if (same) d.grams = Math.min(same.grams, co ? co.grams : last.grams);
    // Si lo único que llevas es lo que te ha rechazado, de entrada se lo dejas mejor
    const no = !same && last && IC.Chat.saidNo(msg, d.strainId) && last.strainId === d.strainId;
    d.price = no
      ? Math.max(1, Math.round((last.price / last.grams) * d.grams * 0.8))
      : !same
      ? fairPrice(d)
      : !co
      ? Math.max(1, Math.round(last.price * 0.85))
      : co.grams === last.grams
      ? Math.floor((co.price + last.price) / 2)
      : co.price;
    drafts[msg.id] = d;
    return d;
  }

  function getDraft(state, msgId) {
    const msg = state.phone.messages.find((m) => m.id === msgId);
    return msg ? getOrInitDraft(state, msg) : null;
  }

  function updateDraft(state, msgId, patch) {
    const d = getDraft(state, msgId);
    if (!d) return;
    const lot = (state.street.inventory || []).find((l) => l.strainId === d.strainId && l.qualityId === d.qualityId);
    if (patch.lot) {
      const [strainId, qualityId] = patch.lot.split('|');
      const next = state.street.inventory.find((l) => l.strainId === strainId && l.qualityId === qualityId);
      const msg = state.phone.messages.find((m) => m.id === msgId);
      if (!next) return;
      Object.assign(d, { strainId, qualityId, grams: Math.max(1, Math.min(msg.requestedGrams || d.grams, next.grams)), pitchTone: toneFor(qualityId), photo: withPhoto(msg, next), pick: false });
      d.price = fairPrice(d);
    }
    if (typeof patch.deltaGrams === 'number') {
      const g = IC.State.clamp(d.grams + patch.deltaGrams, 1, lot ? lot.grams : 1);
      // El precio acompaña: se mantiene lo que pides por gramo
      if (g !== d.grams) d.price = Math.max(1, Math.round((d.price / d.grams) * g));
      d.grams = g;
    }
    if (typeof patch.deltaPrice === 'number') d.price = Math.max(1, d.price + patch.deltaPrice);
    if (patch.tone) {
      const fair = fairPrice(d);
      if (patch.tone === 'top') {
        d.pitchTone = d.pitchTone === 'premium' ? 'normal' : 'premium';
        const q = d.pitchTone === 'premium' ? (tierOf(d.qualityId) >= 2 ? d.qualityId : 'buena') : tierOf(d.qualityId) >= 2 ? 'neutra' : d.qualityId;
        d.price = fairPrice(d, q);
      } else {
        d.price = Math.max(2, patch.tone === 'push' ? Math.max(fair + 1, Math.round(fair * 1.2)) : patch.tone === 'deal' ? Math.round(fair * 0.85) : fair);
      }
    }
    if (patch.shortMode) d.shortMode = patch.shortMode;
    if (patch.full) d.full = true;
    if (patch.pick) d.pick = !d.pick;
    if (patch.photo) d.photo = !d.photo;
    render(state);
  }

  // --- PANTALLAS ---
  function header(title, opts) {
    const o = opts || {};
    return `<header class="ph-head">${o.back || ''}<h2>${title}</h2>${o.right || ''}</header>`;
  }

  function dock(app, counts) {
    const btn = (id, icon, label, n) =>
      `<button class="ph-dock-btn ${app === id ? 'on' : ''}" data-action="phone-tab" data-id="${id}" ${app === id ? 'aria-current="page"' : ''}>${ico(icon)}<span>${label}</span>${n > 0 ? `<b>${n}</b>` : ''}</button>`;
    return `<nav class="ph-dock">${btn('home', 'home', 'Inicio')}${btn('chats', 'chat', 'Mensajes', counts.open)}${btn('contacts', 'people', 'Contactos')}${btn('maps', 'map', 'Mapa', counts.meet)}</nav>`;
  }

  function screenHome(state, counts) {
    const v = vNow(state);
    const phase = IC.State.getDayPhase(v);
    const meets = state.phone.messages
      .filter((m) => m.kind === 'client_order' && m.status === 'accepted')
      .sort((a, b) => (a.meetAtV || 0) - (b.meetAtV || 0));
    const debt = Object.values(state.street.employers || {}).reduce((s, r) => s + (r.debt || 0), 0);
    const low = (state.era > 0 ? [] : state.phone.contacts || [])
      .filter((c) => (c.deals || 0) >= 1 && !c.ghosted && !c.blockedByPlayer)
      .filter((c) => (IC.People.describe(state, c).now || {}).tone === 'hot')
      .filter((c) => !state.phone.messages.some((m) => m.contactId === c.id && m.kind === 'client_order' && isOpen(m)))
      .slice(0, 5);
    const app = (id, icon, label, n, extra) =>
      `<button class="ph-app-btn" data-action="phone-tab" data-id="${id}"><span class="ph-tile t-${id}">${ico(icon)}${n ? `<b>${n}</b>` : ''}${extra || ''}</span>${label}</button>`;
    const patio = state.patio && IC.Patio.ready(state);
    return {
      cls: 'is-home',
      body: `
        <div class="ph-clock"><strong class="js-clock">${IC.State.formatVirtualHM(v)}</strong><span>Día ${IC.State.getVirtualDay(v)}, ${phase.name.toLowerCase()}</span></div>
        ${meets
          .slice(0, 2)
          .map((m) => {
            const mins = Math.max(0, (m.meetAtV || v) - v);
            return `<button class="ph-widget" data-action="open-chat" data-id="${esc(threadKey(m))}">
              ${avatar(m.contactId || m.sender, m.sender, 40)}
              <span class="ph-widget-main"><strong>${esc(m.sender)}</strong><small>${esc(placeName(m.locationId))}</small></span>
              <span class="ph-widget-side ${mins === 0 ? 'now' : ''}"><strong>${IC.State.formatVirtualHM(m.meetAtV || v)}</strong><small>${mins === 0 ? 'te espera ya' : `en ${mins} min`}</small></span>
            </button>`;
          })
          .join('')}
        ${IC.DealsUI.widgets(state)}
        ${patio ? IC.PatioUI.widget(state) : ''}
        ${
          low.length > 0
            ? `<div class="ph-low"><span>Se les acaba</span><div>${low
                .map((c) => `<button data-action="ph-person" data-id="${esc(c.id)}" title="${esc(c.name)}">${avatar(c.id, c.name, 38)}<small>${esc(firstName(c.name))}</small></button>`)
                .join('')}</div></div>`
            : ''
        }
        <div class="ph-apps ${patio ? 'n9' : ''}">
          ${app('chats', 'chat', 'Mensajes', counts.open)}
          ${patio ? app('patio', 'patio', 'El Patio', 0, IC.PatioUI.badge(state)) : ''}
          ${app('quests', 'flag', 'Misiones', IC.QuestsUI.badge(state))}
          ${app('jobs', 'clip', 'Encargos', state.pendingEvent ? '!' : IC.JobsUI.ready(state))}
          ${app('contacts', 'people', 'Contactos')}
          ${app('maps', 'map', 'Mapa', counts.meet)}
          ${app('dealers', 'box', 'Proveedores', debt > 0 ? '!' : '')}
          ${app('market', 'tag', 'Precios')}
          ${app('log', 'book', 'Expediente')}
        </div>`,
    };
  }

  function screenInbox(state) {
    const v = vNow(state);
    const threads = [];
    const seen = {};
    state.phone.messages.forEach((m) => {
      const key = threadKey(m);
      if (!seen[key]) threads.push((seen[key] = { key, last: m, msgs: [] }));
      seen[key].msgs.push(m);
    });
    const rows = threads
      .map((t) => {
        const m = t.last;
        const log = m.chatLog && m.chatLog.length ? m.chatLog : [{ from: 'client', text: m.text || '', vMin: m.vMin }];
        const line = log.filter((l) => l.from !== 'note').pop() || log[log.length - 1];
        const fresh = t.msgs.some((x) => (x.status === 'unread' && !x.promised && !isDraft(x)) || IC.Chat.options(state, x).length > 0);
        const held = t.msgs.find((x) => x.status === 'unread' && x.promised);
        const meet = t.msgs.find((x) => x.status === 'accepted' && x.kind === 'client_order');
        const state2 = meet
          ? `<em class="meet">Cita ${IC.State.formatVirtualHM(meet.meetAtV || v)}</em>`
          : fresh
          ? '<em class="new"></em>'
          : held
          ? `<em class="meet">Espera hasta las ${IC.State.formatVirtualHM(held.meetAtV || v)}</em>`
          : '';
        return `
          <button class="ph-row ${fresh ? 'fresh' : ''}" data-action="open-chat" data-id="${esc(t.key)}">
            ${avatar(t.key, m.sender, 46)}
            <span class="ph-row-main">
              <span class="ph-row-top"><strong>${esc(m.sender)}</strong><time>${whenLabel(typeof line.vMin === 'number' ? line.vMin : m.vMin || v, v)}</time></span>
              <span class="ph-row-sub"><span>${isDraft(m) ? 'Aún no le has mandado nada' : `${line.from === 'me' ? 'Tú: ' : ''}${esc(IC.Voice.tidy(line.text))}`}</span>${state2}</span>
            </span>
          </button>`;
      })
      .join('');
    const { def } = IC.Actions.getActiveEmployer(state);
    const ask =
      state.era === 0 && (state.tutorialStep || 0) >= 3
        ? `<button class="ph-ghost" data-action="ask-supplier">${ico('box')}Preguntar a ${esc(def.dealerName || def.name.split(' (')[0])} si tiene algo</button>`
        : '';
    const hood = rows ? `<div class="ph-list">${rows}</div>` : '<p class="ph-empty">Aún no te ha escrito nadie. Cuando a alguien se le acabe, sonará.</p>';
    const players = IC.TalkUI.rows(state);
    return {
      head: header('Mensajes'),
      body: players ? `<h3 class="ph-group tk-h">Jugadores</h3><div class="ph-list" data-key="players">${players}</div><h3 class="ph-group tk-h">El barrio</h3>${hood}` : hood,
      foot: ask,
      dock: 'chats',
    };
  }

  // Lo que ha pasado en una conversación, en orden: frases y avisos
  function threadItems(msgs) {
    const items = [];
    msgs
      .slice()
      .reverse()
      .forEach((m) => {
        const offered = m.agreed ? m.agreed.qualityId : m.qualityId || m.lastOfferedQualityId || '';
        const log = m.chatLog && m.chatLog.length ? m.chatLog : m.isOutgoing ? [] : [{ from: 'client', text: m.text || '', vMin: m.vMin }];
        const from = items.length;
        let v = m.vMin;
        log.forEach((line) => {
          if (typeof line.vMin === 'number') v = line.vMin;
          if (line.text.startsWith('🚫')) return;
          if (line.from === 'note') return void items.push({ note: line.text, v });
          items.push({ from: line.from, text: line.text, v, q: line.qualityId || (line.from === 'me' ? offered : ''), pic: line.pic });
          // Los proveedores no siempre dicen lo que piensan: debajo se aclara cómo les ha sentado
          const after = line.from === 'client' && (m.kind === 'boss_ask' || m.kind === 'boss_note') ? IC.RoadData.noteOf(line.text) : null;
          if (after) items.push({ note: after.text, good: after.tone === 'good', bad: after.tone === 'bad', v });
          // Al quedar, hay quien te pasa además la ubicación
          if (m.agreed && line.from === 'client' && !items.slice(from).some((it) => it.place) && line.text.includes(`n ${(IC.Catalog.STREET_LOCATIONS[m.locationId] || {}).name}`) && IC.State.hashString(`${m.id}|sitio`) % 100 < 45) {
            items.push({ from: 'client', text: '', place: m.locationId, v });
          }
        });
        const a = m.agreed;
        const note =
          m.kind === 'client_order'
            ? {
                done: a ? `Entregado: ${a.grams}g de ${strainName(a.strainId)} por ${IC.State.dots(a.price)}€` : 'Entregado',
                expired: a ? 'No llegaste a la cita' : m.isOutgoing ? (log.length ? 'No le contestaste' : '') : 'Se le acabó la paciencia',
                declined: 'No hubo trato',
              }[m.status]
            : { debt_repay: { done: `Te pagó ${IC.State.dots(m.payout || 0)}€` }, client_dispute: { expired: 'No le contestaste a tiempo' }, side_errand: { done: 'Golpe terminado', declined: 'Pasaste del golpe' } }[m.kind]?.[m.status];
        if (note) items.push({ note, good: m.status === 'done', v });
        if (m.status === 'blocked') items.push({ note: 'Lo bloqueaste', v });
        if (m.status === 'unread' && EXTRA[m.kind]) items.push({ card: m, v });
        if (m.kind === 'side_errand' && m.status === 'accepted') items.push({ card: m, v });
        if (m.kind === 'client_order' && (m.status === 'unread' || m.status === 'accepted')) items.slice(from).forEach((it) => (it.live = 1));
      });
    // Una respuesta de ahora va al final aunque su conversación empezara antes que otras (en el mismo minuto, gana la que sigue abierta)
    let last = 0;
    items.forEach((it) => {
      if (typeof it.v !== 'number') it.v = last;
      last = it.v;
    });
    return items.sort((a, b) => a.v - b.v || (a.live || 0) - (b.live || 0));
  }

  // Mensajes que se contestan con botones en vez de con una oferta
  const WHY_UPSET = { before: 'la que probó la otra vez era mejor', photo: 'no era la de la foto', promise: 'le dijiste que era de la buena', price: 'para lo que pagó, era floja' };
  const EXTRA = {
    client_dispute(state, m) {
      const refund = m.refundAmt || 3;
      return `
        <div class="ph-card">
          <p>Tiene razón: ${m.missing ? `le diste ${IC.Stash.nice(m.missing)} g de menos` : WHY_UPSET[m.why] || WHY_UPSET.price}. Espera tu respuesta hasta las ${IC.State.formatVirtualHM(m.expiresAtV || vNow(state) + 600)}.</p>
          <button data-action="resolve-dispute" data-id="${m.id}" data-choice="calm">Darle una excusa<small>Depende de tu Labia y su confianza</small></button>
          <button data-action="resolve-dispute" data-id="${m.id}" data-choice="compensate" ${state.cash >= refund ? '' : 'disabled'}>Devolverle ${IC.State.dots(refund)}€<small>Sube su confianza seguro</small></button>
          <button class="danger" data-action="resolve-dispute" data-id="${m.id}" data-choice="tough">Ponerte serio<small>Puede que no vuelva a escribirte</small></button>
        </div>`;
    },
    debt_repay: (state, m) => `<div class="ph-card"><button class="go" data-action="collect-client-debt" data-id="${m.id}">Cobrar los ${IC.State.dots(m.payout)}€ que te debía</button></div>`,
    broker_flash: (state, m) => `
      <div class="ph-card">
        <p>+${m.bonusPct}% en envíos a ${esc(m.destName)}</p>
        <button class="go" data-action="phone-accept" data-id="${m.id}">Aceptar el encargo</button>
        <button data-action="phone-decline" data-id="${m.id}">Paso</button>
      </div>`,
    side_errand(state, m) {
      if (m.status === 'accepted') return '<div class="ph-card"><p>En ello...</p></div>';
      const item = IC.Catalog.CONTRABAND_CATALOG[m.itemId] || IC.Catalog.CONTRABAND_CATALOG.purple_drank;
      const amount = item.unit === 'u' ? `${m.amount} uds` : IC.State.formatWeight(m.amount);
      const job = IC.Jobs.info(state, m.id);
      return `
        <div class="ph-card">
          <strong>${esc(m.title || 'Golpe peligroso')}</strong>
          <p>Botín: ${amount} de ${esc(item.name)}<br>Se te tiene que dar bien: ${job.stats.map((s) => `${IC.Catalog.STATS_META[s.id].name.split(' /')[0]} (tienes ${s.lvl})`).join(' y ')}. Gasta ${job.energy} de energía</p>
          <button class="danger" data-action="start-op" data-id="${m.id}" ${job.why ? 'disabled' : ''}>${job.why ? esc(job.why) : 'Ir ahora'}</button>
          <button data-action="phone-decline" data-id="${m.id}">Paso</button>
        </div>`;
    },
  };

  const isVoice = (state, it) => it.from === 'client' && !it.pic && !it.place && (state.tutorialStep || 0) >= 3 && (state.phone.contacts || []).some((c) => c.id === openThread) && IC.Media.isVoice(openThread, it.text, it.v);

  function renderItems(state, items, now) {
    const vCurr = vNow(state);
    const name = ((state.phone.contacts || []).find((c) => c.id === openThread) || {}).name || '';
    let lastV = -Infinity;
    return items
      .map((it, i) => {
        let sep = '';
        // v a 0: mensajes de partidas antiguas, que no guardaban la hora
        if (it.v > 0 && (it.v - lastV > 50 || IC.State.getVirtualDay(it.v) !== IC.State.getVirtualDay(lastV))) {
          const day = IC.State.getVirtualDay(it.v);
          sep = `<time class="ph-sep">${day === IC.State.getVirtualDay(vCurr) ? 'Hoy' : `Día ${day}`}, ${IC.State.formatVirtualHM(it.v)}</time>`;
        }
        if (typeof it.v === 'number') lastV = it.v;
        if (it.note) return `${sep}<div class="ph-note ${it.good ? 'good' : it.bad ? 'bad' : ''}">${esc(it.note)}</div>`;
        if (it.card) return sep + EXTRA[it.card.kind](state, it.card, now);
        const next = items[i + 1];
        const tail = !next || next.from !== it.from;
        const side = `${it.from === 'me' ? 'me' : 'them'} ${tail ? 'tail' : ''}`;
        if (it.place) return `${sep}<div class="ph-msg rich ${side}">${IC.Media.place(it.place)}</div>`;
        if (it.pic) return `${sep}<div class="ph-msg rich ${side}">${IC.Media.photo(it.pic, it.from === 'me')}<span class="ph-script">${formatRichChatText(it.text, it.q)}</span></div>`;
        if (isVoice(state, it)) return `${sep}<div class="ph-msg voice ${side}">${IC.Media.voice(openThread, name, it.text, formatRichChatText(it.text, it.q))}</div>`;
        return `${sep}<div class="ph-msg ${it.from === 'me' ? 'me' : 'them'} ${tail ? 'tail' : ''}">${formatRichChatText(it.text, it.q)}</div>`;
      })
      .join('');
  }

  // Cómo ves la cosa antes de enviar
  function readOdds(chance, block, again) {
    if (again) return ['Ya te ha dicho que no', '#d9776a'];
    if (block === 'dinero') return ['No le llega el dinero', '#d9776a'];
    if (block) return ['Hoy no te va a comprar', '#d9776a'];
    if (chance >= 85) return ['Lo coge seguro', '#7fc79a'];
    if (chance >= 65) return ['Pinta bien', '#7fc79a'];
    if (chance >= 40) return ['Se lo va a pensar', '#e9b949'];
    if (chance >= 15) return ['Lo veo difícil', '#e08b5a'];
    return ['Ni de broma', '#d9776a'];
  }

  // Te ha preguntado algo: lo que puedes contestarle
  function replies(state, m) {
    const list = IC.Chat.options(state, m);
    if (!list.length) return '';
    return `<div class="ph-replies ${m.ask.kind === 'stood' ? 'two' : ''}">${list
      .map((o) => `<button class="${o.tone || ''}" data-action="phone-answer" data-id="${m.id}" data-choice="${o.id}">${esc(o.label)}${o.hint ? `<small>${esc(o.hint)}</small>` : ''}</button>`)
      .join('')}</div>`;
  }

  // Tu gente y el abogado: lo que puedes contestar, con lo que cuesta o lo probable que es
  function crewReplies(state, msg) {
    const issue = (state.crew ? state.crew.issues : []).find((i) => i.id === msg.issueId);
    if (!issue) return '';
    const left = issue.untilV - vNow(state);
    const fact = IC.Ties.fact(state, issue);
    return `
      <div class="ph-replies ph-crew">
        ${fact ? `<ul class="lv-facts"><li>${esc(fact)}</li></ul>` : ''}
        ${IC.Crew.options(state, issue)
          .map((o) => {
            const side = o.why ? '' : o.cost ? `<b>-${o.cost.toLocaleString('es-ES', { useGrouping: 'always' })} €</b>` : o.stat || o.luck ? `<b>${Math.round(o.chance * 100)}%</b>` : '';
            const sub = o.why || [o.stat ? `Depende de tu ${IC.Catalog.STATS_META[o.stat].name.split(' /')[0]}` : o.luck ? 'Depende de su oficio' : '', o.hint].filter(Boolean).join('. ');
            return `<button data-action="crew-answer" data-id="${issue.id}" data-choice="${o.id}" ${o.why ? 'disabled' : ''}><span>${esc(o.label)}${sub ? `<small>${esc(sub)}</small>` : ''}</span>${side}</button>`;
          })
          .join('')}
        ${left < 240 ? `<p>Espera tu respuesta hasta las ${IC.State.formatVirtualHM(issue.untilV)}</p>` : ''}
      </div>`;
  }

  function crewBar(state, h) {
    const can = IC.Crew.canTalk(state, h);
    const rule = IC.LiveUI.after(state, openThread);
    return `${rule ? `<div class="ph-replies ph-crew ph-rule">${rule}</div>` : ''}<div class="ph-replies"><button data-action="crew-talk" data-id="${h.id}" ${can ? '' : 'disabled'}>${can ? '¿Qué tal vas?' : h.life.off && h.life.off.why === 'jail' ? 'No tiene el móvil' : 'Ya habéis hablado'}</button><button data-action="crew-file" data-id="${h.id}">Ver su ficha</button></div>`;
  }

  // Un jefe rival: lo que puedes contestarle, y lo que puedes proponerle tú
  function warReplies(state, msg) {
    const issue = (state.war ? state.war.issues : []).find((i) => i.id === msg.issueId);
    if (!issue) return '';
    const left = issue.untilV - vNow(state);
    return `<div class="ph-replies ph-crew">${IC.WarUI.answers(state, issue)}${left < 240 && issue.kind !== 'amenaza' ? `<p>Espera tu respuesta hasta las ${IC.State.formatVirtualHM(issue.untilV)}</p>` : ''}</div>`;
  }
  const rivalBar = (state, f) => (state.era < 2 ? '' : `<div class="ph-replies ph-crew">${IC.WarUI.calls(state, f)}</div>`);

  function composer(state, m) {
    const id = m.id;
    const inv = state.street.inventory || [];
    const block = `<button data-action="phone-block" data-id="${id}">Bloquear</button>`;
    const quick = replies(state, m);
    // Pedirte fiado se contesta sí o no, y a que no fueras a la cita hay que decirle algo
    if (m.ask && ['credit', 'stood'].includes(m.ask.kind) && quick) return `<div class="ph-comp">${quick}</div>`;
    if (m.vetResult === 'trap') {
      return `<div class="ph-comp"><p class="ph-warn">Es una trampa: o es un secreta o te quieren dar el palo.</p><button class="ph-main danger" data-action="phone-block" data-id="${id}">Bloquear a ${esc(m.sender)}</button></div>`;
    }
    const vet =
      m.isReferral && !m.vetResult
        ? `${m.hunch ? '<p class="ph-warn">Algo no te cuadra. Mejor pregunta antes de quedar.</p>' : ''}<button class="ph-vet" data-action="phone-vet" data-id="${id}">No lo conoces. Preguntar a ${esc(firstName(m.referredByName || 'tu contacto'))} si es de fiar</button>`
        : m.vetResult === 'safe'
        ? `<p class="ph-safe">${esc(firstName(m.referredByName || 'Tu contacto'))} responde por esta persona</p>`
        : '';
    const d = getOrInitDraft(state, m);
    if (!d) {
      return `<div class="ph-comp">${vet}<p class="ph-warn">No te queda hierba para ofrecerle.</p>${quick || `<button class="ph-main" data-action="phone-decline" data-id="${id}">${m.promised ? 'Decirle que al final no' : 'Decirle que no tienes'}</button>`}<div class="ph-mini">${block}</div></div>`;
    }

    // Te ha hecho una contraoferta: lo normal es contestarle a eso, y así se lee bien la charla
    const deal = m.counterOffer ? IC.Chat.haggle(state, m) : null;
    if (deal && !d.full) {
      return `
        <div class="ph-comp">
          ${vet}
          <div class="ph-replies">
            <button class="go" data-action="accept-counter" data-id="${id}">Vale, ${IC.State.dots(deal.co.price)}€<small>por ${deal.co.grams}g</small></button>
            ${deal.moves.map((x) => `<button data-action="haggle" data-id="${id}" data-price="${x.price}">${x.label}<small>${x.chance}% de que sí</small></button>`).join('')}
          </div>
          <div class="ph-mini"><button data-action="neg-more" data-id="${id}">Hacerle otra oferta</button><button data-action="phone-decline" data-id="${id}">Dejarlo para otro día</button></div>
        </div>`;
    }

    const det = IC.Actions.computeNegotiationDetails(state, m, d.strainId, d.qualityId, d.grams, d.price, d.pitchTone, d.shortMode, d.photo);
    const [oddsText, oddsColor] = readOdds(det.chance, det.life && det.life.block, det.again);
    const asked = !m.picked && (m.isOutgoing || m.requestedStrainId === 'any') ? null : m.requestedStrainId || 'og_kush';
    const fair = fairPrice(d);
    const step = d.price >= 80 ? 5 : d.price >= 30 ? 2 : 1;
    const mine = IC.Catalog.WEED_QUALITIES[d.qualityId];
    const others = inv.length - 1;
    const lotBar = `
      <div class="ph-lotbar">
        <button class="ph-lot on" style="--q:${mine.color}" data-action="neg-pick" data-id="${id}" ${others ? '' : 'disabled'}>
          ${IC.Plants.renderBudIcon(d.strainId, d.qualityId, 38)}
          <span><strong>${esc(strainName(d.strainId))}</strong><small>${asked === d.strainId ? `${m.denied ? 'Le has dicho que no' : m.picked ? 'La que ha elegido' : 'La que pide'}, ` : ''}${esc(mine.name)}, ${IC.State.formatWeight((inv.find((l) => l.strainId === d.strainId && l.qualityId === d.qualityId) || d).grams)}</small></span>
          ${others ? `<u>${others} más ${ico('back')}</u>` : ''}
        </button>
        ${IC.Chat.canShowMenu(state, m) ? `<button class="ph-all" data-action="show-menu" data-id="${id}" title="Le mandas una foto de todo lo que llevas, sin precios. Elige y te pregunta">${ico('grid')}<small>Que elija</small></button>` : ''}
      </div>`;
    const cam = IC.Chat.hasSeen(m, d)
      ? ''
      : `<button class="ph-snap ${d.photo ? 'on' : ''}" data-action="neg-photo" data-id="${id}" aria-pressed="${!!d.photo}" title="${d.photo ? 'Va con foto. Toca para quitarla' : 'Mandarle una foto'}">${d.photo ? `<img src="${IC.Media.budUrl(d.strainId, d.qualityId, 58)}" alt="" />` : ''}${ico('camera')}</button>`;
    const tone = (key, label, on, title) => `<button class="${on ? 'on' : ''}" data-action="neg-tone" data-id="${id}" data-tone="${key}" aria-pressed="${on}" title="${title}">${label}</button>`;
    const top = d.pitchTone === 'premium';
    const partial = det.isHoldingBack
      ? `<div class="ph-tones two">
           <button class="${det.effectiveShortMode === 'white_lie' ? 'on' : ''}" data-action="neg-short" data-id="${id}" data-mode="white_lie">«No me queda más»</button>
           <button class="${det.effectiveShortMode === 'reserved' ? 'on' : ''}" data-action="neg-short" data-id="${id}" data-mode="reserved">«El resto es para otro»</button>
         </div>`
      : '';
    // Si pinta mal interesa lo que resta, que va al final de la lista
    const why = det.again ? det.reasons.slice(0, 1) : det.limit && det.chance < 40 && !(det.life && det.life.block) ? [det.limit] : det.chance < 40 && !deal && !(det.life && det.life.block) ? det.reasons.slice(-2) : det.reasons.slice(0, 2);
    const co = deal && deal.co;
    const line = IC.Actions.buildOfferLine(m, d.strainId, d.grams, d.price, det, vNow(state));
    return `
      <div class="ph-comp">
        ${vet}
        ${co ? `<button class="ph-main go" data-action="accept-counter" data-id="${id}">Aceptar ${co.grams}g por ${IC.State.dots(co.price)}€</button>` : ''}
        ${lotBar}
        <div class="ph-steps">
          <div class="ph-step"><button data-action="neg-grams" data-id="${id}" data-delta="-1" aria-label="Un gramo menos" ${d.grams <= 1 ? 'disabled' : ''}>−</button><span><strong>${d.grams} g</strong><small>${m.isOutgoing && !m.picked ? 'le ofreces' : `pide ${m.requestedGrams || 2} g`}</small></span><button data-action="neg-grams" data-id="${id}" data-delta="1" aria-label="Un gramo más">+</button></div>
          <div class="ph-step"><button data-action="neg-price" data-id="${id}" data-delta="-${step}" aria-label="Bajar el precio">−</button><span><strong>${IC.State.dots(d.price)} €</strong><small>${IC.State.dots((d.price / d.grams).toFixed(1).replace('.0', '').replace('.', ','))} €/g</small></span><button data-action="neg-price" data-id="${id}" data-delta="${step}" aria-label="Subir el precio">+</button></div>
        </div>
        <div class="ph-tones with-top">
          ${tone('deal', 'Rebaja', d.price < fair, 'Un 15% menos de lo que vale')}
          ${tone('fair', 'Justo', d.price === fair, 'Lo que vale en la calle')}
          ${tone('push', 'Apretar', d.price > fair && !top, 'Un 20% más de lo que vale')}
          ${tone('top', 'Es crema', top, 'Véndela como calidad superior: depende de lo que se fíe de ti')}
        </div>
        ${partial}
        <div class="ph-odds" style="--c:${oddsColor};--p:${det.chance}%"><strong>${oddsText}</strong><span>${det.chance}%</span><i></i><small>${esc(why.join(' · '))}</small></div>
        <div class="ph-send">${cam}<p>${formatRichChatText(line, d.qualityId)}</p><button data-action="send-offer" data-id="${id}" aria-label="Enviar la oferta">${ico('send')}</button></div>
        ${quick || `<div class="ph-mini"><button data-action="phone-decline" data-id="${id}">${m.isOutgoing && !m.rounds ? 'No escribirle' : m.rounds ? 'Dejarlo para otro día' : m.promised ? 'Decirle que al final no' : 'Decirle que no tienes'}</button>${block}</div>`}
      </div>`;
  }

  // Todo lo que llevas, junto por variedad. Lo que opina va por el nombre: la calidad y lo que vale solo lo sabes tú
  const TASTE = { good: '#7fc79a', mid: '#e9b949', low: '#e08b5a', bad: '#d9776a' };
  function pickScreen(state, m) {
    const id = m.id;
    const d = getOrInitDraft(state, m);
    const asked = !m.picked && (m.isOutgoing || m.requestedStrainId === 'any') ? null : m.requestedStrainId;
    const eye = IC.Chat.sharp(state, m);
    const life = IC.People.judge(state, m, 1, 1);
    const pickBtn = (lot, name, right) => {
      const q = IC.Catalog.WEED_QUALITIES[lot.qualityId];
      const on = lot.strainId === d.strainId && lot.qualityId === d.qualityId;
      const what = `<em>${esc(q.name)}</em>, ${IC.State.formatWeight(lot.grams)}${IC.Chat.hasSeen(m, lot) ? ', la ha visto' : ''}`;
      return `
          <button class="ph-pick ${on ? 'on' : ''}" style="--q:${q.color}" data-action="neg-lot" data-id="${id}" data-lot="${lot.strainId}|${lot.qualityId}" aria-pressed="${on}">
            ${IC.Plants.renderBudIcon(lot.strainId, lot.qualityId, 44)}
            <span>${name ? `<strong>${esc(name)}</strong><small>${what}</small>` : what}</span>
            <span class="r"><strong>${IC.State.dots(unitPrice(lot))} €/g</strong>${right}</span>
          </button>`;
    };
    const rows = IC.Chat.byStrain(state, m)
      .map(({ strainId, taste, lots }) => {
        const says = `<small style="color:${TASTE[taste.tone]}">${taste.text}</small>`;
        if (lots.length === 1) return pickBtn(lots[0], strainName(strainId), says);
        // Dos bolsas con el mismo nombre: solo quien entiende mucho puede distinguirlas
        return `
          <section class="ph-strain">
            <h3>${esc(strainName(strainId))}${says}</h3>
            ${lots.map((l) => pickBtn(l, '', '')).join('')}
            <p>${!eye ? 'Se llaman igual: cuál es cuál solo lo sabes tú.' : lots.some((l) => IC.Chat.knowsLot(m, l)) ? 'Se llaman igual, pero entiende mucho y ya ha visto una en foto.' : 'Se llaman igual, pero entiende mucho: en mano verá cuál es.'}</p>
          </section>`;
      })
      .join('');
    const wants = m.picked ? `Te pregunta por ${m.requestedGrams || 2}g de ${esc(strainName(asked))}` : m.isOutgoing ? `Suele gastarse unos ${IC.State.dots(m.clientBudget || 10)}€` : `Pide ${m.requestedGrams || 2}g${asked ? ` de ${esc(strainName(asked))}` : ' de lo que sea'}${m.clientBudget ? ` y lleva unos ${IC.State.dots(m.clientBudget)}€` : ''}`;
    return {
      cls: 'is-pick',
      view: 'pick',
      head: `<header class="ph-head thread"><button class="ph-back" data-action="neg-pick" data-id="${id}" aria-label="Volver al chat">${ico('back')}</button><div class="ph-pick-head"><strong>¿Qué le ofreces a ${esc(firstName(m.sender))}?</strong><small>${wants}</small></div></header>`,
      body: `${life && life.block ? `<p class="ph-warn">${readOdds(0, life.block)[0]}: ${esc(life.reasons[0].toLowerCase())}.</p>` : ''}${IC.Chat.canShowMenu(state, m) ? `<button class="ph-pick all" data-action="show-menu" data-id="${id}"><span class="ico">${ico('camera')}</span><span><strong>Mandarle foto de todo</strong><small>${eye ? 'Sin precios. Entiende mucho: verá lo buena que es cada una' : 'Sin precios. Elige una y te pregunta a cuánto está'}</small></span></button>` : ''}${rows}`,
    };
  }

  function meetBar(state, m) {
    const v = vNow(state);
    const a = m.agreed || { strainId: m.requestedStrainId, grams: m.grams, price: m.payout };
    const mins = Math.max(0, (m.meetAtV || v) - v);
    const here = state.street.location === m.locationId && !state.street.travelingTo;
    const cost = IC.Actions.getTravelEnergyCost(state, m.locationId);
    const loc = IC.Catalog.STREET_LOCATIONS[m.locationId] || {};
    // Primero la bolsa y luego la cita. Desde aquí se puede hacer todo
    const bag = IC.Stash.statusOf(state, m);
    const trip = `+${IC.Actions.getTravelCostMins(state)} min`;
    const main = (action, target, text, small) => `<button class="ph-main" data-action="${action}" data-id="${target}">${text}<small>${small}</small></button>`;
    const go =
      bag && bag.how === 'casa'
        ? IC.Stash.atHome(state)
          ? main('open-bags', m.id, 'Preparar la bolsa', bag.short ? `Te faltan ${bag.short} g` : 'Estás en el piso')
          : main('go-bag', m.id, 'Ir al piso a prepararla', bag.short ? `${trip}. Te faltan ${bag.short} g` : trip)
        : bag && bag.how === 'espera'
        ? main('travel-loc', 'piso', 'Pasar por el piso', `Tu bolsa ya está hecha. ${trip}`)
        : bag && bag.how === 'nada' && state.street.location !== 'trastero'
        ? main('travel-loc', 'trastero', 'Ir a Proveedores', `No te queda ${esc(strainName(a.strainId))}`)
        : here
        ? main('travel-loc', m.locationId, 'Ya estás aquí', 'Guardar el móvil')
        : main('travel-loc', m.locationId, 'Ir para allá', `${trip}${cost > 0 ? `, -${cost} energía` : ''}`);
    const ready = bag && IC.Stash.isReady(bag);
    return `
      <div class="ph-meet">
        ${loc.art ? `<img src="${loc.art}" alt="" />` : ''}
        <div class="ph-meet-info">
          <strong>${IC.State.formatVirtualHM(m.meetAtV || v)}, ${esc(placeName(m.locationId))}</strong>
          <span>${a.grams}g de ${esc(strainName(a.strainId))} por ${IC.State.dots(a.price)}€</span>
          <small>${mins > 0 ? `Faltan ${mins} min` : 'Te está esperando'}${ready ? `, <b>${bag.how === 'bolsa' ? 'bolsa lista' : 'lo llevas en chivatos'}</b>` : ''}</small>
        </div>
        ${go}
      </div>`;
  }

  // Desde la Era II a los clientes les venden los chavales: aquí se elige quién lleva a cada uno
  function sellerBar(state, c) {
    const kids = state.henchmen.filter((h) => h.role === 'chaval');
    const now = IC.Staff.sellerOf(state, c);
    if (!kids.length) return '<div class="ph-comp slim"><p class="ph-warn">Nadie le vende. Te hace falta un chaval del barrio.</p><button class="ph-main" data-action="crew-view" data-id="contratar" data-role="chaval">Buscar a alguien</button></div>';
    return `
      <div class="ph-comp slim"><label class="ph-seller">Quién le vende<select data-action="contact-seller" data-id="${esc(c.id)}">
        ${now ? '' : '<option value="">Nadie</option>'}
        ${kids
          .map((h) => {
            const n = IC.Staff.clientsOf(state, h).length;
            const max = IC.Staff.maxContacts(h);
            return `<option value="${h.id}" ${h === now ? 'selected' : ''} ${h !== now && n >= max ? 'disabled' : ''}>${esc(h.name)} (${n} de ${max})</option>`;
          })
          .join('')}
      </select></label></div>`;
  }

  function writeBar(state, c) {
    if (c.blockedByPlayer) return '<p class="ph-closed">Bloqueaste este contacto.</p>';
    if (c.ghosted) return `<p class="ph-closed">Ya no contesta a ${state.era > 0 ? 'nadie de tu banda' : 'tus mensajes'}.</p>`;
    if (state.era > 0) return sellerBar(state, c);
    const wait = Math.max(0, (c.cooldownUntilV || 0) - vNow(state));
    const empty = IC.State.getTotalGrams(state) <= 0;
    const why = empty ? 'No te queda hierba' : wait > 0 ? `Acabáis de hablar. Dale ${wait >= 60 ? `${Math.ceil(wait / 60)}h` : `${wait} min`}` : '';
    return `<div class="ph-comp slim"><button class="ph-main" data-action="start-outgoing-pitch" data-id="${esc(c.id)}" ${why ? 'disabled' : ''}>${why || `Ofrecerle algo a ${esc(firstName(c.name))}`}</button></div>`;
  }

  // Al pie del chat con un proveedor: ir a verle a él o a quien te acaba de presentar
  function dealerBar(state, def, msgs) {
    if ((state.tutorialStep || 0) < 3 || IC.Road.closed(state, def.id) || state.respect < def.minRespect) return '';
    const sent = msgs.map((m) => IC.Catalog.STREET_EMPLOYERS[m.dealer]).find((d) => d && IC.Supplier.known(state, d.id) && state.street.employers[d.id].meet);
    const who = sent || def;
    const here = state.era > 0 || state.street.location === 'trastero';
    const verb = state.street.employers[who.id].meet ? 'Conocer a' : 'Hablar con';
    return `<div class="ph-replies"><button ${here ? `data-action="open-dealer" data-id="${who.id}"` : 'data-action="travel-loc" data-id="trastero"'}>${here ? `${verb} ${esc(who.dealerName)}` : 'Ir a Proveedores'}</button></div>`;
  }

  function screenThread(state, now) {
    const msgs = state.phone.messages.filter((m) => threadKey(m) === openThread);
    const who = whoIs(state, openThread, msgs[0]);
    // Lo que llega con la conversación delante ya está leído
    if (!document.getElementById('burner-phone').classList.contains('hidden')) {
      msgs.filter((m) => isNote(m) && m.status === 'unread').forEach((m) => {
        IC.Actions.markMessageRead(state, m.id);
        m.status = 'read';
      });
    }
    const order = msgs.find((m) => m.kind === 'client_order' && isOpen(m));
    if (order && order.status === 'unread' && !hold && (drafts[order.id] || {}).pick && (getOrInitDraft(state, order) || {}).pick) return pickScreen(state, order);
    let items = threadItems(msgs);
    let typing = '';
    let doing = 'escribiendo...';
    const waiting = hold && hold.key === openThread;
    if (waiting) {
      // Tu frase ya se ve; la suya se guarda hasta que "termina de escribir"
      const reply = items.findIndex((it, i) => i >= hold.shown && it.from !== 'me');
      if (reply >= 0) {
        doing = items[reply].pic ? 'enviando una foto...' : isVoice(state, items[reply]) ? 'grabando un audio...' : doing;
        items = items.slice(0, reply);
      }
      typing = '<div class="ph-msg them tail ph-typing" aria-label="Escribiendo"><i></i><i></i><i></i></div>';
    }
    const ask = msgs.find((m) => m.kind === 'crew' && m.status === 'unread');
    const live = msgs.find((m) => m.kind === 'live' && m.status === 'unread');
    const threat = msgs.find((m) => m.kind === 'war' && m.status === 'unread');
    const boss = msgs.find((m) => m.kind === 'boss_ask' && m.status === 'unread');
    // Quien te ha pedido algo (core/quests.js): si espera respuesta, solo eso; si no, lo que toca y lo de siempre debajo
    const quest = order && order.status === 'unread' ? null : msgs.find((m) => m.kind === 'quest' && IC.Quests.view(state, m.quest));
    const task = quest ? IC.QuestsUI.foot(state, quest) : '';
    // Los negocios de El Pirri, o de quien te los lleve
    const deal = who.kind === 'pirri' || who.mate ? IC.DealsUI.foot(state, openThread) : '';
    const t = who.trust === null ? null : trustTone(who.trust);
    const head = `
      <header class="ph-head thread">
        <button class="ph-back" data-action="close-chat" aria-label="Volver a mensajes">${ico('back')}</button>
        <button class="ph-who" ${who.client ? `data-action="ph-person" data-id="${esc(openThread)}"` : who.mate ? `data-action="crew-file" data-id="${who.mate.id}"` : who.rival ? `data-action="war-map" data-id="${who.rival}"` : 'disabled'}>
          ${avatar(openThread, who.name, 38)}
          <span><strong>${esc(who.name)}</strong><small class="${waiting ? 'typing' : `tone-${who.tone}`}">${waiting ? doing : esc(who.sub)}</small></span>
        </button>
        ${t ? `<span class="ph-trust" style="--c:${t.color};--p:${who.trust}%" title="${who.kind === 'pirri' ? 'Cómo os lleváis' : t.label}"><b>${who.trust}</b><small>${who.kind === 'pirri' ? 'relación' : 'confianza'}</small></span>` : ''}
      </header>`;
    const foot = waiting
      ? '<p class="ph-closed">Mensaje enviado</p>'
      : ask
      ? crewReplies(state, ask)
      : live && IC.LiveUI.replies(state, live)
      ? IC.LiveUI.replies(state, live)
      : threat
      ? warReplies(state, threat)
      : boss
      ? IC.RoadUI.replies(state, boss)
      : task && (quest.wait || !(who.dealer || who.client))
      ? task
      : who.rival
      ? rivalBar(state, who.rival)
      : deal
      ? deal
      : who.mate
      ? crewBar(state, who.mate)
      : who.kind === 'gone' || (who.dealer && !IC.Supplier.known(state, who.dealer.id))
      ? '<p class="ph-closed">Este número ya no contesta.</p>'
      : who.dealer
      ? `${task}${dealerBar(state, who.dealer, msgs)}`
      : order
      ? order.status === 'unread'
        ? composer(state, order)
        : `${replies(state, order)}${IC.PoliceUI.meetWarn(state, order)}${meetBar(state, order)}`
      : who.client && !msgs.some((m) => m.kind === 'client_dispute' && m.status === 'unread')
      ? `${task}${replies(state, msgs.find((m) => m.status === 'expired' && m.ask && m.ask.kind === 'stood'))}${writeBar(state, who.client)}`
      : '';
    return { cls: 'is-thread', head, body: `<div class="ph-thread">${renderItems(state, items, now)}${typing}</div>`, foot, count: items.length + (typing ? 1 : 0) };
  }

  // Lo que ya te ha pagado por ella, para que no tengas que acordarte tú
  function paysFor(c, strainId) {
    const p = IC.People.paidFor(c, strainId);
    return p ? `. Te la pagó a ${IC.State.dots(String(Math.round(p.unit * 10) / 10).replace('.', ','))} €/g` : '';
  }

  function screenPerson(state) {
    const c = state.phone.contacts.find((x) => x.id === openPerson);
    const info = IC.People.describe(state, c);
    const t = trustTone(c.trust || 0);
    const know = IC.Actions.getContactKnowledge(state, c.id, null);
    const deals = c.deals || 0;
    const facts = info.facts
      .concat([
        { icon: 'eye', text: know.id === 'entendido' ? 'Entiende mucho: ve la calidad a simple vista' : 'A simple vista no distingue la buena de la mala' },
        { icon: 'pin', text: `${state.era > 0 ? 'Suele estar' : 'Queda contigo'} en ${placeName(c.locationId)}` },
        c.liked && IC.Catalog.WEED_STRAINS[c.liked.strainId] ? { icon: 'heart', text: `Le gustó tu ${strainName(c.liked.strainId)}${paysFor(c, c.liked.strainId)}` } : null,
        c.owesMore ? { icon: 'scale', text: 'Le dijiste que en la próxima bolsa le echarías de más' } : c.weight > 0 ? { icon: 'scale', text: 'Sabe que le echas de más: se fía de tus bolsas y regatea menos' } : c.weight < 0 ? { icon: 'scale', text: 'Le diste alguna bolsa corta: ahora se fija más en el peso' } : null,
      ])
      .filter(Boolean);
    const busy = state.phone.messages.some((m) => threadKey(m) === c.id && m.kind === 'client_order' && isOpen(m));
    return {
      cls: 'is-person',
      head: header('', { back: `<button class="ph-back" data-action="ph-person-back" aria-label="Volver">${ico('back')}</button>` }),
      body: `
        <div class="ph-person">
          ${avatar(c.id, c.name, 104)}
          <h3>${esc(c.name)}</h3>
          <p>${esc(c.relation)}</p>
          ${info.now ? `<span class="ph-state tone-${info.now.tone}">${esc(info.now.text)}</span>` : ''}
        </div>
        <div class="ph-meter" style="--c:${t.color};--p:${Math.round(c.trust || 0)}%"><span>${t.label}</span><b>${Math.round(c.trust || 0)}</b><i></i></div>
        <div class="ph-trio">
          <div><strong>${deals}</strong><small>${deals === 1 ? 'pase' : 'pases'}</small></div>
          <div><strong style="color:${know.color}">${esc(know.label.replace(/^[^\wÁÉÍÓÚáéíóú]+/, ''))}</strong><small>de hierba</small></div>
          <div class="${c.owedToYou > 0 ? 'owes' : ''}"><strong>${IC.State.dots(c.owedToYou || 0)}€</strong><small>te debe</small></div>
        </div>
        <ul class="ph-facts">
          ${facts.map((f) => `<li>${ico(f.icon)}<span>${esc(f.text)}</span></li>`).join('')}
          ${info.hidden > 0 ? `<li class="unknown">${ico('lock')}<span>Véndele ${info.hidden === 1 ? 'otra vez' : `${info.hidden} veces más`} para saber cuánto maneja y cuándo cobra</span></li>` : ''}
        </ul>`,
      foot: busy ? `<div class="ph-comp slim"><button class="ph-main" data-action="open-chat" data-id="${esc(c.id)}">Abrir la conversación</button></div>` : writeBar(state, c),
    };
  }

  function screenContacts(state) {
    const v = vNow(state);
    const rank = { hot: 0, ok: 1, off: 2 };
    const list = (state.phone.contacts || [])
      .map((c) => ({ c, now: c.blockedByPlayer ? { text: 'Bloqueado', tone: 'dead' } : c.ghosted ? { text: 'No contesta', tone: 'dead' } : IC.People.describe(state, c).now }))
      .sort((a, b) => (a.now.tone in rank ? rank[a.now.tone] : 3) - (b.now.tone in rank ? rank[b.now.tone] : 3) || (b.c.trust || 0) - (a.c.trust || 0));
    const uw = state.phone.underworldContacts || [];
    const boss = state.era > 0;
    const seller = (c) => {
      const h = IC.Staff.sellerOf(state, c);
      return h ? { text: `Le vende ${firstName(h.name)}`, tone: 'ok' } : { text: 'Nadie le vende', tone: 'hot' };
    };
    if (boss) list.forEach((x) => x.now.tone !== 'dead' && (x.now = seller(x.c)));
    return {
      head: header('Contactos', { right: `<span class="ph-count">${list.length}</span>` }),
      body: `
        ${boss ? `${pirriRow(state)}${crewList(state)}${list.length ? '<h3 class="ph-group">Clientes</h3>' : ''}` : ''}
        <div class="ph-list">
          ${list
            .map(
              ({ c, now }) => `
            <button class="ph-row ${now.tone === 'dead' ? 'dead' : ''}" data-action="ph-person" data-id="${esc(c.id)}">
              ${avatar(c.id, c.name, 46)}
              <span class="ph-row-main">
                <span class="ph-row-top"><strong>${esc(c.name)}</strong><time style="color:${trustTone(c.trust || 0).color}">${Math.round(c.trust || 0)}</time></span>
                <span class="ph-row-sub"><span>${esc(c.relation)}</span><em class="tone-${now.tone}">${esc(c.owedToYou > 0 ? `Te debe ${IC.State.dots(c.owedToYou)}€` : now.text)}</em></span>
              </span>
            </button>`
            )
            .join('')}
        </div>
        ${rivalList(state)}
        <h3 class="ph-group">Submundo</h3>
        ${
          uw.length === 0
            ? '<p class="ph-empty small">Cuando un cliente se fíe de ti a ciegas (70 de confianza) te presentará a gente que paga por trabajos peligrosos.</p>'
            : `<div class="ph-list">${uw
                .map((u) => {
                  const rem = Math.max(0, (u.cooldownUntilV || 0) - v);
                  return `
                  <button class="ph-row" data-action="open-chat" data-id="${esc(u.id)}">
                    ${avatar(u.id, u.name, 46)}
                    <span class="ph-row-main">
                      <span class="ph-row-top"><strong>${esc(u.name)}</strong><time>${u.trust || 40}</time></span>
                      <span class="ph-row-sub"><span>${esc(u.specialty || '')}</span><em class="tone-${rem > 0 ? 'off' : 'hot'}">${rem >= 1440 ? `En ${Math.ceil(rem / 1440)} días` : rem > 0 ? `En ${Math.ceil(rem / 60)}h` : 'Puede llamar'}</em></span>
                    </span>
                  </button>`;
                })
                .join('')}</div>`
        }`,
      dock: 'contacts',
    };
  }

  // El Pirri va el primero: es quien te cuenta cómo va todo
  function pirriRow(state) {
    const last = state.phone.messages.find((m) => m.contactId === IC.PirriData.ID);
    if (!last) return '';
    return `
      <div class="ph-list">
        <button class="ph-row" data-action="open-chat" data-id="${IC.PirriData.ID}">
          ${avatar(IC.PirriData.ID, IC.PirriData.NAME, 46)}
          <span class="ph-row-main">
            <span class="ph-row-top"><strong>${IC.PirriData.NAME}</strong><time>${whenLabel(last.vMin, vNow(state))}</time></span>
            <span class="ph-row-sub"><span>${state.era > 1 ? IC.PirriData.AWAY : IC.PirriData.TAG}</span></span>
          </span>
        </button>
      </div>`;
  }

  // Los jefes de las otras bandas que ya se han presentado
  function rivalList(state) {
    const met = state.era < 2 || !state.war ? [] : IC.War.FACTIONS.filter((f) => state.war.bosses[f].met);
    if (!met.length) return '';
    return `
      <h3 class="ph-group">Otras bandas</h3>
      <div class="ph-list">${met
        .map((f) => {
          const b = IC.War.bossOf(f);
          const who = whoIs(state, b.id);
          return `
          <button class="ph-row" data-action="open-chat" data-id="${b.id}">
            ${avatar(b.id, b.name, 46)}
            <span class="ph-row-main">
              <span class="ph-row-top"><strong>${esc(b.name)}</strong></span>
              <span class="ph-row-sub"><span>${esc(IC.Catalog.FACTIONS[f].name)}</span><em class="tone-${who.tone}">${esc(IC.War.truceOf(state, f) ? 'En tregua' : IC.War.moodOf(state, f).label)}</em></span>
            </span>
          </button>`;
        })
        .join('')}</div>`;
  }

  function crewList(state) {
    if (!state.henchmen.length || !state.crew) return '';
    return `
      <h3 class="ph-group">Tu banda</h3>
      <div class="ph-list">${state.henchmen
        .map((h) => {
          const now = IC.Crew.nowOf(state, h);
          return `
          <button class="ph-row" data-action="open-chat" data-id="${esc(h.face)}">
            ${avatar(h.face, h.name, 46)}
            <span class="ph-row-main">
              <span class="ph-row-top"><strong>${esc(h.name)}</strong></span>
              <span class="ph-row-sub"><span>${esc(IC.Crew.roleName(h))}</span><em class="tone-${now.tone}">${esc(now.text)}</em></span>
            </span>
          </button>`;
        })
        .join('')}</div>`;
  }

  const PIN_AT = {
    piso: [21, 20],
    callejon: [75, 18],
    growshop: [19, 52],
    esquina: [79, 48],
    parque: [49, 64],
    trastero: [25, 85],
    gimnasio: [76, 80],
  };

  function screenMap(state) {
    const cost = IC.Actions.getTravelCostMins(state);
    const cur = state.street.location || 'piso';
    const debt = Object.values(state.street.employers || {}).reduce((s, r) => s + (r.debt || 0), 0);
    const meets = state.phone.messages.filter((m) => m.kind === 'client_order' && m.status === 'accepted');
    const locs = Object.values(IC.Catalog.STREET_LOCATIONS).filter((l) => !l.noMap);
    const pins = locs
      .map((loc) => {
        const [x, y] = PIN_AT[loc.id] || [50, 50];
        const n = meets.filter((m) => m.locationId === loc.id).length;
        const here = cur === loc.id;
        const mark = here ? 'Tú' : n > 0 ? n : loc.id === 'trastero' && (state.tutorialStep === 0 || debt > 0) ? (debt > 0 ? '€' : '!') : '';
        const name = state.era > 0 && loc.id === 'piso' ? IC.Rooms.hqName(state) : placeName(loc.id);
        return `<button class="ph-pin ${here ? 'here' : n > 0 ? 'meet' : mark ? 'warn' : ''}" style="left:${x}%;top:${y}%" data-action="travel-loc" data-id="${loc.id}"><span>${loc.icon}${mark !== '' ? `<b>${mark}</b>` : ''}${IC.PoliceUI.pinBadge(state, loc.id)}${IC.BarrioUI.pinBadge(state, loc.id)}${IC.MatesUI.pinBadge(state, loc.id)}${IC.LiveUI.pinBadge(state, loc.id)}</span><small>${esc(name)}</small></button>`;
      })
      .join('');
    const v = vNow(state);
    const go = meets
      .map((m) => {
        const here = m.locationId === cur;
        return `<button class="ph-row" data-action="travel-loc" data-id="${m.locationId}">${avatar(m.contactId || m.sender, m.sender, 40)}<span class="ph-row-main"><span class="ph-row-top"><strong>${esc(m.sender)}</strong><time>${IC.State.formatVirtualHM(m.meetAtV || v)}</time></span><span class="ph-row-sub"><span>${esc(placeName(m.locationId))}</span><em class="meet">${here ? 'Ya estás aquí' : `Ir, +${cost} min`}</em></span></span></button>${IC.PoliceUI.meetWarn(state, m)}`;
      })
      .join('');
    const tutorial =
      state.tutorialStep === 0 && cur !== 'trastero'
        ? `<button class="ph-vet" data-action="travel-loc" data-id="trastero">El Tuerto te espera en ${esc(placeName('trastero'))}. Ir para allá</button>`
        : '';
    const energy = IC.Actions.getTravelEnergyCost(state, cur === 'esquina' ? 'callejon' : 'esquina');
    return {
      cls: 'is-map',
      head: header('Mapa', { right: `<span class="ph-count">+${cost} min, -${energy} energía</span>` }),
      body: `<div class="ph-map"><img src="assets/scene_mapa.jpg" alt="" />${pins}</div>${tutorial}${go ? `<div class="ph-list">${go}</div>` : tutorial ? '' : `<p class="ph-empty small">Toca un sitio para ir. ${state.era > 0 ? 'Al local' : 'A Tu Piso'} siempre se vuelve gratis.</p>`}${IC.BarrioUI.mapNotes(state)}${IC.PoliceUI.mapNotes(state)}`,
      dock: 'maps',
    };
  }

  const backHome = `<button class="ph-back" data-action="phone-tab" data-id="home" aria-label="Volver al inicio">${ico('back')}</button>`;

  function screenJobs(state) {
    return {
      cls: 'is-jobs',
      head: header(state.era === 0 ? 'Encargos de hoy' : 'Encargos', { back: backHome, right: `<span class="ph-count">${Math.floor(state.energy)} de energía</span>` }),
      body: IC.JobsUI.board(state) + IC.View.deliveries(state),
    };
  }

  function screenQuests(state) {
    return { cls: 'is-quests', head: header('Misiones', { back: backHome }), body: IC.QuestsUI.screen(state) };
  }

  function screenDealers(state) {
    // Con tu propio local vienen ellos: ya no hace falta ir al almacén
    const here = state.era > 0 || state.street.location === 'trastero';
    const cards = IC.Supplier.list(state)
      .map((emp) => {
        const rel = state.street.employers[emp.id];
        const open = state.respect >= emp.minRespect;
        const shut = IC.Road.closed(state, emp.id);
        const tier = IC.Catalog.getTrustTierInfo(rel.trust);
        const done = state.era > 0 && open && !rel.meet && IC.Haggle.view(state, emp.id).done;
        return `
          <div class="ph-dealer ${open ? '' : 'dead'}">
            ${avatar(emp.id, emp.dealerName, 54)}
            <div><strong style="color:${emp.color}">${esc(emp.dealerName)}</strong>${emp.name.startsWith(emp.dealerName) ? '' : `<small>${esc(emp.name.split(' (')[0])}</small>`}
            <small>${!open ? `Necesitas ${emp.minRespect} de respeto` : shut ? 'Ya no te vende' : rel.meet ? 'Quiere conocerte' : done ? 'Por hoy, no hay más tratos' : `${esc(tier.label)}. ${esc(tier.priceModLabel)}`}</small>
            ${rel.debt > 0 ? `<em>Le debes ${IC.State.dots(rel.debt)}€</em>` : ''}</div>
            ${open ? (here ? `<button class="ph-main" data-action="open-dealer" data-id="${emp.id}">${rel.meet ? 'Conocer' : state.era > 0 && !done ? 'Negociar' : 'Hablar'}</button>` : `<button class="ph-main" data-action="travel-loc" data-id="trastero">Ir</button>`) : ''}
          </div>`;
      })
      .join('');
    return { head: header('Proveedores', { back: backHome }), body: cards };
  }

  function screenMarket(state) {
    const inv = state.street.inventory || [];
    const total = inv.reduce((s, l) => s + l.grams * unitPrice(l), 0);
    const mine = inv
      .map((l) => {
        const q = IC.Catalog.WEED_QUALITIES[l.qualityId];
        return `<li style="--q:${q.color}">${IC.Plants.renderBudIcon(l.strainId, l.qualityId, 30)}<span><strong>${esc(strainName(l.strainId))}</strong><small>${esc(q.name)}, ${IC.State.formatWeight(l.grams)}</small></span><b>${(l.grams * unitPrice(l)).toLocaleString('es-ES', { useGrouping: 'always' })}€</b></li>`;
      })
      .join('');
    const quals = ['mala', 'neutra', 'buena', 'excelente'];
    const yours = IC.Breed.list(state).map((r) => IC.Catalog.WEED_STRAINS[r.id]);
    const own = yours.length
      ? `<tbody><tr class="lin"><th colspan="5" style="color:#f0b440">Las que has creado tú</th></tr>${yours.map((s) => `<tr><th>${esc(s.name)}</th>${quals.map((q) => `<td>${s.prices[q]}</td>`).join('')}</tr>`).join('')}</tbody>`
      : '';
    const guide = ['indica', 'sativa', 'hibrida']
      .map((lin) => {
        const def = IC.Catalog.WEED_LINEAGES[lin];
        const rows = Object.values(IC.Catalog.WEED_STRAINS)
          .filter((s) => s.lineage === lin)
          .map((s) => `<tr><th>${esc(s.name)}</th>${quals.map((q) => `<td>${s.prices[q]}</td>`).join('')}</tr>`)
          .join('');
        return `<tbody><tr class="lin"><th colspan="5" style="color:${def.color}">${esc(def.name)}</th></tr>${rows}</tbody>`;
      })
      .join('');
    return {
      head: header('Precios', { back: backHome }),
      body: `
        <h3 class="ph-group">${state.era > 0 ? 'Lo del almacén vale' : 'Llevas encima'} <b>${total.toLocaleString('es-ES', { useGrouping: 'always' })}€</b></h3>
        ${mine ? `<ul class="ph-stock">${mine}</ul>` : '<p class="ph-empty small">Ahora mismo, nada.</p>'}
        <h3 class="ph-group">Lo que se paga en la calle (€/g)</h3>
        <table class="ph-prices"><thead><tr><th></th>${quals.map((q) => `<td style="color:${IC.Catalog.WEED_QUALITIES[q].color}">${esc(IC.Catalog.WEED_QUALITIES[q].name)}</td>`).join('')}</tr></thead>${own}${guide}</table>`,
    };
  }

  function screenLog(state) {
    return {
      head: header('Expediente', { back: backHome }),
      body: `<ol class="ph-log">${state.log
        .map((e) => `<li class="${esc(e.type || 'info')}"><time>${typeof e.vMin === 'number' ? `Día ${IC.State.getVirtualDay(e.vMin)}, ${IC.State.formatVirtualHM(e.vMin)}` : formatClock(e.ts)}</time>${esc(e.text)}</li>`)
        .join('')}</ol>`,
    };
  }

  // --- PINTAR ---
  function render(state, nowTs, quiet) {
    const phone = state.phone;
    const root = document.getElementById('phone-screen-body');
    if (!phone || !root) return;
    const now = nowTs || IC.State.nowSec();
    const counts = {
      open: phone.messages.filter((m) => (isNote(m) ? m.status === 'unread' : isOpen(m) && !isDraft(m))).length + IC.Talk.unread(state),
      meet: phone.messages.filter((m) => m.kind === 'client_order' && m.status === 'accepted').length,
    };
    const fab = document.getElementById('phone-fab-badge');
    if (fab) {
      fab.textContent = counts.open;
      fab.classList.toggle('hidden', counts.open === 0);
    }

    const app = phone.activeApp === 'gps' ? 'maps' : phone.activeApp || 'home';
    if (openPerson && !phone.contacts.some((c) => c.id === openPerson)) openPerson = null;
    if (openThread && !IC.War.byFace(openThread) && !IC.TalkUI.has(state, openThread) && !phone.messages.some((m) => threadKey(m) === openThread)) openThread = null;
    const talk = app === 'chats' && !openPerson && IC.TalkUI.toOf(openThread); // Una conversación con otro jugador
    const s = openPerson
      ? screenPerson(state)
      : app === 'chats'
      ? talk
        ? IC.TalkUI.screen(state, talk)
        : openThread
        ? screenThread(state, now)
        : screenInbox(state)
      : app === 'contacts'
      ? screenContacts(state)
      : app === 'maps'
      ? screenMap(state)
      : app === 'jobs'
      ? screenJobs(state)
      : app === 'quests'
      ? screenQuests(state)
      : app === 'dealers'
      ? screenDealers(state)
      : app === 'market'
      ? screenMarket(state)
      : app === 'log'
      ? screenLog(state)
      : app === 'patio'
      ? IC.PatioUI.screen(state)
      : screenHome(state, counts);
    const html = `${s.head || ''}<div class="ph-scroll" data-keep="main">${s.body}</div>${s.foot || ''}${s.dock ? dock(s.dock, counts) : ''}`;
    const view = `${openPerson || ''}/${app}/${app === 'chats' ? openThread || '' : ''}/${s.view || ''}`;
    const sameView = view === lastView;
    if (html === lastHtml && sameView) return;

    // Al repintar se queda por donde ibas; un chat sigue pegado al último mensaje si ya estabas abajo
    const keep = {};
    if (sameView) root.querySelectorAll('[data-keep]').forEach((el) => (keep[el.dataset.keep] = { top: el.scrollTop, left: el.scrollLeft, end: el.scrollHeight - el.scrollTop - el.clientHeight < 40 }));
    const grew = s.count !== undefined && s.count !== render.count;
    render.count = s.count;
    lastHtml = html;
    lastView = view;
    root.className = `ph-app ${s.cls || ''}`;
    if (sameView) IC.Paint.into(root, html, quiet);
    else root.innerHTML = html;
    root.querySelectorAll('[data-keep]').forEach((el) => {
      const was = keep[el.dataset.keep];
      if (was) {
        el.scrollTop = was.top;
        el.scrollLeft = was.left;
      }
      if (s.count !== undefined && el.dataset.keep === 'main' && (!was || was.end || (grew && s.pull !== false))) el.scrollTop = el.scrollHeight;
    });
    if (talk && !sameView) IC.TalkUI.settle();
    if (app === 'jobs') IC.View.updateCountdownsInPlace(now, state); // Las entregas en camino se rellenan sin repintar
    if (sameView && grew) root.querySelectorAll('.ph-thread > :last-child').forEach((el) => el.classList.add('fresh'));
  }

  // --- NAVEGAR ---
  function openChat(state, key) {
    openThread = key;
    openPerson = null;
    document.querySelectorAll('#phone-notifs .ph-banner').forEach((n) => n.dataset.id === key && n.remove());
    // Los avisos sin respuesta quedan leídos al abrir la conversación
    (state.phone.messages || [])
      .filter((m) => threadKey(m) === key && isNote(m) && m.status === 'unread')
      .forEach((m) => {
        IC.Actions.markMessageRead(state, m.id);
        m.status = 'read';
      });
    state.phone.activeApp = 'chats';
    render(state);
    IC.LiveUI.again();
  }

  // Abre los encargos por el que te interesa
  function openQuests(state) {
    openThread = null;
    openPerson = null;
    state.phone.activeApp = 'quests';
    toggle(true);
    render(state);
  }

  function openJobs(state, id) {
    openThread = null;
    openPerson = null;
    state.phone.activeApp = 'jobs';
    toggle(true);
    render(state);
    const card = id && document.getElementById(`job-${id}`);
    if (!card) return;
    card.scrollIntoView({ block: 'start', behavior: 'smooth' });
    card.classList.add('flash');
  }

  function closeChat(state) {
    openThread = null;
    openPerson = null;
    render(state);
    IC.LiveUI.again();
  }

  function showPerson(state, id) {
    openPerson = id;
    render(state);
  }

  // Has escrito: su respuesta tarda un momento en verse, como si la estuviera escribiendo
  function beginReply(state, msgId, face) {
    const msg = state.phone.messages.find((m) => m.id === msgId);
    if (!msg && !face) return;
    const key = face || threadKey(msg);
    hold = { key, shown: threadItems(state.phone.messages.filter((m) => threadKey(m) === key)).length };
  }
  function endReply() {
    hold = null;
  }

  function toggle(force) {
    const el = document.getElementById('burner-phone');
    if (!el) return;
    el.classList.toggle('hidden', typeof force === 'boolean' ? !force : undefined);
    if (el.classList.contains('hidden')) IC.View.hideWeedTooltip();
    else {
      // Con el móvil en la mano sobran los avisos de fuera: tapaban el botón de enviar
      document.getElementById('phone-banner-host').innerHTML = '';
      // Lo que se pintó con el móvil guardado no pudo bajar hasta el último mensaje
      const chat = el.querySelector('.is-thread .ph-scroll');
      if (chat) chat.scrollTop = chat.scrollHeight;
    }
    IC.LiveUI.again();
  }

  // how: 'soft' para lo que se avisa solo y 'loud' para lo que te escribe otro jugador. Sin nada, los mensajes del barrio
  const BUZZ = { soft: ['humming'], loud: ['buzzing', 'loud'] };
  let still = 0;
  function buzz(how) {
    const all = ['burner-phone', 'btn-toggle-phone'].map((id) => document.getElementById(id)).filter(Boolean);
    const stop = () => all.forEach((el) => el.classList.remove('buzzing', 'loud', 'humming'));
    clearTimeout(still);
    stop();
    all.forEach((el) => {
      void el.offsetWidth;
      el.classList.add(...(BUZZ[how] || ['buzzing']));
    });
    still = setTimeout(stop, how === 'loud' ? 1000 : 550);
  }

  // --- AVISOS ---
  // plain: el texto va tal cual, sin pasarlo a la forma de escribir del barrio
  function pushBanner(action, id, art, title, text, ms, plain) {
    const drawer = document.getElementById('burner-phone');
    const inside = drawer && !drawer.classList.contains('hidden');
    const host = document.getElementById(inside ? 'phone-notifs' : 'phone-banner-host');
    if (!host) return;
    const el = document.createElement('button');
    el.className = 'ph-banner';
    el.dataset.action = action;
    if (id) el.dataset.id = id;
    el.innerHTML = `${art}<span><strong>${esc(title)}</strong><span>${esc(plain ? text : IC.Voice.tidy(text))}</span></span><time>ahora</time>`;
    host.prepend(el);
    while (host.children.length > 2) host.lastElementChild.remove();
    setTimeout(() => {
      el.classList.add('closing');
      setTimeout(() => el.remove(), 260);
    }, ms);
  }

  function isFront(key) {
    const drawer = document.getElementById('burner-phone');
    return key === openThread && !openPerson && !!drawer && !drawer.classList.contains('hidden');
  }

  // Lo que escribe otro jugador (ui/talk.js). De cada conversación solo queda el último aviso
  function notifyTalk(key, art, title, text) {
    document.querySelectorAll('.ph-banner').forEach((el) => el.dataset.id === key && el.remove());
    pushBanner('open-notif-chat', key, art, title, text, 6000, true);
  }

  // Lo que avisa el propio juego y no alguien del barrio: que hay una versión nueva (ui/fresh.js)
  const notifyGame = (action, art, title, text) => pushBanner(action, '', `<span class="ph-banner-ico">${art}</span>`, title, text, 11000, true);

  function notifyMessage(msg) {
    if (!msg) return;
    const key = threadKey(msg);
    if (isFront(key)) return; // Con esa misma conversación delante no hace falta avisar
    pushBanner('open-notif-chat', key, avatar(key, msg.sender, 42), msg.sender, msg.text || '', 5600);
  }

  function notifyPlant(alert) {
    if (alert) pushBanner('go-to-grow', '', `<span class="ph-banner-ico">${ico('leaf')}</span>`, alert.title || 'Tu cultivo', alert.text || '', 6400);
  }

  function notifyJobs(n) {
    pushBanner('open-jobs', '', `<span class="ph-banner-ico">${ico('clip')}</span>`, 'Encargos', n === 1 ? 'Hay uno nuevo para hoy.' : `Hay ${n} nuevos para hoy.`, 5600);
  }

  function notifyShop(names) {
    pushBanner('gs-news', '', avatar('nico_growshop', 'Nico', 42), 'Nico, del Grow Shop', `Me ha llegado género: ${names}.`, 6500);
  }

  // Alguien se te ha acercado en la calle mientras mirabas otra cosa
  function notifyStreet(s) {
    if (s.knock) return pushBanner('open-door', '', '', 'Llaman a la puerta', 'Toca aquí para abrir.', 9000);
    pushBanner('goto-street', '', avatar(s.face, s.name, 42), s.name, s.text, 9000);
  }

  // Algo de El Patio que te toca (ui/patio.js). Sin nada, que ya tienes cuenta
  function notifyPatio(p) {
    if (p) return pushBanner('open-patio', p.id, avatar(p.who, p.name, 42), `${p.name}, en El Patio`, p.text, 7500, true);
    pushBanner('open-patio', '', `<span class="ph-banner-ico t-patio">${ico('patio')}</span>`, 'Ya tienes cuenta en El Patio', 'Lo que se cuenta en el barrio, y lo que quieras contar.', 9000, true);
  }

  // Una meta del camino cumplida: su premio te espera
  function notifyGoal(g) {
    pushBanner('goto-road', '', g.who ? avatar(g.who, g.name, 42) : '', `Meta cumplida: ${g.title}`, 'Toca aquí para recoger tu premio.', 8000);
  }

  // Ha llegado quien esperabas y estás mirando otra cosa
  function notifyArrival(msg) {
    pushBanner('travel-loc', msg.locationId, avatar(msg.contactId || msg.sender, msg.sender, 42), msg.sender, pick(['Ya estoy aquí. ¿Dónde andas?', 'Acabo de llegar, te espero.', 'Estoy aquí mismo, asómate.']), 7000);
  }

  function closePick(msgId) {
    if (drafts[msgId]) drafts[msgId].pick = false;
  }

  IC.Phone = { ico, whenLabel, isFront, notifyTalk, notifyGame, closePick, render, openChat, openJobs, openQuests, closeChat, showPerson, updateDraft, getDraft, beginReply, endReply, toggle, buzz, notifyMessage, notifyPlant, notifyJobs, notifyArrival, notifyStreet, notifyShop, notifyGoal, notifyPatio };
})(window);
