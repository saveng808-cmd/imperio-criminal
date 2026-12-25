// Imperio Criminal — ui/road.js
// El camino de la Era I: la tarjeta con las metas y cómo está quien manda en el barrio (El Tuerto o El Barbero), la
// línea de arriba, sus respuestas en el móvil y la pantalla que cierra la Era I. Las reglas están en core/road.js y los estilos en road.css.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const D = IC.RoadData;

  const esc = (s) => IC.View.util.esc(s);
  const money = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '.'); // El navegador no pone punto a 1.800
  const pct = (n) => `${Math.round(n * 100)}%`;
  const statName = (id) => IC.Catalog.STATS_META[id].name.split(' /')[0];
  const portrait = (id, name, size, mood) => IC.Portraits.renderPortrait(id, { size, mood: mood || 'neutral', name });

  const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const ICONS = {
    pase: svg('<path d="M4 13.500 8 10h4.500l2 1.800H11"/><path d="m4 19 3-1.500h7.500L20.500 12c-1-1.300-2.200-1.200-3.200-.4L14.500 14"/><circle cx="15.500" cy="6" r="2.800"/>'),
    fijo: svg('<circle cx="12" cy="8.500" r="3.200"/><path d="M6 20c0-3.600 2.400-5.600 6-5.600s6 2 6 5.600"/><path d="M4 9a8 8 0 0 1 2.300-4.500M20 9a8 8 0 0 0-2.300-4.500M4 5v4h3.500M20 5v4h-3.500"/>'),
    sonia: svg('<circle cx="12" cy="5" r="2"/><path d="M12 7v13M8 10.500h8M5 14c0 3.800 3 6 7 6s7-2.200 7-6l-2 1.500M5 14l2 1.500"/>'),
    colchon: svg('<path d="M3 18v-6.500h18V18M3 15.500h18M5 11.500V8.500A1.500 1.500 0 0 1 6.500 7h11A1.500 1.500 0 0 1 19 8.500v3M8 11.500V9.800h3.500v1.700"/>'),
    plantar: svg('<path d="M12 20v-8M12 12c0-4-2.600-6-7-6 0 4.200 2.500 6 7 6zM12 14.500c0-3 2.200-4.800 6.500-4.800 0 3.500-2.300 4.800-6.500 4.800zM7.500 20h9"/>'),
    rafa: svg('<path d="M4 5.500 8 8h8l4-2.500V13c0 4-3.500 7-8 7s-8-3-8-7z"/><path d="M8.500 12.500h.01M15.500 12.500h.01M10.500 16h3L12 17.500z"/>'),
    cosecha: svg('<circle cx="6.500" cy="6.500" r="2.500"/><circle cx="6.500" cy="17.500" r="2.500"/><path d="M8.700 7.800 20 16M8.700 16.200 20 8"/>'),
    cosechas: svg('<path d="M4.500 13h15l-1.300 7H5.800z"/><path d="M8 13c-2.500-2-3-5-1.500-8 2 1.500 2.800 4.500 1.500 8zM12.500 13c-1.800-3-1.500-6.500 0-9.500 1.800 3 1.800 6.500 0 9.500zM16.500 13c-.8-3 .3-5.800 2.500-7.500.8 3 0 5.800-2.500 7.500z"/>'),
    cartel: svg('<path d="M4 18.500h16M4.500 16 3.500 7l5 4L12 5l3.500 6 5-4-1 9z"/>'),
  };
  const CHECK = svg('<path d="M5 12.500 10 17.500 19.500 7"/>');
  const CROSS = svg('<path d="M7 7l10 10M17 7 7 17"/>');
  const GIFT = svg('<path d="M4.500 11.500h15V20h-15zM3.500 7.500h17v4h-17zM12 7.500V20M12 7.500C10 3 6 4 7.500 7.500M12 7.500C14 3 18 4 16.500 7.500"/>');

  let picked = ''; // La meta que has tocado para ver qué pide

  const units = (g, n) => (g.id === 'colchon' || g.last ? `${money(n)} €` : String(n));
  const progress = (g) => `${units(g, g.now)} de ${units(g, g.need)}`;

  // =========================================================================
  // LA TARJETA
  // =========================================================================
  function shown(state) {
    const list = IC.Road.goals(state);
    return list.find((g) => g.id === picked) || list.find((g) => g.ready) || IC.Road.current(state);
  }

  const bar = (share, tone) => `<i class="rd-bar ${tone || ''}"><b style="width:${pct(share)}"></b></i>`;

  function goalPanel(state, g) {
    if (g.last) {
      const f = IC.Road.foundInfo(state);
      const boss = IC.Road.ensure(state).boss;
      const barber = boss.who === 'barbero';
      const deal = barber
        ? boss.war
          ? `El Tuerto te consigue un local por ${money(f.rent)} €. O se lo quitas al Barbero y no pagas nada.`
          : `El Tuerto te consigue el local por ${money(f.rent)} €. El Barbero dice que él lo encuentra más barato.`
        : f.friend
        ? `El Tuerto te consigue el local por ${money(f.rent)} €.`
        : boss.war
        ? `El local cuesta ${money(f.rent)} €. O se lo quitas al Tuerto y no pagas nada.`
        : `El local cuesta ${money(f.rent)} €. Si El Tuerto está contento cuando llegues, te lo consigue más barato.`;
      return `
        <div class="rd-goal last">
          <div class="rd-say">
            <h4>${esc(g.title)}</h4>
            <p>${esc(deal)}${f.spared ? ` Doña Herminia te perdona ${money(f.spared)} €.` : ''}</p>
            <div class="rd-two">
              <div><span>Dinero, contando lo escondido</span><strong>${money(f.have)} de ${money(f.need)} €</strong>${bar(Math.min(1, f.have / f.need))}</div>
              <div><span>Respeto</span><strong>${f.respect} de ${f.needRespect}</strong>${bar(Math.min(1, f.respect / f.needRespect))}</div>
              <div><span>Cosechas decentes</span><strong>${f.crops} de ${f.needCrops}</strong>${bar(f.crops / f.needCrops)}</div>
              <div><span>Equipo de casa</span><strong>${f.gear.filter((x) => x.have).length} de ${f.gear.length}</strong><ul class="rd-gear">${f.gear.map((x) => `<li class="${x.have ? 'have' : ''}">${x.have ? CHECK : CROSS}${esc(x.name)}</li>`).join('')}</ul></div>
            </div>
            <p class="rd-why">${f.home.g ? `Tus plantas ya te han dado ${money(f.home.g)} g, unos ${money(f.home.worth)} € en la calle. ` : ''}En el local caben seis.</p>
          </div>
          <button class="btn btn-amber" data-action="found-cartel" ${f.ready && !IC.Coop.isGuest() ? '' : 'disabled'}>${f.ready && IC.Coop.isGuest() ? 'Lo funda el anfitrión' : 'Fundar tu cártel'}</button>
        </div>`;
    }
    const face = g.who ? `<figure>${portrait(g.who, g.name, 92, g.done ? 'happy' : 'neutral')}</figure>` : '';
    if (g.ready) {
      return `
        <div class="rd-goal ready">
          ${face}
          <div class="rd-say">
            <h4>${esc(g.title)}</h4>
            <p class="rd-quote">${esc(g.say)}</p>
            <p class="rd-prize">${GIFT}<span>${esc(g.prize)}</span></p>
          </div>
          <button class="btn btn-amber" data-action="goal-claim" data-id="${g.id}">Recoger</button>
        </div>`;
    }
    if (g.paid) {
      return `
        <div class="rd-goal">
          ${face}
          <div class="rd-say"><h4>${esc(g.title)}</h4><p>Conseguida. ${esc(g.opens)}.</p></div>
        </div>`;
    }
    return `
      <div class="rd-goal">
        ${face}
        <div class="rd-say">
          <h4>${esc(g.title)}</h4>
          <p>${esc(g.how)}</p>
          <div class="rd-count">${bar(g.share)}<strong>${progress(g)}</strong></div>
          <p class="rd-prize">${GIFT}<span>${esc(g.prize)}. ${esc(g.opens)}</span></p>
        </div>
      </div>`;
  }

  const visit = (state, id, label) =>
    state.street.location === 'trastero'
      ? `<button class="btn btn-amber" data-action="open-dealer" data-id="${id}">${label}</button>`
      : '<button class="btn btn-amber" data-action="travel-loc" data-id="trastero">Ir a Proveedores</button>';

  // Cómo está quien manda y qué puedes hacer
  function bossPanel(state) {
    if ((state.tutorialStep || 0) < 3) return '';
    const b = IC.Road.ensure(state).boss;
    const m = IC.Road.moodOf(state);
    const f = IC.Road.fight(state);
    const boss = IC.Road.bossOf(state);
    const barber = boss.id === 'barbero';
    let head = m.label;
    let text = m.text;
    let action = '';
    if (!barber && b.peace && m.id !== 'mosca' && m.id !== 'jurada') text = `Os habéis dado la mano. Te consigue el local por ${money(IC.Road.FOUND.friend)} €.`;
    if (f) {
      head = f.mode === 'cita' ? `Te espera a las ${IC.State.formatVirtualHM(f.meetV)} en ${f.place}` : 'Ya no te vende nada';
      text = f.mode === 'cita' ? `Hasta las ${IC.State.formatVirtualHM(f.untilV)}. Se juega por momentos y depende de tus habilidades. Deja el dinero en casa.` : `${f.brief} Si ganas, te quedas ${barber ? 'con el barrio' : 'su esquina'} y el local.`;
      action = `
        <button class="btn btn-danger" data-action="start-showdown" ${f.why ? 'disabled' : ''}>${f.why ? esc(f.why) : f.mode === 'cita' ? (barber ? 'Ir a la barbería' : 'Ir al Callejón') : 'Ir a por él'}</button>`;
    } else if (b.issue && IC.Coop.isGuest()) text = 'Le ha escrito al anfitrión y espera respuesta.';
    else if (b.issue) {
      const who = boss.ASKS[b.issue.kind].from || boss.id;
      text = who === boss.id ? 'Te ha escrito y espera una respuesta.' : `${barber ? 'El Tuerto' : 'Alguien'} te ha escrito para hablarte de él.`;
      action = `<button class="btn btn-amber" data-action="rival-chat" data-id="${who}">Leer el mensaje</button>`;
    } else if (state.street.employers[boss.id].meet) {
      head = 'Quiere conocerte';
      text = 'Está en el almacén. El Tuerto te ha dejado un consejo en el móvil: léelo antes de ir.';
      action = visit(state, boss.id, 'Conocerle');
    }
    const facts = f
      ? `<ul class="rd-facts">${f.stats.map((s) => `<li>${IC.SkillsUI.icon(s.id)}${esc(statName(s.id))} ${s.lvl}</li>`).join('')}${f.helps.map((h) => `<li class="good">${esc(h.text)}: +${Math.round(h.n * 100)} %</li>`).join('')}</ul>`
      : '';
    return `
      <div class="rd-boss ${f || b.issue ? 'hot' : ''}" data-mood="${m.id}">
        <figure>${portrait(boss.id, boss.name, 74, f ? 'angry' : m.face)}</figure>
        <div>
          <h4>${boss.name} <span>${esc(head)}</span></h4>
          <i class="rd-mood" role="img" aria-label="Enfado: ${Math.round(b.mood)} de 100"><b style="left:${Math.round(b.mood)}%"></b></i>
          <p>${esc(text)}</p>
          ${facts}
        </div>
        ${action}
      </div>`;
  }

  function card(state) {
    if (state.era !== 0) return IC.ClimbUI.card(state); // Cada era tiene su camino
    const list = IC.Road.goals(state);
    const g = shown(state);
    const next = IC.Road.current(state);
    const done = list.filter((x) => x.done).length;
    const reached = list.findIndex((x) => x.id === next.id); // La línea llega hasta la que te toca
    return `
      <section class="card rd" id="road-card" aria-label="Tu camino">
        <header><h3>Tu camino</h3><span>${done} de ${list.length - 1} metas</span></header>
        <ol class="rd-path" style="--done:${reached / (list.length - 1)}">
          ${list
            .map((x) => {
              const cls = x.ready ? 'ready' : x.done ? 'done' : x.id === next.id ? 'now' : '';
              return `<li class="${cls} ${x.id === g.id ? 'sel' : ''}"><button data-action="road-goal" data-id="${x.id}" aria-label="${esc(x.title)}${x.ready ? ', premio por recoger' : x.done ? ', conseguida' : ''}" aria-pressed="${x.id === g.id}" title="${esc(x.title)}">${x.ready ? GIFT : x.done ? CHECK : ICONS[x.id]}</button></li>`;
            })
            .join('')}
        </ol>
        ${goalPanel(state, g)}
        ${bossPanel(state)}
      </section>`;
  }

  // Lo que quien manda y las metas dicen en la línea «Ahora» (ui/home.js)
  const HERE = { label: 'Ver', action: 'goto-road' };
  function urgent(state) {
    const b = IC.Road.ensure(state).boss;
    const f = IC.Road.fight(state);
    const boss = IC.Road.bossOf(state);
    if (f && f.mode === 'cita') {
      const left = f.meetV - Math.floor(state.worldMinutes);
      return Object.assign({ text: `${boss.name} te espera a las ${IC.State.formatVirtualHM(f.meetV)} en ${f.place}`, soon: left < 120, hot: left < 120 }, HERE);
    }
    const ask = b.issue && boss.ASKS[b.issue.kind];
    if (ask && !IC.Coop.isGuest()) return { text: `${ask.fromName || boss.name} espera tu respuesta`, label: 'Contestar', action: 'rival-chat', id: ask.from || boss.id };
    if (state.street.employers[boss.id].meet) {
      return state.street.location === 'trastero'
        ? { text: `${boss.name} quiere conocerte`, label: 'Hablar', action: 'open-dealer', id: boss.id }
        : { text: `${boss.name} quiere conocerte. Está en Proveedores`, label: 'Ir', action: 'travel-loc', id: 'trastero' };
    }
    if (IC.Road.foundInfo(state).ready) return Object.assign({ text: 'Ya puedes fundar tu cártel', gift: true }, HERE);
    const prize = IC.Road.waiting(state)[0];
    return prize ? { text: `Tienes un premio: ${prize.title}`, label: 'Recoger', action: 'goal-claim', id: prize.id, gift: true } : null;
  }
  function line(state) {
    const g = IC.Road.current(state);
    const i = IC.Road.foundInfo(state);
    // Con el cártel ya a la vista, lo que interesa es cuánto falta
    if (!g.last && i.have < i.need * 0.4) return Object.assign({ text: `${g.title}: ${progress(g)}` }, HERE);
    if (i.have >= i.need && i.respect >= i.needRespect && i.lacks.length) return Object.assign({ text: `Para tu cártel solo falta una cosa: ${i.lacks[0]}` }, HERE);
    return Object.assign({ text: `Tu cártel: ${money(i.have)} de ${money(i.need)} €${i.respect < i.needRespect ? ` y ${i.respect} de ${i.needRespect} de respeto` : ''}` }, HERE);
  }

  function select(id) {
    picked = id;
    IC.ClimbUI.select(id);
  }

  // Ha llegado algo nuevo: hazlo visible
  function reveal() {
    picked = '';
    const el = document.getElementById('road-card');
    if (!el) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' });
    // En el ordenador ya está a la vista: que se note cuál es
    if (!still) el.animate([{ boxShadow: '0 0 0 4px #f9b233' }, { boxShadow: '0 0 0 4px rgba(249, 178, 51, 0)' }], { duration: 900, easing: 'ease-out' });
  }

  // =========================================================================
  // EN EL MÓVIL: lo que puedes contestarle
  // =========================================================================
  function replies(state, msg) {
    const i = IC.Road.ensure(state).boss.issue;
    if (!i || i.id !== msg.issueId) return '';
    const tone = (c) => (c >= 0.6 ? 'good' : c >= 0.4 ? 'mid' : 'low');
    const list = IC.Road.options(state, i).map((o) => {
      const side = o.why ? '' : o.cost ? `<b>-${money(o.cost)} €</b>` : o.stat ? `<b class="${tone(o.chance)}">${pct(o.chance)}</b>` : '';
      const sub = o.why || [o.stat ? `Depende de tu ${statName(o.stat)}` : '', o.hint].filter(Boolean).join('. ');
      return `<button data-action="boss-answer" data-id="${i.id}" data-choice="${o.id}" ${o.why ? 'disabled' : ''}><span>${esc(o.label)}${sub ? `<small>${esc(sub)}</small>` : ''}</span>${side}</button>`;
    });
    const left = i.untilV - Math.floor(state.worldMinutes);
    return `<div class="ph-replies ph-crew">${list.join('')}${left < 240 ? `<p>Espera tu respuesta hasta las ${IC.State.formatVirtualHM(i.untilV)}</p>` : ''}</div>`;
  }

  // =========================================================================
  // EL CIERRE DE LA ERA I
  // =========================================================================
  let open = false;
  const root = () => document.getElementById('modal-chapter');

  function chapter(state) {
    const e = state.road.end;
    const c = D.CHAPTERS[e.how] || D.CHAPTERS.ahorro;
    const stat = (n, label) => `<div><strong>${n}</strong><span>${label}</span></div>`;
    root().innerHTML = `
      <div class="rd-end">
        <div class="rd-end-face">${portrait('tuerto', 'El Tuerto', 170, e.how === 'guerra' ? 'suspicious' : e.how === 'ahorro' ? 'neutral' : 'happy')}</div>
        <h2 id="chapter-title">${esc(c.title)}</h2>
        <p>${esc(c.text)}</p>
        <div class="rd-end-stats">${stat(e.day, e.day === 1 ? 'día' : 'días')}${stat(money(e.deals), e.deals === 1 ? 'pase' : 'pases')}${stat(e.contacts, 'contactos')}${stat(`${money(e.money)} €`, 'reunidos')}</div>
        <form id="chapter-form">
          <label for="chapter-name">¿Cómo se va a llamar tu cártel?</label>
          <div><input id="chapter-name" class="cartel-input" type="text" maxlength="28" value="${esc(state.cartelName)}" autocomplete="off" /><button class="btn btn-amber" type="submit">Abrir el local</button></div>
        </form>
        <p class="rd-end-next">Empieza la Era II: en tu local caben seis plantas. El equipo del piso ya está montado en el Armario 1; los demás sitios se equipan uno a uno. También tienes almacén y plaza para contratar a alguien.</p>
      </div>`;
    root().classList.remove('hidden');
    if (IC.FX) IC.FX.playSfx('upgrade');
    document.getElementById('chapter-name').select();
  }

  function refresh(state, onName) {
    const e = state.road && state.road.end;
    const due = !!e && !e.seen && state.era > 0 && !IC.JobsUI.isOpen() && !IC.PoliceUI.isOpen();
    if (due && !open) {
      open = true;
      IC.Phone.toggle(false);
      IC.View.closeDealerModal();
      chapter(state);
      document.getElementById('chapter-form').addEventListener('submit', (ev) => {
        ev.preventDefault();
        onName(document.getElementById('chapter-name').value);
      });
    } else if (open && !due) hide();
  }

  function hide() {
    open = false;
    root().classList.add('hidden');
    root().innerHTML = '';
  }

  IC.RoadUI = { card, urgent, line, select, reveal, replies, refresh, hide, isOpen: () => open, kit: { svg, bar, money, portrait, CHECK, GIFT } };
})(window);
