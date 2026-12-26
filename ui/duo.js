// Imperio Criminal — ui/duo.js
// La ventana de los encargos a dos manos: la veis los dos a la vez y cada uno tiene su parte. Las reglas están en core/duo.js,
// las pruebas en ui/looks.js, las piezas que comparte con los encargos de siempre en ui/jobs.js y los estilos en duo.css.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const D = IC.DuoData;
  const K = IC.JobsUI.kit;
  const { esc } = IC.View.util;

  const PATIENCE = 15000; // Lo que se espera a la otra persona antes de poder seguir sin ella
  const SURE = 4000; // Lo que dura la pregunta de si os vais de verdad

  // { state, onDone, id: qué encargo, n: hasta qué resultado has visto, show: '' | 'result' | 'end', busy, seen y since: desde cuándo
  //   no cambia nada, key: el momento, from: desde qué mensaje del chat se enseña, writing, sure }
  let d = null;
  let closed = ''; // El último que has cerrado: hasta que se entere quien abre la partida no se vuelve a abrir

  const root = () => document.getElementById('modal-op');
  const $ = (sel) => root().querySelector(sel);
  const pct = (n) => `${Math.round(n * 100)}%`;
  const statName = (id) => IC.Catalog.STATS_META[id].name.split(' /')[0];
  const sfx = (kind) => IC.FX && IC.FX.playSfx(kind);
  const svg = (p) => `<svg class="sk-ico" viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
  const TALK = svg('<path d="M4 5.5h16v10.5H11l-4.5 4v-4H4z"/>');
  const SEND = svg('<path d="M4 12 20 4.5l-5 15-3.5-6z"/>');

  const view = () => Object.assign(IC.Duo.view(d.state), { face: d.state.face });

  // =========================================================================
  // LA BARRA DEL MEDIO: quiénes sois, qué hace cada uno y lo que os decís
  // =========================================================================
  // Lo último que ha escrito uno de los dos desde que empezasteis, por privado o en el grupo
  function lastLine(u) {
    let best = null;
    IC.Talk.list(d.state).forEach((t) => {
      if (t.to !== u.mate.id && !t.group) return;
      t.lines.forEach((m) => {
        if (m.n > d.from && !m.a && !m.k && (m.from === u.me || m.from === u.mate.id) && (!best || m.n > best.n)) best = { n: m.n, mine: m.from === u.me, text: m.text, to: t.to };
      });
      const w = t.wait[t.wait.length - 1];
      if (w && t.to === u.mate.id) best = { n: Infinity, mine: true, text: w.text, to: t.to };
    });
    return best;
  }

  // Lo que hace la otra persona ahora mismo
  function doing(u) {
    if (u.look) return u.front ? 'Ve lo que tú no ves' : 'No ve lo que ves tú';
    if (u.front) return u.aid ? 'Te cubre' : 'Pensando...';
    return u.pick < 0 ? 'Pensando...' : 'Ya ha elegido';
  }

  function barHtml(u) {
    const res = d.show === 'result';
    const front = res ? u.last.by === u.me : u.front;
    const { name } = u.mate;
    const line = lastLine(u);
    const typing = IC.TalkUI.isWriting(d.state, u.mate.id);
    const ready = !res && !u.look && (u.front ? !!u.aid : u.pick >= 0);
    const text = typing
      ? '<span class="ph-typing" aria-label="Escribiendo"><i></i><i></i><i></i></span>'
      : line
      ? `<span data-key="l${line.n}"><b>${line.mine ? 'Tú' : esc(name)}:</b> ${esc(line.text)}</span>`
      : `<span class="off">Decirle algo a ${esc(name)}</span>`;
    return `
      <div class="du-bar ${d.writing ? 'writing' : ''}" data-mate-id="${u.mate.id}" style="--c:${IC.TalkUI.tone(d.state, u.mate.id)}">
        <div class="du-who" data-key="me">${IC.MatesUI.portrait(u.face, 46)}<span><strong>Tú</strong><small>${front ? 'Vas delante' : `Cubres a ${esc(name)}`}</small></span></div>
        <div class="du-who them" data-key="them"><span><strong>${esc(name)}</strong><small class="${ready ? 'ready' : ''}">${ready ? K.icons.CHECK : ''}${esc(res ? (front ? 'Te cubre' : 'Va delante') : doing(u))}</small></span>${IC.MatesUI.portrait(u.mate.face, 46)}</div>
        <button type="button" class="du-say" data-du="write" aria-expanded="${!!d.writing}">${text}${TALK}</button>
        ${d.writing ? `<form class="du-form" autocomplete="off"><input id="du-text" type="text" maxlength="${IC.Talk.MAX}" placeholder="Mensaje para ${esc(name)}" aria-label="Mensaje para ${esc(name)}" enterkeyhint="send" autocomplete="off"><button type="submit" aria-label="Enviar">${SEND}</button></form>` : ''}
      </div>`;
  }

  // =========================================================================
  // TU PARTE
  // =========================================================================
  // Lo que aporta cada forma de cubrir, en un número
  const amount = (a, pay) => Math.round(a.plus ? a.plus * 100 : a.hush ? (1 - a.hush) * 100 : a.calm || pay * a.more);
  const amountText = (a, n) => (a.plus ? `+${n}%` : a.hush ? `−${n}%` : a.calm ? `−${n}` : `+${IC.Tell.euros(n)}`);

  // Vas delante: eliges qué hacéis
  function frontHtml(u, pay) {
    const { name } = u.mate;
    const a = u.aids.find((x) => x.id === u.aid);
    const note = a
      ? a.tells.replace('{who}', name).replace('{n}', amount(a, pay))
      : u.pick >= 0
      ? `Falta que ${name} diga cómo te cubre. Aún puedes cambiar.`
      : u.v.step || u.v.chase
      ? 'Te toca elegir.'
      : `Tú eliges y ${name} te cubre. Luego os cambiáis.`;
    return `
      <p class="du-note ${a ? 'good' : ''}" data-key="note">${esc(note)}</p>
      <div class="op-opts" style="--n:${u.v.opts.length}">${u.v.opts.map((o) => K.option(o, u.pick === o.i ? 'picked' : u.pick >= 0 ? 'dim' : '')).join('')}</div>`;
  }

  // Le cubres: ves qué está eligiendo y dices con qué le ayudas
  function coverHtml(u, pay) {
    const { name } = u.mate;
    const first = !u.v.step && !u.v.chase;
    return `
      <div class="du-plan" data-key="plan">
        <h3>${esc(u.pick >= 0 ? `${name} lo tiene claro` : `${name} elige entre`)}</h3>
        <ul>${u.v.opts.map((o) => `<li data-key="p${o.i}" class="${u.pick === o.i ? 'on' : u.pick >= 0 ? 'off' : ''}"><span>${esc(o.label)}</span><b>${o.sure ? 'Seguro' : pct(o.chance)}</b></li>`).join('')}</ul>
      </div>
      <p class="du-note" data-key="note">${esc(u.aid ? `Falta que ${name} elija. Aún puedes cambiar.` : first ? `${name} elige y tú le cubres. Luego os cambiáis.` : `¿Cómo cubres a ${name}?`)}</p>
      <div class="op-opts du-aids" style="--n:${u.aids.length}">${u.aids
        .map(
          (a) => `
          <button class="op-opt du-aid ${u.aid === a.id ? 'picked' : u.aid ? 'dim' : ''}" data-key="a-${a.id}" data-du="aid" data-id="${a.id}">
            <strong>${esc(a.label)}</strong>
            <b>${amountText(a, amount(a, pay))}<em>${a.stat ? `${IC.SkillsUI.icon(a.stat)}${esc(statName(a.stat))} ${a.lvl}` : ''}</em></b>
            <small>${esc(a.does)}</small>
          </button>`
        )
        .join('')}</div>`;
  }

  function footHtml(u) {
    const { v } = u;
    const late = Date.now() - d.since > PATIENCE;
    const canSkip = late && (u.look || (u.front ? u.pick >= 0 && !u.aid : u.pick < 0));
    const carry = v.carry > 0 ? `Además llevas ${IC.State.formatWeight(v.carry)} encima: si os pillan, también caen.` : '';
    const risk = v.chase ? 'Si os pillan, perdéis lo que habéis ganado y acabáis en el calabozo.' : '';
    const leave = K.leaveLabel(v).replace('Largarte', 'Largaros');
    return `
      <footer>
        ${v.chase ? '' : `<button class="op-leave ${d.sure ? 'sure' : ''}" data-key="leave" data-op="leave">${K.icons.DOOR}<span>${esc(d.sure ? `¿Seguro? ${u.mate.name} también se va` : leave)}</span></button>`}
        ${canSkip ? `<button class="op-leave du-skip" data-key="skip" data-du="skip">${esc(u.front ? `Seguir sin ${u.mate.name}` : 'Ir tú delante')}</button>` : ''}
        <p>${esc([risk, carry].filter(Boolean).join(' '))}</p>
      </footer>`;
  }

  // =========================================================================
  // PINTAR
  // =========================================================================
  function paint(quiet) {
    const u = view();
    if (u.key !== d.key) {
      d.key = u.key;
      d.sure = false;
      d.fresh = true;
    }
    const seen = JSON.stringify([u.key, u.front, u.pick, u.aid, u.look]);
    if (seen !== d.seen) Object.assign(d, { seen, since: Date.now() });
    const look = u.look ? IC.Looks.html(u) : null;
    const { pay } = d.state.op;
    IC.Paint.into(
      root(),
      `
      <div class="deal-box op-box du-box ${u.v.chase ? 'chase' : ''} ${look ? 'looking' : ''}" data-key="duo">${K.scene(u.v, look ? look.text : '')}${barHtml(u)}
        <section class="op-table" data-key="${u.key}${u.front ? 'f' : 'c'}${look ? 'l' : ''}">
          <div class="op-meters">${K.meters(u.v)}</div>
          ${look ? look.html : u.front ? frontHtml(u, pay) : coverHtml(u, pay)}
          ${footHtml(u)}
        </section>
      </div>`,
      quiet
    );
    root().classList.remove('hidden');
    if (!d.fresh) return;
    d.fresh = false;
    if (!look) K.speak(u.v);
  }

  // Mientras se enseña un resultado solo se mueve la barra
  function paintBar() {
    const bar = $('.du-bar');
    if (!bar) return;
    const t = document.createElement('template');
    t.innerHTML = barHtml(view());
    const now = t.content.firstElementChild;
    bar.className = now.className;
    IC.Paint.into(bar, now.innerHTML, true);
  }

  // Los efectos de quien iba delante, contados al otro
  const theirs = (list, name) =>
    list.map((c) => Object.assign({}, c, { text: c.text.replace(/^acabas con/, `${name} acaba con`).replace(/^pagas/, 'pagáis').replace(/^(.*de energía)$/, `${name}: $1`) }));

  function showResult(u) {
    const { last } = u;
    const { name } = u.mate;
    const own = last.by === u.me;
    const o = Object.assign({}, last.out, { fx: own ? last.out.fx : theirs(last.out.fx, name) });
    d.show = 'result';
    d.n = last.n;
    if (o.look) {
      K.showResult(o, '', { win: 'Lo tenéis', lose: 'Se tuerce', chase: D.CHASE.note });
    } else {
      const did = D.DID[last.aid] ? D.DID[last.aid][o.win || o.sure ? 'win' : 'lose'] : null;
      const meanwhile = did ? did[last.say % did.length][own ? 1 : 0].replace('{who}', name) : '';
      K.showResult(o, own ? last.label : `${name}: ${last.label}`, {
        win: own ? 'Sale bien' : 'Le sale bien',
        lose: own ? 'Se tuerce' : 'Se le tuerce',
        chase: D.CHASE.note,
        extra: meanwhile ? `<p class="du-did">${esc(meanwhile)}</p>` : '',
      });
    }
    paintBar();
  }

  const TITLES = { done: 'Encargo hecho', left: 'Os vais a tiempo', escaped: 'Los habéis perdido', caught: 'Os han pillado', surrender: 'Os entregáis' };

  function showEnd(u) {
    const { last } = u;
    d.show = 'end';
    d.n = last.n;
    const e = Object.assign({}, last.out.end, { hurt: u.hurt, lost: u.lead ? last.out.end.lost : u.lost, trust: u.lead ? last.out.end.trust : 0 });
    if (e.how === 'left' && last.by !== u.me) e.heading = `${u.mate.name} prefiere dejarlo`;
    K.showEnd(e, {
      state: d.state, titles: TITLES, say: D.SAY, n: last.n * 7 + e.title.length,
      sub: `${e.title}, con ${u.mate.name}`, empty: 'Os vais de vacío',
      top: `<div class="du-pair">${IC.MatesUI.portrait(u.face, 84)}${IC.MatesUI.portrait(u.mate.face, 84)}</div>`,
    });
  }

  // =========================================================================
  // LO QUE HACES
  // =========================================================================
  // Se lo dice a las reglas. wait: hasta que contesten no se puede tocar nada más
  function act(res, wait) {
    const end = (r) => {
      if (!d) return;
      d.busy = false;
      if (!r.ok && r.message) IC.View.showToast(r.message, 'error');
      if (r.ok && !IC.Coop.isGuest()) IC.Net.pushTalk(); // Que lo vea ya la otra persona
      refresh(d.state, d.onDone);
    };
    if (!res.pending) return end(res);
    d.busy = wait;
    return res.onDone(end);
  }

  const ACTS = {
    aid: (id) => act(IC.Actions.duoAid(d.state, id, d.key), true),
    tell: (id) => act(IC.Actions.duoTell(d.state, id, d.key)),
    move: (id) => act(IC.Actions.duoMove(d.state, id, d.key)),
    skip: () => act(IC.Actions.duoSkip(d.state, d.key), true),
    write() {
      d.writing = !d.writing;
      paintBar();
      if (d.writing) $('#du-text').focus();
    },
    leave() {
      if (!d.sure) {
        d.sure = true;
        const mine = d;
        setTimeout(() => {
          if (d !== mine || !d.sure) return;
          d.sure = false;
          if (!d.show) paint(true);
        }, SURE);
        paint(true);
        return;
      }
      act(IC.Actions.leaveOp(d.state), true);
    },
    next() {
      const { last } = view();
      if (last.out.end) return showEnd(view());
      d.show = '';
      return refresh(d.state, d.onDone);
    },
    close: () => finish(),
  };

  // Has visto cómo ha quedado: el encargo se guarda y sigues con lo tuyo
  function finish() {
    const { state, onDone } = d;
    const { last } = state.op.duo;
    closed = d.id;
    close();
    IC.Actions.leaveOp(state);
    if (onDone) onDone({ ok: true, message: '', raid: last.out.raid, eraUp: last.out.eraUp });
  }

  function close() {
    if (!d) return;
    d = null;
    root().classList.add('hidden');
    root().innerHTML = '';
  }

  // =========================================================================
  // CON CADA CAMBIO
  // =========================================================================
  // Devuelve si de este encargo se ocupa esta ventana
  function refresh(state, onDone) {
    const { op } = state;
    const duo = !!op && !!op.duo && (!!op.over || IC.Duo.on(state));
    if (duo && closed === op.duo.id && op.over) return true;
    if (!d) {
      if (!duo || IC.PoliceUI.isOpen()) return duo;
      K.clearWay();
      IC.View.setTab('sede', state);
      const { last } = op.duo;
      d = { state, onDone, id: op.duo.id, n: last ? last.n : 0, show: '', busy: false, seen: '', since: Date.now(), key: '', from: IC.TalkUI.top(state), writing: false, sure: false };
      root().innerHTML = '';
      if (op.over) {
        root().classList.remove('hidden');
        showEnd(view());
        return true;
      }
      sfx('stamp');
      paint();
      return true;
    }
    if (d.show) {
      if (d.show === 'result' && duo) paintBar();
      return true;
    }
    if (!duo) {
      const name = op && op.duo ? mateName(state, op) : '';
      close();
      if (name) IC.View.showToast(`${name} se ha ido. Acabas el encargo por tu cuenta.`, 'error');
      return false;
    }
    const u = view();
    read(state, u);
    if (u.last && u.last.n > d.n) {
      if (u.last.left) showEnd(u);
      else showResult(u);
    } else if (!d.busy) paint(true);
    return true;
  }

  function mateName(state, op) {
    const id = op.duo.who.find((x) => x !== IC.Duo.me(state));
    return (IC.Talk.everyone(state).find((p) => p.id === id) || { name: 'Quien iba contigo' }).name;
  }

  // Lo que se enseña en la barra ya está leído
  let shown = 0;
  function read(state, u) {
    const line = lastLine(u);
    if (!line || line.mine || line.n === shown) return;
    shown = line.n;
    IC.TalkUI.see(state, line.to);
  }

  // =========================================================================
  // PROPONERLO DESDE LA APP DE ENCARGOS
  // =========================================================================
  // Si solo hay otra persona, a ella; si sois más, al grupo, y va quien conteste primero
  function ask(state, uid) {
    const mates = IC.Duo.mates(state);
    const info = IC.Jobs.info(state, uid, null, true);
    if (!mates.length || !info || info.why) return;
    const many = mates.length > 1;
    if (!IC.TalkUI.sendTo(many ? IC.Talk.GROUP : mates[0].id, IC.Duo.askText(state, info, many), { k: 'junto', r: uid })) return;
    IC.View.showToast(many ? 'Propuesto en el grupo. Va quien conteste primero.' : `Se lo has propuesto a ${mates[0].name}.`, 'success');
  }
  function join(state, uid) {
    const from = IC.Duo.askedBy(state, uid);
    if (from) IC.TalkUI.sendTo(from.t.to, IC.TalkData.ANSWERS.junto[0], { k: 'voy-contigo', r: uid });
  }

  // =========================================================================
  // BOTONES
  // =========================================================================
  root().addEventListener('click', (e) => {
    const b = e.target.closest('[data-du], [data-op]');
    if (!b || b.disabled || !d || d.busy) return;
    const name = b.dataset.du || b.dataset.op;
    if (d.show !== 'end' && name !== 'next') sfx('click');
    if (IC.Looks.local(name, b.dataset.id, d.key)) paint(true);
    else if (ACTS[name]) ACTS[name](b.dataset.id);
    else act(IC.Actions.chooseOp(d.state, Number(name), d.key), true);
  });
  root().addEventListener('submit', (e) => {
    e.preventDefault();
    const box = $('#du-text');
    if (!d || !box || !box.value.trim() || !IC.TalkUI.sendTo(view().mate.id, box.value)) return;
    box.value = '';
    // Con el dedo, el teclado tapa media pantalla: fuera
    if (!window.matchMedia('(pointer: fine)').matches) d.writing = false;
    if (d.show) paintBar();
    else paint(true);
  });
  root().addEventListener('input', (e) => e.target.id === 'du-text' && d && IC.TalkUI.typing(view().mate.id, e.target.value));

  IC.DuoUI = { refresh, close, ask, join, isOpen: () => !!d };
})(window);
