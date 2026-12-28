// Imperio Criminal — ui/quests.js
// Las misiones en pantalla: la tarjeta con lo que tienes entre manos, la app del móvil, las respuestas del chat, los pines
// del mapa y la ventana en la que hablas con quien te la ha pedido. Las reglas están en core/quests.js y los estilos en quests.css.
// Los casos de «¿quién ha sido?» tienen su propia ventana (ui/cases.js).

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const esc = (s) => IC.View.util.esc(s);
  const { bar, money, portrait, CHECK, GIFT } = IC.RoadUI.kit;
  const statName = (id) => IC.Catalog.STATS_META[id].name.split(' /')[0];
  const first = (name) => IC.State.firstName(name);
  const hm = (v) => IC.State.formatVirtualHM(v);
  const sfx = (name) => IC.FX && IC.FX.playSfx(name);

  const leftText = (mins) => (mins >= 2880 ? `${Math.floor(mins / 1440)} días` : mins >= 120 ? `${Math.floor(mins / 60)} horas` : `${Math.max(1, mins)} min`);

  // =========================================================================
  // LOS BOTONES DE CADA PASO
  // =========================================================================
  const btn = (action, id, label, more) => `<button class="btn btn-amber" data-action="${action}" data-id="${esc(id)}" ${more || ''}>${esc(label)}</button>`;

  // Lo que puedes hacer ahora con ella. inside: ya estás en su ventana
  function actionOf(q, inside) {
    if (q.st === 'ready') return btn('quest-claim', q.uid, 'Recoger');
    if (q.st === 'offer') return inside ? '' : btn('rival-chat', q.who.id, 'Contestar');
    const s = q.step;
    if (!s) return '';
    if (s.do === 'ask') return inside ? '' : btn('quest-open', q.uid, 'Decidir');
    if (s.caso) return inside ? '' : btn('quest-open', q.uid, 'Investigar');
    if (!s.act) return '';
    // Fuera de hora no merece la pena ir
    if (s.act.hour) return `<button class="btn btn-secondary" disabled>${esc(s.act.why)}</button>`;
    if (s.act.away) return btn('travel-loc', s.act.away, `Ir a ${s.zoneName}`);
    if (s.act.why) return `<button class="btn btn-secondary" disabled>${esc(s.act.why)}</button>`;
    if (s.do === 'class') return btn('brew-class', '', `${s.act.label} (${s.act.energy} de energía)`);
    if (s.do === 'brew') return btn('brew-desk', '', s.act.label);
    if (s.do === 'train') return btn('train-start', 'latas', `${s.act.label} (${s.act.energy} de energía)`);
    if (s.goods.length > 1) return inside ? '' : btn('quest-open', q.uid, s.act.label);
    return btn('quest-do', q.uid, s.act.energy ? `${s.act.label} (${s.act.energy} de energía)` : s.act.label, s.goods.length ? `data-k="${esc(s.goods[0].k)}"` : '');
  }

  // Si puedes elegir qué le das: un botón por variedad
  function goodsList(q) {
    const s = q.step;
    if (!s || !s.act || s.act.why || s.goods.length < 2) return '';
    return `<div class="ms-goods">${s.goods
      .map((g) => `<button data-action="quest-do" data-id="${esc(q.uid)}" data-k="${esc(g.k)}"><span>${esc(g.label)}<small>${esc(g.quality ? `Calidad ${IC.Catalog.WEED_QUALITIES[g.quality].name.toLowerCase()}` : 'Un poco de cada')}</small></span>${g.pay ? `<b>+${money(g.pay)} €</b>` : ''}</button>`)
      .join('')}</div>`;
  }

  function taskOf(q) {
    if (q.st === 'offer') return `«${q.lines[0] || ''}»`;
    if (q.st === 'ready') return `${first(q.who.name)} quiere darte algo.`;
    return q.step ? q.step.task : '';
  }
  function meterOf(q) {
    const s = q.step;
    if (!s || !s.bar) return '';
    return `<div class="rd-count">${bar(s.bar.p)}<strong>${esc(s.bar.text)}</strong></div>`;
  }
  function smallOf(q) {
    const out = [];
    const s = q.step;
    if (s && s.note) out.push(s.note);
    if (s && s.goods.length === 1 && !s.act.why && s.goods[0].pay) out.push(`Te paga ${money(s.goods[0].pay)} €.`);
    if (q.left && q.fav && q.st === 'on') out.push(`Te quedan ${leftText(q.left)}.`);
    return out.join(' ');
  }

  // =========================================================================
  // LA TARJETA DE LA PANTALLA PRINCIPAL
  // =========================================================================
  function row(q) {
    const small = smallOf(q);
    const hot = q.st === 'ready' ? 'ready' : q.st === 'offer' ? 'offer' : '';
    return `
      <div class="ms-row ${hot}" data-key="${esc(q.uid)}">
        <button class="ms-face" data-action="${q.st === 'offer' ? 'rival-chat' : 'quest-open'}" data-id="${esc(q.st === 'offer' ? q.who.id : q.uid)}" aria-label="Hablar con ${esc(q.who.name)}">${portrait(q.who.id, q.who.name, 64, q.st === 'ready' ? 'happy' : 'neutral')}</button>
        <div class="ms-say">
          <h4>${esc(q.title)}</h4>
          <p class="${q.st === 'offer' ? 'ms-quote' : ''}">${esc(taskOf(q))}</p>
          ${q.st === 'on' ? meterOf(q) : ''}
          ${small ? `<small>${esc(small)}</small>` : ''}
          ${q.fav && q.st !== 'ready' && q.prize.length ? `<p class="ms-prize">${GIFT}<span>${esc(cap(q.prize.join(', ')))}</span></p>` : ''}
        </div>
        ${actionOf(q)}
      </div>`;
  }
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

  function card(state) {
    if (state.era === 0 && (state.tutorialStep || 0) < 3) return '';
    const list = IC.Quests.all(state);
    const live = list.filter((q) => q.st !== 'later').sort((a, b) => a.fav - b.fav);
    if (!live.length) return '';
    const kept = list.length - live.length;
    return `
      <section class="card ms" id="quest-card" data-key="quests">
        <header><h3>${live.length === 1 ? 'Tu misión' : 'Tus misiones'}</h3><button data-action="open-quests">${kept ? `${kept} para luego` : 'Ver todas'}</button></header>
        ${live.map(row).join('')}
      </section>`;
  }

  // El pin de quien te espera en este sitio
  function spots(state, zone) {
    if (state.era > 0) return '';
    const here = [];
    IC.Quests.all(state).forEach((q) => {
      const s = q.step;
      if (s && s.act && s.zone === zone && !s.act.hour) here.push({ uid: q.uid, who: q.who, label: s.act.label });
      // Quien vio algo de lo que andas averiguando
      if (s && s.caso) s.caso.seen.filter((w) => !w.got && w.zone === zone && !w.hour).forEach((w) => here.push({ uid: q.uid, who: w.who, label: 'Vio algo' }));
    });
    return here
      .map(
        (x, n) => `
          <button class="bldg-hotspot sk-spot jb-spot ms-spot" style="left:21%;top:${30 + n * 14}%" data-action="quest-open" data-id="${esc(x.uid)}">
            <div class="bldg-pin-card">${portrait(x.who.id, x.who.name, 34)}<span class="bldg-pin-name">${esc(x.who.name)} <small>${esc(x.label)}</small></span></div>
          </button>`
      )
      .join('');
  }

  // =========================================================================
  // LA LÍNEA «AHORA» (ui/home.js)
  // =========================================================================
  // Algo que puedes hacer en este momento
  function urgent(state) {
    const list = IC.Quests.all(state);
    const done = list.find((q) => q.st === 'ready');
    if (done) return { text: `${first(done.who.name)} tiene algo para ti`, label: 'Recoger', action: 'quest-claim', id: done.uid, gift: true };
    const ask = list.find((q) => q.st === 'on' && q.step.do === 'ask');
    if (ask) return { text: `${first(ask.who.name)} espera tu respuesta`, label: 'Decidir', action: 'quest-open', id: ask.uid };
    const caso = list.find((q) => q.st === 'on' && q.step.caso && IC.CasesUI.ready(q.step.caso));
    if (caso) return { text: IC.CasesUI.ready(caso.step.caso), label: 'Mirar', action: 'quest-open', id: caso.uid };
    const here = list.find((q) => q.st === 'on' && q.step.act && !q.step.act.why);
    if (here) return { text: here.step.task, label: here.step.act.label.length > 16 ? 'Ir' : here.step.act.label, action: 'quest-open', id: here.uid };
    return null;
  }
  // Lo que tienes a medias, si no hay nada más urgente
  function line(state) {
    const q = IC.Quests.all(state).find((x) => x.st === 'on' && !x.fav) || IC.Quests.all(state).find((x) => x.st === 'on');
    if (!q) return null;
    const s = q.step;
    if (s.act && s.act.away && s.open) return { text: s.task, label: 'Ir', action: 'travel-loc', id: s.act.away };
    return { text: s.bar && s.do !== 'wait' ? `${q.title}: ${s.bar.text}` : s.task, label: 'Ver', action: 'quest-open', id: q.uid };
  }

  // =========================================================================
  // EN EL MÓVIL
  // =========================================================================
  function optButtons(q) {
    return q.opts
      .map((o) => {
        const side = o.why ? '' : o.cost ? `<b>-${money(o.cost)} €</b>` : o.stat ? IC.Odds.tag(o.chance) : '';
        const sub = o.why || [o.stat ? `Depende de tu ${statName(o.stat).toLowerCase()}` : '', o.hint].filter(Boolean).join('. ');
        return `<button data-action="quest-answer" data-id="${esc(q.uid)}" data-choice="${o.id}" ${o.why ? 'disabled' : ''}><span>${esc(o.label)}${sub ? `<small>${esc(sub)}</small>` : ''}</span>${side}</button>`;
      })
      .join('');
  }
  // Al pie de su conversación: lo que puedes contestarle o lo que toca hacer
  function foot(state, msg) {
    const q = IC.Quests.view(state, msg.quest);
    if (!q || q.st === 'later') return '';
    if (q.opts.length) {
      const extra = q.fav && q.prize.length ? `<p>A cambio: ${esc(q.prize.join(', '))}</p>` : '';
      return `<div class="ph-replies ph-crew">${optButtons(q)}${extra}</div>`;
    }
    const act = actionOf(q);
    return `<div class="ms-foot"><div><span>${esc(taskOf(q))}</span>${meterOf(q)}${smallOf(q) ? `<small>${esc(smallOf(q))}</small>` : ''}</div>${act}</div>`;
  }

  // El camino andado: una huella por cada cosa que ya has hecho, la de ahora y lo que hay al final
  const FOOT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.500 3.500c2.500-.4 4.300 1.600 4 4.700-.2 2-1.300 3.300-1.100 5.300H7.600c0-2-1.300-3.400-1.400-5.400-.1-2.400 1.200-4.300 3.300-4.600zM7.800 15.500h4.700c.3 2.700-.7 4.700-2.500 4.800-1.700 0-2.500-2-2.200-4.800z"/></svg>';
  function trail(q) {
    const done = Math.max(0, q.parts - 1);
    if (q.st === 'offer') return '';
    const past = Math.min(done, 7);
    return `<ol class="ms-trail" aria-label="${done ? `Llevas ${done} ${done === 1 ? 'paso' : 'pasos'}` : 'Acabas de empezar'}">${`<li class="past">${FOOT}</li>`.repeat(past)}${q.st === 'ready' ? '' : `<li class="on">${FOOT}</li><li class="next"></li>`}<li class="end">${GIFT}</li></ol>`;
  }
  const ARTS = ['piso', 'callejon', 'esquina', 'parque', 'trastero', 'muelles', 'puerta'];
  const artOf = (q) => (q.step && ARTS.includes(q.step.zone) ? q.step.zone : ['fachada', 'esquina', 'parque', 'callejon'][[...q.id].reduce((n, c) => n + c.charCodeAt(0), 0) % 4]); // Siempre el mismo para la misma historia
  const wall = (list) => (list.length ? `<div class="ms-wall">${list.join('')}</div>` : '');
  const STAMP = { ready: 'Recoger', offer: 'Nueva' };
  // Una foto pegada con cinta: al tocarla se cuenta lo que pasó
  const polaroid = (cls, p, mood, text) => `
    <details class="ms-pol ${cls}" data-key="${esc(p.title)}" name="ms-pol"><summary>${portrait(p.who.id, p.who.name, 74, mood)}<strong>${esc(p.title)}</strong></summary><p>${esc(text)}</p></details>`;

  // La app: lo que tienes, lo que dejaste para luego, lo que te deben y lo que ya has vivido
  function screen(state) {
    const list = IC.Quests.all(state);
    const live = list.filter((q) => q.st !== 'later').sort((a, b) => a.fav - b.fav);
    const later = list.filter((q) => q.st === 'later');
    const perks = IC.Quests.perks(state);
    const past = IC.Quests.past(state);
    const part = (title, html) => (html ? `<h4 class="ms-h">${title}</h4>${html}` : '');
    const now = live
      .map((q) => `
        <article class="ms-app ${q.st}" data-key="${esc(q.uid)}">
          <div class="ms-app-top op-art" data-art="${esc(artOf(q))}">${STAMP[q.st] ? `<em class="ms-stamp">${STAMP[q.st]}</em>` : ''}${portrait(q.who.id, q.who.name, 84, q.st === 'ready' ? 'happy' : 'neutral')}<div><strong>${esc(q.title)}</strong><small>${esc(q.who.name)}. ${q.fav ? 'Un favor' : q.st === 'offer' ? 'Te lo acaba de contar' : 'Una historia'}</small></div></div>
          ${trail(q)}
          <p class="${q.st === 'offer' ? 'ms-quote' : ''}">${esc(taskOf(q))}</p>
          ${q.st === 'on' ? meterOf(q) : ''}
          ${smallOf(q) ? `<small class="ms-note">${esc(smallOf(q))}</small>` : ''}
          ${q.fav && q.st !== 'ready' && q.prize.length ? `<p class="ms-prize">${GIFT}<span>${esc(cap(q.prize.join(', ')))}</span></p>` : ''}
          <div class="ms-app-btns">${actionOf(q)}${q.fav || q.st === 'ready' ? '' : `<button class="btn btn-secondary" data-action="quest-later" data-id="${esc(q.uid)}">Para luego</button>`}</div>
        </article>`)
      .join('');
    const body =
      (now || `<p class="ms-empty">Ahora mismo nadie te ha pedido nada. ${past.length || perks.length || later.length ? 'Cuando alguien necesite algo, te escribirá.' : 'Muévete por el barrio y te irán escribiendo: cada persona trae su historia.'}</p>`) +
      part('Para luego', later.map((q) => `
        <div class="ms-line">${portrait(q.who.id, q.who.name, 44)}<div><strong>${esc(q.title)}</strong><small>${esc(q.who.name)}${q.parts ? '. A medias, no has perdido nada' : ''}</small></div><button class="btn btn-secondary" data-action="quest-resume" data-id="${esc(q.uid)}">${q.parts ? 'Seguir' : 'Escribir'}</button></div>`).join('')) +
      part('Lo que te has ganado', wall(perks.map((p) => polaroid('perk', p, 'happy', `${p.text}${p.daily ? ` Ahora son ${money(p.daily)} € al día.` : ''}`)))) +
      part('Historias que has vivido', wall(past.map((p) => polaroid('past', p, 'neutral', `${p.note} Día ${p.day}.`))));
    return `<div class="ms-list">${body}</div>`;
  }
  // Cuántas esperan algo de ti ahora mismo, para el globo de la app
  const badge = (state) => IC.Quests.all(state).filter((q) => q.st === 'ready' || q.st === 'offer' || (q.st === 'on' && (q.step.do === 'ask' || (q.step.act && !q.step.act.why) || (q.step.caso && IC.CasesUI.ready(q.step.caso))))).length;

  // =========================================================================
  // LA VENTANA: hablas con quien te la ha pedido
  // =========================================================================
  let shown = null; // { uid } o { end }
  let voiced = '';
  const root = () => document.getElementById('modal-quest');

  function body(state) {
    if (shown.end) {
      const e = shown.end;
      const chips = e.got.map((g) => `<li class="${g.tone}">${esc(g.text)}</li>`).join('');
      return `
        <div class="ms-win-face">${portrait(e.who.id, e.who.name, 150, e.mood === 'angry' ? 'angry' : e.mood === 'neutral' ? 'neutral' : 'happy')}</div>
        <div class="ms-win-main">
          <p class="ms-win-who">${esc(e.who.name)}</p>
          <h2 id="quest-title">${esc(e.title)}</h2>
          <div class="ms-speech">${e.lines.map((t) => IC.Beats.html(t, true)).join('')}</div>
          ${IC.CasesUI.culprit(e.seen)}
          ${e.perk ? `<div class="ms-perk">${CHECK}<div><strong>${esc(e.perk.title)}</strong><span>${esc(e.perk.text)}${e.perk.daily ? ` Ahora son ${money(e.perk.daily)} € al día.` : ''}</span></div></div>` : ''}
          ${chips ? `<ul class="op-chips ms-chips">${chips}</ul>` : ''}
          <button class="btn btn-amber" data-action="quest-close">Seguir</button>
        </div>`;
    }
    const q = IC.Quests.view(state, shown.uid);
    const s = q.step;
    if (s && s.caso) return IC.CasesUI.body(q);
    const act = actionOf(q, true);
    const opts = q.opts.length ? `<div class="ms-opts">${optButtons(q)}</div>` : '';
    const goods = goodsList(q);
    return `
      <div class="ms-win-face">${portrait(q.who.id, q.who.name, 150, q.st === 'ready' ? 'happy' : 'neutral')}</div>
      <div class="ms-win-main">
        <p class="ms-win-who">${esc(q.who.name)}</p>
        <h2 id="quest-title">${esc(q.title)}</h2>
        <div class="ms-speech">${q.lines.map((t) => IC.Beats.html(t, true)).join('')}</div>
        ${IC.CasesUI.culprit(q.seen)}
        ${opts || (q.st === 'on' && s ? `<div class="ms-todo"><strong>${esc(s.task)}</strong>${meterOf(q)}${smallOf(q) ? `<small>${esc(smallOf(q))}</small>` : ''}</div>` : '')}
        ${goods}
        <div class="ms-win-btns">${act}<button class="btn btn-secondary" data-action="quest-close">${opts || goods || act ? 'Ahora no' : 'Vale'}</button></div>
      </div>`;
  }

  function paint(state) {
    const q = shown.end ? null : IC.Quests.view(state, shown.uid);
    const caso = q && q.step && q.step.caso;
    IC.Paint.into(root(), `<div class="ms-win${caso ? ' cs' : ''}" data-key="${shown.end ? 'end' : esc(shown.uid)}${caso ? '-caso' : ''}">${body(state)}</div>`);
    if (caso && IC.CasesUI.speak(root(), shown.uid, caso)) return; // Habla quien te acaba de contar algo
    // Con cada cosa nueva que dice se le oye hablar
    const said = [...root().querySelectorAll('.ms-speech p')].map((p) => p.textContent).join(' ');
    const who = shown.end ? shown.end.who : q.who;
    if (said && said !== voiced && IC.FX && IC.FX.triggerSpriteTalk) IC.FX.triggerSpriteTalk(root().querySelector('.ms-win-face .npc-sprite-frame'), who.id, said, who.name);
    voiced = said;
  }

  function open(state, uid) {
    if (!IC.Quests.view(state, uid)) return;
    show(state, { uid });
  }
  function openEnd(state, end) {
    show(state, { end });
    sfx(!end.got.length ? 'click' : end.got.some((g) => /€/.test(g.text)) ? 'cash' : 'upgrade');
  }
  function show(state, what) {
    const was = isOpen();
    shown = what;
    IC.Phone.toggle(false);
    IC.View.closeDealerModal();
    root().classList.remove('hidden');
    paint(state);
    if (was) return;
    const b = root().querySelector('.ms-win-main');
    b.tabIndex = -1;
    b.focus({ preventScroll: true });
  }
  function hide() {
    if (!shown) return;
    shown = null;
    voiced = '';
    root().classList.add('hidden');
    root().innerHTML = '';
  }
  const isOpen = () => !!shown;

  // Con cada paso del reloj. Si mientras la mirabas la ha cerrado otra persona, se quita sola
  function refresh(state) {
    if (!shown) return;
    if (state.op || state.policeStop) return void hide();
    if (shown.end) return;
    const q = IC.Quests.view(state, shown.uid);
    if (!q || q.st === 'later') return void hide();
    paint(state);
  }

  root().addEventListener('click', (e) => {
    if (e.target === root()) hide();
  });

  IC.QuestsUI = { card, spots, urgent, line, foot, screen, badge, open, openEnd, hide, isOpen, refresh, showing: () => (shown && shown.uid) || '' };
})(window);
