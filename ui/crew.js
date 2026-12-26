// Imperio Criminal — ui/crew.js
// La pestaña Banda: tu gente, la ficha de cada uno (su trabajo, cómo está y cómo hablarle), los fichajes y las cuentas.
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
  let selected = ''; // Ficha abierta
  let panel = ''; // '' | serio | echar: lo que has desplegado en la ficha
  let trade = ''; // Oficio que estás mirando al contratar

  const PATHS = {
    loy: '<path d="M12 20s-7.500-4.600-7.500-10A4.200 4.200 0 0 1 12 7.300 4.200 4.200 0 0 1 19.500 10c0 5.400-7.500 10-7.500 10z"/>',
    press: '<path d="M4.600 18.500a8.500 8.500 0 1 1 14.800 0M12 15l3.900-5.300"/><circle cx="12" cy="15.600" r="1.500"/>',
    firm: '<path d="M12 3.500l7 2.700v5.300c0 4.300-2.900 7.500-7 9-4.100-1.500-7-4.700-7-9V6.200z"/><path d="m8.800 12 2.300 2.300 4.200-4.600"/>',
    cam: '<path d="M3.500 8.500 15 5l2 6.500L5.500 15zM17 7.500l3.500-1 1 3.500-3.500 1M8 14.500V20H4"/>',
  };
  const ico = (id) => `<svg class="cw-ico" viewBox="0 0 24 24" aria-hidden="true">${PATHS[id]}</svg>`;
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

  const mini = (state, h) => `<span class="cw-mini">${bars(state, h).map((b) => `<i data-tone="${b.tone}" style="--p:${b.n}%" title="${NAMES[b.id]}: ${esc(b.word)}">${ico(b.id)}<b></b></i>`).join('')}</span>`;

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
  function row(state, h) {
    const now = IC.Crew.nowOf(state, h);
    const issue = IC.Crew.issueOf(state, h);
    const cash = Math.floor(h.pendingCash || 0);
    return `
      <button class="cw-row ${h.id === selected ? 'on' : ''}" data-action="crew-pick" data-id="${h.id}" aria-pressed="${h.id === selected}">
        ${face(h.face, h.name, 62)}
        <span class="cw-row-main"><strong>${esc(h.name)}</strong><small data-tone="${now.tone}">${esc(now.text)}</small>${mini(state, h)}</span>
        ${issue ? '<em class="cw-ask">Espera respuesta</em>' : h.work.owed ? '<em class="cw-ask">Le debes</em>' : cash ? `<em class="cw-cash">${euros(cash)}</em>` : ''}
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
      <div class="cw-say ${issue ? 'open' : ''}">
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

  function life(state, h) {
    const L = h.life;
    const xp = IC.Staff.XP;
    const w = h.work;
    const facts = [
      payLine(h),
      w.lvl < IC.Staff.TOP ? `Va por el ${Math.round((Math.max(0, w.xp - xp[w.lvl]) / (xp[w.lvl + 1] - xp[w.lvl])) * 100)} % para subir a «${(IC.Crew.isFemale(h.name) ? IC.StaffData.LEVELS_F : IC.StaffData.LEVELS)[w.lvl + 1].toLowerCase()}»` : 'Ya no puede aprender más de lo suyo',
      L.known ? IC.CrewData.STORIES[L.story].fact : 'Apenas sabes nada de su vida. Pregúntale qué tal va',
      IC.Catalog.HENCHMAN_TRAITS[h.trait].desc,
      L.owes ? `Te debe ${euros(L.owes)}, que devuelve ${vNow(state) >= L.dueV ? 'hoy' : `el día ${IC.State.getVirtualDay(L.dueV)}`}` : '',
      ...tiesOf(state, h),
    ].filter(Boolean);
    return `
      <section class="cw-life">
        <h4>${esc(first(h.name))}</h4>
        ${L.signs.length ? `<ul class="cw-signs">${L.signs.map((s) => `<li>${esc(s.text)}<small>${whenSaid(state, s.v)}</small></li>`).join('')}</ul>` : ''}
        <ul class="cw-facts">${facts.map((f) => `<li>${esc(f.replace(/\.$/, ''))}</li>`).join('')}</ul>
        ${state.henchmen.length > 1 ? `<button class="btn btn-secondary cw-ties" data-board="ties" data-id="${h.id}">Ver quién con quién</button>` : ''}
      </section>`;
  }

  function actions(state, h, issue) {
    const off = h.life.off;
    const trip = h.work.trip;
    const C = IC.Crew;
    const name = first(h.name);
    const b = (action, label, sub, on, extra) => `<button data-action="${action}" data-id="${h.id}" ${extra || ''} ${on ? '' : 'disabled'}><strong>${label}</strong><small>${sub}</small></button>`;
    const busy = !!issue;
    const list = [
      b('crew-talk', '¿Qué tal vas?', C.canTalk(state, h) ? 'Para saber de su vida' : off && off.why === 'jail' ? 'No tiene el móvil' : 'Ya habéis hablado', C.canTalk(state, h)),
      b('pay-bonus', `Darle ${IC.State.dots(C.BONUS.cost)} €`, !C.canBonus(state, h) ? 'Ya tuvo su extra' : state.cash < C.BONUS.cost ? 'No te llega' : 'Un extra por su trabajo', C.canBonus(state, h) && state.cash >= C.BONUS.cost),
      b('crew-dayoff', 'Darle el día libre', off ? 'Ahora no está' : trip ? 'Está en la carretera' : busy ? 'Contéstale primero' : !C.canRest(state, h) ? 'Ya ha descansado' : 'Vuelve mañana por la noche', !off && !trip && !busy && C.canRest(state, h)),
      b('crew-panel', 'Hablar en serio', off ? 'Ahora no está' : busy ? 'Contéstale primero' : C.canFace(state, h) ? 'Si te da mala espina' : 'Ya se lo has preguntado', !off && !busy && C.canFace(state, h), `data-choice="serio" aria-expanded="${panel === 'serio'}"`),
      b('crew-panel', `Echar a ${name}`, off && off.why === 'jail' ? 'Está en el calabozo' : trip ? 'Está en la carretera' : 'Te devuelve lo tuyo', !(off && off.why === 'jail') && !trip, `data-choice="echar" aria-expanded="${panel === 'echar'}"`),
    ];
    let more = '';
    if (panel === 'serio' && !off && !busy && C.canFace(state, h)) {
      more = `<div class="cw-answers">${C.tones(state, h)
        .map((t) => `<button data-action="crew-face" data-id="${h.id}" data-choice="${t.id}"><span><strong>${t.label}</strong><small>Depende de tu ${statName(t.stat)}. ${t.hint}</small></span><b class="${t.chance >= 0.6 ? 'good' : t.chance >= 0.4 ? 'mid' : 'low'}">${Math.round(t.chance * 100)}%</b></button>`)
        .join('')}</div>`;
    } else if (panel === 'echar') {
      const sad = IC.Ties.loses(state, h).map((x) => first(x.name));
      more = `<div class="cw-sure"><p>¿Seguro que quieres echar a ${esc(name)}? Te devuelve el dinero que guarda, pero no vuelve.${h.loyalty < 35 ? ' Y se puede ir de la lengua.' : ''}${sad.length ? ` A ${esc(IC.Tell.listing(sad))} no ${sad.length > 1 ? 'les' : 'le'} va a gustar.` : ''}</p><button class="btn btn-danger" data-action="dismiss-henchman" data-id="${h.id}">Echar</button><button class="btn btn-secondary" data-action="crew-panel" data-id="${h.id}" data-choice="">Se queda</button></div>`;
    }
    return `<div class="cw-acts">${list.join('')}</div>${more}`;
  }

  function file(state, h) {
    const now = IC.Crew.nowOf(state, h);
    const issue = IC.Crew.issueOf(state, h);
    return `
      <article class="cw-file" id="crew-file" data-key="${h.id}">
        <header class="op-art" data-art="${placeOf(h)}">
          ${face(h.face, h.name, 132)}
          <div><h3>${esc(h.name)}</h3><p>${esc(kindOf(h, h.work.lvl))}</p><p class="cw-now" data-tone="${now.tone}">${esc(now.text)}</p></div>
        </header>
        <div class="cw-body">
          ${bubble(state, h, issue)}
          ${issue ? answers(state, issue) : ''}
          <div class="cw-cols">${IC.TradesUI.panel(state, h)}${shape(state, h)}${life(state, h)}</div>
          ${actions(state, h, issue)}
        </div>
      </article>`;
  }

  // =========================================================================
  // TU GENTE
  // =========================================================================
  function camsButton(state) {
    const left = IC.Staff.inspectLeft(state);
    const some = IC.Staff.watchable(state).length;
    return `<button class="btn btn-secondary cw-cams" data-action="open-cams" ${left > 0 || !some ? 'disabled' : ''}>${ico('cam')}<span>Pasar revista${left > 0 ? `<small>A las ${hm(vNow(state) + left)}</small>` : ''}</span></button>`;
  }

  function people(state) {
    const list = state.henchmen;
    if (!list.length) return `<div class="cw-empty"><p>Todavía no tienes a nadie. Un chaval que venda y un jardinero que cuide las plantas son un buen principio.</p><button class="btn btn-amber" data-action="crew-view" data-id="contratar">Buscar gente</button></div>`;
    if (!list.some((h) => h.id === selected)) {
      const urgent = list.find((h) => IC.Crew.issueOf(state, h));
      selected = (urgent || list[0]).id;
      panel = '';
    }
    const free = IC.Staff.capacity(state) - list.length;
    // La ficha va detrás de su fila: en pantallas estrechas se abre justo debajo
    return `
      <div class="cw-board" style="--rows:${list.length + 1}">
        ${list.map((h) => row(state, h) + (h.id === selected ? file(state, h) : '')).join('')}
        <p class="cw-room">${free > 0 ? (free === 1 ? 'Te cabe una persona más.' : `Te caben ${free} personas más.`) : 'No te cabe nadie más. Amplía el local para hacer sitio.'}</p>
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
          return `<button class="${r === trade ? 'on' : ''}" data-action="hire-trade" data-id="${r}" aria-pressed="${r === trade}">${esc(IC.Catalog.HENCHMAN_ROLES[r].group)}${n ? ` <b>${n}</b>` : ''}</button>`;
        })
        .join('')}</div>
      <div class="cw-what"><p>${esc(R.bonusDesc)}${trade === 'quimico' && !IC.Lab.isOpen(state) ? ' Antes hay que comprar el laboratorio, en el barrio.' : ''}</p><button class="btn btn-secondary" data-action="refresh-candidates" data-id="${trade}" ${state.cash < IC.Staff.REFRESH ? 'disabled' : ''}>Ver a otros (${IC.State.dots(IC.Staff.REFRESH)} €)</button></div>
      <div class="cw-hire">${list
        .map((c) => {
          const why = full ? 'No te cabe nadie más' : state.cash < c.cost ? `Te faltan ${euros(c.cost - state.cash)}` : '';
          const who = IC.CrewData.PEOPLE.find((p) => p.name === c.name) || {};
          const d = wouldDo(state, c);
          return `
          <article data-key="${c.id}">
            ${face(IC.Crew.faceOf(c.name), c.name, 96)}
            <div><h3>${esc(c.name)}</h3><p>${who.age ? `${who.age} años. ` : ''}${esc((IC.Crew.isFemale(c.name) ? IC.StaffData.LEVELS_F : IC.StaffData.LEVELS)[c.lvl])}.</p></div>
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
      ? 'Te escriben al móvil cuando pasa algo.'
      : 'Tu gente planta, vende y reparte por ti. Tú decides quién hace qué.';
    const views = [['gente', 'Tu gente'], ['contratar', 'Contratar'], ['cuentas', 'Cuentas'], ['comprar', 'Comprar'], ['negocios', 'Negocios']];
    const calls = { negocios: IC.DealsUI.waiting(state) };
    return `
      <header class="jb-head">
        <div><h2>Tu banda <small>${list.length} de ${IC.Staff.capacity(state)}</small></h2><p>${line}</p></div>
        <div class="cw-top">${list.length ? IC.BoardUI.button(state) + camsButton(state) : ''}${total ? `<button class="btn btn-green" data-action="collect-all-worker-cash">Cobrar todo<small>${euros(total)}</small></button>` : ''}</div>
      </header>
      <nav class="cw-views" aria-label="Secciones de la banda">${views.map(([id, t]) => `<button class="${id === view ? 'on' : ''}" data-action="crew-view" data-id="${id}" ${calls[id] ? `data-n="${calls[id]}"` : ''} aria-pressed="${id === view}">${t}</button>`).join('')}</nav>
      ${view === 'contratar' ? hire(state) : view === 'cuentas' ? IC.BooksUI.tab(state) : view === 'comprar' ? IC.HaggleUI.tab(state) : view === 'negocios' ? IC.DealsUI.tab(state) : people(state)}`;
  }

  function select(id) {
    selected = id;
    panel = '';
    view = 'gente';
  }

  IC.CrewUI = {
    tab,
    kindOf, shape, answers, // Los usa también el laboratorio (ui/lab.js)
    select,
    selected: () => selected,
    setView: (id, role) => {
      view = id;
      if (role) trade = role;
    },
    getView: () => view,
    setTrade: (id) => {
      trade = id;
    },
    togglePanel: (id, name) => {
      if (id !== selected) select(id);
      panel = panel === name ? '' : name;
    },
    done: () => {
      panel = '';
    },
    // En pantallas estrechas la ficha se abre bajo la fila: que se vea entera
    reveal: () => {
      const el = document.getElementById('crew-file');
      if (el && window.innerWidth <= 900) el.previousElementSibling.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
  };
})(window);
