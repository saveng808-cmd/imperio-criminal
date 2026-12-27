// Imperio Criminal — ui/crew.js
// La pestaña Banda: tu gente en tarjetas con el dibujo de su oficio, la ventana de cada uno (su trabajo, cómo está y su
// vida), los fichajes y las cuentas. Los dibujos salen de tools/marcador (banda.html).
// Las reglas del trabajo están en core/staff.js y las de su vida en core/crew.js; los textos en data/staff.js y data/crew.js.
// Lo que se manda a cada oficio lo pinta ui/trades.js; las cuentas, ui/books.js; pasar revista, ui/cameras.js.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const esc = (s) => IC.View.util.esc(s);
  const hm = (v) => IC.State.formatVirtualHM(v);
  const euros = (n) => `${Math.floor(n).toLocaleString('es-ES', { useGrouping: 'always' })} €`;
  const first = (name) => IC.State.firstName(name);
  const vNow = (state) => Math.floor(state.worldMinutes || 570);
  const statName = (id) => IC.Catalog.STATS_META[id].name.split(' /')[0];
  const face = (id, name, size) => IC.Portraits.renderPortrait(id, { size, name });
  const og = (h, m, f) => (IC.Crew.isFemale(h.name) ? f : m);
  const roleOf = (h) => IC.Catalog.HENCHMAN_ROLES[h.role];

  let view = 'gente'; // gente | contratar | cuentas | comprar
  let selected = ''; // De quién es la ventana abierta
  let pane = 'job'; // job | shape | life: lo que se ve de su ficha
  let only = ''; // Oficio que estás mirando en la lista
  let panel = ''; // '' | serio | echar: lo que has desplegado en la ficha
  let trade = ''; // Oficio que estás mirando al contratar

  // Un dibujo por oficio, el mismo en toda la pestaña
  const TRADES = { jardinero: 'regadera', chaval: 'bolsita', conductor: 'volante', quimico: 'matraz', contable: 'calculadora', maton: 'puno', hacker: 'portatil' };
  const art = (id) => `<i class="cw-i b-${id}" aria-hidden="true"></i>`;
  const badge = (role) => art(TRADES[role]);
  const ico = (id) => art({ loy: 'corazon', press: 'presion', firm: 'silbato' }[id]);
  const ORDER = Object.keys(TRADES);
  const shortRole = (h) => IC.Crew.roleName(h).replace(' del barrio', '');
  const levelOf = (h, lvl) => (IC.Crew.isFemale(h.name) ? IC.StaffData.LEVELS_F : IC.StaffData.LEVELS)[lvl];
  const stars = (h, lvl) => `<span class="cw-stars" role="img" aria-label="${esc(levelOf(h, lvl))}" title="${esc(levelOf(h, lvl))}">${[1, 2, 3, 4, 5].map((n) => `<i class="cw-i b-estrella${n > lvl ? ' no' : ''}"></i>`).join('')}</span>`;
  const NAMES = { loy: 'Trato', press: 'Presión', firm: 'Disciplina' };

  const placeOf = (h) => {
    const off = h.life.off;
    if (off) return off.why === 'viaje' ? 'muelles' : off.why === 'jail' ? 'puerta' : 'fachada';
    if (h.guard) return IC.WarData.PLACES[h.guard].art;
    if (h.work.trip) return 'desguace';
    return { jardinero: 'trastero', chaval: ['esquina', 'callejon', 'parque'][IC.State.hashString(h.id) % 3], conductor: 'desguace', maton: 'puerta', quimico: 'lab' }[h.role] || 'mesa';
  };

  function whenSaid(state, v) {
    const day = IC.State.getVirtualDay(v);
    const today = IC.State.getVirtualDay(vNow(state));
    return day === today ? `hoy a las ${hm(v)}` : day === today - 1 ? `ayer a las ${hm(v)}` : `el día ${day}`;
  }

  // «Repartidora con oficio, codiciosa y lista»
  function kindOf(c, lvl) {
    const iq = c.iq || 95;
    const wit = iq >= 120 ? og(c, 'muy listo', 'muy lista') : iq >= 105 ? og(c, 'listo', 'lista') : iq < 85 ? 'algo torpe' : '';
    const how = lvl ? `, ${(IC.Crew.isFemale(c.name) ? IC.StaffData.LEVELS_F : IC.StaffData.LEVELS)[lvl].toLowerCase()}` : '';
    return `${IC.Crew.roleName(c)}${how}. ${IC.Crew.traitName(c)}${wit ? ` y ${wit}` : ''}`;
  }

  // =========================================================================
  // CÓMO ESTÁ: trato, presión y disciplina
  // =========================================================================
  const PRESS = [[75, 'Se está quemando', 'bad'], [62, 'Va al límite', 'mid'], [38, 'Buen ritmo', 'good'], [0, 'Va sin prisa', 'mid']];
  const FIRM = [[75, 'No falla una', 'good'], [55, 'Cumple', 'good'], [35, 'Se despista', 'mid'], [0, 'Hace lo que quiere', 'low']];
  const at = (list, n) => list.find(([min]) => n >= min);

  function bars(state, h) {
    const mood = IC.Crew.moodOf(h);
    const p = at(PRESS, h.work.press);
    const f = at(FIRM, h.work.firm);
    return [
      { id: 'loy', n: h.loyalty, word: IC.Crew.fill(state, h, {}, mood.label), tone: mood.tone },
      { id: 'press', n: h.work.press, word: p[1], tone: p[2] },
      { id: 'firm', n: h.work.firm, word: f[1], tone: f[2] },
    ].map((b) => Object.assign(b, { n: Math.round(b.n) }));
  }

  // Lo que más le frena, para saber por dónde tirar
  function brake(h) {
    if (h.work.press >= IC.Staff.BURN) return 'Con tanta presión se equivoca, y cualquier día no viene.';
    const parts = [
      { k: IC.Staff.pace(h) / 1.12, t: 'Le falta ritmo.' },
      { k: (0.5 + 0.5 * IC.Staff.care(h)) / 0.93, t: 'Le falta disciplina: se le olvidan cosas.' },
      { k: (0.85 + (h.loyalty - 30) * 0.0036) / 1, t: 'Contigo no está a gusto, y se nota.' },
    ].sort((a, b) => a.k - b.k);
    return parts[0].k >= 0.95 ? 'Ahora mismo no se le puede pedir más.' : parts[0].t;
  }

  // Lo que cambia un tono: +6 de trato, -4 de presión...
  function fx(h, g) {
    const tone = (k, n) => (k === 'press' ? (n > 0 ? (h.work.press + n >= 75 ? 'bad' : '') : h.work.press >= 62 ? 'good' : '') : n > 0 ? 'good' : 'bad');
    const list = ['loy', 'press', 'firm'].filter((k) => g[k]);
    return `<span class="cw-fx">${list.map((k) => `<em data-tone="${tone(k, g[k])}" title="${NAMES[k]}">${ico(k)}${g[k] > 0 ? '+' : '-'}${Math.abs(g[k])}</em>`).join('')}</span>`;
  }

  function changeText(c) {
    return ['Trato', 'presión', 'disciplina'].map((t, i) => (c[i] ? `${t} ${c[i] > 0 ? '+' : '-'}${Math.abs(c[i])}` : '')).filter(Boolean).join(', ').replace(/^./, (x) => x.toUpperCase());
  }

  // plain: sin decir cómo os lleváis, que ya se cuenta al lado (ui/lab.js)
  function shape(state, h, plain) {
    const w = h.work;
    const why = IC.Staff.whyNoTone(state, h);
    const T = IC.Staff.temperOf(h);
    const said = w.said && vNow(state) - w.said.v < 3 * 1440 ? w.said : null;
    return `
      <section class="cw-shape">
        <h4>Cómo trabaja <span>Rinde al ${Math.round(IC.Staff.output(h) * 100)} %</span></h4>
        <div class="cw-meters">${bars(state, h)
          .map((b) => `<div class="cw-meter ${b.id}" data-tone="${b.tone}" style="--p:${b.n}%">${ico(b.id)}<span><b>${NAMES[b.id]}</b><small>${esc(b.word)}</small></span><i role="img" aria-label="${b.n} de 100"></i></div>`)
          .join('')}</div>
        <p>${plain ? '' : `<b>${esc(IC.StaffData.BONDS[IC.Staff.bondOf(h)])}.</b> `}${brake(h)} ${w.known ? esc(T.know) : !plain && IC.Staff.bondOf(h) === 'nuevo' ? (T.hint ? `${esc(T.hint)}.` : '') : `Aún no sabes cómo es${T.hint ? `. ${esc(T.hint)}` : ''}.`}</p>
        <div class="cw-tones">${Object.entries(IC.StaffData.TONES)
          .map(([id, t]) => `<button data-action="staff-tone" data-id="${h.id}" data-choice="${id}" ${why ? 'disabled' : ''}><strong>${esc(t.label)}</strong><small>${esc(t.does)}</small>${fx(h, IC.Staff.guess(state, h, id))}</button>`)
          .join('')}</div>
        ${why ? `<p class="cw-none">${esc(why)}.</p>` : w.known ? '' : '<p class="cw-none">Lo que cambia es lo normal en cualquiera. Con cada persona varía.</p>'}
        ${
          said
            ? `<div class="cw-talk"><p class="me">${esc(said.you)}</p><p>${esc(said.back)}</p><small>${whenSaid(state, said.v).replace(/^./, (x) => x.toUpperCase())}. ${changeText(said.change) || 'No le ha cambiado nada'}${said.learnt ? '. Ya sabes cómo es' : ''}</small></div>`
            : ''
        }
      </section>`;
  }

  // =========================================================================
  // LA LISTA
  // =========================================================================
  // Lo que le pasa, si algo va mal: «Se está quemando. Hace lo que quiere»
  const wrong = (state, h) => bars(state, h).filter((b) => b.tone === 'bad' || b.tone === 'low').map((b) => b.word).join('. ');
  // Por oficios, y dentro de cada uno según llegaron
  const sorted = (state) => state.henchmen.slice().sort((a, b) => ORDER.indexOf(a.role) - ORDER.indexOf(b.role));

  function row(state, h) {
    const now = IC.Crew.nowOf(state, h);
    const issue = IC.Crew.issueOf(state, h);
    const cash = Math.floor(h.pendingCash || 0);
    const bad = wrong(state, h);
    // En el móvil no cabe el mote: solo se enseña si hay dos que se llaman igual
    const name = first(h.name);
    const twin = state.henchmen.some((x) => x !== h && first(x.name) === name);
    return `
      <button class="cw-row r-${h.role} ${issue || h.work.owed ? 'call' : ''} ${now.tone === 'off' ? 'off' : ''}" data-action="crew-pick" data-id="${h.id}">
        <span class="cw-pic">${face(h.face, h.name, 72)}${badge(h.role)}</span>
        <span class="cw-row-main"><strong>${esc(name)}<span class="${twin ? 'twin' : ''}">${esc(h.name.slice(name.length))}</span></strong><em>${esc(shortRole(h))}</em><small data-tone="${now.tone}">${esc(now.text)}</small></span>
        ${bad ? `<span class="cw-wrong" title="${esc(bad)}"><b aria-hidden="true">!</b><span class="hd-sr">${esc(bad)}</span></span>` : ''}
        ${issue ? '<b class="cw-tag bad">Te espera</b>' : h.work.owed ? '<b class="cw-tag bad">Le debes</b>' : cash ? `<b class="cw-tag">${euros(cash)}</b>` : ''}
      </button>`;
  }

  // =========================================================================
  // LA FICHA
  // =========================================================================
  function bubble(state, h, issue) {
    const lawyer = issue ? IC.CrewData.ASKS[issue.kind].from === 'lawyer' : h.life.heard && h.life.heard.by === 'lawyer';
    const text = issue ? issue.text : h.life.heard && h.life.heard.text;
    if (!text) return '';
    const v = issue ? issue.v : h.life.heard.v;
    const fact = issue && IC.Ties.fact(state, issue);
    return `
      <div class="cw-say ${issue ? 'open' : ''}" data-key="say">
        ${lawyer ? face(IC.CrewData.LAWYER.id, IC.CrewData.LAWYER.name, 52) : ''}
        <div>
          <p>${esc(text)}</p>
          ${fact ? `<ul class="lv-facts"><li>${esc(fact)}</li></ul>` : ''}
          <small>${lawyer ? 'Quiroga, tu abogado, ' : ''}${whenSaid(state, v)}${issue ? `. Espera hasta ${IC.Crew.when(state, issue.untilV)}` : ''}</small>
        </div>
      </div>`;
  }

  function answers(state, issue) {
    return `<div class="cw-answers">${IC.Crew.options(state, issue)
      .map((o) => {
        const side = o.cost ? `<b>-${euros(o.cost)}</b>` : o.stat || o.luck ? `<b class="${o.chance >= 0.6 ? 'good' : o.chance >= 0.4 ? 'mid' : 'low'}">${Math.round(o.chance * 100)}%</b>` : '';
        const sub = o.why || [o.stat ? `Depende de tu ${statName(o.stat)}` : o.luck ? 'Depende de su oficio' : '', o.hint].filter(Boolean).join('. ');
        return `<button data-action="crew-answer" data-id="${issue.id}" data-choice="${o.id}" ${o.why ? 'disabled' : ''}><span><strong>${esc(o.label)}</strong>${sub ? `<small>${esc(sub)}</small>` : ''}</span>${side}</button>`;
      })
      .join('')}</div>`;
  }

  function payLine(h) {
    const wage = IC.Staff.wageOf(h);
    const cut = IC.Staff.cutOf(h);
    if (h.work.owed) return `Le debes ${h.work.owed === 1 ? 'un día' : `${h.work.owed} días`} de sueldo: ${euros(wage * h.work.owed)}. Se le paga a las 8:00, si hay dinero`;
    return [wage ? `Cobra ${euros(wage)} al día` : '', cut ? `se queda el ${cut} % de lo que ${h.role === 'conductor' ? 'trae' : 'vende'}` : ''].filter(Boolean).join(' y ').replace(/^./, (x) => x.toUpperCase());
  }

  // Con quién se lleva bien o mal (core/ties.js)
  const TIES = [['pareja', 'Está saliendo con'], ['una', 'Uña y carne con'], ['bien', 'Se lleva bien con'], ['mal', 'Se lleva mal con'], ['guerra', 'No se habla con']];
  function tiesOf(state, h) {
    const list = IC.Ties.listOf(state, h);
    return TIES.map(([id, t]) => [t, list.filter((x) => x.level === id).map((x) => first(x.h.name))]).filter(([, who]) => who.length).map(([t, who]) => `${t} ${IC.Tell.listing(who)}`);
  }

  function life(state, h, issue) {
    const L = h.life;
    const xp = IC.Staff.XP;
    const w = h.work;
    const learnt = w.lvl < IC.Staff.TOP ? Math.round((Math.max(0, w.xp - xp[w.lvl]) / (xp[w.lvl + 1] - xp[w.lvl])) * 100) : 100;
    const facts = [
      payLine(h),
      L.known ? IC.CrewData.STORIES[L.story].fact : 'Apenas sabes nada de su vida. Pregúntale qué tal va',
      IC.Catalog.HENCHMAN_TRAITS[h.trait].desc,
      L.owes ? `Te debe ${euros(L.owes)}, que devuelve ${vNow(state) >= L.dueV ? 'hoy' : `el día ${IC.State.getVirtualDay(L.dueV)}`}` : '',
      ...tiesOf(state, h),
    ].filter(Boolean);
    return `
      <section class="cw-life">
        <h4>${esc(first(h.name))}</h4>
        <div class="cw-learn" style="--p:${learnt}%">${stars(h, w.lvl)}<span>${w.lvl < IC.Staff.TOP ? `${learnt} % para subir` : 'Ya no puede aprender más'}</span><i></i></div>
        ${issue ? '' : bubble(state, h, null)}
        ${L.signs.length ? `<ul class="cw-signs">${L.signs.map((s) => `<li>${esc(s.text)}<small>${whenSaid(state, s.v)}</small></li>`).join('')}</ul>` : ''}
        <ul class="cw-facts">${facts.map((f) => `<li>${esc(f.replace(/\.$/, ''))}</li>`).join('')}</ul>
        ${state.henchmen.length > 1 ? `<button class="pt-go calm cw-ties" data-board="ties" data-id="${h.id}">${art('chincheta')}<span>Ver quién con quién</span></button>` : ''}
        ${leave(state, h)}
      </section>`;
  }

  function actions(state, h, issue) {
    const off = h.life.off;
    const trip = h.work.trip;
    const C = IC.Crew;
    const b = (action, icon, label, sub, on, extra) => `<button data-action="${action}" data-id="${h.id}" ${extra || ''} ${on ? '' : 'disabled'}>${icon}<span><strong>${label}</strong><small>${sub}</small></span></button>`;
    const busy = !!issue;
    const list = [
      b('crew-talk', art('charla'), '¿Qué tal vas?', C.canTalk(state, h) ? 'Para saber de su vida' : off && off.why === 'jail' ? 'No tiene el móvil' : 'Ya habéis hablado', C.canTalk(state, h)),
      b('pay-bonus', IC.HudUI.icon('fajo'), `Darle ${IC.State.dots(C.BONUS.cost)} €`, !C.canBonus(state, h) ? 'Ya tuvo su extra' : state.cash < C.BONUS.cost ? 'No te llega' : 'Un extra por su trabajo', C.canBonus(state, h) && state.cash >= C.BONUS.cost),
      b('crew-dayoff', IC.HudUI.icon('sol'), 'Día libre', off ? 'Ahora no está' : trip ? 'Está en la carretera' : busy ? 'Contéstale primero' : !C.canRest(state, h) ? 'Ya ha descansado' : 'Vuelve mañana por la noche', !off && !trip && !busy && C.canRest(state, h)),
      b('crew-panel', '<i class="dl-i d-ojo" aria-hidden="true"></i>', 'Hablar en serio', off ? 'Ahora no está' : busy ? 'Contéstale primero' : C.canFace(state, h) ? 'Si te da mala espina' : 'Ya se lo has preguntado', !off && !busy && C.canFace(state, h), `data-choice="serio" aria-expanded="${panel === 'serio'}"`),
    ];
    let more = '';
    if (panel === 'serio' && !off && !busy && C.canFace(state, h)) {
      more = `<div class="cw-answers">${C.tones(state, h)
        .map((t) => `<button data-action="crew-face" data-id="${h.id}" data-choice="${t.id}"><span><strong>${t.label}</strong><small>Depende de tu ${statName(t.stat)}. ${t.hint}</small></span><b class="${t.chance >= 0.6 ? 'good' : t.chance >= 0.4 ? 'mid' : 'low'}">${Math.round(t.chance * 100)}%</b></button>`)
        .join('')}</div>`;
    }
    return `<div class="cw-acts">${list.join('')}</div>${more}`;
  }

  // Echarle va aparte, al final de su vida, para que nadie lo toque sin querer
  function leave(state, h) {
    const jail = h.life.off && h.life.off.why === 'jail';
    const name = first(h.name);
    if (panel !== 'echar') return `<button class="cw-out" data-action="crew-panel" data-id="${h.id}" data-choice="echar" ${jail || h.work.trip ? 'disabled' : ''}>${art('puerta')}<span>Echar a ${esc(name)}${jail ? '<small>Está en el calabozo</small>' : h.work.trip ? '<small>Está en la carretera</small>' : ''}</span></button>`;
    const sad = IC.Ties.loses(state, h).map((x) => first(x.name));
    return `<div class="cw-sure"><p>¿Seguro que quieres echar a ${esc(name)}? Te devuelve el dinero que guarda, pero no vuelve.${h.loyalty < 35 ? ' Y se puede ir de la lengua.' : ''}${sad.length ? ` A ${esc(IC.Tell.listing(sad))} no ${sad.length > 1 ? 'les' : 'le'} va a gustar.` : ''}</p><button class="btn btn-danger" data-action="dismiss-henchman" data-id="${h.id}">Echar</button><button class="btn btn-secondary" data-action="crew-panel" data-id="${h.id}" data-choice="">Se queda</button></div>`;
  }

  const X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19"/></svg>';
  const ARROW = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}"/></svg>`;

  function file(state, h) {
    const now = IC.Crew.nowOf(state, h);
    const issue = IC.Crew.issueOf(state, h);
    const list = shown(state);
    const i = list.findIndex((x) => x.id === h.id);
    const step = (d) => {
      const to = i < 0 ? list[0] : list[(i + d + list.length) % list.length];
      return `<button class="gs-close" data-action="crew-step" data-id="${to.id}" aria-label="${d < 0 ? 'Anterior' : 'Siguiente'}: ${esc(to.name)}">${ARROW(d)}</button>`;
    };
    const tabs = [['job', badge(h.role), 'Trabajo'], ['shape', art('corazon'), 'Cómo está'], ['life', art('charla'), 'Su vida']];
    return `
      <article class="cw-file" id="crew-file" data-key="${h.id}" data-pane="${pane}">
        <header class="op-art" data-art="${placeOf(h)}">
          ${face(h.face, h.name, 132)}
          <nav>${list.length > 1 ? step(-1) + step(1) : ''}<button class="gs-close" data-action="crew-close" aria-label="Cerrar">${X}</button></nav>
          <div><h3 id="crew-name">${esc(h.name)}</h3><p>${badge(h.role)}<span>${esc(shortRole(h))}</span>${stars(h, h.work.lvl)}</p><p class="cw-now" data-tone="${now.tone}">${esc(now.text)}</p></div>
        </header>
        <div class="cw-body">
          ${issue ? `<section class="cw-issue" data-key="issue">${bubble(state, h, issue)}${answers(state, issue)}</section>` : ''}
          <nav class="gs-tabs" data-key="tabs">${tabs.map(([id, icon, t]) => `<button data-action="crew-tab" data-id="${id}" class="t-${id}" aria-pressed="${pane === id}">${icon}<span>${t}</span>${id === 'shape' && wrong(state, h) ? '<b class="cw-mark" aria-label="Algo va mal">!</b>' : ''}</button>`).join('')}</nav>
          <div class="cw-cols">${IC.TradesUI.panel(state, h)}<div class="cw-how">${shape(state, h)}${actions(state, h, issue)}</div>${life(state, h, issue)}</div>
        </div>
      </article>`;
  }

  // =========================================================================
  // LA VENTANA
  // =========================================================================
  let painted = '';
  const box = () => document.getElementById('modal-crew');
  function close() {
    selected = '';
    panel = '';
    painted = '';
    if (box()) box().classList.add('hidden');
  }
  // Va detrás de la pestaña: cada vez que se pinta una, se pone al día la otra (ui/view.js)
  function draw(state, quiet) {
    if (!box()) return;
    const on = selected && view === 'gente' && IC.View.getTab() === 'banda';
    const you = on && selected.startsWith(YOU) && players(state).find((p) => YOU + p.id === selected);
    const h = you ? { id: selected } : on && state.henchmen.find((x) => x.id === selected);
    if (!h) {
      if (selected || !box().classList.contains('hidden')) close();
      return;
    }
    const el = box().firstElementChild;
    const html = you ? playerFile(state, you) : file(state, h);
    const same = el.dataset.who === h.id && !box().classList.contains('hidden');
    if (same && html === painted) return;
    if (same) IC.Paint.into(el, html, quiet);
    else el.innerHTML = html;
    el.dataset.who = h.id;
    painted = html;
    box().classList.remove('hidden');
  }

  // =========================================================================
  // TU GENTE
  // =========================================================================
  function camsButton(state) {
    const left = IC.Staff.inspectLeft(state);
    const some = IC.Staff.watchable(state).length;
    return `<button class="cw-tool cw-cams" data-action="open-cams" ${left > 0 || !some ? 'disabled' : ''}>${art('camara')}<span>Pasar revista${left > 0 ? `<small>A las ${hm(vNow(state) + left)}</small>` : ''}</span></button>`;
  }

  // =========================================================================
  // QUIENES JUGÁIS: tu oficio y el de quien juega contigo (core/trade.js)
  // =========================================================================
  const YOU = 'jug:';
  const tradeArt = (id) => {
    const a = IC.TradeData.TRADES[id].art;
    return a.startsWith('i-') ? `<i class="hd-i ${a}" aria-hidden="true"></i>` : art(a);
  };
  const lvlStars = (l) => `<span class="cw-stars" role="img" aria-label="${esc(IC.TradeData.LEVELS[l])}" title="${esc(IC.TradeData.LEVELS[l])}">${[1, 2, 3, 4, 5].map((n) => `<i class="cw-i b-estrella${n > l ? ' no' : ''}"></i>`).join('')}</span>`;
  function players(state) {
    const view = IC.Coop.getPresence(state);
    const me = Object.assign({ id: '', name: 'Tú', you: true, face: state.face }, { trade: IC.Trade.card(state.trade) });
    return [me].concat(view ? view.players.filter((p) => !p.you).map((p) => Object.assign({}, p, { trade: p.trade || { id: 'jefe', l: 1 } })) : []);
  }
  const pic = (state, p, size) => (p.you ? IC.FaceUI.mine(state, size) : IC.Portraits.renderFace(p.face, { size }) || IC.MatesUI.portrait(null, size));
  const playerRow = (state, p) => `
      <button class="cw-row you r-${p.trade.id}" data-key="${YOU}${p.id}" data-action="crew-pick" data-id="${YOU}${p.id}">
        <span class="cw-pic"><span class="boss-avatar">${pic(state, p, 72)}</span>${tradeArt(p.trade.id)}</span>
        <span class="cw-row-main"><strong>${esc(p.name)}</strong><small>${esc(IC.TradeData.TRADES[p.trade.id].name)}</small>${lvlStars(p.trade.l)}</span>
      </button>`;

  function playerFile(state, p) {
    const T = IC.TradeData.TRADES;
    const why = p.you ? IC.Trade.whyNot(state) : '';
    const now = T[p.trade.id];
    return `
      <article class="cw-file cw-player" id="crew-file" data-key="${YOU}${p.id}" data-pane="job">
        <header class="op-art" data-art="${{ jardinero: 'trastero', chaval: 'esquina' }[p.trade.id] || 'mesa'}">
          <span class="boss-avatar">${pic(state, p, 120)}</span>
          <nav><button class="gs-close" data-action="crew-close" aria-label="Cerrar">${X}</button></nav>
          <div><h3 id="crew-name">${esc(p.name)}</h3><p>${tradeArt(p.trade.id)}<span>${esc(now.name)}</span>${lvlStars(p.trade.l)}</p></div>
        </header>
        <div class="cw-body">${p.you ? IC.OwnUI.tabs(state, tradeArt(p.trade.id)) : ''}<div class="cw-cols">
          ${p.you && IC.OwnUI.tab() !== 'oficio' ? IC.OwnUI.panel(state) : `
          ${p.you ? `<p class="cw-perk">${esc(IC.Trade.perk(p.trade.id, p.trade.l))}.</p>` : `<p class="cw-perk">Pídele que se encargue de algo. Decide ${esc(p.name)}.</p>`}
          <div class="cw-jobs">${IC.Trade.IDS.map((id) => {
            const on = id === p.trade.id;
            const l = p.you ? IC.Trade.level(state, id) : 0;
            return `<button class="r-${id} ${on ? 'on' : ''}" data-key="${id}" data-action="trade-set" data-id="${p.id}" data-choice="${id}" ${on || why ? 'disabled' : ''}>
              ${tradeArt(id)}<span><strong>${esc(T[id].short)}</strong>${p.you ? `<small>${esc(on ? T[id].how : `${IC.Trade.perk(id, l)}.`)}</small><i class="cw-xp" style="--p:${Math.round(IC.Trade.progress(state, id) * 100)}%" title="${esc(IC.TradeData.LEVELS[l])}"></i>` : ''}</span>${on ? '<b>Ahora</b>' : ''}</button>`;
          }).join('')}</div>
          ${p.you ? `<p class="cw-small">${why && why.startsWith('Hoy') ? why : 'Puedes hacer de todo igual. Lo que ya sabes no se pierde al cambiar.'}</p>` : ''}`}
        </div></div>
      </article>`;
  }

  // Los que se ven con el oficio que has elegido
  function shown(state) {
    const list = sorted(state);
    const some = only && list.filter((h) => h.role === only);
    return some && some.length ? some : list;
  }

  function filter(state) {
    const have = ORDER.filter((r) => IC.Staff.count(state, r));
    if (have.length < 2 || state.henchmen.length < 5) {
      only = '';
      return '';
    }
    if (!have.includes(only)) only = '';
    return `<nav class="cw-filter" aria-label="Ver por oficio">
      <button class="${only ? '' : 'on'}" data-action="crew-only" data-id="" aria-pressed="${!only}">Todos</button>
      ${have.map((r) => `<button class="${only === r ? 'on' : ''}" data-action="crew-only" data-id="${r}" aria-pressed="${only === r}" title="${esc(IC.Catalog.HENCHMAN_ROLES[r].group)}">${badge(r)}<b>${IC.Staff.count(state, r)}</b><span class="hd-sr">${esc(IC.Catalog.HENCHMAN_ROLES[r].group)}</span></button>`).join('')}
    </nav>`;
  }

  function people(state) {
    const list = state.henchmen;
    if (!list.length) return `<div class="cw-empty"><p>Todavía no tienes a nadie. Un chaval que venda y un jardinero que cuide las plantas son un buen principio.</p><button class="btn btn-amber" data-action="crew-view" data-id="contratar">Buscar gente</button></div>`;
    const free = IC.Staff.capacity(state) - list.length;
    return `
      ${IC.TeamUI.card(state)}
      ${filter(state)}
      <div class="cw-grid">
        ${only ? '' : players(state).map((p) => playerRow(state, p)).join('')}
        ${shown(state).map((h) => row(state, h)).join('')}
        ${free > 0 ? `<button class="cw-row cw-room" data-key="room" data-action="crew-view" data-id="contratar">${art('contrato')}<span class="cw-row-main"><strong>Contratar</strong><small>${free === 1 ? 'Te cabe una persona más' : `Te caben ${free} más`}</small></span></button>` : '<p class="cw-room">No te cabe nadie más. Amplía el local.</p>'}
      </div>`;
  }

  // =========================================================================
  // CONTRATAR
  // =========================================================================
  // Lo que falta antes: quien no tiene chavales busca chavales
  function firstTrade(state) {
    const n = (r) => IC.Staff.count(state, r);
    return !n('chaval') ? 'chaval' : !n('jardinero') ? 'jardinero' : IC.Lab.isOpen(state) && !n('quimico') ? 'quimico' : !n('contable') ? 'contable' : !n('conductor') ? 'conductor' : 'chaval';
  }

  // Lo que haría si lo contratas
  function wouldDo(state, c) {
    const h = { name: c.name, role: c.role, trait: c.trait, iq: c.iq, loyalty: 68, life: { cut: roleOf(c).cut || 0 }, work: { lvl: c.lvl, press: IC.StaffData.TEMPERS[c.temper].press, firm: IC.StaffData.TEMPERS[c.temper].firm, temper: c.temper, raise: 0 } };
    const wage = IC.Staff.wageOf(h);
    const extra = c.role === 'quimico' ? IC.LabUI.skills(state, h) : '';
    const pay = [wage ? `cobra ${euros(wage)} al día` : '', h.life.cut ? `se queda el ${h.life.cut} % de lo que ${c.role === 'conductor' ? 'trae' : 'vende'}` : ''].filter(Boolean).join(' y ');
    return {
      extra,
      pay: pay.charAt(0).toUpperCase() + pay.slice(1),
      job: { jardinero: `Puede llevar ${IC.Staff.maxRooms(h)} sitios a la vez`, chaval: `Lleva a ${IC.Staff.maxContacts(h)} clientes` }[c.role] || '',
    };
  }

  function hire(state) {
    const roles = IC.Staff.openRoles(state);
    if (!roles.includes(trade)) trade = firstTrade(state);
    const full = state.henchmen.length >= IC.Staff.capacity(state);
    const R = IC.Catalog.HENCHMAN_ROLES[trade];
    const list = (state.recruitPool || []).filter((c) => c.role === trade);
    return `
      <div class="cw-trades" role="group" aria-label="Oficios">${roles
        .map((r) => {
          const n = IC.Staff.count(state, r);
          return `<button class="${r === trade ? 'on' : ''}" data-action="hire-trade" data-id="${r}" aria-pressed="${r === trade}" title="${esc(IC.Catalog.HENCHMAN_ROLES[r].group)}">${badge(r)}<span>${esc(IC.Catalog.HENCHMAN_ROLES[r].group.replace(' del barrio', ''))}</span>${n ? `<b>${n}</b>` : ''}</button>`;
        })
        .join('')}</div>
      <div class="cw-what"><p><strong>${esc(R.group)}.</strong> ${esc(R.bonusDesc)}${trade === 'quimico' && !IC.Lab.isOpen(state) ? ' Antes hay que comprar el laboratorio, en el barrio.' : ''}</p><button class="btn btn-secondary" data-action="refresh-candidates" data-id="${trade}" ${state.cash < IC.Staff.REFRESH ? 'disabled' : ''}>Ver a otros (${IC.State.dots(IC.Staff.REFRESH)} €)</button></div>
      <div class="cw-hire">${list
        .map((c) => {
          const why = full ? 'No te cabe nadie más' : state.cash < c.cost ? `Te faltan ${euros(c.cost - state.cash)}` : '';
          const who = IC.CrewData.PEOPLE.find((p) => p.name === c.name) || {};
          const d = wouldDo(state, c);
          return `
          <article data-key="${c.id}">
            <span class="cw-pic">${face(IC.Crew.faceOf(c.name), c.name, 88)}${badge(c.role)}</span>
            <div><h3>${esc(c.name)}</h3><p>${who.age ? `${who.age} años. ` : ''}${esc(levelOf(c, c.lvl))}.</p>${stars(c, c.lvl)}</div>
            ${d.extra}
            <ul class="cw-facts">${[d.pay, d.job, IC.StaffData.TEMPERS[c.temper].hint, IC.Catalog.HENCHMAN_TRAITS[c.trait].desc].filter(Boolean).map((f) => `<li>${esc(f.replace(/\.$/, ''))}</li>`).join('')}</ul>
            <button class="btn btn-amber" data-action="recruit-henchman" data-id="${c.id}" ${why ? 'disabled' : ''}>${why || `Contratar por ${euros(c.cost)}`}</button>
          </article>`;
        })
        .join('')}${list.length ? '' : '<p class="cw-none">Hoy no hay nadie de este oficio. Mañana a las 8:00 vendrá otra gente.</p>'}</div>`;
  }

  // =========================================================================
  // LA PESTAÑA
  // =========================================================================
  function tab(state) {
    IC.Crew.ensure(state);
    IC.Staff.ensure(state);
    const list = state.henchmen;
    const asks = state.crew.issues.length;
    const total = list.reduce((n, h) => n + (h.life.off && h.life.off.why === 'jail' ? 0 : Math.floor(h.pendingCash || 0)), 0);
    const owed = list.filter((h) => h.work.owed).length;
    const line = owed
      ? `Debes sueldos a ${owed === 1 ? 'una persona' : `${owed} personas`}. Si no cobran, se van.`
      : asks
      ? asks === 1 ? 'Hay un asunto que espera tu respuesta.' : `Hay ${asks} asuntos que esperan tu respuesta.`
      : list.length
      ? ''
      : 'Tu gente planta, vende y reparte por ti. Tú decides quién hace qué.';
    const views = [['gente', 'Tu gente', IC.HudUI.icon('gente')], ['contratar', 'Contratar', art('contrato')], ['cuentas', 'Cuentas', art('libro')], ['comprar', 'Comprar', '<i class="dl-i d-furgo" aria-hidden="true"></i>'], ['negocios', 'Negocios', art('maletin')]];
    const calls = { negocios: IC.DealsUI.waiting(state) };
    return `
      <header class="cw-head">
        <h2>Tu banda <small>${list.length} de ${IC.Staff.capacity(state)}</small></h2>
        <div class="cw-top">${list.length ? IC.BoardUI.button(state) + camsButton(state) : ''}${total ? `<button class="cw-tool gold" data-action="collect-all-worker-cash">${IC.HudUI.icon('fajo')}<span>Cobrar todo<small>${euros(total)}</small></span></button>` : ''}</div>
        ${line ? `<p class="${owed || asks ? 'call' : ''}">${line}</p>` : ''}
      </header>
      <nav class="cw-views" aria-label="Secciones de la banda">${views.map(([id, t, icon]) => `<button class="${id === view ? 'on' : ''}" data-action="crew-view" data-id="${id}" ${calls[id] ? `data-n="${calls[id]}"` : ''} aria-pressed="${id === view}">${icon}<span>${t}</span></button>`).join('')}</nav>
      ${view === 'contratar' ? hire(state) : view === 'cuentas' ? IC.BooksUI.tab(state) : view === 'comprar' ? IC.HaggleUI.tab(state) : view === 'negocios' ? IC.DealsUI.tab(state) : people(state)}`;
  }

  function select(id) {
    if (id !== selected) painted = '';
    selected = id;
    panel = '';
    view = 'gente';
  }

  IC.CrewUI = {
    tab,
    kindOf, shape, answers, // Los usa también el laboratorio (ui/lab.js)
    draw, close, badge,
    // Al abrir a alguien se empieza por su trabajo; al pasar de uno a otro se sigue en lo que estabas mirando
    art,
    select: (id, stay) => {
      if (!stay) pane = 'job';
      select(id);
    },
    selected: () => selected,
    setPane: (id) => {
      pane = id;
      panel = '';
    },
    setOnly: (id) => {
      only = id;
    },
    setView: (id, role) => {
      view = id;
      if (id !== 'gente') close();
      if (role) trade = role;
    },
    getView: () => view,
    setTrade: (id) => {
      trade = id;
    },
    togglePanel: (id, name) => {
      if (id !== selected) select(id);
      panel = panel === name ? '' : name;
      if (panel) pane = panel === 'echar' ? 'life' : 'shape';
    },
    done: () => {
      panel = '';
    },
  };
})(window);
