// Imperio Criminal — ui/crew.js
// La pestaña Banda: quién trabaja para ti y dónde está, la ficha de cada uno y la gente que busca trabajo.
// Las reglas están en core/crew.js, los textos en data/crew.js y los estilos en crew.css.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const esc = (s) => IC.View.util.esc(s);
  const hm = (v) => IC.State.formatVirtualHM(v);
  const euros = (n) => `${Math.floor(n).toLocaleString('es-ES')} €`;
  const first = (name) => String(name || '').split(' ')[0];
  const vNow = (state) => Math.floor(state.worldMinutes || 570);
  const statName = (id) => IC.Catalog.STATS_META[id].name.split(' /')[0];
  const face = (id, name, size) => IC.Portraits.renderPortrait(id, { size, name });
  const og = (h, m, f) => (IC.Crew.isFemale(h.name) ? f : m);

  let selected = ''; // Ficha abierta
  let panel = ''; // '' | serio | echar: lo que has desplegado en la ficha
  const give = {}; // Lo que ibas a entregarle a cada uno: { slot, amt }

  const placeOf = (h, state) => {
    const off = h.life.off;
    if (off) return off.why === 'viaje' ? 'muelles' : off.why === 'jail' ? 'puerta' : 'fachada';
    if (h.guard) return IC.WarData.PLACES[h.guard].art;
    if (h.activeRoute) return 'desguace';
    if (h.stash && h.stash.grams > 0) return ['esquina', 'callejon', 'muelles', 'trastero'][IC.State.hashString(h.id) % 4];
    return state.buildings.garito && h.assignedBuilding ? 'desguace' : 'mesa';
  };

  function whenSaid(state, v) {
    const day = IC.State.getVirtualDay(v);
    const today = IC.State.getVirtualDay(vNow(state));
    return day === today ? `hoy a las ${hm(v)}` : day === today - 1 ? `ayer a las ${hm(v)}` : `el día ${day}`;
  }

  // "Conductora, codiciosa y lista"
  function kindOf(c) {
    const iq = c.iq || 95;
    const wit = iq >= 120 ? og(c, 'muy listo', 'muy lista') : iq >= 105 ? og(c, 'listo', 'lista') : iq < 85 ? 'algo torpe' : '';
    return `${IC.Crew.roleName(c)}, ${IC.Crew.traitName(c).toLowerCase()}${wit ? ` y ${wit}` : ''}`;
  }

  function salesLine(c, cut) {
    const p = IC.State.getHenchmanSalesProfile(c);
    const d = Math.round((p.priceMult - 1) * 100);
    return `Vende ${p.gramsPerVHour} g por hora${d ? `, un ${Math.abs(d)} % por ${d > 0 ? 'encima' : 'debajo'} del precio` : ' a su precio'}.${cut ? ` Se queda el ${cut} %.` : ''}`;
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
        ${face(h.face, h.name, 58)}
        <span class="cw-row-main"><strong>${esc(h.name)}</strong><small data-tone="${now.tone}">${esc(now.text)}</small></span>
        ${issue ? '<em class="cw-ask">Espera respuesta</em>' : cash ? `<em class="cw-cash">${euros(cash)}</em>` : ''}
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
    return `
      <div class="cw-say ${issue ? 'open' : ''}">
        ${lawyer ? face(IC.CrewData.LAWYER.id, IC.CrewData.LAWYER.name, 52) : ''}
        <div>
          <p>${esc(text)}</p>
          <small>${lawyer ? 'Quiroga, tu abogado, ' : ''}${whenSaid(state, v)}${issue ? `. Espera hasta ${IC.Crew.when(state, issue.untilV)}` : ''}</small>
        </div>
      </div>`;
  }

  function answers(state, issue) {
    return `<div class="cw-answers">${IC.Crew.options(state, issue)
      .map((o) => {
        const side = o.cost ? `<b>-${euros(o.cost)}</b>` : o.stat ? `<b class="${o.chance >= 0.6 ? 'good' : o.chance >= 0.4 ? 'mid' : 'low'}">${Math.round(o.chance * 100)}%</b>` : '';
        const sub = o.why || [o.stat ? `Depende de tu ${statName(o.stat)}` : '', o.hint].filter(Boolean).join('. ');
        return `<button data-action="crew-answer" data-id="${issue.id}" data-choice="${o.id}" ${o.why ? 'disabled' : ''}><span><strong>${esc(o.label)}</strong>${sub ? `<small>${esc(sub)}</small>` : ''}</span>${side}</button>`;
      })
      .join('')}</div>`;
  }

  function sales(state, h) {
    const cash = Math.floor(h.pendingCash || 0);
    const lot = h.stash && h.stash.grams > 0 ? h.stash : null;
    const quality = (id) => IC.Catalog.WEED_QUALITIES[id] || IC.Catalog.WEED_QUALITIES.neutra;
    const lotName = (l) => `${(IC.Catalog.WEED_STRAINS[l.strainId] || { name: 'Hierba' }).name}, ${quality(l.qualityId).short.toLowerCase()}`;
    const inJail = h.life.off && h.life.off.why === 'jail';
    let html = `
      <div class="cw-money"><span><strong>${euros(cash)}</strong><small>te guarda</small></span><button class="btn btn-green" data-action="collect-worker-cash" data-id="${h.id}" ${cash < 1 || inJail ? 'disabled' : ''}>Cobrar</button></div>`;
    if (lot) {
      const total = Math.max(lot.grams, lot.initialGrams || lot.grams);
      html += `
        <div class="cw-lot" style="--q:${quality(lot.qualityId).color};--p:${Math.round((lot.grams / total) * 100)}%">
          <span><strong>${esc(lotName(lot))}</strong><small>Le quedan ${IC.State.formatWeight(lot.grams)} de ${IC.State.formatWeight(total)}</small></span>
          ${inJail ? '' : `<button class="btn btn-secondary" data-action="reclaim-worker-stash" data-id="${h.id}">Recoger</button>`}
          <i></i>
        </div>`;
    }
    if (!h.life.off) {
      const slots = IC.State.getSlots(state)
        .map((l, idx) => ({ l, idx }))
        .filter((x) => x.l && x.l.grams > 0 && x.l.kind !== 'contraband' && (!lot || (x.l.strainId === lot.strainId && x.l.qualityId === lot.qualityId)));
      const keep = give[h.id] || {};
      const max = slots.reduce((n, x) => Math.max(n, x.l.grams), 0);
      html += slots.length
        ? `
        <div class="cw-give">
          <select id="worker-slot-${h.id}" data-action="crew-give" data-id="${h.id}" data-key="slot" aria-label="Qué le das">${slots
            .map((x) => `<option value="${x.idx}" ${String(x.idx) === keep.slot ? 'selected' : ''}>${esc(lotName(x.l))} (${IC.State.formatWeight(x.l.grams)})</option>`)
            .join('')}</select>
          <select id="worker-amt-${h.id}" data-action="crew-give" data-id="${h.id}" data-key="amt" aria-label="Cuánto">
            <option value="">Todo</option>
            ${[25, 50, 100, 250, 500, 1000].filter((n) => n < max).map((n) => `<option value="${n}" ${String(n) === keep.amt ? 'selected' : ''}>${IC.State.formatWeight(n)}</option>`).join('')}
          </select>
          <button class="btn btn-amber" data-action="give-worker-drug" data-id="${h.id}">${lot ? 'Darle más' : 'Dárselo'}</button>
        </div>`
        : `<p class="cw-none">${lot ? 'No llevas más de lo mismo en la mochila.' : 'No llevas hierba en la mochila para darle.'}</p>`;
    }
    return `<section><h4>Lo que vende</h4>${html}<p>${salesLine(h, h.life.cut)}</p></section>`;
  }

  function work(state, h, ts) {
    const r = h.activeRoute;
    let html;
    if (h.life.off) html = '<p class="cw-none">Ahora no puede trabajar.</p>';
    else {
      html = `
        <label class="cw-post"><span>Su puesto</span>
          <select data-action="assign-building" data-id="${h.id}" ${r ? 'disabled' : ''}>
            <option value="" ${h.assignedBuilding || h.guard ? '' : 'selected'}>Sin puesto fijo</option>
            ${Object.values(IC.Catalog.BUILDINGS)
              .filter((b) => state.buildings[b.id] > 0)
              .map((b) => `<option value="${b.id}" ${h.assignedBuilding === b.id ? 'selected' : ''}>${esc(b.name.split(' (')[0])}</option>`)
              .join('')}
            ${IC.WarUI.posts(state, h)}
          </select>
        </label>
        ${
          h.guard
            ? `<p>Vigila ${esc(IC.War.zoneName(h.guard))}. Mientras tanto no vende ni reparte.</p>`
            : r
            ? `<div class="cw-route"><span>${h.isLieutenant ? 'Reparte sin parar' : 'Repartiendo'}<b>+${euros(r.reward)}</b></span><div class="progress-bar"><div class="progress-fill" data-progress-start="${r.startedAt}" data-progress-end="${r.endsAt}" style="width:${Math.min(100, Math.max(0, Math.round(((ts - r.startedAt) / Math.max(1, r.endsAt - r.startedAt)) * 100)))}%"></div></div></div>`
            : `<button class="btn btn-secondary" data-action="send-route" data-id="${h.id}">Mandar a repartir</button>`
        }`;
    }
    const left = Math.max(0, 10 - (h.completedJobs || 0));
    return `<section><h4>Su trabajo</h4>${html}<p>${esc(IC.Catalog.HENCHMAN_ROLES[h.role].bonusDesc)}</p>${h.isLieutenant ? '<p>Es tu lugarteniente: vende más, y si reparte lo hace sin que se lo digas.</p>' : `<p>Le ${left === 1 ? 'falta 1 trabajo' : `faltan ${left} trabajos`} para ser lugarteniente.</p>`}</section>`;
  }

  function known(state, h) {
    const L = h.life;
    const mood = IC.Crew.moodOf(h);
    const step = IC.CrewData.MOODS.length - IC.CrewData.MOODS.indexOf(mood);
    const foe = L.vs && IC.Crew.byId(state, L.vs);
    const facts = [
      L.known ? IC.CrewData.STORIES[L.story].fact : 'Apenas sabes nada de su vida. Pregúntale qué tal va',
      IC.Catalog.HENCHMAN_TRAITS[h.trait].desc,
      L.owes ? `Te debe ${euros(L.owes)}, que devuelve ${vNow(state) >= L.dueV ? 'hoy' : `el día ${IC.State.getVirtualDay(L.dueV)}`}` : '',
      foe ? `No se habla con ${first(foe.name)}` : '',
    ].filter(Boolean);
    return `
      <section>
        <h4>Cómo está contigo</h4>
        <div class="cw-mood" data-tone="${mood.tone}"><strong>${esc(IC.Crew.fill(state, h, {}, mood.label))}</strong><span>${[1, 2, 3, 4, 5].map((n) => `<i class="${n <= step ? 'on' : ''}"></i>`).join('')}</span></div>
        ${L.signs.length ? `<ul class="cw-signs">${L.signs.map((s) => `<li>${esc(s.text)}<small>${whenSaid(state, s.v)}</small></li>`).join('')}</ul>` : ''}
        <ul class="cw-facts">${facts.map((f) => `<li>${esc(f.replace(/\.$/, ''))}</li>`).join('')}</ul>
      </section>`;
  }

  function actions(state, h, issue) {
    const off = h.life.off;
    const C = IC.Crew;
    const name = first(h.name);
    const b = (action, label, sub, on, extra) => `<button data-action="${action}" data-id="${h.id}" ${extra || ''} ${on ? '' : 'disabled'}><strong>${label}</strong><small>${sub}</small></button>`;
    const busy = !!issue;
    const list = [
      b('crew-talk', '¿Qué tal vas?', C.canTalk(state, h) ? 'Para saber de su vida' : off && off.why === 'jail' ? 'No tiene el móvil' : 'Ya habéis hablado', C.canTalk(state, h)),
      b('pay-bonus', `Darle ${C.BONUS.cost} €`, !C.canBonus(state, h) ? 'Ya tuvo su extra' : state.cash < C.BONUS.cost ? 'No te llega' : 'Un extra por su trabajo', C.canBonus(state, h) && state.cash >= C.BONUS.cost),
      b('crew-dayoff', 'Darle el día libre', off ? 'Ahora no está' : h.activeRoute ? 'Está repartiendo' : busy ? 'Contéstale primero' : !C.canRest(state, h) ? 'Ya ha descansado' : 'Vuelve mañana por la noche', !off && !h.activeRoute && !busy && C.canRest(state, h)),
      b('crew-panel', 'Hablar en serio', off ? 'Ahora no está' : busy ? 'Contéstale primero' : C.canFace(state, h) ? 'Si te da mala espina' : 'Ya se lo has preguntado', !off && !busy && C.canFace(state, h), `data-choice="serio" aria-expanded="${panel === 'serio'}"`),
      b('crew-panel', `Echar a ${name}`, off && off.why === 'jail' ? 'Está en el calabozo' : 'Te devuelve lo tuyo', !(off && off.why === 'jail'), `data-choice="echar" aria-expanded="${panel === 'echar'}"`),
    ];
    let more = '';
    if (panel === 'serio' && !off && !busy && C.canFace(state, h)) {
      more = `<div class="cw-answers">${C.tones(state, h)
        .map((t) => `<button data-action="crew-face" data-id="${h.id}" data-choice="${t.id}"><span><strong>${t.label}</strong><small>Depende de tu ${statName(t.stat)}. ${t.hint}</small></span><b class="${t.chance >= 0.6 ? 'good' : t.chance >= 0.4 ? 'mid' : 'low'}">${Math.round(t.chance * 100)}%</b></button>`)
        .join('')}</div>`;
    } else if (panel === 'echar') {
      more = `<div class="cw-sure"><p>¿Seguro que quieres echar a ${esc(name)}? Te devuelve el dinero y la hierba, pero no vuelve.${h.loyalty < 35 ? ' Y se puede ir de la lengua.' : ''}</p><button class="btn btn-danger" data-action="dismiss-henchman" data-id="${h.id}">Echar</button><button class="btn btn-secondary" data-action="crew-panel" data-id="${h.id}" data-choice="">Se queda</button></div>`;
    }
    return `<div class="cw-acts">${list.join('')}</div>${more}`;
  }

  function file(state, h, ts) {
    const now = IC.Crew.nowOf(state, h);
    const issue = IC.Crew.issueOf(state, h);
    return `
      <article class="cw-file" id="crew-file">
        <header class="op-art" data-art="${placeOf(h, state)}">
          ${face(h.face, h.name, 132)}
          <div><h3>${esc(h.name)}</h3><p>${esc(kindOf(h))}</p><p class="cw-now" data-tone="${now.tone}">${esc(now.text)}</p></div>
        </header>
        <div class="cw-body">
          ${bubble(state, h, issue)}
          ${issue ? answers(state, issue) : ''}
          <div class="cw-cols">${sales(state, h)}${work(state, h, ts)}${known(state, h)}</div>
          ${actions(state, h, issue)}
        </div>
      </article>`;
  }

  // =========================================================================
  // LA PESTAÑA
  // =========================================================================
  function tab(state, ts) {
    IC.Crew.ensure(state);
    const list = state.henchmen;
    const max = state.buildings.garito;
    const asks = state.crew.issues.length;
    if (!list.some((h) => h.id === selected)) {
      const urgent = list.find((h) => IC.Crew.issueOf(state, h));
      selected = (urgent || list[0] || {}).id || '';
      panel = '';
    }
    const total = list.reduce((n, h) => n + (h.life.off && h.life.off.why === 'jail' ? 0 : Math.floor(h.pendingCash || 0)), 0);
    const head = `
      <header class="jb-head">
        <div>
          <h2>Tu banda</h2>
          <p>${
            !list.length
              ? 'Todavía no tienes a nadie. Contrata a alguien aquí abajo, dale hierba y la venderá por su cuenta.'
              : `${list.length} de ${max} ${max === 1 ? 'sitio ocupado' : 'sitios ocupados'}. ${asks ? (asks === 1 ? 'Hay un asunto que espera tu respuesta.' : `Hay ${asks} asuntos que esperan tu respuesta.`) : 'Te escriben al móvil cuando pasa algo.'}`
          }</p>
        </div>
        ${total ? `<button class="btn btn-green" data-action="collect-all-worker-cash">Cobrar todo (${euros(total)})</button>` : ''}
      </header>`;
    if (!list.length) return head;
    const free = max - list.length;
    // La ficha va detrás de su fila: en pantallas estrechas se abre justo debajo
    return `${head}
      <div class="cw-board" style="--rows:${list.length + 1}">
        ${list.map((h) => row(state, h) + (h.id === selected ? file(state, h, ts) : '')).join('')}
        <p class="cw-room">${free > 0 ? (free === 1 ? 'Te cabe una persona más.' : `Te caben ${free} personas más.`) : 'No te cabe nadie más. Mejora El Garito para hacer sitio.'}</p>
      </div>`;
  }

  function hire(state) {
    const full = state.henchmen.length >= state.buildings.garito;
    return `
      <header class="jb-head sub" id="crew-hire">
        <div><h2>Gente que busca trabajo</h2><p>Se les paga una vez. Luego se quedan el 5 % de lo que venden.</p></div>
        <button class="btn btn-secondary" data-action="refresh-candidates" ${state.cash < 100 ? 'disabled' : ''}>Ver a otros (100 €)</button>
      </header>
      <div class="cw-hire">${state.recruitPool
        .map((c) => {
          const why = full ? 'No te cabe nadie más' : state.cash < c.cost ? `Te faltan ${euros(c.cost - state.cash)}` : '';
          return `
          <article>
            ${face(IC.Crew.faceOf(c.name), c.name, 96)}
            <div><h3>${esc(c.name)}</h3><p>${esc(kindOf(c))}</p></div>
            <ul class="cw-facts"><li>${esc(IC.Catalog.HENCHMAN_ROLES[c.role].bonusDesc.replace(/\.$/, ''))}</li><li>${esc(IC.Catalog.HENCHMAN_TRAITS[c.trait].desc.replace(/\.$/, ''))}</li><li>${salesLine(Object.assign({ loyalty: 75 }, c)).replace(/\.$/, '')}</li></ul>
            <button class="btn btn-amber" data-action="recruit-henchman" data-id="${c.id}" ${why ? 'disabled' : ''}>${why || `Contratar por ${euros(c.cost)}`}</button>
          </article>`;
        })
        .join('')}</div>`;
  }

  function select(id) {
    selected = id;
    panel = '';
  }

  IC.CrewUI = {
    tab,
    hire,
    select,
    selected: () => selected,
    togglePanel: (id, name) => {
      if (id !== selected) select(id);
      panel = panel === name ? '' : name;
    },
    keep: (id, key, value) => {
      give[id] = Object.assign({}, give[id], { [key]: value });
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
