// Imperio Criminal — ui/talk.js
// El chat entre jugadores, dentro de los mensajes del móvil: las conversaciones, escribir, los emoticonos, lo que te sale
// contestar y los avisos. Qué se guarda y a quién le llega está en core/talk.js; lo que el juego cuenta por ti, en core/tell.js.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const { esc, markStrains } = IC.View.util;
  const { ico, whenLabel } = IC.Phone;

  const KEY = '&'; // Las conversaciones del chat se abren en el móvil con esto delante: «&grupo»
  const TIP = 'ic_talk_tip'; // Ya sabe que los mensajes se pueden tocar
  const RESEND = 3000; // Cada cuánto se vuelve a mandar lo que no ha llegado
  const TYPING = 2500; // Cada cuánto se avisa de que sigues escribiendo
  const GAP = 50; // Minutos del juego sin escribir a partir de los que se vuelve a poner la hora
  const TALL = 118; // Lo más que crece la caja de escribir
  const QUICK = 210; // Letras que caben entre todas las respuestas rápidas
  const SHORT = 110; // Lo más largo que cabe encima de la cabeza de alguien
  const TONES = ['#c98a3c', '#4f8fb0', '#7a9a4e', '#b0627a', '#8a74b8', '#4d9a8a'];

  let app = null; // { state, toast, refresh }
  let known = 0; // Hasta qué mensaje se ha avisado ya
  let sentAt = 0;
  let emojis = false; // ¿Están a la vista?
  let daring = false; // ¿Está abierta la lista de retos?
  const drafts = {}; // Lo que tienes a medio escribir en cada conversación
  const citing = {}; // Y a qué mensaje estás contestando
  let picked = 0; // El mensaje que has tocado: le salen las reacciones
  let reacted = null; // Reacciones a lo tuyo que ya se han avisado: { «conversación:mensaje:quién»: emoticono }
  let typedAt = 0; // Cuándo se ha dicho por última vez que estás escribiendo

  const svg = (d) => `<svg class="ph-ico" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const SMILE = svg('<circle cx="12" cy="12" r="8.8"/><path d="M8.3 14c.8 1.7 2.1 2.5 3.7 2.5s2.9-.8 3.7-2.5M9 9.4v.9M15 9.4v.9"/>');
  const REPLY = svg('<path d="M9.5 6 4 11.3l5.5 5.3v-3.3c5 0 8 1.3 10.5 4.7-.6-5.3-3.8-9-10.5-9.3z"/>');
  const CROSS = svg('<path d="m7 7 10 10M17 7 7 17"/>');
  const KEYS = svg('<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M6.5 9.5h.1M10 9.5h.1M14 9.5h.1M17.5 9.5h.1M6.5 12.5h.1M17.5 12.5h.1M9.5 14.5h5"/>');

  const $ = (id) => document.getElementById(id);
  const vNow = (state) => Math.floor(state.worldMinutes || 0);
  const find = (state, to) => IC.Talk.list(state).find((t) => t.to === to) || null;
  const nameOf = (t, id) => (t.people.find((p) => p.id === id) || { name: 'Alguien' }).name;
  const toneOf = (t, id) => TONES[(t.people.find((p) => p.id === id) || { c: 0 }).c % TONES.length];
  const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const box = () => $('tk-text');
  const here = () => {
    const form = document.querySelector('.tk-box');
    return form ? form.dataset.to : '';
  };
  const inFront = () => !document.hidden && !$('burner-phone').classList.contains('hidden');

  // =========================================================================
  // LAS CONVERSACIONES
  // =========================================================================
  // Su cara o, si aún no ha elegido una, la inicial, con el color de cada uno. Un punto verde si está jugando ahora
  function disc(p, size, on) {
    const own = IC.Portraits.renderFace(p.face, { size });
    return `<span class="tk-av ${own ? 'own' : ''} ${on ? 'on' : ''}" style="--s:${size}px;--c:${TONES[p.c % TONES.length]}">${own || esc((Array.from(p.name.trim())[0] || '?').toLocaleUpperCase('es'))}${IC.DayUI.crown(p.crown)}</span>`;
  }
  const personOf = (t, id) => t.people.find((p) => p.id === id) || { name: 'Alguien', c: 0 };
  const face = (t, size) => (t.group ? `<span class="tk-av all" style="--s:${size}px">${ico('people')}</span>` : disc(personOf(t, t.to), size, t.on));

  // El color de cada uno, también fuera del chat
  function tone(state, id) {
    const t = IC.Talk.list(state).find((x) => x.people.some((p) => p.id === id));
    return t ? toneOf(t, id) : TONES[0];
  }
  // Lo que acaba de decir alguien: si está delante de ti, le sale encima un momento (ui/mates.js)
  const said = {};
  const saying = (id) => (said[id] && said[id].until > Date.now() ? said[id].text : '');
  const tellNear = (id, text) => (said[id] = { text, until: Date.now() + 5000 + Math.min(SHORT, text.length) * 60 });
  // ¿Te está escribiendo ahora mismo, a ti o al grupo?
  const isWriting = (state, id) => IC.Talk.list(state).some((t) => t.writing.includes(id));
  // «Escribiendo...» o, en el grupo, quiénes. '' si nadie
  const writingLine = (t) => (!t.writing.length ? '' : t.group ? `${IC.Tell.listing(t.writing.map((id) => nameOf(t, id)))} ${t.writing.length > 1 ? 'están' : 'está'} escribiendo...` : 'Escribiendo...');

  function rows(state) {
    const v = vNow(state);
    return IC.Talk.list(state)
      .map((t) => {
        const line = t.wait[t.wait.length - 1] || t.lines[t.lines.length - 1];
        const mine = !!line && (t.wait.length > 0 || line.from === t.me);
        const text = line ? `${mine ? 'Tú: ' : t.group && line.from ? `${nameOf(t, line.from)}: ` : ''}${line.text}` : 'Escribe el primer mensaje';
        return `
          <button class="ph-row ${t.fresh ? 'fresh' : ''}" data-action="open-chat" data-id="${KEY}${t.to}">
            ${face(t, 46)}
            <span class="ph-row-main">
              <span class="ph-row-top"><strong>${esc(t.name)}</strong>${line ? `<time>${whenLabel(line.v, v)}</time>` : ''}</span>
              <span class="ph-row-sub"><span ${t.writing.length ? 'class="tk-ing"' : ''}>${esc(writingLine(t) || text)}</span>${t.fresh ? `<em class="tk-n">${t.fresh}</em>` : ''}</span>
            </span>
          </button>`;
      })
      .join('');
  }

  // =========================================================================
  // UNA CONVERSACIÓN
  // =========================================================================
  // Solo emoticonos, y pocos: se ven grandes
  const whole = (text) => text.replace(/(\d) (€|k?g\b)/g, '$1\u00a0$2'); // Que el € no se quede solo en otra línea
  const isBig = (text) => /^[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Regional_Indicator}\u200d\ufe0f\s]+$/u.test(text) && text.match(/\p{Extended_Pictographic}|\p{Regional_Indicator}/gu).length <= 6;

  function bubbles(t, vCurr) {
    const day = (v) => IC.State.getVirtualDay(v);
    const all = t.lines.concat(t.wait.map((m) => ({ n: `w${m.id}`, from: t.me, text: m.text, v: m.v, q: m.q, wait: true })));
    const parted = all.map((m, i) => !i || m.v - all[i - 1].v > GAP || day(m.v) !== day(all[i - 1].v));
    return all
      .map((m, i) => {
        const when = `${day(m.v) === day(vCurr) ? 'Hoy' : `Día ${day(m.v)}`}, ${IC.State.formatVirtualHM(m.v)}`;
        const sep = parted[i] ? `<time class="ph-sep" data-key="s${m.n}">${when}</time>` : '';
        if (!m.from) return sep + (m.p ? IC.DayUI.card(t, m) : `<div class="ph-note ${m.k ? 'dy-note' : ''}" data-key="m${m.n}">${esc(m.text)}</div>`);
        const next = all[i + 1];
        const mine = m.from === t.me;
        const tail = !next || next.from !== m.from || parted[i + 1];
        const who = t.group && !mine && (parted[i] || all[i - 1].from !== m.from) ? `<b class="tk-who" style="--c:${toneOf(t, m.from)}">${esc(nameOf(t, m.from))}</b>` : '';
        const state = !next && mine ? (m.wait ? 'Enviando...' : !t.group && t.read >= m.n ? 'Visto' : '') : '';
        const open = !m.wait && picked === m.n;
        return `${sep}<div class="ph-msg tk-msg ${mine ? 'me' : 'them'} ${tail ? 'tail' : ''} ${isBig(m.text) ? 'big' : ''} ${m.k === 'reto' || m.k === 'junto' ? 'dare' : ''} ${m.x ? 'has-x' : ''} ${open ? 'open' : ''}" data-key="m${m.n}" ${m.wait ? '' : `data-n="${m.n}"`} ${state ? `data-state="${state}"` : ''} title="${when}">${who}${m.q ? cite(t, m.q) : ''}${markStrains(esc(whole(m.text)))}${m.x ? chips(t, m) : ''}</div>${open ? bar(t, m, mine) : ''}`;
      })
      .join('');
  }

  // El mensaje al que contesta, dentro del globo. Al tocarlo te lleva a él
  const cite = (t, q) => `<button type="button" class="tk-q" data-tk="jump" data-n="${q.n}" style="--c:${toneOf(t, q.from)}"><b>${q.from === t.me ? 'Tú' : esc(nameOf(t, q.from))}</b><span>${esc(q.text)}</span></button>`;

  // Cómo han reaccionado: cada emoticono una vez y, si son varias personas, cuántas
  function chips(t, m) {
    const ids = Object.keys(m.x);
    const kinds = Array.from(new Set(ids.map((id) => m.x[id])));
    const who = ids.map((id) => `${id === t.me ? 'Tú' : nameOf(t, id)} ${m.x[id]}`).join(', ');
    return `<span class="tk-x" title="${esc(who)}">${kinds.join('')}${ids.length > 1 ? `<b>${ids.length}</b>` : ''}</span>`;
  }

  // Al tocar un mensaje: reaccionar o contestarle
  function bar(t, m, mine) {
    const own = (m.x || {})[t.me] || '';
    return `<div class="tk-bar ${mine ? 'me' : 'them'}" data-key="b${m.n}">${IC.TalkData.REACTIONS.map((e) => `<button type="button" data-tk="react" data-key="${e}" aria-pressed="${e === own}" aria-label="Reaccionar con ${e}">${e}</button>`).join('')}<button type="button" class="tk-re" data-tk="reply">${REPLY}Responder</button></div>`;
  }

  // «Tu Piso» es de todos: entre vosotros es «el piso»
  // El local lleva el nombre de la banda: «En Los del Barrio» no se entendería
  const spot = (state, name) => {
    if (state.era > 0 && (name === 'Tu Piso' || name === IC.Rooms.hqName(state))) return 'el local';
    return name === 'Tu Piso' ? 'el piso' : name === 'Grow Shop' ? 'el Grow Shop' : name;
  };
  // Debajo del nombre: por dónde anda o, en el grupo, quiénes estáis
  function subOf(state, t) {
    if (t.writing.length) return writingLine(t);
    if (t.group) {
      const on = t.people.filter((p) => p.on && p.id !== t.me).map((p) => p.name);
      return on.length ? `Tú, ${IC.Tell.listing(on)}` : 'Ahora no hay nadie más';
    }
    if (!t.on) return 'Sin conexión';
    const p = (IC.Coop.getPresence(state) || { players: [] }).players.find((x) => x.id === t.to);
    return !p ? '' : p.sleeping ? 'Durmiendo' : p.place.startsWith('→') ? `De camino a ${spot(state, p.place.slice(2))}`.replace(' a el ', ' al ') : `En ${spot(state, p.place)}`;
  }

  // Si no lo va a leer ahora mismo, que se sepa
  const hintOf = (state, t) =>
    !t.on
      ? t.group
        ? 'Lo leerán cuando vuelvan a entrar.'
        : `${t.name} lo leerá cuando vuelva a entrar.`
      : t.old.length
      ? `${IC.Tell.listing(t.old)} ${t.old.length > 1 ? 'no lo verán hasta que recarguen' : 'no lo verá hasta que recargue'} el juego.`
      : IC.Day.waiting(state, t)
      ? `Reto lanzado: falta que ${t.group ? 'alguien' : t.name} acepte.`
      : IC.Duo.asking(state, t)
      ? `Empezáis en cuanto ${t.group ? 'alguien' : t.name} diga que va.`
      : t.lines.filter((m) => m.from).length > 1 && !localStorage.getItem(TIP)
      ? 'Toca un mensaje para reaccionar o responder.'
      : '';

  // Lo que has dicho que harías, a un toque: ir y hacerlo
  function taskBtn(state, t) {
    const x = IC.Tell.promised(state, t);
    if (!x) return '';
    const home = IC.Stash.atHome(state);
    const trip = `+${IC.Actions.getTravelCostMins(state)} min`;
    const btn = (action, id, text, small) => `<button type="button" class="ph-main tk-do" data-action="${action}" data-id="${id}">${esc(text)}<small>${esc(small)}</small></button>`;
    if (x.what === 'bolsa') return home ? btn('open-bags', x.id, `Preparar la bolsa de ${x.who}`, `Para ${x.mate}`) : btn('go-bag', x.id, 'Ir al piso a embolsar', `La bolsa de ${x.who}, para ${x.mate}. ${trip}`);
    if (x.what === 'recoger') return btn('travel-loc', 'piso', 'Pasar por el piso', `La bolsa de ${x.who} ya está hecha. ${trip}`);
    if (x.what === 'compra') return state.street.location === 'trastero' ? '' : btn('travel-loc', 'trastero', 'Ir a Proveedores', trip);
    return home ? btn('go-to-grow', '', 'Regar las plantas', 'Estás en el piso') : btn('travel-loc', 'piso', 'Ir al piso a regar', trip);
  }

  function quickOf(state, t) {
    let room = QUICK;
    return IC.Tell.replies(state, t)
      .filter((o, i) => (room -= o.text.length + 12) > 0 || i < 2)
      .map((o) => `<button type="button" data-tk="say" data-key="${esc(`${o.k || ''}|${o.r || ''}|${o.text}`)}" ${o.k ? `data-k="${o.k}"` : ''} ${o.r ? `data-r="${esc(o.r)}"` : ''}>${esc(o.text)}</button>`)
      .join('');
  }

  function screen(state, to) {
    const t = find(state, to);
    if (inFront()) read(state, t);
    const re = citing[to] && t.lines.find((m) => m.n === citing[to]);
    const now = IC.Day.view(state);
    const canDare = !!now && !now.k && t.on > 0;
    const dares = canDare && daring && !re ? IC.DayUI.dares(state, t, now) : '';
    const quick = re || dares ? '' : quickOf(state, t);
    const hint = dares ? '' : hintOf(state, t);
    return {
      cls: 'is-thread is-talk',
      head: `
        <header class="ph-head thread">
          <button class="ph-back" data-action="close-chat" aria-label="Volver a mensajes">${ico('back')}</button>
          <div class="ph-who">${face(t, 38)}<span><strong>${esc(t.name)}</strong><small class="${t.on ? 'tone-ok' : 'tone-off'} ${t.writing.length ? 'tk-ing' : ''}">${esc(subOf(state, t))}</small></span></div>
          ${canDare ? `<button type="button" class="ph-back dy-open" data-tk="dare" aria-label="Retar" title="Retar" aria-expanded="${daring}">${IC.DayUI.CUP}</button>` : ''}
        </header>${IC.DayUI.strip(t, now)}`,
      body: `<div class="ph-thread">${bubbles(t, vNow(state)) || '<p class="ph-empty small">Aquí se escribe lo que queráis. Lo que hagáis en la partida se avisa solo.</p>'}${t.writing.length ? '<div class="ph-msg them tail ph-typing" data-key="ing" aria-label="Escribiendo"><i></i><i></i><i></i></div>' : ''}</div>`,
      foot: `
        <form class="ph-comp slim tk-box" data-key="tk-${to}" data-to="${to}" autocomplete="off">
          ${dares ? '' : taskBtn(state, t)}
          ${dares}
          ${hint ? `<p class="tk-hint">${esc(hint)}</p>` : ''}
          ${re ? `<div class="tk-cite" style="--c:${toneOf(t, re.from)}"><span><b>${re.from === t.me ? 'Tu mensaje' : esc(nameOf(t, re.from))}</b><span>${esc(re.text)}</span></span><button type="button" data-tk="uncite" aria-label="No responder a este mensaje">${CROSS}</button></div>` : ''}
          ${quick ? `<div class="tk-quick">${quick}</div>` : ''}
          <div class="tk-line">
            <button type="button" class="tk-smile" data-tk="emojis" aria-label="Emoticonos" aria-expanded="${emojis}">${emojis ? KEYS : SMILE}</button>
            <textarea id="tk-text" rows="1" maxlength="${IC.Talk.MAX}" placeholder="Mensaje" aria-label="Mensaje para ${esc(t.group ? 'el grupo' : t.name)}" enterkeyhint="send"></textarea>
            <button type="submit" class="tk-send" aria-label="Enviar">${ico('send')}</button>
          </div>
          ${emojis ? `<div class="tk-emojis">${IC.TalkData.EMOJIS.map((e) => `<button type="button" data-tk="emoji" data-key="${e}">${e}</button>`).join('')}</div>` : ''}
        </form>`,
      count: t.mark,
      pull: t.wait.length > 0 || (t.lines.length > 0 && t.lines[t.lines.length - 1].from === t.me), // Si subes a leer, lo de los demás no te baja
    };
  }

  // Lo que hay en la conversación ya está leído
  function read(state, t) {
    if (!t.fresh || document.hidden) return;
    if (IC.Coop.isGuest()) {
      if (IC.Net.sendTalk({ t: 'seen', to: t.to, n: t.last })) IC.Talk.peek(state, t.to, t.last);
    } else if (IC.Talk.see(state, IC.Talk.HOST, t.to, t.last)) {
      IC.State.saveState(state);
      IC.Net.pushTalk();
    }
  }

  // =========================================================================
  // ESCRIBIR
  // =========================================================================
  const post = (m) => IC.Net.sendTalk(Object.assign({ t: 'say', id: m.id, to: m.to, x: m.text }, m.k && { k: m.k }, m.r && { r: m.r }, m.q && { q: m.q.n }));

  // Lo manda a una conversación. about: de qué va (core/talk.js). Devuelve si ha salido
  function push(to, raw, about) {
    const state = app.state();
    if (!to || !IC.Talk.clean(raw)) return false;
    if (IC.Coop.isGuest()) {
      const m = IC.Talk.queue(state, to, raw, about);
      if (!m) {
        app.toast('Se ha cortado la conexión. En cuanto vuelva sale lo que ya has escrito.', 'error');
        return false;
      }
      sentAt = Date.now();
      post(m);
    } else {
      if (!IC.Talk.say(state, IC.Talk.HOST, to, raw, undefined, about)) return false;
      IC.State.saveState(state);
      IC.Net.pushTalk();
    }
    typedAt = 0;
    if (IC.FX) IC.FX.playSfx('click');
    return true;
  }

  // Desde la conversación que tienes abierta
  function send(raw, what) {
    const to = here();
    if (!push(to, raw, Object.assign({ q: citing[to] }, what))) return false;
    delete citing[to];
    picked = 0;
    daring = false;
    app.refresh();
    return true;
  }
  // Desde otro sitio del juego
  function sendTo(to, raw, about) {
    const ok = push(to, raw, about);
    if (ok) app.refresh();
    return ok;
  }

  // Tu emoticono en un mensaje, o quitarlo si ya era ese
  function react(n, e) {
    const state = app.state();
    const to = here();
    const t = find(state, to);
    const line = t && t.lines.find((m) => m.n === n);
    if (!line) return;
    const next = (line.x || {})[t.me] === e ? '' : e;
    if (IC.Coop.isGuest()) {
      if (IC.Net.sendTalk({ t: 'react', to, n, e: next })) IC.Talk.peekReact(state, to, n, next);
    } else if (IC.Talk.react(state, IC.Talk.HOST, to, n, next)) {
      IC.State.saveState(state);
      IC.Net.pushTalk();
    }
    picked = 0;
    app.refresh();
  }

  // Que se sepa que estás escribiendo
  function typing(to, text) {
    if (!text.trim() || Date.now() - typedAt < TYPING) return;
    typedAt = Date.now();
    if (IC.Coop.isGuest()) IC.Net.sendTalk({ t: 'write', to });
    else {
      IC.Talk.write(IC.Talk.HOST, to);
      IC.Net.pushTalk();
    }
  }
  const tellTyping = () => box() && typing(here(), box().value);
  function sendTyped() {
    const el = box();
    if (!el || !send(el.value)) return;
    el.value = '';
    typed();
    list.scrollTop = list.scrollHeight; // Lo que acabas de mandar siempre se ve
  }

  // Lo que el anfitrión aún no tiene se vuelve a mandar
  function retry(state) {
    if (!IC.Coop.isGuest() || Date.now() - sentAt < RESEND) return;
    const left = IC.Talk.pending(state);
    if (!left.length) return;
    sentAt = Date.now();
    left.forEach(post);
  }

  // La caja crece con lo que escribes
  function typed() {
    const el = box();
    if (!el) return;
    drafts[here()] = el.value;
    const top = list.scrollTop;
    el.style.height = '0';
    const h = Math.min(TALL, el.scrollHeight);
    el.style.height = '';
    $('phone-screen-body').style.setProperty('--tk-h', `${h}px`);
    list.scrollTop = top; // Al medirla se mueve
  }

  // Si estabas abajo, la conversación sigue pegada al último mensaje aunque le quede menos sitio: porque la caja crece, por los
  // emoticonos o por el teclado del teléfono
  let list = null; // La lista de mensajes que se ve
  let left = 0; // Lo que le faltaba para llegar abajo...
  let high = 0; // ...cuando medía esto
  const measure = () => (left = list.scrollHeight - list.scrollTop - high);
  const watch = new ResizeObserver(() => {
    if (left < 40) list.scrollTop = list.scrollHeight;
    high = list.clientHeight;
    measure();
  });
  function insert(text) {
    const el = box();
    if (el.value.length + text.length > IC.Talk.MAX) return;
    el.setRangeText(text, el.selectionStart, el.selectionEnd, 'end');
    typed();
    tellTyping();
  }

  // Al cambiar de pantalla la caja es nueva: se le devuelve lo que tenías a medias
  function settle() {
    const el = box();
    if (!el) return;
    picked = 0;
    daring = false;
    watch.disconnect();
    list = document.querySelector('.is-talk .ph-scroll');
    left = 0;
    high = list.clientHeight;
    watch.observe(list);
    el.value = drafts[here()] || '';
    typed();
    if (window.matchMedia('(pointer: fine)').matches && inFront()) el.focus({ preventScroll: true });
  }

  const ACTS = {
    say: (btn) => send(btn.dataset.x || btn.textContent, { k: btn.dataset.k, r: btn.dataset.r }),
    emoji(btn) {
      if (IC.FX) IC.FX.playSfx('click');
      insert(btn.textContent);
    },
    dare() {
      if (IC.FX) IC.FX.playSfx('click');
      daring = !daring;
      emojis = false;
      IC.Phone.render(app.state());
    },
    react: (btn) => react(picked, btn.textContent),
    reply() {
      if (IC.FX) IC.FX.playSfx('click');
      citing[here()] = picked;
      picked = 0;
      IC.Phone.render(app.state());
      box().focus();
    },
    uncite() {
      delete citing[here()];
      IC.Phone.render(app.state());
    },
    jump(btn) {
      const el = list.querySelector(`[data-n="${btn.dataset.n}"].tk-msg`);
      if (!el) return;
      el.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' });
      el.classList.remove('found');
      void el.offsetWidth; // Para que se vuelva a iluminar si lo tocas otra vez
      el.classList.add('found');
    },
    emojis() {
      if (IC.FX) IC.FX.playSfx('click');
      emojis = !emojis;
      daring = false;
      // En el móvil, o el teclado o los emoticonos
      if (!window.matchMedia('(pointer: fine)').matches) box()[emojis ? 'blur' : 'focus']();
      IC.Phone.render(app.state());
    },
  };

  // --- EL TECLADO DEL TELÉFONO ---
  // Tapa la parte de abajo sin avisar a la página: el móvil del juego se encoge para que se vea lo que escribes
  let tall = 0;
  let wide = 0;
  function fit() {
    const vv = window.visualViewport;
    const phone = $('burner-phone');
    if (wide !== window.innerWidth) {
      wide = window.innerWidth;
      tall = 0;
    }
    tall = Math.max(tall, window.innerHeight);
    const h = vv ? vv.height : window.innerHeight;
    const up = document.activeElement === box() && !!box() && tall - h > 120 && (!vv || vv.scale < 1.05);
    const cover = up && wide <= 700 && window.innerHeight - h > 60;
    phone.classList.toggle('tk-keys', up);
    phone.style.top = cover ? `${vv.offsetTop}px` : '';
    phone.style.bottom = cover ? 'auto' : '';
    phone.style.height = cover ? `${h}px` : '';
  }

  function bind() {
    const root = $('phone-screen-body');
    let newLine = false; // Mayúsculas + Intro
    root.addEventListener('submit', (e) => {
      if (!e.target.matches('.tk-box')) return;
      e.preventDefault();
      sendTyped();
    });
    root.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-tk]');
      if (btn) return ACTS[btn.dataset.tk](btn);
      // Tocar un mensaje, si no estás seleccionando texto
      const msg = e.target.closest('.tk-msg[data-n]');
      if (!msg || String(window.getSelection())) return;
      picked = picked === Number(msg.dataset.n) ? 0 : Number(msg.dataset.n);
      localStorage.setItem(TIP, '1');
      IC.Phone.render(app.state());
      const near = root.querySelector('.tk-bar');
      if (near) near.scrollIntoView({ block: 'nearest' });
    });
    root.addEventListener('scroll', (e) => e.target === list && measure(), true);
    // Al tocar un botón el teclado no se esconde
    root.addEventListener('mousedown', (e) => e.target.closest('.tk-box button') && e.preventDefault());
    root.addEventListener('input', (e) => {
      if (e.target.id !== 'tk-text') return;
      typed();
      tellTyping();
    });
    root.addEventListener('keydown', (e) => {
      if (e.target.id !== 'tk-text' || e.key !== 'Enter' || e.isComposing) return;
      newLine = e.shiftKey;
      if (newLine) return;
      e.preventDefault();
      sendTyped();
    });
    // Hay teclados de móvil que no dicen qué tecla es: se nota en que quieren saltar de línea
    root.addEventListener('beforeinput', (e) => {
      if (e.target.id !== 'tk-text' || !/^insert(LineBreak|Paragraph)$/.test(e.inputType)) return;
      if (!newLine) {
        e.preventDefault();
        sendTyped();
      }
      newLine = false;
    });
    root.addEventListener('focusin', (e) => {
      if (e.target.id !== 'tk-text') return;
      if (emojis && !window.matchMedia('(pointer: fine)').matches) {
        emojis = false;
        IC.Phone.render(app.state());
      }
      fit();
    });
    root.addEventListener('focusout', () => setTimeout(fit, 0));
    window.addEventListener('resize', fit);
    if (window.visualViewport) ['resize', 'scroll'].forEach((n) => window.visualViewport.addEventListener(n, fit));
    document.addEventListener('visibilitychange', () => !document.hidden && app.state() && app.refresh());
  }

  // =========================================================================
  // AVISOS
  // =========================================================================
  const topOf = (state) => IC.Talk.list(state).reduce((n, t) => Math.max(n, t.last), 0);

  // Al entrar en una partida: lo que ya estaba escrito no suena
  function start(state) {
    known = topOf(state);
    reacted = null;
    picked = 0;
    sentAt = 0;
    emojis = false;
    daring = false;
    [drafts, citing, said].forEach((o) => Object.keys(o).forEach((k) => delete o[k]));
  }

  // Lo que ha llegado desde la última vez. Si lo ha escrito alguien suena y vibra más que lo que se avisa solo
  function notice(state) {
    const from = known;
    let news = false;
    let loud = false;
    IC.Talk.list(state).forEach((t) => {
      known = Math.max(known, t.last);
      const fresh = t.lines.filter((m) => m.n > from && m.from !== t.me && (m.from || m.k || m.p)); // Sin quien lo mande: un reto o el parte
      if (!fresh.length) return;
      news = true;
      loud = loud || fresh.some((m) => m.from && !m.a);
      const m = fresh.filter((x) => x.from && !x.a).pop() || fresh[fresh.length - 1];
      if (m.from) tellNear(m.from, m.text.length > SHORT ? `${m.text.slice(0, SHORT - 3).trim()}...` : m.text);
      if (IC.Phone.isFront(KEY + t.to) && !document.hidden) return;
      if (m.text.length <= SHORT && fresh.every((x) => x.from === m.from) && IC.MatesUI.sees(m.from)) return;
      if (m.k === 'junto' && !m.from) return IC.Phone.notifyTalk(KEY + t.to, `<span class="ph-banner-ico">${ico('clip')}</span>`, 'Encargo entre dos', m.text);
      if (!m.from) return IC.Phone.notifyTalk(KEY + t.to, IC.DayUI.badge(), m.p ? `Parte del día ${m.p.d}` : 'Reto', m.p ? m.text.replace(/^[^.]*\. /, '') : m.text);
      const name = nameOf(t, m.from);
      IC.Phone.notifyTalk(KEY + t.to, disc(personOf(t, m.from), 42, false), t.group ? `${name}, en el grupo` : name, m.text);
    });
    if (!news) return;
    if (IC.FX) IC.FX.playSfx(loud ? 'ring' : 'hum');
    IC.Phone.buzz(loud ? 'loud' : 'soft');
    // El teléfono de verdad solo puede vibrar cuando ya lo has tocado
    if (navigator.vibrate && !calm() && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(loud ? [180, 80, 180] : 35);
  }

  // Alguien ha reaccionado a algo tuyo: se avisa flojito
  function noticeReactions(state) {
    const was = reacted;
    reacted = {};
    IC.Talk.list(state).forEach((t) =>
      t.lines
        .filter((m) => m.x && m.from === t.me)
        .forEach((m) =>
          Object.keys(m.x).forEach((id) => {
            const key = `${t.to}:${m.n}:${id}`;
            reacted[key] = m.x[id];
            if (id === t.me || !was || was[key] === m.x[id]) return;
            tellNear(id, m.x[id]);
            if (IC.FX) IC.FX.playSfx('hum');
            IC.Phone.buzz('soft');
            if ((IC.Phone.isFront(KEY + t.to) && !document.hidden) || IC.MatesUI.sees(id)) return;
            IC.Phone.notifyTalk(KEY + t.to, disc(personOf(t, id), 42, false), `${nameOf(t, id)} ${m.x[id]}`, m.text);
          })
        )
    );
  }

  // Lo que llega de fuera: avisar y volver a mandar lo que no salió
  function tick(state) {
    notice(state);
    noticeReactions(state);
    retry(state);
  }

  // Abre el móvil por el chat: donde haya algo nuevo o, si no, con todos
  function open(state) {
    const all = IC.Talk.list(state);
    const t = all.find((x) => x.fresh) || all.find((x) => x.group && x.on > 1) || all.find((x) => x.on) || all[0];
    if (!t) return;
    IC.Phone.toggle(true);
    IC.Phone.openChat(state, KEY + t.to);
  }

  // dare: con la lista de retos abierta
  function openWith(state, id, dare) {
    if (!find(state, id)) return;
    IC.Phone.toggle(true);
    IC.Phone.openChat(state, KEY + id);
    if (!dare) return;
    daring = true;
    IC.Phone.render(state);
  }

  function init(hooks) {
    app = hooks;
    bind();
  }

  IC.TalkUI = {
    init,
    start,
    tick,
    open,
    openWith,
    sendTo,
    typing,
    see: (state, to) => find(state, to) && read(state, find(state, to)),
    top: topOf,
    saying,
    isWriting,
    disc,
    toneOf,
    tone,
    rows,
    screen,
    settle,
    toOf: (key) => (key && key[0] === KEY ? key.slice(1) : ''),
    has: (state, key) => !!key && key[0] === KEY && !!find(state, key.slice(1)),
  };
})(window);
