// Imperio Criminal — net/coopnet.js
// Conexión directa entre navegadores (WebRTC). Un servidor público de PeerJS solo sirve para que se
// encuentren mediante el código; después los datos de la partida van de navegador a navegador.
// Si sus redes no se dejan ver directamente, pasan cifrados por el camino de reserva (net/bridge.js).

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const SIGNAL_URL = 'wss://0.peerjs.com/peerjs?key=peerjs&version=1.5.4';
  const ICE_SERVERS = [
    { urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] },
  ];
  const DIRECT_MS = 4000; // Lo que se espera a la conexión directa antes de probar el camino de reserva
  const DOOR_MS = 9000; // Lo que se espera en la puerta de reserva si el servidor de encuentro falla
  const JOIN_MS = 32000;
  const ID_PREFIX = 'imperio-criminal-';
  const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const MAX_GUESTS = 4;
  const CHUNK = 14000;
  const SILENCE_MS = 20000;
  const COPY_MS = 90000; // Cada cuánto le llega a un invitado la copia de la partida (core/relay.js). Por el camino de reserva, menos

  function randomToken(len) {
    const bytes = crypto.getRandomValues(new Uint8Array(len));
    return Array.from(bytes, (b) => CODE_CHARS[b % CODE_CHARS.length]).join('');
  }

  const newCode = () => randomToken(6);
  const cleanCode = (raw) => String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);

  // --- SEÑALIZACIÓN ---
  function openSignal(id, token, handlers) {
    let ws = null;
    let beat = null;
    let closed = false;

    function start() {
      ws = new WebSocket(`${SIGNAL_URL}&id=${encodeURIComponent(id)}&token=${encodeURIComponent(token)}`);
      ws.onmessage = (e) => {
        let msg;
        try {
          msg = JSON.parse(e.data);
        } catch (_) {
          return;
        }
        if (msg.type === 'OPEN') {
          clearInterval(beat);
          beat = setInterval(() => ws.readyState === 1 && ws.send('{"type":"HEARTBEAT"}'), 5000);
        }
        handlers.onMessage(msg);
      };
      ws.onclose = () => {
        clearInterval(beat);
        if (!closed) handlers.onDrop();
      };
    }
    start();
    return {
      send: (type, dst, payload) => ws.readyState === 1 && ws.send(JSON.stringify({ type, dst, payload })),
      restart: () => !closed && start(),
      close: () => {
        closed = true;
        clearInterval(beat);
        ws.close();
      },
    };
  }

  // --- CANAL DE DATOS (parte los mensajes grandes en trozos) ---
  function wrapChannel(pc, dc, handlers) {
    let ended = false;
    let nextId = 1;
    const chunk = dc.chunk || CHUNK;
    const partial = new Map();
    const link = { lastSeen: Date.now(), slow: !!dc.chunk, send, close };

    function end() {
      if (ended) return;
      ended = true;
      clearInterval(watch);
      try {
        dc.close();
        pc.close();
      } catch (_) {}
      handlers.onClose(link);
    }

    function send(obj) {
      if (ended || dc.readyState !== 'open') return false;
      const text = JSON.stringify(obj);
      try {
        if (text.length <= chunk) dc.send(text);
        else {
          const id = nextId++;
          const total = Math.ceil(text.length / chunk);
          for (let i = 0; i < total; i++) {
            dc.send(JSON.stringify({ c: id, i, n: total, d: text.slice(i * chunk, (i + 1) * chunk) }));
          }
        }
        return true;
      } catch (_) {
        return false;
      }
    }

    function close() {
      // Deja salir los últimos mensajes antes de cortar
      setTimeout(end, 150);
    }

    dc.onmessage = (e) => {
      link.lastSeen = Date.now();
      if (typeof e.data !== 'string' || e.data.length > chunk * 8) return;
      let msg;
      try {
        msg = JSON.parse(e.data);
        if (msg && msg.c) {
          if (!handlers.allowChunks || msg.n > 400) return;
          const parts = partial.get(msg.c) || [];
          parts[msg.i] = msg.d;
          partial.set(msg.c, parts);
          if (msg.i !== msg.n - 1) return;
          partial.delete(msg.c);
          msg = JSON.parse(parts.join(''));
        }
      } catch (_) {
        return;
      }
      if (msg && typeof msg.t === 'string') handlers.onMessage(link, msg);
    };
    dc.onclose = end;
    pc.addEventListener('connectionstatechange', () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') end();
    });
    const watch = setInterval(() => Date.now() - link.lastSeen > SILENCE_MS && end(), 3000);
    return link;
  }

  // El camino de reserva no tiene conexión WebRTC debajo
  const NO_PC = { connectionState: 'connected', close() {}, addEventListener() {} };

  function createPeer(signal, remoteId, connId) {
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    const waiting = [];
    let ready = false;
    pc.onicecandidate = (e) => {
      if (e.candidate) signal.send('CANDIDATE', remoteId, { candidate: e.candidate, type: 'data', connectionId: connId });
    };
    return {
      pc,
      async setRemote(desc) {
        await pc.setRemoteDescription(desc);
        ready = true;
        for (const c of waiting.splice(0)) await pc.addIceCandidate(c).catch(() => {});
      },
      addCandidate(c) {
        if (ready) pc.addIceCandidate(c).catch(() => {});
        else if (waiting.length < 60) waiting.push(c);
      },
    };
  }

  // =========================================================================
  // ANFITRIÓN
  // =========================================================================
  let host = null;

  function hostToken() {
    let t = localStorage.getItem('ic_host_token');
    if (!t) {
      t = randomToken(16);
      localStorage.setItem('ic_host_token', t);
    }
    return t;
  }

  // cb: { getState, isPlaying(), play(), pause(), onStatus(status, texto), onChange(), onNotice(texto, tipo) }
  // Entrar tiene dos pasos: conectarse a la sala y, al darle a listo, pasar a la partida.
  function startHost(code, cb) {
    stopHost();
    const h = { code, cb, guests: new Map(), peers: new Map(), status: 'connecting', retry: null, ready: cb.isPlaying() };
    host = h;
    h.sleep = IC.Bridge.stayAwake();
    // Mantiene viva la conexión de quien espera en la sala (dentro de la partida ya lo hace hostTick)
    h.beat = setInterval(() => h.guests.forEach((link) => !link.inGame && link.send({ t: 'beat' })), 4000);
    const setStatus = (status, text) => {
      if (host !== h) return;
      h.status = status;
      cb.onStatus(status, text || '');
    };

    h.doors = new Map();
    h.shutDoor = IC.Bridge.listen(code, (card) => answerDoor(h, card));
    h.signal = openSignal(ID_PREFIX + code, hostToken(), {
      onMessage: (msg) => {
        if (host !== h) return;
        if (msg.type === 'OPEN' || msg.type === 'ID-TAKEN') h.taken = msg.type === 'ID-TAKEN';
        if (msg.type === 'OPEN') setStatus('open');
        else if (msg.type === 'ID-TAKEN') setStatus('connecting', 'El código está ocupado. Si otra persona tiene abierta esta partida, entra tú en la suya. Reintentando...');
        else if (msg.type === 'ERROR' || msg.type === 'INVALID-KEY') setStatus('error', 'El servidor de encuentro rechazó la conexión.');
        else if (msg.type === 'OFFER' && msg.payload && msg.payload.sdp) acceptOffer(h, msg);
        else if (msg.type === 'CANDIDATE' && msg.payload) {
          const peer = h.peers.get(`${msg.src}|${msg.payload.connectionId}`);
          if (peer) peer.addCandidate(msg.payload.candidate);
        }
      },
      onDrop: () => {
        if (host !== h) return;
        // Los invitados que ya están dentro siguen jugando: solo se pierde la puerta de entrada
        setStatus('connecting', 'Reconectando con el servidor de encuentro...');
        clearTimeout(h.retry);
        h.retry = setTimeout(() => h.signal.restart(), 4000);
      },
    });
  }

  // Lo que pasa cuando ya se oyen: tiene 10 s para presentarse
  function attachGuest(h, pc, dc, onGone) {
    const link = wrapChannel(pc, dc, {
      onMessage: (l, m) => onGuestMessage(h, l, m),
      onClose: (l) => {
        onGone();
        dropGuest(h, l);
      },
    });
    setTimeout(() => !link.pid && link.close(), 10000);
  }

  // Alguien llama por el camino de reserva. Insiste hasta que se le contesta: siempre la misma respuesta
  function answerDoor(h, card) {
    if (host !== h || h.taken) return null;
    const known = h.doors.get(card.t);
    if (known) return known;
    if (h.doors.size >= MAX_GUESTS * 3) return null;
    const answer = (async () => {
      const keys = await IC.Bridge.newKeys(card.t);
      const secret = await IC.Bridge.agree(keys, card);
      if (host !== h) return null;
      IC.Bridge.open('h', card.t, secret, !!card.z && IC.Bridge.canZip(), { onOpen: (dc) => (host === h ? attachGuest(h, NO_PC, dc, () => {}) : dc.close()) });
      return keys.card;
    })().catch(() => null);
    h.doors.set(card.t, answer);
    setTimeout(() => h.doors.delete(card.t), 40000);
    return answer;
  }

  async function acceptOffer(h, msg) {
    if (h.peers.size >= MAX_GUESTS * 3) return;
    const key = `${msg.src}|${msg.payload.connectionId}`;
    const peer = createPeer(h.signal, msg.src, msg.payload.connectionId);
    h.peers.set(key, peer);
    peer.pc.addEventListener('connectionstatechange', () => {
      if (['failed', 'closed'].includes(peer.pc.connectionState)) h.peers.delete(key);
    });
    peer.pc.ondatachannel = (e) => attachGuest(h, peer.pc, e.channel, () => h.peers.delete(key));
    try {
      await peer.setRemote(msg.payload.sdp);
      await peer.pc.setLocalDescription(await peer.pc.createAnswer());
      // Ni un campo de más: el servidor corta la conexión a quien manda algo que no es del protocolo PeerJS
      h.signal.send('ANSWER', msg.src, { sdp: peer.pc.localDescription, type: 'data', connectionId: msg.payload.connectionId });
    } catch (err) {
      console.warn('No se pudo aceptar a un invitado', err);
      h.peers.delete(key);
      peer.pc.close();
    }
  }

  function onGuestMessage(h, link, msg) {
    if (host !== h) return;
    // Pasar una partida a otro aparato (ui/menu.js): se manda entera y ya está
    if (h.cb.give) {
      if (msg.t === 'hello' && msg.take && !link.pid) {
        link.pid = 'otro aparato';
        link.send({ t: 'save', d: h.cb.give() });
      } else if (msg.t === 'hello') {
        link.send({ t: 'bye', reason: 'Ese código es para pasar una partida de un aparato a otro. Usa «Traer una partida de otro aparato».' });
        link.close();
      } else if (msg.t === 'got') h.cb.onGiven();
      return;
    }
    if (msg.t === 'hello' && msg.take) {
      link.send({ t: 'bye', reason: 'Ese código es para jugar juntos. Usa «Unirme a la partida de otro».' });
      return link.close();
    }
    const state = h.cb.getState();
    if (msg.t === 'hello' && !link.pid) {
      if (typeof msg.pid !== 'string' || !/^[A-Z0-9]{16}$/.test(msg.pid)) return link.close();
      const old = h.guests.get(msg.pid);
      if (!old && h.guests.size >= MAX_GUESTS) {
        link.send({ t: 'bye', reason: 'La partida está llena.' });
        return link.close();
      }
      if (old) {
        old.replaced = true;
        old.send({ t: 'bye', reason: 'Has entrado desde otra ventana.' });
        old.close();
      }
      link.pid = msg.pid;
      link.name = IC.Coop.cleanName(msg.name) || 'Invitado';
      link.face = IC.Face.clean(msg.face);
      link.ready = !!msg.ready;
      link.inGame = false;
      link.sent = new Map();
      link.budget = 20;
      IC.Talk.setOld(msg.pid, !msg.chat);
      link.behind = IC.Fresh.compare(msg.ver); // Quién de los dos tiene el juego sin actualizar
      h.guests.set(msg.pid, link);
      link.send({ t: 'welcome', now: IC.State.nowSec(), ver: IC.Fresh.version });
      IC.Fresh.met(link.pid, link.behind, link.name);
      if (!link.ready) h.cb.onNotice(`👥 ${link.name} está en la sala.`, 'info');
      updateRoom(h);
      return;
    }
    if (!link.pid || h.guests.get(link.pid) !== link) return;
    if (msg.t === 'ready' && !link.inGame) {
      link.ready = !!msg.v;
      updateRoom(h);
    } else if (msg.t === 'iam' && !link.inGame) {
      // Ya jugaba en esta partida desde otro aparato y elige a su personaje
      if (Array.from(h.guests.values()).some((l) => l !== link && IC.Talk.idOf(l.pid) === msg.id)) return;
      if (!IC.Relay.claim(state, link.pid, msg.id)) return;
      IC.State.saveState(state);
      h.cb.onNotice(`👥 ${link.name} sigue con ${state.coop.profiles[link.pid].name}.`, 'info');
      updateRoom(h);
    } else if (msg.t === 'act' && link.inGame) {
      link.budget -= 1;
      const res =
        link.budget < 0
          ? { ok: false, message: 'Demasiado rápido, espera un segundo.' }
          : IC.Coop.handleRemoteAction(state, link.pid, msg.n, msg.a);
      IC.State.saveState(state);
      sendSnapshot(link, state);
      if (IC.Duo.changed()) h.guests.forEach((other) => other !== link && other.inGame && sendSnapshot(other, state));
      link.send({ t: 'res', id: msg.id, res });
      h.cb.onChange();
    } else if (/^(say|seen|react|write)$/.test(msg.t) && link.inGame) {
      link.budget -= 1;
      if (link.budget < 0 || !IC.Talk.hear(state, link.pid, msg)) return;
      if (msg.t !== 'write') IC.State.saveState(state); // Que alguien esté escribiendo no se guarda
      pushTalk();
      h.cb.onTalk();
    } else if (msg.t === 'leave') link.close();
  }

  // Quién está en la sala y quién está listo. Decide cuándo empieza la partida y cuándo se pausa.
  function updateRoom(h) {
    if (host !== h) return;
    const links = Array.from(h.guests.values());
    const coopOnly = h.cb.getState().meta.mode === 'coop';
    if (!h.cb.isPlaying() && h.ready && links.length > 0 && links.every((l) => l.ready)) h.cb.play();
    if (h.cb.isPlaying()) {
      links.forEach((link) => {
        if (!link.ready || link.inGame) return;
        const state = h.cb.getState();
        IC.Coop.connect(state, link.pid, link.name, link.face);
        link.inGame = true;
        sendSnapshot(link, state);
        link.copyAt = Date.now() + 5000;
        h.cb.onNotice(`👥 ${link.name} ha entrado en la partida.`, 'success');
      });
      // Una partida solo cooperativa no avanza si te quedas sin compañía
      if (coopOnly && IC.Coop.onlineCount() === 0) {
        h.ready = false;
        h.cb.pause();
      }
    }
    h.guests.forEach((link) => !link.inGame && link.send({ t: 'room', room: buildRoom(h, link) }));
    h.cb.onChange();
  }

  function buildRoom(h, forLink) {
    const state = h.cb.getState();
    const players = [{ name: state.coop.hostName || 'Anfitrión', face: state.face || '', ready: h.ready, inGame: h.cb.isPlaying(), you: !forLink }];
    // Los personajes que ahora no lleva nadie, por si quien entra es uno de ellos con otro aparato
    const taken = new Set(Array.from(h.guests.keys()));
    const chars = forLink ? IC.Relay.people(state).filter((p) => p.id !== 'host' && !taken.has(p.pid)).map((p) => ({ id: p.id, name: p.name, face: p.face })) : [];
    const own = forLink && state.coop.profiles[forLink.pid];
    h.guests.forEach((l) => players.push({ name: l.name, face: l.face || '', ready: l.ready, inGame: l.inGame, you: l === forLink }));
    return { gameName: state.meta.name, players, chars, as: own ? own.name : '' };
  }

  function setHostReady(v) {
    if (!host) return;
    host.ready = !!v;
    updateRoom(host);
  }

  function dropGuest(h, link) {
    if (!link.pid || link.replaced || h.guests.get(link.pid) !== link) return;
    h.guests.delete(link.pid);
    if (!link.inGame) {
      updateRoom(h);
      return;
    }
    link.inGame = false;
    const state = h.cb.getState();
    const name = state.coop.profiles[link.pid].name;
    const moved = IC.Coop.disconnect(state, link.pid);
    IC.State.saveState(state);
    h.cb.onNotice(`👥 ${name} ha salido${moved > 0 ? ` y te deja ${moved} contacto(s)` : ''}.`, 'info');
    updateRoom(h);
  }

  const sendSnapshot = (link, state) => sendParts(link, IC.Coop.snapshotFor(state, link.pid));

  // La partida entera, para que un invitado pueda seguirla aunque quien la abre no esté. Se puede quitar en la ventana de cooperativo
  function sendCopy(link, state) {
    link.copyAt = Date.now() + (link.slow ? COPY_MS * 3 : COPY_MS);
    if (state.coop.share === false || link.copied === state.meta.savedAt) return;
    const text = IC.State.saveText(state.meta.id);
    if (text && link.send({ t: 'copy', d: text })) link.copied = state.meta.savedAt;
  }

  // Lo que se ha escrito en el chat, sin esperar al siguiente segundo. Y si estáis en un encargo entre dos, todo
  function pushTalk() {
    if (!host) return;
    const state = host.cb.getState();
    const all = IC.Duo.changed();
    host.guests.forEach((link) => link.inGame && (all ? sendSnapshot(link, state) : sendParts(link, IC.Talk.partsFor(state, link.pid))));
  }

  // Solo viaja lo que ha cambiado desde la última vez
  function sendParts(link, parts) {
    const changed = {};
    let any = false;
    Object.keys(parts).forEach((k) => {
      if (link.sent.get(k) === parts[k]) return;
      changed[k] = parts[k];
      any = true;
    });
    if (any && link.send({ t: 'snap', k: changed })) {
      Object.keys(changed).forEach((k) => link.sent.set(k, changed[k]));
    }
  }

  // Cada segundo: avanza a los invitados y les envía lo que haya cambiado
  function hostTick(now, worldSummary) {
    if (!host || host.guests.size === 0) return;
    const state = host.cb.getState();
    // Con el tiempo parado nadie avanza, pero los invitados siguen viendo lo que se haga
    const results = worldSummary ? IC.Coop.tickGuests(state, now) : Array.from(host.guests.keys()).map((pid) => ({ pid, summary: {} }));
    results.forEach(({ pid, summary }) => {
      const link = host.guests.get(pid);
      if (!link || !link.inGame) return;
      link.budget = 20;
      link.send({ t: 'clock', now, scale: state.timeScale });
      if (worldSummary && !summary.plantAlert && worldSummary.plantAlert) summary.plantAlert = worldSummary.plantAlert;
      // Lo que escribe El Pirri os llega a todos: que os suene a todos
      if (worldSummary && !summary.newPhoneMsg && worldSummary.forGuests) summary.newPhoneMsg = worldSummary.forGuests;
      sendSnapshot(link, state);
      if (Date.now() >= link.copyAt) sendCopy(link, state);
      const s = {
        arrivedLocation: summary.arrivedLocation,
        newPhoneMsg: summary.newPhoneMsg,
        plantAlert: summary.plantAlert,
        trainingDone: summary.trainingDone,
        skillUps: summary.skillUps,
        patrol: summary.patrol,
        streetPayout: summary.streetPayout,
        raidTriggered: !!summary.raidTriggered,
      };
      if (s.arrivedLocation || s.newPhoneMsg || s.plantAlert || s.streetPayout || s.raidTriggered || s.trainingDone || s.skillUps || s.patrol) link.send({ t: 'sum', s });
      else link.send({ t: 'beat' });
    });
  }

  function kick(pid) {
    const link = host && host.guests.get(pid);
    if (!link) return;
    link.send({ t: 'bye', reason: 'El anfitrión te ha sacado de la partida.' });
    link.close();
  }

  function stopHost() {
    if (!host) return;
    const h = host;
    host = null; // Al cerrar no se pausa ni se reorganiza la sala
    clearTimeout(h.retry);
    clearInterval(h.beat);
    h.sleep();
    h.guests.forEach((link) => {
      link.send({ t: 'bye', reason: 'El anfitrión ha cerrado la partida.' });
      dropGuest(h, link);
      link.close();
    });
    h.shutDoor();
    h.signal.close();
    h.cb.onStatus('off', '');
  }

  // =========================================================================
  // INVITADO
  // =========================================================================
  let guest = null;

  const newPlayerId = () => randomToken(16);
  function playerId() {
    let id = localStorage.getItem('ic_player_id');
    if (!id || !/^[A-Z0-9]{16}$/.test(id)) {
      id = randomToken(16);
      localStorage.setItem('ic_player_id', id);
    }
    return id;
  }

  // cb: { getFace(), onStatus(texto), onRoom(sala), onSnapshot(partes), onSummary(s), onEnd(motivo) }
  function joinGame(code, name, cb) {
    leaveGame();
    IC.Talk.reset();
    const g = { code, name, cb, pending: new Map(), nextId: 1, joined: false, ready: false, tries: 0, link: null };
    guest = g;
    connectGuest(g);
  }

  function connectGuest(g) {
    const hostId = ID_PREFIX + g.code;
    let connId = '';
    let peer = null;
    let settled = false;
    let bridge = null;
    let answered = false;
    let drops = 0;
    let hangUp = () => {};
    let why = ''; // Lo último que dijo el servidor de encuentro, por si tampoco se entra por el otro camino
    g.tries += 1;

    // La primera de las dos vías que se abra es la que vale
    const enter = (pc, dc, viaBridge) => {
      if (settled || guest !== g) return dc.close();
      settled = true;
      clearTimeout(timer);
      clearTimeout(byDoor);
      hangUp();
      signal.close();
      if (viaBridge) {
        if (peer) peer.pc.close();
      } else if (bridge) bridge.close();
      g.viaBridge = !!viaBridge;
      if (g.sleep) g.sleep();
      g.sleep = viaBridge ? IC.Bridge.stayAwake() : null;
      g.link = wrapChannel(pc, dc, {
        allowChunks: true,
        onMessage: (_, m) => onHostMessage(g, m),
        onClose: () => onLinkLost(g),
      });
      g.link.send({ t: 'hello', pid: playerId(), name: g.name, face: g.cb.getFace(), ready: g.ready, take: !!g.cb.onSave, chat: true, ver: IC.Fresh.version });
      g.ping = setInterval(() => g.link && g.link.send({ t: 'ping' }), 5000);
    };

    // El camino de reserva: se llama a la puerta de la sala sin pasar por el servidor de encuentro
    const tryBridge = async () => {
      clearTimeout(byDoor);
      if (settled || guest !== g || knocking || !IC.Bridge.supported()) return;
      knocking = true;
      if (!g.joined && answered) g.cb.onStatus('Vuestras redes no se ven directamente. Probando por otro camino...');
      const keys = await IC.Bridge.newKeys();
      if (settled || guest !== g) return;
      hangUp = IC.Bridge.call(g.code, keys.card, async (card) => {
        const secret = await IC.Bridge.agree(keys, card);
        if (settled || guest !== g) return;
        bridge = IC.Bridge.open('g', keys.card.t, secret, !!card.z && IC.Bridge.canZip(), { onOpen: (dc) => enter(NO_PC, dc, true) });
      });
    };
    let knocking = false;
    // Si la última vez hizo falta, se va directo a él
    const byDoor = setTimeout(tryBridge, g.viaBridge ? 0 : DIRECT_MS);

    // Un tropiezo con el servidor de encuentro no es el final: queda el otro camino, y unos segundos para que contesten
    const stumble = (reason) => {
      if (settled || guest !== g) return;
      why = reason;
      tryBridge();
      if (IC.Bridge.supported()) setTimeout(() => !bridge && !answered && failTry(why), DOOR_MS);
      else failTry(why);
    };

    const failTry = (reason) => {
      if (settled || guest !== g) return;
      settled = true;
      clearTimeout(timer);
      clearTimeout(byDoor);
      hangUp();
      signal.close();
      if (peer) peer.pc.close();
      if (bridge) bridge.close();
      // Si ya estaba dentro, el anfitrión puede estar recargando: se insiste un rato
      if (g.joined && g.tries < 25) {
        g.cb.onStatus('Conexión perdida. Reintentando...');
        setTimeout(() => guest === g && connectGuest(g), 4000);
      } else {
        guest = null;
        g.cb.onEnd(reason);
      }
    };
    const timer = setTimeout(
      () =>
        failTry(
          !answered && !bridge
            ? why || 'La sala no contesta. Comprueba que tu amigo tiene la partida abierta.'
            : !bridge
            ? 'La sala está abierta, pero vuestras redes no se ven directamente y por el otro camino no contesta. Puede que tu amigo tenga el juego sin actualizar: que recargue la página, vuelva a abrir la partida y prueba otra vez.'
            : 'La sala está abierta, pero vuestras redes no se dejan conectar. Probad otra vez o cambiad uno de los dos a otra red (por ejemplo, los datos del móvil).'
        ),
      JOIN_MS
    );

    const signal = openSignal(ID_PREFIX + 'guest-' + randomToken(12), randomToken(12), {
      onMessage: async (msg) => {
        if (guest !== g || settled) return;
        if (msg.type === 'OPEN') {
          if (answered) return;
          if (peer) peer.pc.close();
          connId = 'dc_' + randomToken(10).toLowerCase();
          peer = createPeer(signal, hostId, connId);
          const dc = peer.pc.createDataChannel('game', { ordered: true });
          dc.onopen = () => enter(peer.pc, dc, false);
          await peer.pc.setLocalDescription(await peer.pc.createOffer());
          // El servidor corta la conexión si falta alguno de estos campos del protocolo PeerJS, y también si sobra alguno
          signal.send('OFFER', hostId, { sdp: peer.pc.localDescription, type: 'data', connectionId: connId, label: connId, reliable: true, serialization: 'json' });
        } else if (msg.type === 'ANSWER' && peer && msg.payload) {
          answered = true;
          peer.setRemote(msg.payload.sdp).catch(tryBridge);
        } else if (msg.type === 'CANDIDATE' && peer && msg.payload) peer.addCandidate(msg.payload.candidate);
        else if (msg.type === 'EXPIRE') stumble('No hay ninguna partida abierta con ese código.');
      },
      onDrop: () => {
        // Si ya han contestado, ese servidor no hace más falta
        if (settled || answered || guest !== g) return;
        drops += 1;
        if (drops <= 3) setTimeout(() => !settled && guest === g && signal.restart(), 1500 * drops);
        stumble('No se ha podido entrar en la sala. Comprobad los dos la conexión y probad otra vez en un minuto.');
      },
    });
  }

  function onHostMessage(g, msg) {
    if (guest !== g) return;
    if (msg.t === 'welcome') {
      IC.State.setClock(Number(msg.now) || Date.now() / 1000, 1);
      g.joined = true;
      g.tries = 0;
      g.behind = IC.Fresh.compare(msg.ver);
      IC.Fresh.met('host', g.behind, '');
    } else if (msg.t === 'save' && g.cb.onSave) {
      const link = g.link;
      if (g.cb.onSave(msg.d)) link.send({ t: 'got' });
      endGuest(g);
      link.close();
    } else if (msg.t === 'copy') {
      IC.Relay.keep(msg.d);
    } else if (msg.t === 'room') {
      g.cb.onRoom(msg.room);
    } else if (msg.t === 'snap') {
      const parts = {};
      Object.keys(msg.k).forEach((k) => {
        parts[k] = JSON.parse(msg.k[k]);
      });
      g.cb.onSnapshot(parts);
    } else if (msg.t === 'clock') IC.State.setClock(Number(msg.now) || 0, msg.scale);
    else if (msg.t === 'sum') g.cb.onSummary(msg.s);
    else if (msg.t === 'res') {
      const p = g.pending.get(msg.id);
      g.pending.delete(msg.id);
      // Un botón que la versión de quien ha abierto la partida todavía no conoce
      const res = g.behind === 'them' && msg.res && msg.res.message === 'Acción no permitida.' ? { ok: false, message: 'Esto es nuevo, y quien ha abierto la partida tiene el juego sin actualizar.' } : msg.res;
      if (p) p.forEach((fn) => fn(res));
    } else if (msg.t === 'bye') {
      const link = g.link;
      endGuest(g);
      if (link) link.close();
      g.cb.onEnd(String(msg.reason || 'La partida se ha cerrado.'));
    }
  }

  function setGuestReady(v) {
    if (!guest) return;
    guest.ready = !!v;
    if (guest.link) guest.link.send({ t: 'ready', v: guest.ready });
  }

  function claim(id) {
    if (guest && guest.link) guest.link.send({ t: 'iam', id });
  }

  function endGuest(g) {
    clearInterval(g.ping);
    if (g.sleep) g.sleep();
    g.sleep = null;
    if (guest === g) guest = null;
  }

  function onLinkLost(g) {
    clearInterval(g.ping);
    g.link = null;
    const lost = [...g.pending.values()];
    g.pending.clear();
    if (guest !== g) return;
    g.cb.onStatus('Conexión perdida. Reintentando...');
    // Lo que se quedó sin respuesta: que ninguna pantalla se quede esperando
    lost.forEach((fns) => fns.forEach((fn) => fn({ ok: false, message: 'Se ha cortado la conexión. Cuando vuelva, mira cómo ha quedado.' })));
    setTimeout(() => guest === g && connectGuest(g), 2000);
  }

  // Devuelve un resultado "pendiente": la respuesta real llega con onDone
  function sendAction(name, args) {
    const g = guest;
    if (!g || !g.link) return { ok: false, message: 'Sin conexión con el anfitrión. Reintentando...' };
    const id = g.nextId++;
    const callbacks = [];
    g.pending.set(id, callbacks);
    if (!g.link.send({ t: 'act', id, n: name, a: args })) {
      g.pending.delete(id);
      return { ok: false, message: 'Sin conexión con el anfitrión. Reintentando...' };
    }
    return { ok: true, pending: true, message: '', onDone: (fn) => callbacks.push(fn) };
  }

  // El chat no pasa por las acciones del juego: lleva cualquier texto. Devuelve si ha salido
  const sendTalk = (msg) => !!guest && !!guest.link && !!guest.link.send(msg);

  function leaveGame() {
    const g = guest;
    if (!g) return;
    if (g.link) {
      g.link.send({ t: 'leave' });
      const link = g.link;
      endGuest(g);
      link.close();
    } else endGuest(g);
  }

  IC.Net = {
    MAX_GUESTS,
    newCode,
    newLongCode: () => randomToken(8),
    cleanCode,
    playerId,
    newPlayerId,
    claim,
    startHost,
    stopHost,
    hostTick,
    kick,
    getHost: () => (host ? { code: host.code, status: host.status, ready: host.ready } : null),
    getRoom: () => (host ? buildRoom(host, null) : null),
    getGuest: () => (guest ? { code: guest.code, ready: guest.ready, behind: guest.behind || '' } : null),
    isBehind: (pid) => !!host && host.guests.has(pid) && host.guests.get(pid).behind === 'them',
    setHostReady,
    setGuestReady,
    joinGame,
    leaveGame,
    sendAction,
    sendTalk,
    pushTalk,
  };
})(window);
