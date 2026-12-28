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

  // Lo que falta para el siguiente nivel y la racha, en dos frases cortas
  function progressText(d) {
    if (d.max) return 'Al máximo. Pásate de vez en cuando.';
    return `${d.rusting ? 'Se te oxida: ' : ''}${d.days === 1 ? 'un día más' : `unos ${d.days} días`} para el nivel ${d.lvl + 1}`.replace(/^u/, 'U');
  }

  function streakText(d) {
    if (d.lastChance) return `<b class="warn">Hoy toca, o pierdes la racha</b>`;
    if (d.streak > 1) return `<b>${d.streak} días de racha</b>: aprendes un ${d.bonus}% más`;
    if (d.doneToday && !d.max) return 'Hoy ya has cumplido';
    return d.streak === 1 ? 'Vuelve mañana y empieza la racha' : 'Ve un poco cada día y aprenderás más';
  }

  // Cada habilidad, dibujada
  const drawn = (inner) => `<svg class="sk-art" viewBox="0 0 100 100" aria-hidden="true"><g stroke="#14100d" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">${inner}</g></svg>`;
  const ART = {
    fuerza: drawn('<g transform="rotate(-24 50 50)"><path d="M14 44h72v12H14z" fill="#a9b0b5"/><path d="M36 46h28" stroke="#e6eaec" stroke-width="3"/><rect x="19" y="22" width="13" height="56" rx="5" fill="#4a5158"/><rect x="68" y="22" width="13" height="56" rx="5" fill="#4a5158"/><rect x="8" y="31" width="12" height="38" rx="5" fill="#b5452c"/><rect x="80" y="31" width="12" height="38" rx="5" fill="#b5452c"/><path d="M23 28v20M72 28v20" stroke="#8a949c" stroke-width="3"/><path d="M12 37v12M84 37v12" stroke="#ec8a68" stroke-width="3"/></g>'),
    labia: drawn('<path d="M42 12h38c8 0 13 5 13 12v17c0 7-5 12-13 12h-3l5 13-19-13H42c-8 0-12-5-12-12V24c0-7 4-12 12-12z" fill="#d9a441"/><path d="M41 19h36" stroke="#f7d98d" stroke-width="4"/><path d="M20 37h38c8 0 13 5 13 12v16c0 7-5 12-13 12H40L20 91l4-14h-4C12 77 7 72 7 65V49c0-7 5-12 13-12z" fill="#fdf3d8"/><path d="M20 51h37M20 63h24" stroke="#8a5a2c" stroke-width="5"/>'),
    conduccion: drawn('<circle cx="50" cy="50" r="40" fill="#2f2a28"/><circle cx="50" cy="50" r="28" fill="#e9d5a6"/><path d="M22 44c16-5 40-5 56 0l-1 10c-10 0-16 4-18 10l-3 14H44l-3-14c-2-6-8-10-18-10z" fill="#5b626a"/><circle cx="50" cy="52" r="9" fill="#c0392b"/><path d="M17 35c5-11 14-18 25-20" fill="none" stroke="#8d8178" stroke-width="4"/><path d="M47 49l3-1" stroke="#f3a08f" stroke-width="3"/>'),
    astucia: drawn('<path d="M27 90h50v-9l-7-7H34l-7 7z" fill="#6e4424"/><path d="M36 74c-1-13 14-18 14-31l-14 7-8 9-10-8c1-15 11-29 26-34l2-9 10 8c20 6 26 32 13 58z" fill="#a86b36"/><path d="M57 25c12 9 13 29 6 44" fill="none" stroke="#dca262" stroke-width="4"/><circle cx="42" cy="32" r="3" fill="#14100d" stroke="none"/><path d="M23 50l5-4" stroke-width="3"/><path d="M36 82h30" stroke="#a86b36" stroke-width="3"/>'),
    armas: drawn('<circle cx="50" cy="50" r="40" fill="#f3e3bf"/><circle cx="50" cy="50" r="28" fill="#b5452c"/><circle cx="50" cy="50" r="16" fill="#f3e3bf"/><circle cx="50" cy="50" r="6" fill="#b5452c"/><path d="M62 33l4 4M35 60l3 4M55 45l3-2" stroke-width="7"/>'),
    jardineria: drawn('<path d="M50 64V40" stroke="#14100d" stroke-width="9"/><path d="M50 64V40" stroke="#4f8a3a"/><path d="M50 48C40 34 41 18 50 6c9 12 10 28 0 42z" fill="#6fae4a"/><path d="M48 50C31 49 19 40 13 25c16 0 29 9 35 25zM52 50c17-1 29-10 35-25-16 0-29 9-35 25z" fill="#5b9a3f"/><path d="M50 16v24" stroke="#a9d77f" stroke-width="3"/><path d="M27 66h46l-6 27H33z" fill="#b8613a"/><path d="M22 57h56v11H22z" fill="#d27a4c"/><path d="M38 75l2 11" stroke="#e79a6e" stroke-width="4"/>'),
  };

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

  // Lo que da: ahora y en el siguiente nivel
  const perkList = (perks) => `<dl>${perks.map((p) => `<div><dt>${esc(p.label)}</dt><dd>${esc(p.now)}${p.next && p.next !== p.now ? `<em>${esc(p.next)}</em>` : ''}</dd></div>`).join('')}</dl>`;
  const bar = (d, name) => `<div class="sk-bar" role="progressbar" aria-label="${esc(name)}" aria-valuenow="${d.pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${d.pct}%"></i></div>`;

  // La hoja de una habilidad. how: cómo se aprende (días y botones, o una frase)
  function sheet(id, name, d, extra, next, how, more) {
    return `
      <article class="sk-page is-${id}" data-key="${id}">
        <header>${ART[id]}
          <div><h5>${esc(name)}<small>${esc(d.title)}</small></h5>${bar(d, name)}<p class="sk-next">${next}</p></div>
          <strong class="sk-lvl" aria-label="Nivel ${d.lvl}">${d.lvl}${extra > 0 ? `<small title="Lo que suma tu banda">+${extra}</small>` : ''}</strong>
        </header>
        <div class="sk-how">${how}</div>
        <div class="sk-gives"><h6>${d.max ? 'Lo que te da' : 'Lo que te da, y en el siguiente nivel'}</h6>${perkList(d.perks)}</div>
        ${more || ''}
      </article>`;
  }

  function statSheet(state, stat) {
    const d = IC.Skills.view(state, stat);
    const week = d.week.map((on, i) => `<i class="${on ? 'on' : ''} ${i === 6 ? 'today' : ''}"></i>`).join('');
    const how = `<div class="sk-week"><span aria-hidden="true">${week}</span><p>${streakText(d)}</p></div><div class="sk-acts">${d.acts.map((a) => actButton(state, a)).join('')}</div>`;
    return sheet(stat, statName(stat), d, IC.State.getEffectiveStats(state)[stat] - d.lvl, progressText(d), how, stat === 'armas' ? drawer(state) : '');
  }

  // Arriba, todas; debajo, la que has tocado
  let picked = '';
  function card(state) {
    IC.Skills.ensure(state);
    const all = IC.Skills.known(state).map((id) => Object.assign({ id, name: statName(id) }, IC.Skills.view(state, id)));
    all.push(Object.assign({ id: 'jardineria', name: 'Jardinería' }, IC.Garden.view(state)));
    const act = state.skills.act;
    if (!all.some((d) => d.id === picked)) picked = act ? IC.Skills.ACTS[act.id].stat : (all.find((d) => d.lastChance) || all[0]).id;
    const tab = (d) => `
      <button type="button" class="sk-item" data-action="skill-pick" data-id="${d.id}" data-key="${d.id}" aria-pressed="${d.id === picked}">
        ${ART[d.id]}<b aria-label="Nivel ${d.lvl}">${d.lvl}</b>${d.doneToday && !d.max ? '<i class="sk-ok" role="img" aria-label="Hoy ya has cumplido"></i>' : d.lastChance ? '<i class="sk-ok late" role="img" aria-label="Hoy toca"></i>' : ''}
        <strong>${esc(d.name)}</strong><span class="sk-bar"><i style="width:${d.pct}%"></i></span>
      </button>`;
    return `
      <section class="sk">
        <div class="sk-me">
          <button class="fc-me" data-action="open-face" title="Cambiar tu cara">${IC.FaceUI.mine(state, 76)}<span>Cambiar</span></button>
          <div><h4>Tus habilidades</h4><p>${esc(IC.State.getPlayerRank(state.respect, state.era))}</p></div>
        </div>
        <nav class="sk-tabs ${all.length > 5 ? 'six' : ''}" aria-label="Habilidades">${all.map(tab).join('')}</nav>
        ${picked === 'jardineria' ? IC.GardenUI.card(state) : statSheet(state, picked)}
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
    picked = '';
    renderModal(state);
    modal().classList.remove('hidden');
  }
  const close = () => modal().classList.add('hidden');
  const refresh = (state) => isOpen() && renderModal(state);
  function pick(state, id) {
    picked = id;
    renderModal(state);
  }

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

  IC.SkillsUI = { icon, card, mini, spots, panel, sheet, open, close, pick, refresh, announce };
})(window);
