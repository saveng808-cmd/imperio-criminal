// Imperio Criminal — ui/skills.js
// La ficha con tus habilidades, los sitios donde entrenar dentro de cada escena y el panel de "estás entrenando".
// Entrenar se juega en su propia ventana (ui/train.js): este panel queda para la charla, que va sola, y para lo que dejes a medias.
// Las reglas están en core/skills.js y los estilos en skills.css.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const esc = (s) => IC.View.util.esc(s);

  const PATHS = {
    armas: '<circle cx="12" cy="12" r="7.500"/><circle cx="12" cy="12" r="1.200"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>',
    fuerza: '<path d="M3 9.500v5M6 7v10M18 7v10M21 9.500v5M6 12h12"/>',
    labia: '<path d="M4 5h16v10.500H11L6.500 19.500v-4H4z"/><path d="M8 9h8M8 12h5"/>',
    conduccion: '<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="2.300"/><path d="M3.700 10.500 9.800 11.500M20.300 10.500l-6.100 1M12 14.300v6"/>',
    astucia: '<path d="M8 20h9.500v-2.500l-1.300-2c2-5.500-.7-10-5.700-11.500l-.5 2L5 10.500l1.500 2.700 4-1.200c-.3 1.700-2.500 3-2.500 5.500z"/><path d="M10.500 8.300h.01"/>',
  };
  const icon = (stat) => `<svg class="sk-ico" viewBox="0 0 24 24" aria-hidden="true">${PATHS[stat]}</svg>`;

  const statName = (id) => IC.Catalog.STATS_META[id].name.split(' /')[0];
  const placeName = (id) => IC.Catalog.STREET_LOCATIONS[id].name.split(' /')[0];
  const plural = (n, one, many) => (n === 1 ? `1 ${one}` : `${n} ${many}`);
  const goTo = (state, id) => (id === 'piso' ? (state.era > 0 ? 'Ir a tu local' : 'Ir a tu piso') : `Ir a ${placeName(id)}`).replace('Ir a El ', 'Ir al ');
  const left = (state, act) => IC.View.util.formatVirtualDuration(act.endV - Math.floor(state.worldMinutes));
  const opensAt = (def) => `desde las ${def.open[0]}:00`;

  // --- LA FICHA ---
  function actButton(state, a) {
    const act = state.skills.act;
    const cls = `sk-act ${a.main ? 'main' : ''}`;
    if (act && act.id === a.id) {
      return `<button class="${cls} doing" data-action="train-play"><strong>${a.mins ? 'Meterte en la charla' : 'Seguir'}</strong><small>${a.mins ? `Quedan <span data-vcountdown="${act.endV}">${left(state, act)}</span>` : `Llevas ${act.reps} de ${a.reps}`}</small></button>`;
    }
    const cost = `${a.mins ? `${a.mins} min o menos, ` : ''}${a.energy} de energía`;
    if (!a.isOpen) return `<button class="${cls}" disabled><strong>${esc(a.name)}</strong><small>${esc(placeName(a.place))}, ${opensAt(a)}</small></button>`;
    if (state.street.location !== a.place || state.street.travelingTo) {
      return `<button class="${cls}" data-action="travel-loc" data-id="${a.place}" ${state.street.travelingTo ? 'disabled' : ''}><strong>${esc(goTo(state, a.place))}</strong><small>${esc(a.name)}: ${cost}</small></button>`;
    }
    return `<button class="${cls} here" data-action="train-start" data-id="${a.id}" ${act || state.energy < a.energy ? 'disabled' : ''}><strong>${esc(a.name)}</strong><small>${state.energy < a.energy ? `Te falta energía (${a.energy})` : cost}</small></button>`;
  }

  function progressText(d) {
    if (d.max) return 'Al máximo. Pásate de vez en cuando para no perder la costumbre.';
    if (d.rusting) return `Se te está oxidando. ${plural(d.days, 'día', 'días')} para el nivel ${d.lvl + 1}`;
    return `${d.days === 1 ? 'Un día más' : `Unos ${d.days} días`} de constancia para el nivel ${d.lvl + 1}`;
  }

  function streakText(d) {
    if (d.lastChance) return `<b class="warn">Hoy toca o pierdes la racha de ${plural(d.streak, 'día', 'días')}</b>`;
    if (d.streak > 1) return `<b>${d.streak} días de racha</b>, aprendes un ${d.bonus}% más`;
    if (d.streak === 1) return 'Vuelve mañana y empieza la racha';
    return 'Sin racha';
  }

  // El cajón de la pistola: guardada no hace nada; encima impone, pero que no te paren
  const PISTOL = `<svg class="sk-pistol" viewBox="0 0 120 70" aria-hidden="true"><path d="M10 14h92l6 5v13H64l-4 6H46l-9 27c-1 3-3 4-6 4H17c-4 0-5-3-4-6l9-27c-8-1-13-5-14-11z" fill="#3b3f45" stroke="#14100d" stroke-width="4" stroke-linejoin="round"/>
    <path d="M12 16h90l4 4H12z" fill="#7b828b"/><path d="M27 38l15 1-8 25H19z" fill="#7a4a28" stroke="#14100d" stroke-width="3" stroke-linejoin="round"/><path d="M47 38c0 11 14 11 15 0" fill="none" stroke="#14100d" stroke-width="4"/><path d="M72 21v8M79 21v8M86 21v8" stroke="#14100d" stroke-width="3"/></svg>`;
  function drawer(state) {
    const G = IC.Gun;
    if (!G.have(state)) {
      if (!IC.Quests.perk(state, 'pulso')) return '';
      return `<div class="sk-gun none"><p>Salud te vende su pistola vieja, si la quieres.</p><button class="btn btn-secondary btn-sm" data-action="gun-buy" ${state.cash < G.COST ? 'disabled' : ''}>${G.COST} €</button></div>`;
    }
    const on = G.on(state);
    return `
      <div class="sk-gun ${on ? 'on' : ''}">${PISTOL}
        <p>${on ? `<b>Encima.</b> +${Math.round(G.helpAt(state.stats.armas) * 100)} % en los barrios y cobrando. Si te pillan: multa doble, calabozo y sin ella.` : '<b>En el cajón.</b> Ni ayuda ni te mete en líos.'}</p>
        <button class="btn ${on ? 'btn-secondary' : 'btn-amber'} btn-sm" data-action="gun-carry" data-on="${on ? 0 : 1}">${on ? 'Guardarla' : 'Llevarla'}</button>
      </div>`;
  }

  function statCard(state, stat) {
    const d = IC.Skills.view(state, stat);
    const extra = IC.State.getEffectiveStats(state)[stat] - d.lvl;
    return `
      <article class="sk-item">
        <header title="${esc(IC.Catalog.STATS_META[stat].desc)}">${icon(stat)}<div><h5>${esc(statName(stat))}</h5><span>${esc(d.title)}</span></div><strong class="sk-lvl" aria-label="Nivel ${d.lvl}">${d.lvl}${extra > 0 ? `<small title="Lo que suma tu banda">+${extra}</small>` : ''}</strong></header>
        <div class="sk-bar" role="progressbar" aria-valuenow="${d.pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${d.pct}%"></i></div>
        <p class="sk-next">${progressText(d)}</p>
        <div class="sk-week"><span aria-hidden="true">${d.week.map((on, i) => `<i class="${on ? 'on' : ''} ${i === 6 ? 'today' : ''}"></i>`).join('')}</span><p>${streakText(d)}</p></div>
        <div class="sk-acts">${d.acts.map((a) => actButton(state, a)).join('')}</div>
        <div class="sk-more"><p class="sk-done">${d.doneToday && !d.max ? 'Hoy ya has cumplido. Seguir hoy suma poco.' : ''}</p>${stat === 'armas' ? drawer(state) : ''}</div>
        <dl>${d.perks.map((p) => `<div><dt>${esc(p.label)}</dt><dd>${esc(p.now)}${p.next && p.next !== p.now ? `<em>${esc(p.next)}</em>` : ''}</dd></div>`).join('')}</dl>
      </article>`;
  }

  function card(state) {
    IC.Skills.ensure(state);
    return `
      <section class="card sk">
        <div class="sk-me">
          <button class="fc-me" data-action="open-face" title="Cambiar tu cara">${IC.FaceUI.mine(state, 76)}<span>Cambiar</span></button>
          <div><h4>Tus habilidades</h4><p>Nadie te las vende: se ganan yendo un poco cada día. Puedes saltarte un día sin perder la racha.</p></div>
          <strong>${esc(IC.State.getPlayerRank(state.respect, state.era))}</strong>
        </div>
        <div class="sk-grid ${IC.Skills.known(state).length > 4 ? 'six' : ''}">${IC.Skills.known(state).map((id) => statCard(state, id)).join('')}${IC.GardenUI.card(state)}</div>
      </section>`;
  }

  // Lo mismo en una fila: al tocarla se abre la ficha entera
  function mini(state) {
    IC.Skills.ensure(state);
    const all = IC.Skills.known(state).map((id) => Object.assign({ id, name: statName(id), ico: icon(id) }, IC.Skills.view(state, id)));
    const today = all.filter((d) => d.doneToday).map((d) => d.name);
    const garden = IC.Garden.view(state);
    const tile = (ico, name, d) => `<span><b>${ico}${d.lvl}</b><small>${esc(name)}</small><i class="sk-bar"><i style="width:${d.pct}%"></i></i></span>`;
    return `
      <button class="card sk-mini" data-action="open-skills">
        <span class="hm-head"><strong>Tus habilidades</strong><em>${today.length ? `Hoy: ${esc(today.join(' y '))}` : 'Hoy no has entrenado'}</em></span>
        <span class="sk-mini-row ${all.length > 4 ? 'six' : ''}">${all.map((d) => tile(d.ico, d.name, d)).join('')}${tile(IC.GardenUI.LEAF, 'Jardinería', garden)}</span>
      </button>`;
  }

  // --- EN LA ESCENA ---
  const SPOTS = {
    pesas: [36, 88], flexiones: [47, 90], libreta: [61, 63], canas: [22, 38], vecinos: [32, 68], ajedrez: [15, 84], volante: [28, 60], motor: [38, 82], latas: [70, 72], pulso: [76, 88],
  };

  function spots(state, locId) {
    if ((state.tutorialStep || 0) < 3 || IC.Skills.ensure(state).act) return '';
    return IC.Skills.known(state).flatMap((stat) => IC.Skills.view(state, stat).acts)
      .filter((a) => a.place === locId)
      .map((a) => {
        const [x, y] = SPOTS[a.id];
        const sub = !a.isOpen ? opensAt(a) : state.energy < a.energy ? `necesitas ${a.energy} de energía` : a.mins ? `${a.mins} min o menos` : `${a.energy} de energía`;
        return `
          <button class="bldg-hotspot sk-spot" style="left:${x}%;top:${y}%" data-action="train-start" data-id="${a.id}" ${a.isOpen && state.energy >= a.energy ? '' : 'disabled'} title="Mejora tu ${esc(statName(a.stat).toLowerCase())}. Gasta ${a.energy} de energía">
            <div class="bldg-pin-card"><span class="bldg-lvl-shield">${icon(a.stat)}</span><span class="bldg-pin-name">${esc(a.name)} <small>${sub}</small></span></div>
          </button>`;
      })
      .join('');
  }

  function panel(state) {
    const act = IC.Skills.ensure(state).act;
    if (!act) return '';
    const def = IC.Skills.ACTS[act.id];
    const done = IC.Skills.doneOf(state);
    const lines = act.mate ? [def.mateLine.replace('{n}', IC.State.firstName(act.mateName))].concat(def.lines) : def.lines;
    const line = lines[Math.min(lines.length - 1, Math.floor(done * lines.length))];
    return `
      <div class="tr-panel">
        ${act.mate ? IC.Portraits.renderPortrait(act.mate, { size: 58, mood: 'happy', name: act.mateName }) : `<span class="tr-ico">${icon(def.stat)}</span>`}
        <div class="tr-main">
          <strong>${esc(def.doing)}</strong>
          <p>${esc(line)}</p>
          <div class="sk-bar"><i ${def.mins ? `data-vprogress-start="${act.startV}" data-vprogress-end="${act.endV}"` : ''} style="width:${Math.round(done * 100)}%"></i></div>
        </div>
        <div class="tr-side">
          ${def.mins ? `<time data-vcountdown="${act.endV}">${left(state, act)}</time>` : `<time>${act.reps} de ${def.reps}</time>`}
          <button class="btn btn-amber btn-sm" data-action="train-play">${def.mins ? 'Adelantar' : 'Seguir'}</button>
          <button class="btn btn-secondary btn-sm" data-action="train-stop">Dejarlo</button>
        </div>
      </div>`;
  }

  // --- VENTANA (al tocar tu retrato) ---
  const modal = () => document.getElementById('modal-skills');
  const isOpen = () => !modal().classList.contains('hidden');
  const renderModal = (state) => IC.Paint.into(document.getElementById('skills-body'), card(state));
  function open(state) {
    renderModal(state);
    modal().classList.remove('hidden');
  }
  const close = () => modal().classList.add('hidden');
  const refresh = (state) => isOpen() && renderModal(state);

  // --- AVISOS ---
  function announce(summary) {
    // Si estabas metido en la charla, el resumen sale en su ventana
    if (summary.trainingDone && IC.TrainUI.complete(summary.trainingDone, summary.skillUps)) return;
    if (summary.trainingDone) {
      if (IC.FX) IC.FX.playSfx('upgrade');
      IC.View.showToast(summary.trainingDone.message, 'success');
    }
    (summary.skillUps || []).forEach((u) => {
      if (IC.FX) IC.FX.playSfx('stamp');
      IC.View.showToast(`¡${statName(u.stat)} nivel ${u.level}! ${IC.Skills.title(u.stat, u.level)}.`, 'success');
    });
  }

  IC.SkillsUI = { icon, card, mini, spots, panel, open, close, refresh, announce };
})(window);
