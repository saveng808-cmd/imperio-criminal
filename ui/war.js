// Imperio Criminal — ui/war.js
// La pestaña Territorio: la ciudad con sus barrios, el ataque que viene, la ficha del barrio elegido y los jefes
// rivales. Las reglas están en core/war.js, los textos en data/war.js y los estilos en war.css.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const esc = (s) => IC.View.util.esc(s);
  const euros = (n) => `${Math.round(n).toLocaleString('es-ES', { useGrouping: 'always' })} €`;
  const first = (name) => IC.State.firstName(name);
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const pct = (n) => `${Math.round(n * 100)} %`;
  const tone = (n) => (n >= 0.6 ? 'good' : n >= 0.4 ? 'mid' : 'low');
  const statName = (id) => IC.Catalog.STATS_META[id].name.split(' /')[0];
  const face = (id, name, size, mood) => IC.Portraits.renderPortrait(id, { size, mood: mood || 'neutral', name });
  const bossFace = (f, size, mood) => face(IC.War.bossOf(f).id, IC.War.bossOf(f).short, size, mood);
  const factionName = (f) => IC.Catalog.FACTIONS[f].name;

  const svg = (d) => `<svg class="sk-ico" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const SHIELD = svg('<path d="M12 3.500 5 6v5.500c0 4.300 2.800 7.300 7 9 4.200-1.700 7-4.700 7-9V6z"/>');
  const BOLT = svg('<path d="M13 3 6 13.500h5L10.500 21 18 10h-5.500z"/>');
  const COIN = svg('<circle cx="12" cy="12" r="8.500"/><path d="M14.800 9.300a3.600 3.600 0 1 0 0 5.400M7.800 11h4.500M7.800 13h4.500"/>');
  const CLOCK = svg('<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2"/>');

  // Dónde cae cada barrio en el dibujo
  const PINS = {
    muelles_sur: [17, 74],
    distrito_financiero: [53, 25],
    barrio_asfalto: [56, 76],
    suburbio_digital: [84, 28],
    mercado_viejo: [27, 45],
    zona_industrial: [81, 68],
  };

  let selected = ''; // Barrio elegido
  let touched = false; // ¿Lo has elegido tú o se ha puesto solo?

  // --- RESPUESTAS (aquí y en el móvil) ---
  function answers(state, issue) {
    return IC.War.options(state, issue)
      .filter((o) => !(issue.onlyDeal && o.id === 'plantar'))
      .map((o) => {
        const side = o.why ? '' : o.cost ? `<b>-${euros(o.cost)}</b>` : o.stat ? `<b class="${tone(o.chance)}">${pct(o.chance)}</b>` : '';
        const sub = o.why || [o.stat ? `Depende de tu ${statName(o.stat)}` : '', o.hint].filter(Boolean).join('. ');
        return `<button data-action="rival-answer" data-id="${issue.id}" data-choice="${o.id}" ${o.why ? 'disabled' : ''}><span>${esc(o.label)}${sub ? `<small>${esc(sub)}</small>` : ''}</span>${side}</button>`;
      })
      .join('');
  }
  function calls(state, f) {
    return ['tregua', 'regalo']
      .map((what) => {
        const i = IC.War.callInfo(state, f, what);
        const label = what === 'tregua' ? 'Proponerle una tregua' : 'Mandarle un detalle';
        const hint = what === 'tregua' ? `${i.days} días. Cuesta ${euros(i.cost)} si acepta` : `${euros(i.cost)}. Le caerás mejor`;
        return `<button data-action="rival-call" data-id="${f}" data-choice="${what}" ${i.why ? 'disabled' : ''}><span>${label}<small>${esc(i.why || hint)}</small></span>${what === 'tregua' && !i.why ? `<b class="${tone(i.chance)}">${pct(i.chance)}</b>` : ''}</button>`;
      })
      .join('');
  }

  // Los barrios donde puede hacer guardia alguien, para la lista de puestos de su ficha
  function posts(state, h) {
    if (state.era < 2) return '';
    const list = IC.Catalog.DISTRICTS.filter((d) => (state.districtControl[d.id] || 0) > 0 || h.guard === d.id);
    if (!list.length) return '';
    return `<optgroup label="Vigilar un barrio">${list.map((d) => `<option value="guard:${d.id}" ${h.guard === d.id ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</optgroup>`;
  }

  // =========================================================================
  // EL ATAQUE QUE VIENE
  // =========================================================================
  function attack(state) {
    const a = state.war.attack;
    if (!a) return '';
    const W = IC.War;
    const zone = W.zoneName(a.d);
    const art = IC.WarData.PLACES[a.d].art;
    const faction = factionName(a.f);
    const verb = /^Los /.test(faction) ? 'van' : 'va';
    if (a.phase === 'live') {
      return `<section class="wr-attack op-art" data-art="${art}"><div class="wr-attack-head">${bossFace(a.f, 92, 'angry')}<div><h2>Se están pegando en ${esc(zone)}</h2><p>${a.whoName ? `${esc(a.whoName)} está allí ahora mismo.` : 'Ahora mismo.'}</p></div></div></section>`;
    }
    const p = W.odds(state, a);
    const me = W.isMe(state, a);
    const issue = state.war.issues.find((i) => i.id === a.issueId);
    const mates = state.henchmen
      .map((h) => {
        const on = h.guard === a.d;
        const free = IC.Crew.isFree(h);
        const sub = !free ? IC.Crew.nowOf(state, h).text : on ? 'Vigilando' : h.guard ? `Está en ${W.zoneName(h.guard)}` : W.strengthWord(h);
        return `<button class="wr-mate ${on ? 'on' : ''}" data-action="guard-set" data-id="${h.id}" data-choice="${on ? '' : a.d}" aria-pressed="${on}" ${free ? '' : 'disabled'}>${face(h.face, h.name, 44)}<span><strong>${esc(first(h.name))}</strong><small>${esc(sub)}</small></span></button>`;
      })
      .join('');
    const taken = a.who && !me;
    return `
      <section class="wr-attack">
        <div class="wr-attack-head op-art" data-art="${art}">
          ${bossFace(a.f, 104, 'angry')}
          <div>
            <h2>${esc(faction)} ${verb} a por ${esc(zone)}</h2>
            <p>${esc(cap(W.attackWhen(state, a)))}. Si no aguantáis, pierdes hasta un ${W.lossOf(state, a.d)} %.</p>
          </div>
          <div class="wr-odds ${tone(p)}"><strong>${pct(p)}</strong><span>${me ? 'si al final no llegas' : 'de aguantar sin ti'}</span></div>
        </div>
        <div class="wr-attack-body">
          <div class="wr-col">
            <h3>Quién se queda allí</h3>
            <div class="wr-mates">${mates || '<p class="wr-soft">No tienes a nadie en la banda.</p>'}</div>
            <button class="wr-line" data-action="hire-defense" ${a.hired >= W.HIRE.max || state.cash < W.HIRE.cost ? 'disabled' : ''}><span>Contratar refuerzos para esta vez<small>${a.hired ? `Ya hay ${a.hired} de ${W.HIRE.max}` : 'Porteros con la noche libre'}</small></span><b>${a.hired >= W.HIRE.max ? 'Completo' : `-${euros(W.HIRE.cost)}`}</b></button>
          </div>
          <div class="wr-col">
            <h3>Y tú</h3>
            <button class="wr-line go ${me ? 'on' : ''}" data-action="join-defense" data-choice="${me ? '' : '1'}" aria-pressed="${me}" ${taken ? 'disabled' : ''}><span>${me ? 'Vas a ir en persona' : taken ? `Va ${esc(a.whoName || 'tu socio')}` : 'Ir en persona'}<small>${me ? 'Toca aquí si prefieres dejárselo a tu gente' : taken ? 'Con una persona al mando basta' : 'Cuando lleguen, la pelea se juega paso a paso'}</small></span></button>
            ${issue ? `<div class="wr-answers">${answers(state, { ...issue, onlyDeal: true })}</div>` : '<p class="wr-soft">No ha avisado a nadie: te has enterado por tu gente.</p>'}
          </div>
        </div>
      </section>`;
  }

  // Lo demás que te han escrito y espera respuesta
  function asks(state) {
    return state.war.issues
      .filter((i) => i.kind !== 'amenaza')
      .map(
        (i) => `
        <section class="wr-ask">
          ${bossFace(i.f, 84)}
          <div class="wr-ask-say"><strong>${esc(IC.War.bossOf(i.f).name)}</strong><p>${esc(i.text)}</p><small>Espera tu respuesta hasta ${esc(IC.Crew.when(state, i.untilV))}</small></div>
          <div class="wr-answers">${answers(state, i)}</div>
        </section>`
      )
      .join('');
  }

  // =========================================================================
  // LA CIUDAD
  // =========================================================================
  function pin(state, d) {
    const W = IC.War;
    const c = state.districtControl[d.id] || 0;
    const a = state.war.attack && state.war.attack.d === d.id ? state.war.attack : null;
    const police = W.policeOn(state, d.faction);
    const guards = W.readyGuards(state, d.id).length;
    const [x, y] = PINS[d.id];
    const flag = a ? `<span class="wr-flag hot">${a.phase === 'live' ? '¡Ahora!' : a.known ? `Atacan ${IC.State.formatVirtualHM(a.atV)}` : 'Atacan esta noche'}</span>` : police.hunted ? '<span class="wr-flag">Buscados</span>' : police.sealed ? '<span class="wr-flag">Precintado</span>' : '';
    return `
      <button class="map-pin wr-pin ${d.id === selected ? 'selected' : ''} ${c >= 100 ? 'mine' : ''}" style="left:${x}%;top:${y}%;--c:${IC.Catalog.FACTIONS[d.faction].color};--p:${c}%" data-action="select-district" data-id="${d.id}" aria-pressed="${d.id === selected}">
        ${flag}
        <span class="map-ring-wrap wr-ring">${bossFace(d.faction, 60)}${guards ? `<i class="wr-guards">${SHIELD}${guards}</i>` : ''}</span>
        <span class="map-pin-label">${esc(d.name)}<b>${c >= 100 ? 'Tuyo' : c ? `${c} % tuyo` : 'Nada tuyo'}</b></span>
      </button>`;
  }

  // =========================================================================
  // EL BARRIO ELEGIDO
  // =========================================================================
  function action(state, d, mode) {
    const i = IC.War.hitInfo(state, d.id, mode);
    const gets = `Hasta +${i.gain} %${i.loot ? ` y ${euros(i.loot)}` : ''}`;
    return `
      <article class="wr-act" data-mode="${mode}">
        <header><h4>${esc(i.name)}</h4><strong>${gets}</strong></header>
        <p>${esc(i.brief)}</p>
        <ul>
          <li>${BOLT}${i.energy} de energía</li>
          ${i.cash ? `<li>${COIN}${euros(i.cash)}</li>` : ''}
          <li>${CLOCK}${esc(i.hours)}</li>
          ${i.stats.map((s) => `<li>${IC.SkillsUI.icon(s.id)}${esc(statName(s.id))} ${s.lvl}</li>`).join('')}
        </ul>
        ${i.truce && !i.why ? '<p class="wr-warn">Hay tregua. Si vas, la rompes.</p>' : ''}
        <button class="btn ${mode === 'golpe' ? 'btn-danger' : 'btn-amber'}" data-action="start-hit" data-id="${d.id}" data-choice="${mode}" ${i.why ? 'disabled' : ''}>${esc(i.why || i.verb)}</button>
      </article>`;
  }

  function zone(state) {
    const W = IC.War;
    const d = IC.Catalog.DISTRICTS.find((x) => x.id === selected);
    const f = d.faction;
    const boss = W.bossOf(f);
    const c = state.districtControl[d.id] || 0;
    const pay = Math.round((d.maxDailyTax * c) / 100);
    const police = W.policeOn(state, f);
    const guards = W.guardsOf(state, d.id);
    const spare = state.henchmen.filter((h) => h.guard !== d.id && IC.Crew.isFree(h));
    return `
      <section class="wr-zone" id="wr-zone" style="--c:${IC.Catalog.FACTIONS[f].color};--p:${c}%">
        <header class="op-art" data-art="${IC.WarData.PLACES[d.id].art}">
          ${bossFace(f, 96, c >= 50 ? 'suspicious' : 'neutral')}
          <div><h3>${esc(d.name)}</h3><p>${c >= 100 ? 'Aquí mandas tú.' : `Aquí manda ${esc(boss.short)}, de ${esc(factionName(f).replace(/^Los /, 'los '))}.`}</p></div>
        </header>
        <div class="wr-zone-body">
          <div class="wr-share"><strong>${c} % tuyo</strong><span>${100 - c} % de ${esc(factionName(f).replace(/^Los /, 'los '))}</span><i></i></div>
          <p class="wr-pay">${c ? `Te deja <b>${euros(pay)}</b> cada mañana.` : 'Todavía no te deja nada.'}${c < 100 ? ` Entero serían ${euros(d.maxDailyTax)}.` : ''}${police.hunted ? ' La policía busca a los suyos: es buen momento.' : police.sealed ? ' La policía les ha precintado varios locales.' : ''}</p>
          <div class="wr-post">
            ${guards.length ? guards.map((h) => `<button class="wr-mate on" data-action="guard-set" data-id="${h.id}" data-choice="" title="Quitar de la guardia">${face(h.face, h.name, 40)}<span><strong>${esc(first(h.name))}</strong><small>${esc(IC.Crew.isFree(h) ? 'Vigila. Tocar para retirar' : IC.Crew.nowOf(state, h).text)}</small></span></button>`).join('') : `<p class="wr-soft">${c ? 'Nadie lo vigila.' : 'Cuando tengas algo aquí, podrás poner a alguien a vigilarlo.'}</p>`}
            ${c && spare.length ? `<label><span>Poner a vigilar</span><select data-action="guard-pick" data-id="${d.id}"><option value="">Elige a alguien</option>${spare.map((h) => `<option value="${h.id}">${esc(first(h.name))}: ${esc((h.guard ? `ahora en ${W.zoneName(h.guard)}` : W.strengthWord(h)).toLowerCase())}</option>`).join('')}</select></label>` : ''}
          </div>
          ${c >= 100 ? '' : `<div class="wr-acts">${['pacto', 'calle', 'golpe'].map((m) => action(state, d, m)).join('')}</div>`}
        </div>
      </section>`;
  }

  // =========================================================================
  // LOS JEFES
  // =========================================================================
  function rival(state, f) {
    const W = IC.War;
    const b = W.bossOf(f);
    const aff = state.factions[f] || 0;
    const mood = W.moodOf(state, f);
    const truce = W.truceOf(state, f);
    const held = IC.Catalog.DISTRICTS.filter((d) => d.faction === f);
    const clean = f === 'fantasmas' && aff >= 15;
    return `
      <article class="wr-rival" style="--c:${IC.Catalog.FACTIONS[f].color}">
        ${face(b.id, b.short, 88, truce || mood.tone === 'good' ? 'happy' : mood.tone === 'bad' || mood.tone === 'low' ? 'angry' : 'neutral')}
        <div>
          <h3>${esc(b.name)}</h3>
          <p class="wr-of">${esc(factionName(f))}: ${esc(held.map((d) => d.name).join(' y '))}</p>
          <p class="wr-mood ${truce ? 'good' : mood.tone}">${truce ? `En tregua hasta ${esc(W.when(state, truce).replace('hoy a ', ''))}` : esc(mood.label)}</p>
        </div>
        <p>${esc(b.about)}</p>
        <div class="wr-rival-acts">
          <button class="btn btn-secondary" data-action="rival-chat" data-id="${b.id}">Escribirle</button>
          ${f === 'fantasmas' ? `<button class="btn btn-secondary" data-action="fantasmas-clean" ${clean && state.cash >= 450 && state.heat > 0 ? '' : 'disabled'}>${clean ? 'Borrar un 25 % de calor (450 €)' : 'Con más confianza, borra tu calor'}</button>` : ''}
        </div>
      </article>`;
  }

  function tab(state) {
    const W = IC.War;
    W.ensure(state);
    const w = state.war;
    const all = IC.Catalog.DISTRICTS;
    if (!touched || !all.some((d) => d.id === selected)) {
      const best = all.slice().sort((a, b) => (state.districtControl[b.id] || 0) - (state.districtControl[a.id] || 0))[0];
      selected = w.attack ? w.attack.d : best.id;
    }
    const held = all.filter((d) => (state.districtControl[d.id] || 0) > 0).length;
    const boss = all.filter((d) => (state.districtControl[d.id] || 0) > 50).length;
    const tax = Math.floor(state.pendingDistrictTax || 0);
    const daily = W.dailyTax(state);
    const fav = w.favor;
    return `
      <header class="jb-head wr-top">
        <div><h2>La guerra por los barrios</h2><p>${held ? `${boss ? `Mandas en ${boss} de ${all.length}` : `Tienes algo en ${held} de ${all.length}`} barrios. Te dejan ${euros(daily)} cada mañana a las 6:00.` : 'Todavía no tienes nada. Elige un barrio y empieza a moverte.'}</p></div>
        <button class="btn btn-green" data-action="collect-tax" ${tax < 1 ? 'disabled' : ''}>${tax < 1 ? 'Nada por cobrar' : `Cobrar ${euros(tax)}`}</button>
      </header>
      ${attack(state)}
      ${asks(state)}
      ${fav ? `<p class="wr-favor">${bossFace(fav.f, 40)}<span>Has quedado con <b>${esc(W.bossOf(fav.f).short)}</b> en dar un golpe o mover la calle en <b>${esc(W.zoneName(fav.d))}</b>. Paga ${euros(fav.n)}. Tienes hasta ${esc(IC.Crew.when(state, fav.untilV))}.</span></p>` : ''}
      <div class="wr-board">
        <div class="scene-stage city-stage wr-city phase-${IC.State.getDayPhase(state.worldMinutes || 570).id}">
          <img class="scene-stage-img" src="assets/scene_mapa.jpg" alt="Mapa de la ciudad" />
          <div class="scene-vignette"></div>
          <canvas class="rain-canvas" data-rain="1"></canvas>
          ${all.map((d) => pin(state, d)).join('')}
        </div>
        ${w.last.length ? `<section class="wr-news"><h3>Lo último</h3><ul>${w.last.slice(0, 5).map((n) => `<li class="${n.tone}"><time>${esc(ago(state, n.v))}</time>${esc(n.text)}</li>`).join('')}</ul></section>` : ''}
        ${zone(state)}
      </div>
      <header class="jb-head sub"><div><h2>Los otros jefes</h2><p>Lo que piensan de ti cambia con lo que haces. A quien más le quitas, más ganas tiene de volver.</p></div></header>
      <div class="wr-rivals">${W.FACTIONS.map((f) => rival(state, f)).join('')}</div>`;
  }
  function ago(state, v) {
    const day = IC.State.getVirtualDay(v);
    const today = IC.State.getVirtualDay(Math.floor(state.worldMinutes));
    return day === today ? IC.State.formatVirtualHM(v) : day === today - 1 ? 'Ayer' : `Día ${day}`;
  }

  function select(id) {
    const d = IC.Catalog.DISTRICTS.find((x) => x.id === id || x.faction === id);
    if (!d) return;
    selected = d.id;
    touched = true;
  }
  // En pantallas estrechas la ficha queda debajo del mapa
  function reveal() {
    const el = document.getElementById('wr-zone');
    if (el && window.matchMedia('(max-width: 1100px)').matches) el.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  IC.WarUI = { tab, answers, calls, posts, select, reveal };
})(window);
