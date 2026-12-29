// Imperio Criminal — core/coop.js
// Reglas del modo cooperativo (sin red: la conexión está en net/coopnet.js).
//
// El navegador del anfitrión tiene la única partida real. Cada invitado tiene un perfil dentro de ella con
// su móvil, ubicación, energía y contactos. Para que actúe un invitado se cambian esas piezas del estado por
// las suyas, se ejecuta la acción normal del juego y se devuelven a su sitio.
// Dinero, mochila, plantas, proveedores y contactos del anfitrión son los mismos para todos.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const HOST = 'host';
  const STREET_KEYS = ['location', 'travelingTo', 'lastRestAt', 'light', 'carry', 'hidden', 'watch', 'handoff', 'quietUntilV', 'jailUntilV'];
  const ROOT_KEYS = ['energy', 'lastEnergyTs', 'injuredUntil', 'pendingEvent', 'stats', 'skills', 'garden', 'policeStop', 'op', 'barrio', 'face', 'trade', 'own'];
  const REST_COOLDOWN_SECS = 45;

  const online = new Set(); // ids de invitados conectados
  const sleeping = new Set(); // quién se ha acostado ya
  let mode = 'menu'; // 'menu' (nada en marcha) | 'solo' (tu partida, con o sin invitados) | 'guest'
  let current = null; // invitado que está actuando ahora mismo
  let saved = null; // piezas del anfitrión mientras actúa un invitado
  let remoteSender = null;

  function ensureCoop(state) {
    if (!state.coop || typeof state.coop !== 'object') state.coop = {};
    const c = state.coop;
    if (typeof c.roomCode !== 'string') c.roomCode = '';
    if (typeof c.hostName !== 'string') c.hostName = '';
    c.autoTransfer = !!c.autoTransfer;
    if (!c.profiles || typeof c.profiles !== 'object') c.profiles = {};
    return c;
  }

  function cleanName(raw) {
    return String(raw || '').replace(/[<>"'&`\[\]]/g, '').replace(/\s+/g, ' ').trim().slice(0, 18);
  }


  function createProfile(state, id, name) {
    const v = Math.floor(state.worldMinutes || 570);
    const now = IC.State.nowSec();
    return {
      id,
      name,
      location: 'piso',
      travelingTo: null,
      lastRestAt: 0,
      energy: 100,
      lastEnergyTs: now,
      injuredUntil: 0,
      pendingEvent: null,
      stats: { fuerza: 3, labia: 3, conduccion: 3, astucia: 3, armas: 3 },
      skills: IC.Skills.freshSkills(v),
      garden: IC.Garden.fresh(1),
      policeStop: null,
      op: null,
      barrio: null,
      face: '',
      phone: {
        activeApp: 'home',
        nextMsgAtV: v + 8,
        nextErrandAtV: v + 2 * 1440,
        lastClientId: '',
        unreadCount: 0,
        flashExportBonus: null,
        contacts: [],
        underworldContacts: [],
        blockedList: [],
        messages: [],
      },
    };
  }

  // --- ACTUAR COMO UN INVITADO ---
  function enter(state, pid) {
    const p = state.coop.profiles[pid];
    const hostPhone = state.phone;
    const hostContacts = hostPhone.contacts;
    hostPhone.underworldContacts = hostPhone.underworldContacts || [];

    saved = { phone: hostPhone, contacts: new Set(hostContacts), street: {}, root: {}, tutorial: state.tutorialStep };
    STREET_KEYS.forEach((k) => {
      saved.street[k] = state.street[k];
      state.street[k] = p[k];
    });
    ROOT_KEYS.forEach((k) => {
      saved.root[k] = state[k];
      state[k] = p[k];
    });
    p.phone.contacts = hostContacts.concat(p.phone.contacts);
    p.phone.underworldContacts = hostPhone.underworldContacts;
    state.phone = p.phone;
    current = pid;
  }
  function exit(state) {
    const p = state.coop.profiles[current];
    p.phone = state.phone;
    p.phone.contacts = p.phone.contacts.filter((c) => !saved.contacts.has(c));
    p.phone.underworldContacts = [];
    STREET_KEYS.forEach((k) => {
      p[k] = state.street[k];
      state.street[k] = saved.street[k];
    });
    ROOT_KEYS.forEach((k) => {
      p[k] = state[k];
      state[k] = saved.root[k];
    });
    state.phone = saved.phone;
    // Si el invitado hace avanzar el tutorial, el siguiente mensaje llega al móvil del anfitrión
    if (state.tutorialStep !== saved.tutorial) saved.phone.nextMsgAtV = state.worldMinutes + 3;
    current = null;
    saved = null;
  }

  function runAs(state, pid, fn) {
    if (!state.coop.profiles[pid] || current) throw new Error('Jugador no válido');
    enter(state, pid);
    try {
      return fn(state);
    } finally {
      exit(state);
    }
  }

  // --- LO QUE SE HACE ENTRE DOS (core/duo.js) --- id: la seña de un jugador en el chat (core/talk.js)
  const pidOf = (state, id) => (id === HOST ? HOST : Object.keys(state.coop.profiles).find((pid) => IC.Talk.idOf(pid) === id) || '');
  const isOn = (state, id) => id === HOST || online.has(pidOf(state, id));

  // Quien actúa le deja el sitio a otro jugador un momento, y luego sigue
  function as(state, id, fn) {
    const pid = pidOf(state, id);
    const was = current;
    if (pid === getActorId()) return fn(state);
    if (was) exit(state);
    try {
      return pid === HOST ? fn(state) : runAs(state, pid, fn);
    } finally {
      if (was) enter(state, was);
    }
  }

  // El encargo que lleva cada uno, esté o no conectado
  function pocketOf(state, id) {
    const pid = pidOf(state, id);
    return pid === getActorId() ? state : pid === HOST ? saved.root : state.coop.profiles[pid] || {};
  }
  const opOf = (state, id) => pocketOf(state, id).op || null;
  function setOp(state, id, op) {
    pocketOf(state, id).op = op;
  }

  function getActorId() {
    return current || HOST;
  }

  function getActorName(state) {
    return current && state.coop ? state.coop.profiles[current].name : '';
  }

  function getHostName(state) {
    return (state.coop && state.coop.hostName) || 'el anfitrión';
  }

  // --- CONTACTOS: QUIÉN TRATA CON QUIÉN ---
  function hostPhoneOf(state) {
    return saved ? saved.phone : state.phone;
  }

  // Móviles de los demás jugadores conectados
  function otherPhones(state) {
    if (!state.coop || online.size === 0) return [];
    const list = [];
    if (current) list.push({ name: getHostName(state), phone: hostPhoneOf(state) });
    online.forEach((pid) => {
      if (pid !== current) list.push({ name: state.coop.profiles[pid].name, phone: state.coop.profiles[pid].phone });
    });
    return list;
  }

  function isOpenDeal(m) {
    return m.kind === 'client_order' && (m.status === 'unread' || m.status === 'accepted');
  }

  function whoIsDealingWith(state, contactId) {
    const hit = otherPhones(state).find((o) => o.phone.messages.some((m) => m.contactId === contactId && isOpenDeal(m)));
    return hit ? hit.name : '';
  }

  function getBusyElsewhereIds(state) {
    const ids = [];
    otherPhones(state).forEach((o) => o.phone.messages.forEach((m) => isOpenDeal(m) && ids.push(m.contactId)));
    return ids;
  }

  // La cara de cada jugador (core/face.js). '' si no ha elegido ninguna
  function faceOf(state, pid) {
    const from = pid === getActorId() ? state : pid === HOST ? saved.root : state.coop.profiles[pid];
    return from.face || '';
  }

  // Otro jugador, por su seña del chat (core/talk.js): { name, phone, home, at }, o null si no está. at: dónde anda y qué lleva
  function mateOf(state, id) {
    const pid = id === HOST ? HOST : Array.from(online).find((p) => IC.Talk.idOf(p) === id);
    if (!pid || pid === getActorId()) return null;
    const p = pid === HOST ? null : state.coop.profiles[pid];
    const at = p || (saved ? saved.street : state.street);
    return { name: p ? p.name : getHostName(state), phone: p ? p.phone : hostPhoneOf(state), home: at.location === 'piso' && !at.travelingTo, at };
  }

  // ¿Hay otro jugador en el mismo sitio que quien actúa? Dos ven venir antes a la policía que uno
  function hasCompany(state) {
    if (state.street.travelingTo) return false;
    if (mode === 'guest') return ((state.coopView || {}).players || []).some((p) => !p.you && p.at === state.street.location && !p.go);
    if (!online.size) return false;
    const me = getActorId();
    return [HOST].concat(Array.from(online)).some((pid) => {
      if (pid === me) return false;
      const at = pid === HOST ? saved.street : state.coop.profiles[pid];
      return at.location === state.street.location && !at.travelingTo;
    });
  }

  // Las citas de los demás y cómo llevan cada bolsa, por si se la preparas tú. pid: para quién; sin nada, para el anfitrión
  function matesOf(state, pid) {
    if (state.era > 0) return [];
    const out = [];
    [HOST].concat(Array.from(online)).forEach((who) => {
      if (who === (pid || HOST)) return;
      const list = who === HOST ? IC.Stash.board(state) : runAs(state, who, (s) => IC.Stash.board(s));
      list.forEach(({ msg, a, how, short }) => {
        const { id, kind, status, sender, contactId, agreed, meetAtV, locationId } = msg;
        out.push({
          owner: IC.Talk.idOf(who),
          name: who === HOST ? getHostName(state) : state.coop.profiles[who].name,
          msg: { id, kind, status, sender, contactId, agreed, meetAtV, locationId },
          a, how, short: short || 0,
        });
      });
    });
    return out;
  }
  // Las que ve quien está delante de esta pantalla
  const mates = (state) => (mode === 'guest' ? state.mates || [] : online.size ? matesOf(state) : []);

  // Contactos que ya son de alguien, incluidos los guardados en perfiles desconectados
  function getTakenContactIds(state) {
    const ids = hostPhoneOf(state).contacts.map((c) => c.id);
    Object.values((state.coop && state.coop.profiles) || {}).forEach((p) => p.phone.contacts.forEach((c) => ids.push(c.id)));
    return ids;
  }

  // ¿Le toca a quien actúa ahora recibir la respuesta de este contacto?
  function handlesContact(state, contact) {
    const seller = contact.handledBy || HOST;
    if (!current) return seller === HOST || !online.has(seller);
    return !hostPhoneOf(state).contacts.includes(contact) || seller === current;
  }

  function transferContacts(state, pid) {
    const p = state.coop && state.coop.profiles[pid];
    if (!p) return 0;
    const known = new Set(state.phone.contacts.map((c) => c.id));
    const moved = p.phone.contacts.filter((c) => !known.has(c.id));
    moved.forEach((c) => {
      c.relation = `${c.relation} · vía ${p.name}`;
      delete c.mine; // Los que llevaba en persona pasan a ser uno más
      state.phone.contacts.push(c);
    });
    p.phone.contacts = [];
    state.phone.contacts.forEach((c) => c.mine === IC.Talk.idOf(pid) && delete c.mine);
    return moved.length;
  }

  // --- ENTRAR Y SALIR ---
  function connect(state, pid, rawName, rawFace) {
    const coop = ensureCoop(state);
    const name = cleanName(rawName) || 'Invitado';
    const known = Object.prototype.hasOwnProperty.call(coop.profiles, pid);
    if (!known) coop.profiles[pid] = createProfile(state, pid, name);
    const profile = coop.profiles[pid];
    profile.name = name;
    profile.face = IC.Face.clean(rawFace) || profile.face || '';
    // La bienvenida es ahora el primer mensaje del chat con el anfitrión. A quien aún la tuviera suelta en el móvil se le pasa allí
    const hi = profile.phone.messages.find((m) => /^msg_welcome_/.test(m.id));
    if (hi) profile.phone.messages = profile.phone.messages.filter((m) => m !== hi);
    if (hi || !known) IC.Talk.note(state, pid, IC.TalkData.WELCOME, !!hi && hi.status !== 'unread');
    IC.Skills.shiftDays(profile.skills, IC.Skills.dayOf(state.worldMinutes) - profile.skills.day);
    online.add(pid);
    IC.Duo.back(state, IC.Talk.idOf(pid));
    // Tratos que dejó a medias: caducan si mientras tanto otro jugador se ocupó de ese cliente
    const busy = new Set(state.phone.messages.filter(isOpenDeal).map((m) => m.contactId));
    online.forEach((other) => {
      if (other !== pid) coop.profiles[other].phone.messages.filter(isOpenDeal).forEach((m) => busy.add(m.contactId));
    });
    profile.phone.messages.filter(isOpenDeal).forEach((m) => {
      const c = state.phone.contacts.find((x) => x.id === m.contactId);
      if (busy.has(m.contactId) || (c && (m.isReferral || (c.cooldownUntilV || 0) > state.worldMinutes))) m.status = 'expired';
    });
    IC.State.addLog(state, `👥 ${name} ${known ? 'vuelve a' : 'se une a'} la partida.`, 'success');
    return coop.profiles[pid];
  }

  function disconnect(state, pid) {
    if (!online.has(pid)) return 0;
    online.delete(pid);
    sleeping.delete(pid);
    const p = state.coop.profiles[pid];
    p.travelingTo = null;
    p.carry = {}; // Lo que llevaba encima se queda en casa
    IC.Stash.release(state, p.phone);
    const moved = state.coop.autoTransfer ? transferContacts(state, pid) : 0;
    IC.State.addLog(state, `👥 ${p.name} sale de la partida${moved > 0 ? ` y te deja ${moved} contacto(s)` : ''}.`, 'info');
    return moved;
  }

  function removeProfile(state, pid) {
    if (online.has(pid) || !state.coop) return;
    IC.Talk.forget(state, pid);
    delete state.coop.profiles[pid];
  }

  function placeName(state, locationId, travelingTo) {
    if (state.era > 0 && !travelingTo && locationId === 'piso') return IC.Rooms.hqName(state);
    const loc = IC.Catalog.STREET_LOCATIONS[travelingTo ? travelingTo.locationId : locationId];
    return loc ? `${travelingTo ? '→ ' : ''}${loc.name.split(' /')[0]}` : 'La Ciudad';
  }

  function getPresence(state) {
    if (mode === 'guest') return state.coopView || null;
    if (online.size === 0) return null;
    return buildPresence(state, null);
  }

  function buildPresence(state, forPid) {
    const players = [
      {
        id: IC.Talk.HOST,
        name: state.coop.hostName || 'Anfitrión',
        face: faceOf(state, HOST),
        at: state.street.location,
        go: state.street.travelingTo ? state.street.travelingTo.locationId : '',
        place: placeName(state, state.street.location, state.street.travelingTo),
        you: !forPid,
        sleeping: sleeping.has(HOST),
        trade: IC.Trade.card(state.trade),
      },
    ];
    online.forEach((pid) => {
      const p = state.coop.profiles[pid];
      players.push({
        id: IC.Talk.idOf(pid),
        name: p.name,
        face: faceOf(state, pid),
        at: p.location,
        go: p.travelingTo ? p.travelingTo.locationId : '',
        place: placeName(state, p.location, p.travelingTo),
        you: pid === forPid,
        sleeping: sleeping.has(pid),
        trade: IC.Trade.card(p.trade),
      });
    });
    const best = players.find((p) => p.id === IC.Day.crownOf(state));
    if (best) best.crown = true; // Ganó el último reto
    return { isGuest: !!forPid, hostName: getHostName(state), players, duel: IC.Day.viewOf(state), pairs: true }; // pairs: hay encargos entre dos
  }

  // Lo que ve un invitado, por trozos en JSON: así solo se envía lo que cambia
  function snapshotFor(state, pid) {
    const view = buildPresence(state, pid);
    const more = Object.assign({ mates: JSON.stringify(matesOf(state, pid)) }, IC.Talk.partsFor(state, pid));
    return runAs(state, pid, (s) => {
      const parts = more;
      Object.keys(s).forEach((k) => {
        // Lo que llevan encima los demás no está en casa, y eso su navegador no puede calcularlo
        if (k === 'coop') return;
        const street = k === 'street' && Object.assign({}, s.street, { others: othersCarry(s) });
        // De las consultas solo hace falta la que hay ahora: lo demás es para no repetirse
        const live = k === 'live' && s.live && Object.assign({}, s.live, { heard: [], seen: {}, later: [] });
        const patio = k === 'patio' && s.patio && Object.assign({}, s.patio, { heard: [], seen: {}, told: {}, jail: {} });
        const market = k === 'market' && s.market && IC.Market.forGuest(s.market);
        parts[k] = JSON.stringify(street || live || patio || market || s[k]);
      });
      parts.coopView = JSON.stringify(view);
      return parts;
    });
  }

  function tickGuests(state, now) {
    const out = [];
    Array.from(online).forEach((pid) => {
      out.push({ pid, summary: runAs(state, pid, (s) => IC.Tick.processTick(s, now, false)) });
    });
    return out;
  }

  // La hierba que llevan encima los demás jugadores que están en la calle, por bolsa (core/stash.js)
  function othersCarry(state) {
    const sum = {};
    const count = (p) => {
      if (!p || (p.location === 'piso' && !p.travelingTo) || !p.carry) return;
      Object.keys(p.carry).forEach((k) => (sum[k] = (sum[k] || 0) + p.carry[k]));
    };
    if (current) count(saved.street);
    online.forEach((pid) => pid !== current && count(state.coop.profiles[pid]));
    return sum;
  }

  // --- ACCIONES ---
  const HOST_ONLY = ['foundOwnCartel', 'leapEra', 'debugAdvanceEra'];
  const SHARED_ACTIONS = [
    'travelToLocation', 'waitUntilMeetup', 'sleepUntilMorning', 'stashMattressCash', 'withdrawMattressCash', 'restInApartment',
    'acceptPhoneMessage', 'declinePhoneMessage', 'blockPhoneContact', 'vetReferralMessage', 'markMessageRead',
    'submitChatOffer', 'acceptCounterOffer', 'answerClient', 'answerPetty', 'setTrade', 'askTrade', 'answerTrade', 'ownTrip', 'visitDebt', 'sendDebt', 'forgiveDebt', 'answerDebt', 'ownRound', 'ownBooks', 'gunBuy', 'gunCarry', 'teamTake', 'teamSend', 'teamClear', 'teamGo', 'teamPlay', 'teamSwap', 'teamPass', 'brewClass', 'brewMix', 'brewFinish', 'brewToss', 'showMenu', 'startOutgoingPitch', 'resolveClientDispute', 'completePhoneMeetup', 'collectClientDebt',
    'switchStreetEmployer', 'buyFromDealer', 'requestDealerCredit', 'payDealerDebt', 'askDealerForStrain', 'askDealerForMore', 'askDealerRumour', 'greetDealer', 'buyEmployerSlot', 'haggleDeal', 'haggleStart', 'haggleEnd',
    'claimGoal', 'closeClimb', 'answerBoss', 'startShowdown', 'foeAnswer', 'foeVisit', 'foeSend', 'foeFight', 'questAnswer', 'questDo', 'questLater', 'questResume', 'questClaim', 'nameCartel', 'answerStreet', 'dismissStreet', 'faceRival', 'hangAround',
    'setFace', 'passBag', 'passFor', 'prepareBag', 'prepareFor', 'undoBag', 'makeBags', 'openBags', 'packUp', 'toss',
    'buyGrowSeed', 'buyGrowSupply', 'upgradeGrowEquipment', 'fitOutRoom', 'startWeedGrow', 'applyFertilizerToPlant', 'treatPlantDisease', 'askNico',
    'buyBreeder', 'crossSeeds', 'multiplySeeds', 'collectCross', 'tossCross', 'renameStrain',
    'waterPlant', 'waterAllPlants', 'trainPlant', 'pluckDeadLeaf', 'harvestEarly', 'snipPlantBud', 'cutAndDryPlant', 'collectDriedPlant', 'upgradeGrowDrying',
    'labSeat', 'labStart', 'labRepeat', 'labStop', 'labOrder', 'labAuto', 'labUpgrade', 'labStamp', 'labCheck', 'deliverContrabandToCartel',
    'askEmployerStock', 'takeBagsFromBoss', 'payBossDebt', 'startTraining', 'stopTraining', 'trainRep', 'answerStop', 'hideBag', 'openBag', 'closeBag', 'setLight', 'moveMeet', 'startBuildingUpgrade',
    'collectTapaderaVault', 'startOp', 'chooseOp', 'leaveOp', 'duoAid', 'duoTell', 'duoMove', 'duoSkip', 'refreshBoard', 'resolveNarrativeEvent', 'payPoliceBribe', 'executePoliceOp',
    'useFantasmasHeatClear', 'startHit', 'guardCrew', 'joinDefense', 'hireDefense', 'answerRival', 'callRival', 'collectDistrictTax', 'recruitHenchman',
    'collectHenchmanCash', 'collectAllHenchmenCash', 'refreshRecruitPool', 'staffTone', 'inspectStaff', 'setRoomKeeper', 'setRoomPlan', 'setKeeperShops',
    'dealAnswer', 'dealAsk', 'dealPrep', 'dealUndo', 'dealCancel', 'dealChoose', 'dealShare', 'carBuy', 'carSell', 'carPlates', 'pirriTalk', 'pirriReply',
    'answerLive', 'helpSell', 'sendSpot', 'setRule', 'dropRule', 'setAsking', 'sitPair', 'feedPair', 'patioReply', 'patioLike', 'patioNote', 'patioShare', 'patioRead', 'setContactSeller', 'toggleStoreHold', 'giveSellJob', 'dropSellJob', 'setStoreSpare', 'sendStaffTrip', 'stopStaffTrips', 'setAutoBribe', 'payHenchmanBonus', 'dismissHenchman', 'answerCrew', 'talkCrew', 'faceCrew', 'dayOffCrew', 'buyWholesaleTons', 'unlockExportVehicle', 'launchGlobalExport',
  ];

  const deny = (message) => ({ ok: false, message });

  function sleepTogether(state, original) {
    if (state.street.location !== 'piso') return deny(`Para dormir tienes que estar en ${state.era > 0 ? 'el local' : 'Tu Piso'}.`);
    const me = getActorId();
    const awake = IC.War.keepsAwake(state);
    if (awake) return deny(awake);
    IC.Skills.leave(state);
    const lying = sleeping.has(me);
    sleeping.add(me);
    const missing = [];
    if (!sleeping.has(HOST)) missing.push(getHostName(state));
    online.forEach((pid) => {
      if (!sleeping.has(pid)) missing.push(state.coop.profiles[pid].name);
    });
    if (missing.length > 0) {
      if (!lying) IC.Tell.say(state, 'duermo', {});
      return { ok: true, message: `🌙 Te acuestas. Falta que se acueste: ${missing.join(', ')}.` };
    }

    sleeping.clear();
    const res = original(state);
    const nextV = state.worldMinutes + 20;
    if (current) {
      saved.root.energy = 100;
      saved.phone.nextMsgAtV = nextV;
    }
    online.forEach((pid) => {
      if (pid === current) return;
      state.coop.profiles[pid].energy = 100;
      state.coop.profiles[pid].phone.nextMsgAtV = nextV + 10;
    });
    return res;
  }

  function runShared(name, original, state, args) {
    const me = getActorId();
    if (name === 'sleepUntilMorning') return sleepTogether(state, original);
    if (name === 'travelToLocation') sleeping.delete(me);
    if (name === 'waitUntilMeetup') {
      const msg = state.phone.messages.find((m) => m.id === args[0]);
      const left = msg ? Math.ceil((msg.meetAtV || 0) - state.worldMinutes) : 0;
      if (left > 0) return deny(`En cooperativo el reloj es de todos: ${msg.sender} llega en ${left} segundos.`);
    }
    if (name === 'hangAround') return deny('En cooperativo el reloj es de todos: quédate por aquí y ya se acercará alguien.');
    if (name === 'restInApartment') {
      const left = (state.street.lastRestAt || 0) + REST_COOLDOWN_SECS - IC.State.nowSec();
      if (left > 0) return deny(`Acabas de descansar. Puedes repetir en ${left} segundos.`);
    }
    if (name === 'blockPhoneContact' && current) {
      const msg = state.phone.messages.find((m) => m.id === args[0]);
      if (msg && hostPhoneOf(state).contacts.some((c) => c.id === msg.contactId)) {
        return deny(`${msg.sender} es contacto de ${getHostName(state)}: no puedes bloquearlo.`);
      }
    }
    const v = state.worldMinutes;
    const res = original(state, ...args);
    state.worldMinutes = v; // Lo que cuesta un rato usa IC.State.spend y aquí no mueve nada. Esto es por si alguna se lo salta
    return res;
  }

  SHARED_ACTIONS.concat(HOST_ONLY).forEach((name) => {
    const original = IC.Actions[name];
    if (typeof original !== 'function') throw new Error(`Acción desconocida: ${name}`);
    IC.Actions[name] = function (state, ...args) {
      if (mode === 'menu') return deny('Abre primero una partida.');
      if (mode === 'guest') {
        if (HOST_ONLY.includes(name)) return deny('Eso solo puede hacerlo el anfitrión.');
        return remoteSender ? remoteSender(name, args) : deny('Sin conexión con el anfitrión.');
      }
      if (online.size === 0) return original(state, ...args);
      return runShared(name, original, state, args);
    };
  });

  // Los datos llegan de otro navegador: solo acciones permitidas y valores simples
  function cleanArgs(args) {
    if (!Array.isArray(args) || args.length > 10) return null;
    const out = [];
    for (const a of args) {
      if (a === null || a === undefined || typeof a === 'boolean') out.push(a);
      else if (typeof a === 'number' && Number.isFinite(a) && a >= 0) out.push(a > 1e9 ? IC.State.nowSec() : a);
      else if (typeof a === 'string' && a.length <= 120 && !/[<>&`]/.test(a)) out.push(a);
      else return null;
    }
    return out;
  }

  function handleRemoteAction(state, pid, name, args) {
    const clean = cleanArgs(args);
    if (!online.has(pid) || !SHARED_ACTIONS.includes(name) || !clean) return deny('Acción no permitida.');
    try {
      return runAs(state, pid, (s) => IC.Actions[name](s, ...clean)) || deny('No se pudo hacer.');
    } catch (err) {
      console.error('Acción de invitado fallida', name, err);
      return deny('No se pudo hacer.');
    }
  }

  IC.Coop = {
    STREET_KEYS,
    ROOT_KEYS,
    ensureCoop,
    cleanName,
    connect,
    disconnect,
    removeProfile,
    transferContacts,
    snapshotFor,
    tickGuests,
    handleRemoteAction,
    getActorId,
    getActorName,
    getHostName,
    hostPhoneOf,
    faceOf,
    hasCompany,
    mateOf,
    isOn,
    as,
    opOf,
    setOp,
    wake: (id) => sleeping.delete(id === HOST ? HOST : Array.from(sleeping).find((pid) => IC.Talk.idOf(pid) === id)),
    mates,
    getPresence,
    whoIsDealingWith,
    getBusyElsewhereIds,
    getTakenContactIds,
    othersCarry,
    handlesContact,
    isActingAsGuest: () => !!current,
    isClockShared: () => online.size > 0,
    isOnline: (pid) => online.has(pid),
    onlineCount: () => online.size,
    isSaveBlocked: () => !!current || mode !== 'solo',
    isGuest: () => mode === 'guest',
    setMode: (m) => {
      mode = m;
    },
    setRemoteSender: (fn) => {
      remoteSender = fn;
    },
  };
})(window);
