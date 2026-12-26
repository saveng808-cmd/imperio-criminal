// Imperio Criminal — core/talk.js
// El chat entre quienes jugáis juntos: las conversaciones de dos en dos y, desde que sois tres, el grupo.
//
// Todo se guarda en la partida de quien la abre (state.coop.chat) y a cada invitado le llega solo lo suyo. Entre
// jugadores se usa una seña corta (idOf): el código de un invitado es la llave de su perfil y no sale de aquí.
//
//   Un mensaje es { n, from, text, v }: su número, quién lo manda ('' si es un aviso del juego), qué dice y a qué hora del
//   juego. Además puede llevar a: 1 (lo ha mandado el juego por esa persona, core/tell.js), k (de qué va), r (de qué
//   encargo habla o a qué se reta), p (el parte de la mañana, core/day.js), e (cuántas veces se ha completado: «He regado la Amnesia» pasa a ser «... y la OG Kush»), q (a qué
//   mensaje contesta: { n, from, text }) y x (cómo han reaccionado: { quién: emoticono }).

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const HOST = 'host';
  const GROUP = 'grupo';
  const KEEP = 150; // Mensajes que se guardan de cada conversación
  const MAX = 500; // Letras de un mensaje
  const ROWS = 12; // Líneas de un mensaje
  const QUEUE = 10; // Mensajes que puede tener un invitado esperando a que vuelva la conexión
  const CITE = 90; // Letras que se guardan del mensaje al que se contesta
  const WRITING = 5000; // Cuánto dura «escribiendo...» desde la última tecla
  const PART = 'talk:'; // Los mensajes de cada conversación le llegan al invitado en un trozo con este nombre delante

  const old = new Set(); // Invitados que han entrado con una versión del juego sin chat
  const writing = {}; // Quién está escribiendo ahora, por su seña: { to, until }. No se guarda en la partida
  let outbox = []; // Lo que ha escrito un invitado y al anfitrión aún no le consta
  let lastId = 0;

  const idOf = (pid) => (pid === HOST ? HOST : `j${IC.State.hashString(`seña:${pid}`).toString(36)}`);
  const keyOf = (a, b) => (b === GROUP ? GROUP : [a, b].sort().join('+'));

  function clean(raw) {
    const rows = String(raw === null || raw === undefined ? '' : raw)
      .replace(/\r\n?/g, '\n')
      .replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200b\u200e\u200f\u2028-\u202e\u2060\u2066-\u2069]/g, ' ')
      .replace(/ *\n */g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
      .split('\n');
    const text = rows.length > ROWS ? rows.slice(0, ROWS - 1).concat(rows.slice(ROWS - 1).join(' ')).join('\n') : rows.join('\n');
    return text.slice(0, MAX).replace(/[\ud800-\udbff]$/, '').trim(); // Sin dejar un emoji partido por la mitad
  }

  // De qué va un mensaje: { k, r }. Viene de otro navegador, así que solo se guarda si tiene buena pinta
  function aboutOf(raw) {
    const out = {};
    if (raw && typeof raw.k === 'string' && /^[a-z-]{1,20}$/.test(raw.k)) {
      out.k = raw.k;
      if (typeof raw.r === 'string' && /^[\w.:-]{1,60}$/.test(raw.r)) out.r = raw.r;
    }
    return out;
  }

  // El mensaje al que se contesta, en corto. Se copia para que siga ahí aunque el original se borre por antiguo
  function citeOf(list, n) {
    const m = Number.isSafeInteger(n) && list.find((x) => x.n === n && x.from);
    if (!m) return {};
    const text = m.text.length > CITE ? `${m.text.slice(0, CITE - 3).replace(/[\ud800-\udbff]$/, '').trim()}...` : m.text;
    return { q: { n, from: m.from, text } };
  }

  // --- LO QUE SE GUARDA ---
  function chatOf(state) {
    const coop = IC.Coop.ensureCoop(state);
    if (!coop.chat || typeof coop.chat !== 'object') coop.chat = {};
    const c = coop.chat;
    if (!Number.isSafeInteger(c.n)) c.n = 0;
    // lines: los mensajes. seen: hasta dónde ha leído cada uno. got: lo último que le consta de cada invitado. names: cómo se llamaba
    ['lines', 'seen', 'got', 'names'].forEach((k) => {
      if (!c[k] || typeof c[k] !== 'object') c[k] = {};
    });
    return c;
  }
  const linesOf = (chat, key) => (Array.isArray(chat.lines[key]) ? chat.lines[key] : []);

  // Quien abre la partida y todos los que han entrado alguna vez, en el orden en que llegaron
  function everyone(state) {
    const { hostName, profiles } = IC.Coop.ensureCoop(state);
    const all = [{ id: HOST, name: hostName || 'Anfitrión', face: IC.Coop.faceOf(state, HOST), on: true, old: false }].concat(
      Object.keys(profiles).map((pid) => ({ id: idOf(pid), name: profiles[pid].name, face: IC.Coop.faceOf(state, pid), on: IC.Coop.isOnline(pid), old: old.has(pid) }))
    );
    const best = all.find((p) => p.id === IC.Day.crownOf(state));
    if (best) best.crown = true; // Ganó el último reto
    return all;
  }

  function push(state, key, line) {
    const chat = chatOf(state);
    const list = linesOf(chat, key);
    chat.n += 1;
    list.push(Object.assign({ n: chat.n }, line, { v: Math.floor(state.worldMinutes || 0) }));
    chat.lines[key] = list.slice(-KEEP);
    return chat.n;
  }

  function markSeen(chat, me, to, n) {
    const mine = (chat.seen[me] = chat.seen[me] || {});
    if (!(n > (mine[to] || 0))) return false;
    mine[to] = Math.min(n, chat.n);
    return true;
  }

  const canWrite = (all, me, to) => (to === GROUP ? all.length > 2 : to !== me && all.some((p) => p.id === to));
  const signGroup = (chat, all, me) => (chat.names[me] = all.find((p) => p.id === me).name); // Quien se va sigue teniendo nombre en el grupo

  // who: HOST o el código del invitado. cid: el número que le puso su navegador, para no repetirlo si llega dos veces
  function say(state, who, to, raw, cid, about) {
    const me = idOf(who);
    const chat = chatOf(state);
    if (cid !== undefined) {
      if (!(cid > (chat.got[me] || 0))) return false;
      chat.got[me] = cid;
    }
    const all = everyone(state);
    const text = clean(raw);
    if (!text || !canWrite(all, me, to)) return false;
    const key = keyOf(me, to);
    const what = aboutOf(about);
    const n = push(state, key, Object.assign({ from: me, text }, what, about && citeOf(linesOf(chat, key), about.q)));
    delete writing[me];
    if (to === GROUP) signGroup(chat, all, me);
    markSeen(chat, me, to, n); // Quien contesta ya ha leído lo de antes
    IC.Day.heard(state, me, key, { k: what.k, text });
    IC.Duo.heard(state, me, key, what);
    return true;
  }

  // Reaccionar a un mensaje. e: el emoticono, o '' para quitarlo. Cada uno tiene uno por mensaje
  function react(state, who, to, n, e) {
    const me = idOf(who);
    if (!canWrite(everyone(state), me, to) || (e && !IC.TalkData.REACTIONS.includes(e))) return false;
    const line = linesOf(chatOf(state), keyOf(me, to)).find((m) => m.n === n && m.from);
    return !!line && mark(line, me, e);
  }
  function mark(line, me, e) {
    const x = Object.assign({}, line.x);
    if ((x[me] || '') === e) return false;
    if (e) x[me] = e;
    else delete x[me];
    if (Object.keys(x).length) line.x = x;
    else delete line.x;
    return true;
  }

  // Está escribiendo ahora mismo. Solo lo ve a quien le escribe
  function write(who, to) {
    writing[idOf(who)] = { to, until: Date.now() + WRITING };
    return true;
  }
  const writersFor = (me, to) =>
    Object.keys(writing).filter((id) => id !== me && writing[id].until > Date.now() && (to === GROUP ? writing[id].to === GROUP : id === to && writing[id].to === me));

  // Con quién habla el juego por ti: con el grupo o, si solo sois dos, con la otra persona. '' si no hay nadie más
  function mainOf(state, who) {
    const others = everyone(state).filter((p) => p.on && p.id !== idOf(who));
    return others.length > 1 ? GROUP : others.length ? others[0].id : '';
  }

  // Lo que manda el juego por alguien. No cuenta como que haya leído lo anterior. Devuelve por dónde va, para completarlo
  function auto(state, who, to, text, about) {
    const me = idOf(who);
    const chat = chatOf(state);
    const all = everyone(state);
    if (!text || !canWrite(all, me, to)) return null;
    const key = keyOf(me, to);
    const n = push(state, key, Object.assign({ from: me, text, a: 1 }, aboutOf(about)));
    if (to === GROUP) signGroup(chat, all, me);
    return { key, n };
  }
  // Cambia un mensaje automático que sigue siendo el último: así regar cinco plantas no son cinco mensajes
  function amend(state, was, text) {
    const list = linesOf(chatOf(state), was.key);
    const line = list[list.length - 1];
    if (!line || line.n !== was.n || !line.a) return false;
    line.text = text;
    line.e = (line.e || 0) + 1;
    return true;
  }

  function see(state, who, to, n) {
    const me = idOf(who);
    return canWrite(everyone(state), me, to) && markSeen(chatOf(state), me, to, n);
  }

  // Un aviso del juego en la conversación entre el anfitrión y un invitado. A quien abre la partida no le suena
  function note(state, pid, text, read) {
    const chat = chatOf(state);
    const id = idOf(pid);
    const key = keyOf(HOST, id);
    const quiet = linesOf(chat, key).length === 0;
    const n = push(state, key, { from: '', text });
    if (quiet) markSeen(chat, HOST, id, n);
    if (read) markSeen(chat, id, HOST, n);
  }

  // Al borrar a un invitado se van sus conversaciones. Lo que dijo en el grupo se queda, con su nombre
  function forget(state, pid) {
    const chat = chatOf(state);
    const id = idOf(pid);
    Object.keys(chat.lines).forEach((k) => k.split('+').includes(id) && delete chat.lines[k]);
    Object.values(chat.seen).forEach((s) => delete s[id]);
    delete chat.seen[id];
    delete chat.got[id];
    old.delete(pid);
    IC.Day.forget(state, id);
  }

  // --- LO QUE VE CADA UNO ---
  // Sus conversaciones, sin los mensajes. El grupo existe cuando hay tres dentro, o si ya se ha escrito algo en él
  function headFor(state, me) {
    const chat = chatOf(state);
    const all = everyone(state);
    const mine = chat.seen[me] || {};
    const others = all.filter((p) => p.id !== me);
    const group = linesOf(chat, GROUP);
    const threads = others
      .filter((p) => p.on || linesOf(chat, keyOf(me, p.id)).length > 0)
      .map((p) => ({ to: p.id, seen: mine[p.id] || 0, read: (chat.seen[p.id] || {})[me] || 0 }));
    if (group.length > 0 || others.filter((p) => p.on).length > 1) threads.unshift({ to: GROUP, seen: mine[GROUP] || 0, read: 0 });
    threads.forEach((t) => {
      const w = writersFor(me, t.to);
      if (w.length) t.w = w;
    });
    const wanted = new Set(threads.map((t) => t.to).concat(me, group.map((m) => m.from)));
    const people = all.map((p, i) => Object.assign({ c: i }, p)).filter((p) => p.on || wanted.has(p.id));
    // Quien escribió en el grupo y ya no está entre los invitados
    wanted.forEach((id) => {
      if (id && id !== GROUP && !people.some((p) => p.id === id)) people.push({ c: 0, id, name: chat.names[id] || 'Alguien', on: false, old: false });
    });
    return { me, got: chat.got[me] || 0, people, threads };
  }
  const linesFor = (state, me, to) => linesOf(chatOf(state), keyOf(me, to));

  // Lo que recibe un invitado: sus conversaciones y ninguna más. Cada una va en su trozo, y solo viaja la que cambia
  function partsFor(state, pid) {
    const me = idOf(pid);
    const head = headFor(state, me);
    const parts = { talk: JSON.stringify(head) };
    head.threads.forEach((t) => (parts[PART + t.to] = JSON.stringify(linesFor(state, me, t.to))));
    return parts;
  }

  // Las conversaciones de quien está delante de la pantalla, primero la última en la que se ha escrito
  function list(state) {
    const guest = IC.Coop.isGuest();
    const head = guest ? state.talk : headFor(state, HOST);
    if (!head) return []; // Quien abre la partida tiene una versión sin chat
    const { me, people } = head;
    const around = people.filter((p) => p.on && p.id !== me);
    return head.threads
      .map((t) => {
        const group = t.to === GROUP;
        const who = group ? null : people.find((p) => p.id === t.to);
        const lines = guest ? state[PART + t.to] || [] : linesFor(state, me, t.to);
        const end = lines[lines.length - 1];
        const wait = guest ? outbox.filter((m) => m.to === t.to && m.id > head.got) : [];
        const news = guest ? lines.filter((m) => m.from !== me || m.a) : lines;
        return {
          to: t.to,
          me,
          people,
          group,
          name: group ? 'Grupo' : who.name,
          c: group ? 0 : who.c,
          on: group ? around.length : who.on ? 1 : 0, // Cuántos lo leen ahora mismo
          old: (group ? around : [who]).filter((p) => p.on && p.old).map((p) => p.name),
          lines,
          wait,
          read: t.read,
          writing: t.w || [], // Quién te está escribiendo aquí ahora mismo
          last: end ? end.n : 0,
          edit: end ? end.e || 0 : 0,
          fresh: lines.filter((m) => m.n > t.seen && m.from !== me).length,
          // Cambia cuando hay algo nuevo que ver, y no cuando lo tuyo pasa de estar enviándose a estar enviado
          mark: `${Math.max(head.got, ...wait.map((m) => m.id))}/${news.length ? news[news.length - 1].n : 0}`,
        };
      })
      .sort((a, b) => b.last - a.last); // Con el mismo sitio (nadie ha escrito), el grupo ya va el primero
  }

  const unread = (state) => list(state).filter((t) => t.fresh > 0).length; // Conversaciones con algo nuevo
  const signature = (state) => list(state).map((t) => [t.to, t.name, t.on, t.old.length, t.last, t.edit, t.fresh, t.read, t.wait.length, t.writing, t.lines.filter((m) => m.x).map((m) => [m.n, m.x])]);

  // --- INVITADO: LO QUE ESPERA A LLEGAR ---
  // Lo que escribes se queda aquí hasta que el anfitrión dice que lo tiene. Si se corta la conexión, se vuelve a mandar
  function queue(state, to, raw, about) {
    const text = clean(raw);
    pending(state);
    if (!text || outbox.length >= QUEUE) return null;
    lastId = Math.max(Date.now(), lastId, state.talk.got) + 1;
    const m = Object.assign({ id: lastId, to, text, v: Math.floor(state.worldMinutes || 0) }, aboutOf(about), about && citeOf(state[PART + to] || [], about.q));
    outbox.push(m);
    return m;
  }
  function pending(state) {
    const got = state.talk ? state.talk.got : 0;
    outbox = outbox.filter((m) => m.id > got);
    return outbox;
  }

  // Ya lo tiene delante: no espera a que se lo apunte el anfitrión
  function peek(state, to, n) {
    const t = state.talk.threads.find((x) => x.to === to);
    if (t && n > t.seen) t.seen = n;
  }
  function peekReact(state, to, n, e) {
    const line = (state[PART + to] || []).find((m) => m.n === n);
    if (line) mark(line, state.talk.me, e);
  }

  // --- ANFITRIÓN: LO QUE LLEGA DE UN INVITADO ---
  // Viene de otro navegador, así que no se da nada por bueno. Devuelve si ha cambiado algo
  function hear(state, pid, msg) {
    if (typeof msg.to !== 'string') return false;
    if (msg.t === 'seen') return Number.isSafeInteger(msg.n) && see(state, pid, msg.to, msg.n);
    if (msg.t === 'react') return typeof msg.e === 'string' && react(state, pid, msg.to, msg.n, msg.e);
    if (msg.t === 'write') return canWrite(everyone(state), idOf(pid), msg.to) && write(pid, msg.to);
    return Number.isSafeInteger(msg.id) && typeof msg.x === 'string' && say(state, pid, msg.to, msg.x, msg.id, msg);
  }

  IC.Talk = {
    HOST,
    GROUP,
    MAX,
    PART,
    idOf,
    keyOf,
    everyone,
    clean,
    say,
    see,
    react,
    write,
    mainOf,
    auto,
    amend,
    note,
    post: push, // Un aviso del juego en cualquier conversación, por su clave (keyOf)
    linesAt: (state, key) => linesOf(chatOf(state), key),
    mainKey: (state) => keyOf(HOST, mainOf(state, HOST)),
    forget,
    partsFor,
    list,
    unread,
    signature,
    queue,
    pending,
    peek,
    peekReact,
    hear,
    reset: () => (outbox = []),
    setOld: (pid, v) => (v ? old.add(pid) : old.delete(pid)),
  };
})(window);
