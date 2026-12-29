// Imperio Criminal — core/relay.js
// Seguir la misma partida en otro sitio: en otro aparato tuyo, o en el de un amigo con su propio personaje.
//
// Una partida la lleva siempre un aparato: el de quien la abre (HOST en core/coop.js). Lo suyo está en la raíz de la partida
// y lo de los demás en state.coop.profiles. Cuando la abre otra persona, se cambian el sitio: lo suyo pasa a la raíz y lo de
// quien la llevaba queda guardado como un invitado más, que lo recupera al volver a entrar (coop.hostPid es su código).
//
// Las copias que le llegan a un invitado mientras juega (net/coopnet.js) se guardan aparte, para poder seguir sin el anfitrión.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const HOST = 'host';
  const COPY = 'ic_copia_';
  const { STREET_KEYS, ROOT_KEYS } = IC.Coop;
  const isPid = (p) => typeof p === 'string' && /^[A-Z0-9]{16}$/.test(p);

  // =========================================================================
  // CAMBIAR QUIÉN ES QUIÉN
  // =========================================================================
  // Repasa la partida entera y cambia las señas de los jugadores. pairs: { código de antes: código de ahora }, con HOST incluido.
  // Casi todo usa la seña corta (IC.Talk.idOf); con el código van handledBy, quién negocia y quién está en una defensa
  const WORDS = new Set(['text', 'name', 'sender', 'hostName', 'whoName', 'title', 'relation']);
  function remap(state, pairs) {
    const ids = {};
    Object.keys(pairs).forEach((p) => (ids[IC.Talk.idOf(p)] = IC.Talk.idOf(pairs[p])));
    const change = (s, map) => {
      if (Object.prototype.hasOwnProperty.call(map, s)) return map[s];
      if (!/[+:|,]/.test(s) || /\s/.test(s)) return s;
      const parts = s.split(/([+:|,])/);
      const out = parts.map((x) => (Object.prototype.hasOwnProperty.call(map, x) ? map[x] : x));
      if (out.join('') === s) return s;
      return parts.length === 3 && parts[1] === '+' ? [out[0], out[2]].sort().join('+') : out.join(''); // Una conversación de dos (core/talk.js)
    };
    const both = Object.assign({}, pairs, ids);
    (function walk(obj, inWar) {
      Object.keys(obj).forEach((k) => {
        const v = obj[k];
        if (v && typeof v === 'object') walk(v, inWar || k === 'war');
        else if (typeof v === 'string' && !WORDS.has(k)) {
          const code = k === 'handledBy' || (k === 'by' && obj.mode) || (inWar && k === 'who');
          obj[k] = change(v, code && Object.prototype.hasOwnProperty.call(pairs, v) ? pairs : both);
        }
      });
      if (Array.isArray(obj)) return;
      const moved = Object.keys(obj).map((k) => [k, change(k, both)]).filter(([a, b]) => a !== b);
      const vals = moved.map(([a]) => obj[a]);
      moved.forEach(([a]) => delete obj[a]);
      moved.forEach(([, b], i) => (obj[b] = vals[i]));
    })(state, false);
  }

  // =========================================================================
  // LOS PERSONAJES DE UNA PARTIDA
  // =========================================================================
  function people(state) {
    const c = IC.Coop.ensureCoop(state);
    return [{ id: HOST, pid: isPid(c.hostPid) ? c.hostPid : '', name: c.hostName || 'Quien la empezó', face: state.face || '' }].concat(
      Object.keys(c.profiles).map((pid) => ({ id: IC.Talk.idOf(pid), pid, name: c.profiles[pid].name, face: c.profiles[pid].face || '' }))
    );
  }

  // La abre quien lleva a este personaje. me: el código de jugador de este aparato
  function become(state, id, me) {
    const c = IC.Coop.ensureCoop(state);
    const who = people(state).find((p) => p.id === id);
    if (!who) return false;
    if (id === HOST) {
      c.hostPid = me;
      return true;
    }
    const mine = c.profiles[who.pid];
    // Quien la llevaba, como si acabara de salir: lo que tenía encima o apartado vuelve a casa
    IC.Stash.release(state, state.phone);
    const pid = isPid(c.hostPid) && c.hostPid !== me && !c.profiles[c.hostPid] ? c.hostPid : IC.Net.newPlayerId();
    const was = { id: pid, name: c.hostName || 'Quien la empezó' };
    STREET_KEYS.forEach((k) => {
      was[k] = state.street[k];
      state.street[k] = mine[k];
    });
    ROOT_KEYS.forEach((k) => {
      was[k] = state[k];
      state[k] = mine[k];
    });
    was.travelingTo = null;
    was.carry = {};
    // Los clientes, las misiones y lo que escribe la banda son de la partida: van con quien la abre. Las conversaciones con
    // clientes se quedan en el móvil de cada uno
    const phone = state.phone;
    const known = new Set(phone.contacts.map((x) => x.id));
    const personal = (m) => !m.quest && known.has(m.contactId);
    const next = Object.assign({}, phone, mine.phone);
    next.contacts = phone.contacts.concat(mine.phone.contacts.filter((x) => !known.has(x.id)));
    next.underworldContacts = phone.underworldContacts || [];
    next.messages = mine.phone.messages.concat(phone.messages.filter((m) => !personal(m) && !mine.phone.messages.some((x) => x.id === m.id)));
    next.messages.sort((a, b) => (b.vMin || 0) - (a.vMin || 0));
    was.phone = Object.assign({}, phone, { contacts: [], underworldContacts: [], messages: phone.messages.filter(personal) });
    state.phone = next;
    delete c.profiles[who.pid];
    c.profiles[pid] = was;
    c.hostName = mine.name;
    c.hostPid = '';
    remap(state, { [HOST]: pid, [who.pid]: HOST });
    c.hostPid = me;
    return true;
  }

  // Un invitado que ya jugaba en esta partida desde otro aparato: recupera a su personaje. Si aquí ya tenía otro, se cambian
  function claim(state, pid, id) {
    const c = IC.Coop.ensureCoop(state);
    const from = Object.keys(c.profiles).find((p) => IC.Talk.idOf(p) === id);
    if (!from || from === pid || IC.Coop.isOnline(from) || IC.Coop.isOnline(pid)) return false;
    const other = c.profiles[pid];
    const mine = c.profiles[from];
    delete c.profiles[from];
    delete c.profiles[pid];
    remap(state, other ? { [from]: pid, [pid]: from } : { [from]: pid });
    mine.id = pid;
    c.profiles[pid] = mine;
    if (other) {
      other.id = from;
      c.profiles[from] = other;
    }
    return true;
  }

  // =========================================================================
  // LAS COPIAS
  // =========================================================================
  function read(text) {
    try {
      const s = JSON.parse(text);
      return IC.State.isValidSave(s) && s.meta && /^[a-z0-9_]{4,40}$/i.test(s.meta.id) ? s : null;
    } catch (_) {
      return null;
    }
  }
  // La que manda el anfitrión mientras juegas en su partida. Si no cabe, se queda la anterior. Y siempre tiene que sobrar sitio
  // para las tuyas: una copia no puede dejarte sin poder guardar
  const SPARE = 'ic_hueco';
  const SPARE_CHARS = 700000;
  function keep(text) {
    const s = read(text);
    if (!s) return false;
    const key = COPY + s.meta.id;
    const before = localStorage.getItem(key);
    try {
      localStorage.setItem(key, text);
      localStorage.setItem(SPARE, 'x'.repeat(SPARE_CHARS));
      localStorage.removeItem(SPARE);
      return true;
    } catch (_) {
      localStorage.removeItem(SPARE);
      if (before === null) localStorage.removeItem(key);
      else {
        localStorage.removeItem(key);
        localStorage.setItem(key, before);
      }
      return false;
    }
  }
  const copyText = (id) => localStorage.getItem(COPY + id);
  const dropCopy = (id) => localStorage.removeItem(COPY + id);
  function copies() {
    const out = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      const s = key.startsWith(COPY) && read(localStorage.getItem(key));
      if (s) out.push(Object.assign(IC.State.summary(s, s.meta.id), { host: (s.coop && s.coop.hostName) || '' }));
    }
    return out.sort((a, b) => b.savedAt - a.savedAt);
  }
  // Una copia de esta misma partida que va por delante de la que tienes guardada
  const newer = (save) => copies().find((c) => c.id === save.id && (c.v > save.v || (save.away && c.savedAt > save.savedAt))) || null;

  // Se queda en este aparato, y con este personaje. Lo que hubiera aquí de la misma partida no se pierde
  function settle(text, id, me) {
    const raw = read(text);
    if (!raw) return null;
    const state = IC.State.normalizeState(raw);
    state.meta = Object.assign(IC.State.newMeta(raw.meta.name, raw.meta.mode), { id: raw.meta.id });
    if (!become(state, id, me)) return null;
    const here = IC.State.loadState(raw.meta.id);
    if (here && !(here.meta.away && here.worldMinutes <= state.worldMinutes)) {
      here.meta.name = `${here.meta.name.slice(0, 20)} (antes)`;
      const old = `${raw.meta.id.slice(0, 30)}_antes`;
      here.meta.id = IC.State.saveText(old) === null ? old : IC.State.newMeta(here.meta.name, here.meta.mode).id; // Si ya había una de antes, no se pisa
      delete here.meta.away;
      if (here.coop) here.coop.roomCode = '';
      if (!IC.State.writeSave(here)) return null;
    }
    if (!IC.State.writeSave(state)) return null;
    dropCopy(raw.meta.id);
    return state;
  }

  IC.Relay = { people, become, claim, read, keep, copyText, dropCopy, copies, newer, settle, _test: { remap } };
})(window);
