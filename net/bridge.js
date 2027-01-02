// Imperio Criminal — net/bridge.js
// Camino de reserva del cooperativo. Hay redes que no dejan que dos navegadores se vean directamente: entonces
// los mensajes pasan por un servidor público de mensajería (MQTT sobre WebSocket).
// Van cifrados de extremo a extremo: las claves se acuerdan al llamar a la puerta y el servidor solo ve bytes.
//
// open() entrega un canal con la misma forma que un RTCDataChannel, para que coopnet.js no note la diferencia.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  // Se prueban todos a la vez y se queda el primero en el que se encuentran los dos
  const SERVERS = ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt'];
  const ROOT = 'imperio-criminal/';
  const CHUNK = 60000;
  const KEEP_ALIVE_S = 180;
  const KIND = { knock: 1, answer: 2, use: 3, data: 4, bye: 5 };

  const utf8 = new TextEncoder();
  const text = new TextDecoder();
  const EC = { name: 'ECDH', namedCurve: 'P-256' };
  const canZip = () => typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';
  const supported = () => !!(global.crypto && crypto.subtle && global.WebSocket);
  const hex = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, '0')).join('');
  const toB64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

  function join(a, b) {
    const out = new Uint8Array(a.length + b.length);
    out.set(a);
    out.set(b, a.length);
    return out;
  }

  // --- CLAVES ---
  // card es lo que se manda al otro: clave pública, buzón y si sabe descomprimir
  async function newKeys(topic) {
    const pair = await crypto.subtle.generateKey(EC, false, ['deriveKey']);
    return { pair, card: { k: toB64(await crypto.subtle.exportKey('raw', pair.publicKey)), t: topic || hex(16), z: canZip() } };
  }

  const validCard = (c) => !!c && typeof c === 'object' && typeof c.k === 'string' && c.k.length < 200 && /^[0-9a-f]{32}$/.test(c.t);

  async function agree(keys, card) {
    const theirs = await crypto.subtle.importKey('raw', fromB64(card.k), EC, false, []);
    return crypto.subtle.deriveKey({ name: 'ECDH', public: theirs }, keys.pair.privateKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }

  // --- MQTT 3.1.1, LO JUSTO: entrar, suscribirse a un buzón, publicar y recibir ---
  const field = (s) => {
    const b = utf8.encode(s);
    return [b.length >> 8, b.length & 255, ...b];
  };

  function packet(head, body, tail) {
    const size = [];
    let n = body.length + (tail ? tail.length : 0);
    do {
      const d = n % 128;
      n = Math.floor(n / 128);
      size.push(n ? d | 128 : d);
    } while (n);
    const start = Uint8Array.from([head, ...size, ...body]);
    return tail ? join(start, tail) : start;
  }

  function mailbox(url, inbox, on) {
    let ws;
    let buf = new Uint8Array(0);
    let beat = null;
    let down = false;
    const line = {
      publish: (topic, bytes) => {
        if (ws.readyState !== 1) return false;
        ws.send(packet(0x30, field(topic), bytes));
        return true;
      },
      close: () => {
        fall();
        try {
          ws.close();
        } catch (_) {}
      },
    };
    function fall() {
      if (down) return;
      down = true;
      clearInterval(beat);
      on.down(line);
    }
    function handle(type, body) {
      if (type === 2) {
        if (body[1] !== 0) return line.close();
        ws.send(packet(0x82, [0, 1, ...field(inbox), 0]));
        beat = setInterval(() => ws.readyState === 1 && ws.send(Uint8Array.from([0xc0, 0])), 20000);
      } else if (type === 9) on.ready(line);
      else if (type === 3) on.frame(line, body.slice(2 + (body[0] << 8) + body[1]));
    }
    try {
      ws = new WebSocket(url, 'mqtt');
    } catch (_) {
      setTimeout(fall, 0);
      ws = { readyState: 3, close() {}, send() {} };
      return line;
    }
    ws.binaryType = 'arraybuffer';
    ws.onopen = () => ws.send(packet(0x10, [...field('MQTT'), 4, 2, KEEP_ALIVE_S >> 8, KEEP_ALIVE_S & 255, ...field(`ic${hex(8)}`)]));
    ws.onclose = fall;
    ws.onmessage = (e) => {
      buf = buf.length ? join(buf, new Uint8Array(e.data)) : new Uint8Array(e.data);
      while (!down) {
        let i = 1;
        let size = 0;
        let mul = 1;
        let more = true;
        while (more) {
          if (i >= buf.length || i > 4) return;
          size += (buf[i] & 127) * mul;
          mul *= 128;
          more = buf[i++] > 127;
        }
        if (buf.length < i + size) return;
        const type = buf[0] >> 4;
        const body = buf.slice(i, i + size);
        buf = buf.slice(i + size);
        handle(type, body);
        if (!buf.length) return;
      }
    };
    return line;
  }

  async function pipe(bytes, stream) {
    return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
  }

  // --- EL CANAL ---
  // role: 'h' anfitrión, 'g' invitado. cb: { onOpen(dc), onFail() }
  function open(role, topic, key, zip, cb) {
    const inbox = `${ROOT}${topic}/${role}`;
    const outbox = `${ROOT}${topic}/${role === 'h' ? 'g' : 'h'}`;
    // Quién lo manda va firmado: nadie puede devolverte tus propios mensajes
    const mine = utf8.encode(role);
    const theirs = utf8.encode(role === 'h' ? 'g' : 'h');
    let chosen = null;
    let ended = false;
    let outSeq = 0;
    let inSeq = 0;
    let sending = Promise.resolve();
    let reading = Promise.resolve();
    let knock = null;
    let fallen = 0;
    const ready = new Set();
    const dc = { readyState: 'connecting', chunk: CHUNK, onmessage: null, onclose: null, send, close: end };

    async function seal(kind, seq, str) {
      let body = utf8.encode(str || '');
      const small = zip && body.length > 400;
      if (small) body = await pipe(body, new CompressionStream('deflate'));
      const plain = new Uint8Array(6 + body.length);
      plain[0] = kind;
      plain[1] = small ? 1 : 0;
      new DataView(plain.buffer).setUint32(2, seq);
      plain.set(body, 6);
      const iv = crypto.getRandomValues(new Uint8Array(12));
      return join(iv, new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: mine }, key, plain)));
    }

    const post = (line, kind) => seal(kind, 0).then((f) => line.publish(outbox, f)).catch(() => {});

    function send(str) {
      const seq = outSeq++;
      sending = sending.then(async () => {
        if (chosen) chosen.publish(outbox, await seal(KIND.data, seq, str));
      }).catch(end);
    }

    function opened(line) {
      chosen = line;
      clearInterval(knock);
      clearTimeout(limit);
      dc.readyState = 'open';
      lines.forEach((l) => l !== line && l.close());
      cb.onOpen(dc);
    }

    async function read(line, bytes) {
      if (ended || bytes.length < 34) return;
      let plain;
      try {
        plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12), additionalData: theirs }, key, bytes.slice(12)));
      } catch (_) {
        return; // No es de la otra persona
      }
      const kind = plain[0];
      if (kind === KIND.knock) {
        if (role === 'h' && !chosen) await post(line, KIND.answer);
      } else if (kind === KIND.answer) {
        if (role !== 'g' || chosen) return;
        await post(line, KIND.use);
        if (!ended && !chosen) opened(line);
      } else if (kind === KIND.use) {
        if (role === 'h' && !chosen) opened(line);
      } else if (line !== chosen) {
        return;
      } else if (kind === KIND.bye) end();
      else if (kind === KIND.data) {
        // Si se ha perdido un mensaje es mejor volver a entrar que seguir con la partida a medias
        if (new DataView(plain.buffer).getUint32(2) !== inSeq) return end();
        inSeq += 1;
        const body = plain.slice(6);
        const str = text.decode(plain[1] ? await pipe(body, new DecompressionStream('deflate')) : body);
        if (dc.onmessage) dc.onmessage({ data: str });
      }
    }

    function end() {
      if (ended) return;
      ended = true;
      clearInterval(knock);
      clearTimeout(limit);
      const was = dc.readyState;
      dc.readyState = 'closed';
      const quit = () => lines.forEach((l) => l.close());
      // Deja salir lo último y avisa antes de colgar
      if (chosen) sending.then(() => post(chosen, KIND.bye)).then(() => setTimeout(quit, 120), quit);
      else quit();
      if (was === 'open') {
        if (dc.onclose) dc.onclose();
      } else if (cb.onFail) cb.onFail();
    }

    const limit = setTimeout(end, 22000);
    const lines = SERVERS.map((url) =>
      mailbox(url, inbox, {
        ready: (line) => {
          ready.add(line);
          if (role === 'g' && !chosen) post(line, KIND.knock);
        },
        frame: (line, bytes) => {
          reading = reading.then(() => read(line, bytes)).catch(end);
        },
        down: (line) => {
          ready.delete(line);
          fallen += 1;
          if (line === chosen || (!chosen && fallen === SERVERS.length)) end();
        },
      })
    );
    // El otro puede tardar un poco más en llegar al buzón: se insiste
    if (role === 'g') knock = setInterval(() => ready.forEach((l) => post(l, KIND.knock)), 1200);
    return dc;
  }

  // --- LA PUERTA ---
  // Con el código de la sala se llega a un buzón común: quien quiere entrar deja su tarjeta y quien ha abierto
  // la partida le contesta con la suya. Así el camino de reserva no depende del servidor de encuentro.
  async function doorOf(code) {
    const h = await crypto.subtle.digest('SHA-256', utf8.encode(`imperio-criminal puerta ${code}`));
    return `${ROOT}puerta/${Array.from(new Uint8Array(h).slice(0, 16), (b) => b.toString(16).padStart(2, '0')).join('')}`;
  }

  const cardBytes = (card) => utf8.encode(JSON.stringify(card));
  function cardOf(bytes) {
    try {
      const c = bytes.length < 600 ? JSON.parse(text.decode(bytes)) : null;
      return validCard(c) ? c : null;
    } catch (_) {
      return null;
    }
  }

  // Quien ha abierto la sala. onCall(card) devuelve la tarjeta con la que se contesta, o nada. Devuelve cómo cerrarla
  function listen(code, onCall) {
    if (!supported()) return () => {};
    const lines = new Map();
    let shut = false;
    doorOf(code).then((door) => {
      const start = (url) => {
        if (shut) return;
        lines.set(url, mailbox(url, door, {
          ready: () => {},
          frame: async (line, bytes) => {
            const card = cardOf(bytes);
            const mine = card && !shut && (await onCall(card));
            if (mine) line.publish(`${ROOT}${card.t}/p`, cardBytes(mine));
          },
          down: () => setTimeout(() => start(url), 8000),
        }));
      };
      SERVERS.forEach(start);
    }).catch(() => {});
    return () => {
      shut = true;
      lines.forEach((l) => l.close());
    };
  }

  // Quien quiere entrar: llama hasta que le contestan una vez. Devuelve cómo dejarlo
  function call(code, card, onAnswer) {
    let shut = false;
    let lines = [];
    let knock = null;
    const stop = () => {
      shut = true;
      clearInterval(knock);
      lines.forEach((l) => l.close());
    };
    doorOf(code).then((door) => {
      if (shut) return;
      const ready = new Set();
      const ring = (l) => l.publish(door, cardBytes(card));
      lines = SERVERS.map((url) => mailbox(url, `${ROOT}${card.t}/p`, {
        ready: (line) => {
          ready.add(line);
          ring(line);
        },
        frame: (_, bytes) => {
          const theirs = cardOf(bytes);
          if (!theirs || shut) return;
          stop();
          onAnswer(theirs);
        },
        down: (line) => ready.delete(line),
      }));
      knock = setInterval(() => ready.forEach(ring), 2000);
    }).catch(() => {});
    return stop;
  }

  // Los navegadores casi paran las pestañas que llevan minutos en segundo plano, salvo que tengan una conexión
  // WebRTC abierta. Una consigo mismo basta para que la sala siga viva mientras miras otra ventana.
  function stayAwake() {
    if (!global.RTCPeerConnection) return () => {};
    const a = new RTCPeerConnection();
    const b = new RTCPeerConnection();
    a.onicecandidate = (e) => e.candidate && b.addIceCandidate(e.candidate).catch(() => {});
    b.onicecandidate = (e) => e.candidate && a.addIceCandidate(e.candidate).catch(() => {});
    a.createDataChannel('despierta');
    (async () => {
      await a.setLocalDescription(await a.createOffer());
      await b.setRemoteDescription(a.localDescription);
      await b.setLocalDescription(await b.createAnswer());
      await a.setRemoteDescription(b.localDescription);
    })().catch(() => {});
    return () => {
      a.close();
      b.close();
    };
  }

  IC.Bridge = { supported, newKeys, agree, open, listen, call, stayAwake, canZip };
})(window);
