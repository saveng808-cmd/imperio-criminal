// Imperio Criminal — ui/jobs.js
// Los encargos: las tarjetas de la app del móvil, el aviso en la escena y la ventana donde se juegan por momentos.
// Las reglas están en core/jobs.js, los textos en data/jobs.js y los estilos en jobs.css. Si los hacéis entre dos jugadores, la
// ventana la lleva ui/duo.js con las piezas de esta (kit).

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const esc = (s) => IC.View.util.esc(s);
  const hm = (v) => IC.State.formatVirtualHM(v);
  const euros = (n) => `${Math.round(n).toLocaleString('es-ES', { useGrouping: 'always' })} €`;
  const pct = (n) => `${Math.round(n * 100)}%`;
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const statName = (id) => IC.Catalog.STATS_META[id].name.split(' /')[0];
  const portrait = (id, name, size, mood) => IC.Portraits.renderPortrait(id, { size, mood: mood || 'neutral', name });

  const svg = (d) => `<svg class="sk-ico" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const PIN = svg('<path d="M12 21c4.500-5 7-8.300 7-11.500a7 7 0 0 0-14 0C5 12.700 7.500 16 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>');
  const CLOCK = svg('<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2"/>');
  const BOLT = svg('<path d="M13 3 6 13.500h5L10.500 21 18 10h-5.500z"/>');
  const DOOR = svg('<path d="M14 4H5.500v16H14M10 12h10.500M17 8.500l3.500 3.500-3.500 3.500"/>');
  const CHECK = svg('<path d="M5 12.500 10 17.500 19.500 7"/>');
  const CROSS = svg('<path d="m6.500 6.500 11 11M17.500 6.500l-11 11"/>');
  const PAIR = svg('<circle cx="8.3" cy="8.5" r="3.2"/><path d="M2.5 19c.4-3.7 2.6-5.7 5.8-5.7s5.4 2 5.8 5.7M14.3 5.7a3.2 3.2 0 1 1 1.5 5.7M16.5 13.5c2.9.2 4.7 2.2 5 5.5"/>');

  // =========================================================================
  // LA APP DEL MÓVIL (la abre ui/phone.js)
  // =========================================================================
  const lotChoice = {}; // Qué hierba has elegido para cada venta rápida

  function lotSelect(state, i) {
    const lots = IC.Jobs.stockOf(state).filter((l) => l.grams >= i.def.grams);
    if (!lots.length) return '';
    const name = (l) => `${IC.Catalog.WEED_STRAINS[l.strainId].name}, ${IC.Catalog.WEED_QUALITIES[l.qualityId].short.toLowerCase()}`;
    const auto = lots.some((l) => IC.Jobs.lotKey(l) === i.sale.key) ? '' : ' selected';
    return `
      <label class="jb-lot"><span>Qué llevas</span>
        <select data-action="op-lot" data-id="${i.key}">
          <option value="auto"${auto}>Lo más barato que tenga</option>
          ${lots.map((l) => `<option value="${IC.Jobs.lotKey(l)}" ${IC.Jobs.lotKey(l) === i.sale.key ? 'selected' : ''}>${esc(name(l))} (${IC.State.formatWeight(l.grams)})</option>`).join('')}
        </select>
      </label>`;
  }

  // Hacerlo con otro jugador: se le propone por el chat y empieza en cuanto dice que sí
  function pairBtn(state, i) {
    const mates = i.kind === 'board' && i.open ? IC.Duo.mates(state) : [];
    if (!mates.length) return '';
    const two = IC.Jobs.info(state, i.id, null, true);
    const from = IC.Duo.askedBy(state, i.id);
    const wait = !from && IC.Duo.waiting(state, i.id);
    const who = from ? mates.find((p) => p.id === from.id).name : mates.length > 1 ? 'alguien' : mates[0].name;
    const small = two.why || (wait ? 'Empieza en cuanto diga que sí' : `Entre dos pagan ${euros(two.pay)} y cansa menos`);
    return `<button class="btn btn-secondary jb-pair" data-action="${from ? 'join-op' : 'ask-op'}" data-id="${i.id}" ${two.why || wait ? 'disabled' : ''}>${PAIR}<span>${esc(from ? `Ir con ${who}` : wait ? `Esperando a ${who}...` : `Hacerlo con ${who}`)}<small>${esc(small)}</small></span></button>`;
  }

  function card(state, i) {
    const { def } = i;
    const taken = i.item && i.item.taken;
    const go = i.here || !def.zone ? 'Empezar' : `Ir a ${i.place} y empezar`;
    const trip = i.travel && !IC.Coop.getPresence(state) ? `<small>${i.travel} min de camino</small>` : '';
    const clash = i.clash && !taken ? `<p class="jb-clash">${IC.PoliceUI.CAR}<span>A las ${hm(i.clash.startV)} pasa la patrulla por allí</span></p>` : '';
    const luck = IC.Jobs.outlook(state, i.key);
    const pays = i.kind === 'quick' ? (i.sale.ok ? `Unos ${euros(i.pay)}` : `${def.grams} g`) : euros(i.pay);
    return `
      <article class="jb-card ${taken ? 'taken' : ''}" id="job-${i.id}">
        <div class="jb-top op-art" data-art="${def.art || def.zone}">
          ${def.giver ? `<div class="jb-giver">${portrait(def.giver, def.giverName, 98)}<span>${esc(def.giverName)}</span></div>` : ''}
          ${taken ? '<em class="jb-stamp">Hecho</em>' : ''}
          <h3>${esc(def.title)}</h3>
          <strong class="jb-pay">${pays}${def.tons && state.era > 2 ? `<small>y ${def.tons} t</small>` : ''}</strong>
        </div>
        <div class="jb-body">
          <p>${esc(def.brief)}</p>
          ${taken ? '' : IC.Odds.line(luck, luck >= 0.7 ? 'Esto se te da' : luck >= 0.55 ? 'Lo ves bien' : luck >= 0.4 ? 'Lo ves justo' : 'Te viene grande')}
          <ul class="jb-facts">
            <li>${PIN}${esc(i.place)}</li>
            <li class="${i.open || taken ? '' : 'off'}">${CLOCK}${esc(i.hours)}</li>
            <li>${BOLT}${i.energy} de energía</li>
          </ul>
          <p class="jb-stats">${i.stats.map((s) => `<span>${IC.SkillsUI.icon(s.id)}${esc(statName(s.id))} ${s.lvl}</span>`).join('')}</p>
          ${clash}
          ${i.kind === 'quick' ? lotSelect(state, i) : ''}
          ${taken ? '' : `<button class="btn btn-amber" data-action="start-op" data-id="${i.id}" ${i.why ? 'disabled' : ''}>${i.why ? esc(i.why) : `<span>${esc(go)}</span>${trip}`}</button>${pairBtn(state, i)}`}
        </div>
      </article>`;
  }

  function board(state) {
    const j = IC.Jobs.ensure(state);
    const open = j.list.filter((x) => !x.taken).length;
    // Primero lo que puedes hacer ya; lo hecho, al final
    const rank = (i) => (i.item.taken ? 2 : i.why ? 1 : 0);
    const today = j.list.map((x) => IC.Jobs.info(state, x.uid)).sort((a, b) => rank(a) - rank(b));
    const head = `
      <header class="jb-head">
        <div>
          <p>${(state.tutorialStep || 0) < 3 ? 'Haz tu primer pase con El Tuerto y la gente empezará a contar contigo.' : open ? 'Cada uno tiene sus momentos y tú decides cómo sale. Puedes largarte cuando quieras con lo que ya lleves.' : 'Ya no queda ninguno. A las 6:00 habrá otros.'}</p>
        </div>
        ${state.era > 0 ? `<button class="btn btn-secondary" data-action="refresh-board" ${state.cash < IC.Jobs.REFRESH_COST ? 'disabled' : ''}>Pedir otros (${IC.State.dots(IC.Jobs.REFRESH_COST)} €)</button>` : ''}
      </header>
      <div class="jb-grid">${today.map((i) => card(state, i)).join('')}</div>`;
    if (state.era > 0) return head;
    const quick = Object.keys(IC.JobsData.JOBS).filter((k) => IC.JobsData.JOBS[k].quick);
    return `${head}
      <header class="jb-head sub"><div><h2>Venta rápida</h2><p>Siempre hay alguien que compra sin preguntar. Pagan menos que tus clientes del móvil y se nota más.</p></div></header>
      <div class="jb-grid">${quick.map((k) => card(state, IC.Jobs.info(state, k, lotChoice[k]))).join('')}</div>`;
  }

  // Cuántos se pueden hacer ahora mismo, para el globo de la app
  const ready = (state) => ((state.tutorialStep || 0) < 3 ? 0 : IC.Jobs.ensure(state).list.filter((x) => !x.taken && !IC.Jobs.info(state, x.uid).why).length);

  // En la escena: si estás en el sitio y es la hora, quien te espera
  function spots(state, zone) {
    return IC.Jobs.here(state, zone)
      .map(
        (i, n) => `
          <button class="bldg-hotspot sk-spot jb-spot" style="left:80%;top:${27 + n * 13}%" data-action="goto-job" data-id="${i.id}">
            <div class="bldg-pin-card">${i.def.giver ? portrait(i.def.giver, i.def.giverName, 34) : ''}<span class="bldg-pin-name">${esc(i.title)} <small>${euros(i.pay)}</small></span></div>
          </button>`
      )
      .join('');
  }

  function signature(state) {
    if (!state.jobs) return '';
    const v = Math.floor(state.worldMinutes / 30);
    return [state.jobs.day, state.jobs.list.map((x) => x.uid + (x.taken ? 1 : 0)).join(), state.op ? 1 : 0, Math.floor(state.energy), v].join('|');
  }

  // =========================================================================
  // LA VENTANA
  // =========================================================================
  let d = null; // { state, onDone, key, busy, showing, res }
  const root = () => document.getElementById('modal-op');
  const $ = (sel) => root().querySelector(sel);
  const keyOf = (op) => IC.Jobs.keyOf(op);
  const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const chips = (list) => IC.Beats.fx(list, true);

  function optionHtml(o, cls) {
    if (o.sure) {
      return `
        <button class="op-opt sure ${cls || ''}" data-key="o${o.i}" data-op="${o.i}" ${o.why ? 'disabled' : ''}>
          <strong>${esc(o.label)}</strong>
          <b>Seguro</b>
          ${o.why ? `<small>${esc(o.why)}</small>` : o.good.length ? `<ul class="op-fx">${IC.Beats.fx(o.good)}</ul>` : '<small>Sin sorpresas</small>'}
        </button>`;
    }
    const tone = o.chance >= 0.6 ? 'good' : o.chance >= 0.4 ? 'mid' : 'low';
    return `
      <button class="op-opt ${tone} ${cls || ''}" data-key="o${o.i}" data-op="${o.i}">
        <strong>${esc(o.label)}</strong>
        <b>${pct(o.chance)}<em>${IC.SkillsUI.icon(o.stat)}${esc(statName(o.stat))} ${o.lvl}</em>${IC.Odds.bar(o.chance)}</b>
        <span class="op-ifs">
          <span class="win"><i role="img" aria-label="Si sale">${CHECK}</i>${o.good.length ? `<ul class="op-fx">${IC.Beats.fx(o.good)}</ul>` : '<small>Sigues como si nada</small>'}</span>
          ${o.bad.length ? `<span class="lose"><i role="img" aria-label="Si falla">${CROSS}</i><ul class="op-fx">${IC.Beats.fx(o.bad)}</ul></span>` : ''}
        </span>
      </button>`;
  }

  const STEPS = ['Entrar', 'Imprevisto', 'Rematar', '¿Algo más?'];
  function stepsHtml(v) {
    if (v.chase) return `<ol class="op-steps chase"><li class="on">${v.pair ? 'A correr' : 'Huye'}</li></ol>`;
    const names = v.war ? v.war.steps : v.steps === 2 ? [STEPS[0], STEPS[2]] : STEPS.slice(0, v.steps);
    return `<ol class="op-steps">${names.map((n, i) => `<li class="${i < v.step ? 'past' : i === v.step ? 'on' : ''}">${n}</li>`).join('')}</ol>`;
  }

  const alertWord = (n, pair) => (n >= 75 ? `${pair ? 'Os' : 'Te'} están buscando` : n >= 50 ? 'Alguien se ha fijado' : n >= 25 ? 'Algo se nota' : 'Nadie sospecha');
  function meters(v) {
    const lvl = v.alert >= 75 ? 3 : v.alert >= 50 ? 2 : v.alert >= 25 ? 1 : 0;
    if (v.war) {
      return `
      <div class="op-meter" data-lvl="${lvl}"><span>Alerta</span><strong>${alertWord(v.alert)}</strong>${IC.Odds.bar(v.alert / 100, true)}</div>
      <div class="op-meter ${v.war.defense ? 'hold' : 'loot'}"><span>${esc(v.war.goal)}</span><strong>${esc(v.war.have)}</strong><i style="--p:${pct(v.share)};--mark:${pct(v.war.mark || IC.War.HOLD)}"></i></div>`;
    }
    const have = v.kind === 'errand' ? (v.have.items ? `Llevas ${v.have.text}` : 'Aún no llevas nada') : v.have.money > 0 ? `${v.pair ? 'Lleváis' : 'Llevas'} ${euros(v.have.money)}` : v.pair ? 'Aún no lleváis nada' : 'Aún no has ganado nada';
    return `
      <div class="op-meter" data-lvl="${lvl}"><span>Alerta</span><strong>${alertWord(v.alert, v.pair)}</strong>${IC.Odds.bar(v.alert / 100, true)}</div>
      <div class="op-meter loot"><span>${esc(v.total)} en juego</span><strong>${esc(have)}</strong><i style="--p:${pct(v.share)}"></i></div>`;
  }

  function leaveLabel(v) {
    if (v.war) return v.war.leave;
    const items = v.kind === 'errand' ? v.have.items : v.have.money;
    if (!items) return v.goods ? 'Dejarlo y volver con la hierba' : 'Dejarlo estar';
    return `Largarte con ${v.kind === 'errand' ? v.have.text : euros(v.have.money)}${v.goods && v.share < 1 ? ' y lo que te queda' : ''}`;
  }

  // La parte de arriba: dónde estás, por qué momento vas y lo que pasa. tale: si no es lo del momento
  function sceneHtml(v, tale) {
    const who = tale ? '' : v.who;
    return `
        <section class="op-scene op-art" data-art="${v.art}">
          ${v.patrol || v.chase ? `<div class="op-cops">${IC.PoliceUI.layer('here')}</div>` : ''}
          <header>
            <div><h2 id="op-title">${esc(v.title)}</h2><p>${esc(v.place)}</p></div>
            ${stepsHtml(v)}
          </header>
          <div class="op-tale ${who ? 'with' : ''}" data-key="t${v.chase ? 'c' : v.step}${tale ? 'p' : ''}">
            ${who ? `<figure>${portrait(who, v.whoName, 190, v.chase ? 'angry' : 'suspicious')}<figcaption>${esc(v.whoName)}</figcaption></figure>` : ''}
            <div class="op-beats">${IC.Beats.html(tale || v.text)}</div>
          </div>
        </section>`;
  }
  const speak = (v) => v.who && IC.FX && IC.FX.triggerSpriteTalk && IC.FX.triggerSpriteTalk($('.op-tale .npc-sprite-frame'), v.who, v.text, v.whoName);

  function render() {
    const v = IC.Jobs.view(d.state);
    if (!v) return;
    d.key = keyOf(d.state.op);
    d.showing = false;
    const risk = v.chase ? (v.war && v.war.risk ? v.war.risk : v.war ? 'Si te pillan, pierdes lo que has ganado en el barrio.' : 'Si te pillan, pierdes también lo que has ganado con el encargo.') : v.war ? v.war.help : '';
    const carry = v.carry > 0 ? `Llevas ${IC.State.formatWeight(v.carry)} encima: si te pillan, caen.` : '';
    root().innerHTML = `
      <div class="deal-box op-box ${v.chase ? 'chase' : ''}">${sceneHtml(v)}
        <section class="op-table">
          <div class="op-meters">${meters(v)}</div>
          <div class="op-opts" style="--n:${v.opts.length}">${v.opts.map((o) => optionHtml(o)).join('')}</div>
          <footer>
            ${v.chase ? '' : `<button class="op-leave" data-op="leave">${DOOR}<span>${esc(leaveLabel(v))}</span></button>`}
            ${risk ? `<p>${esc(risk)}</p>` : ''}${carry ? `<p class="op-carry">${IC.HudUI.icon('chivato')}<span>${esc(carry)}</span></p>` : ''}
          </footer>
        </section>
      </div>`;
    root().classList.remove('hidden');
    speak(v);
    const first = $('.op-opt:not(:disabled)');
    if (first) first.focus({ preventScroll: true });
  }

  function open(state, onDone) {
    d = { state, onDone, key: '', busy: false, showing: false, res: null };
    if (IC.FX) IC.FX.playSfx('stamp');
    render();
  }

  // La aguja recorre la barra y se para donde ha caído la suerte: dentro del verde, sale bien
  function spin(o, then) {
    const needle = $('.op-roll i');
    const at = 1 - o.roll;
    const from = 1 - o.chance;
    $('.op-roll').style.setProperty('--from', pct(from));
    if (calm() || document.hidden) {
      needle.style.left = pct(at);
      then();
      return;
    }
    const anim = needle.animate([{ left: '0%' }, { left: '100%', offset: 0.3 }, { left: '0%', offset: 0.58 }, { left: `${Math.min(100, at * 100 + 9)}%`, offset: 0.86 }, { left: `${at * 100}%` }], { duration: 1500, easing: 'cubic-bezier(0.3, 0, 0.3, 1)', fill: 'forwards' });
    let done = false;
    const go = () => {
      if (done) return;
      done = true;
      needle.style.left = pct(at);
      then();
    };
    anim.onfinish = go;
    setTimeout(go, 1700); // Por si el navegador ha parado la animación
  }

  function choose(id) {
    if (!d || d.busy || d.showing) return;
    d.busy = true;
    const mine = d;
    const before = IC.Jobs.view(d.state);
    const label = id === 'leave' ? '' : before.opts[Number(id)].label;
    const done = (res) => {
      if (d !== mine) return;
      d.busy = false;
      if (!res.ok) {
        if (!d.state.op) close();
        else {
          IC.View.showToast(res.message || 'Eso ahora no se puede.', 'error');
          render();
        }
        return;
      }
      d.showing = true;
      d.res = res;
      if (res.opx.left) showEnd(res.opx.end, '');
      else showResult(res.opx, label);
    };
    const res = id === 'leave' ? IC.Actions.leaveOp(d.state) : IC.Actions.chooseOp(d.state, Number(id), d.key);
    if (res.pending) res.onDone(done);
    else done(res);
  }

  // Lo que ha pasado, en lugar de las opciones. w: lo que cambia entre dos (ui/duo.js): { win, lose, sure, chase } y extra, lo que va debajo
  function showResult(o, label, w) {
    const say = Object.assign({ win: 'Sale bien', lose: 'Se tuerce', sure: 'Hecho', chase: 'Ya no puedes quedarte: vienen a por ti.', extra: '' }, w);
    const luck = o.roll !== undefined && !o.sure; // En las pruebas entre dos no hay suerte
    $('.op-table').innerHTML = `
      <div class="op-result ${luck ? 'wait' : 'sure'}" role="status">
        ${label ? `<h3>${esc(label)}</h3>` : ''}
        ${luck ? '<div class="op-roll"><span>Falla</span><span>Sale</span><i></i></div>' : ''}
        <div class="op-out">
          <strong class="${o.sure ? '' : o.win ? 'win' : 'lose'}">${esc(o.sure ? say.sure : o.win ? say.win : say.lose)}</strong>
          <div class="op-beats">${luck ? '' : IC.Beats.html(o.text)}</div>
          ${say.extra}
          <ul class="op-chips">${chips(o.fx)}</ul>
          ${o.patrol ? `<p class="op-note">${IC.PoliceUI.CAR}<span>${o.patrol.known ? `La patrulla de las ${o.patrol.from}, puntual. Ya lo sabías.` : `Asoma una patrulla. La apuntas: pasa a las ${o.patrol.from}.`} <b>+${o.patrol.alert} de alerta</b></span></p>` : ''}
          ${o.chase ? `<p class="op-note hot">${esc(say.chase)}</p>` : ''}
          <button class="btn btn-amber" data-op="next">${o.end ? 'Ver cómo ha quedado' : o.chase ? 'Salir de aquí' : 'Seguir'}</button>
        </div>
      </div>`;
    const reveal = () => {
      const r = $('.op-result');
      if (!r) return;
      r.classList.remove('wait');
      if (luck) r.querySelector('.op-beats').innerHTML = IC.Beats.html(o.text); // Ahora, para que se escriba con la suerte ya echada
      if (IC.FX) IC.FX.playSfx(o.sure ? 'click' : o.win ? 'upgrade' : 'alert');
      const b = r.querySelector('button');
      if (b) b.focus({ preventScroll: true });
    };
    if (luck) spin(o, reveal);
    else reveal();
  }

  const TITLES = { done: 'Encargo hecho', left: 'Te vas a tiempo', escaped: 'Los has perdido', caught: 'Te han pillado', surrender: 'Te entregas' };
  const SAY = {
    great: ['Ni una queja. Ya te volveré a llamar.', 'Mejor que como lo pedí. Toma, te lo has ganado.', 'Así da gusto. Lo cuento por ahí, ¿eh?'],
    done: ['Bueno. Hecho está.', 'No ha sido bonito, pero vale.', 'Podría haber ido peor.'],
    left: ['¿Ya está? Pues nada, ya buscaré a alguien.', 'Me has dejado a medias.', 'Si no lo ves claro, haces bien. Pero avisa antes.'],
    escaped: ['¿Las sirenas eran por ti? Madre mía.', 'He oído carreras. ¿Va todo bien?'],
    caught: ['Yo no te conozco de nada, ¿estamos?', 'Me he enterado. Descansa y ya hablaremos.'],
  };

  // w: lo que cambia entre dos: { titles, say, sub, empty, state }; n: qué frase toca; top: lo que va arriba del todo
  function showEnd(e, w) {
    const t = Object.assign({ titles: TITLES, say: SAY, sub: e.title, empty: 'Te vas de vacío', top: '' }, w);
    const caught = e.how === 'caught' || e.how === 'surrender';
    const chip = (text, tone) => ({ text, tone: tone || '' });
    const list = [];
    (e.chips || []).forEach((c) => list.push(c));
    if (e.money) list.push(chip(`+${euros(e.money)}`, 'good'));
    if (e.items) list.push(chip(`+${e.items}`, 'good'));
    if (e.tons) list.push(chip(`+${e.tons} t para exportar`, 'good'));
    if (!e.money && !e.items && !caught && !e.chips) list.push(chip(t.empty, 'bad'));
    if (e.back) list.push(chip(`Vuelves con ${IC.State.formatWeight(e.back)} sin vender`));
    if (e.lost) list.push(chip(`Pierdes ${IC.State.formatWeight(e.lost)}`, 'bad'));
    if (e.fine) list.push(chip(`Multa de ${euros(e.fine)}`, 'bad'));
    if (e.unpaid) list.push(chip(`Te faltan ${euros(e.unpaid)}: te tienen más ganas`, 'bad'));
    if (e.jail) list.push(chip(IC.Coop.getPresence(t.state || d.state) ? `Te sueltan a las ${e.until}` : `Sales a las ${e.until}`, 'bad'));
    if (e.hurt) list.push(chip('Sales con una herida', 'bad'));
    if (e.respect) list.push(chip(`${e.respect > 0 ? '+' : '−'}${Math.abs(e.respect)} de respeto`, e.respect > 0 ? 'good' : 'bad'));
    if (e.heat) list.push(chip(`${e.heat > 0 ? '+' : '−'}${Math.abs(e.heat)} de calor`, e.heat > 0 ? '' : 'good'));
    if (e.trust) list.push(chip(e.trust > 0 ? `${e.giverName} confía más en ti` : `${e.giverName} se fía menos`, e.trust > 0 ? 'good' : 'bad'));
    const tone = caught ? 'caught' : e.how === 'done' && e.share >= 0.85 ? 'great' : e.how;
    root().innerHTML = `
      <div class="deal-box op-box op-end ${caught ? 'caught' : ''}">${t.top}
        <strong class="${caught || e.bad ? 'lose' : ''}">${esc(e.heading || t.titles[e.how])}</strong>
        <p class="op-sub">${esc(t.sub)}</p>
        ${e.giver ? `<div class="op-giver">${portrait(e.giver, e.giverName, 120, e.mood || (caught ? 'angry' : e.how === 'done' ? 'happy' : 'neutral'))}<div class="op-beats">${IC.Beats.html(e.quote || (t.n === undefined ? pick(t.say[tone]) : t.say[tone][t.n % t.say[tone].length]), true)}</div></div>` : ''}
        <ul class="op-chips">${chips(list)}</ul>
        <button class="btn btn-amber" data-op="close">${e.jail ? 'Al calabozo' : 'Seguir'}</button>
      </div>`;
    if (IC.FX) {
      IC.FX.playSfx(caught ? 'stamp' : e.money ? 'cash' : 'click');
      if (e.giver && IC.FX.triggerSpriteTalk) IC.FX.triggerSpriteTalk($('.op-giver .npc-sprite-frame'), e.giver, $('.op-giver .op-beats').textContent, e.giverName);
    }
    $('button').focus({ preventScroll: true });
  }

  function next() {
    const o = d.res && d.res.opx;
    if (o && o.end) {
      showEnd(o.end);
      return;
    }
    // De invitado, el momento siguiente puede tardar un instante en llegar
    d.showing = false;
    if (keyOf(d.state.op) !== d.key) render();
  }

  function close() {
    if (!d) return;
    const { onDone, res } = d;
    d = null;
    root().classList.add('hidden');
    root().innerHTML = '';
    if (res && onDone) onDone(Object.assign({}, res, { message: '' }));
  }

  document.getElementById('modal-op').addEventListener('click', (e) => {
    const b = e.target.closest('[data-op]');
    if (!b || b.disabled || !d) return;
    if (b.dataset.op === 'close') close();
    else if (b.dataset.op === 'next') next();
    else choose(b.dataset.op);
  });

  // Lo que tengas abierto se quita de en medio
  function clearWay() {
    IC.Deal.close();
    IC.Phone.toggle(false);
    IC.View.closeDealerModal();
    IC.GrowShop.close();
  }

  // Con cada paso del reloj: si tienes un encargo entre manos, la ventana delante
  function refresh(state, onDone) {
    if (IC.DuoUI.refresh(state, onDone)) {
      d = null;
      return;
    }
    if (state.op && !d && !IC.PoliceUI.isOpen()) {
      clearWay();
      open(state, onDone);
    } else if (d && !d.showing && !d.busy) {
      if (!state.op) close();
      else if (keyOf(state.op) !== d.key) render();
    }
  }

  IC.JobsUI = {
    board, spots, ready, signature, refresh,
    close() {
      close();
      IC.DuoUI.close();
    },
    isOpen: () => !!d || IC.DuoUI.isOpen(),
    kit: { portrait, scene: sceneHtml, speak, option: optionHtml, meters, leaveLabel, showResult, showEnd, clearWay, icons: { DOOR, CHECK } },
    lotOf: (id) => lotChoice[id],
    setLot: (id, key) => {
      lotChoice[id] = key;
    },
  };
})(window);
