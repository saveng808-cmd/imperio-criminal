// Imperio Criminal — ui/plant.js
// Una planta de cerca: su foto con el agua y los cuidados encima, lo que pide ahora mismo, su hoja y la balda del equipo.
// Casi todo son dibujos, y lo que significa cada uno sale al tocarlo (pt-tip). Las láminas, assets/hud/planta.webp y
// tarros.webp, salen de tools/marcador. Las reglas están en core/garden.js y los estilos en plant.css.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const esc = (s) => IC.View.util.esc(s);
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const pic = (name, cls, style) => `<i class="pt-i p-${name}${cls ? ` ${cls}` : ''}"${style ? ` style="${style}"` : ''} aria-hidden="true"></i>`;
  const hud = (name, cls) => IC.HudUI.icon(name, cls);
  const strainOf = (id) => IC.Catalog.WEED_STRAINS[id] || IC.Catalog.WEED_STRAINS.og_kush;
  const vNow = (state) => Math.floor(state.worldMinutes || 570);
  const euros = (n) => `${IC.State.dots(n)} €`;
  const more = (mult) => Math.round((mult - 1) * 100);

  // El dibujo y el nombre corto de cada fase. Dónde empieza cada una lo dice GROW_STAGES
  const PHASES = {
    germinando: ['semilla', 'Germinando'],
    plantula: ['brote', 'Brotando'],
    vegetativo: ['mata', 'Creciendo'],
    floracion: ['flor', 'En flor'],
    maduracion: ['resina_1', 'Madurando'],
  };
  const phases = () => IC.Catalog.GROW_STAGES.map((s) => ({ at: s.minPct, ico: PHASES[s.id][0], name: PHASES[s.id][1] }));
  const phaseOf = (pct) => phases().reduce((cur, p) => (pct >= p.at ? p : cur));

  const SICK = {
    arana_roja: ['bicho', 'Araña roja', 'Le chupa la savia y crece despacio.'],
    oidio: ['moho', 'Moho blanco', 'Le pudre los cogollos.'],
    carencia: ['amarilla', 'Le falta alimento', 'Amarillea y casi no crece.'],
  };
  // Dónde se seca, según lo que tengas
  const DRY = { indoor: ['En una caja', 'Con deshumidificador', 'En la cámara'], outdoor: ['En el suelo', 'En cuerdas', 'Bajo techo'] };
  const SHAPES = { topped: ['tijeras', 'Punta podada'], lst: ['cuerda', 'Ramas guiadas'] };

  // --- LO QUE QUEDA: 1 d 3 h, 3 h 14 min o 14 min ---
  function parts(vMins) {
    const m = Math.max(0, Math.ceil(vMins));
    const d = Math.floor(m / 1440);
    const h = Math.floor((m % 1440) / 60);
    return d ? [[d, 'd'], [h, 'h']] : h ? [[h, 'h'], [m % 60, 'min']] : [[m, 'min']];
  }
  // Lo que da cero no se dice: 8 h, y no 8 h 0 min
  function spell(vMins) {
    const p = parts(vMins).filter(([n], i) => n || !i);
    return p.length === 1 && p[0][1] === 'd' ? `${p[0][0]} ${p[0][0] === 1 ? 'día' : 'días'}` : p.map(([n, u]) => `${n} ${u}`).join(' ');
  }
  const clock = (vMins, what) => `<span class="pt-time" title="${what}">${hud('reloj')}<span><span class="hd-sr">${what}: </span>${parts(vMins).map(([n, u]) => `<b>${n}</b> ${u}`).join(' ')}</span></span>`;

  // =========================================================================
  // LA FOTO
  // =========================================================================
  // Una gota o un corazón que se llena. low: que se vea que va mal
  const gauge = (id, art, name, n, low) => `
    <button class="pt-g ${low ? 'low' : ''}" data-action="pt-tip" data-id="${id}" aria-label="${name}: ${n} %">
      <span style="--p:${n / 100}">${pic(`${art}_0`)}${pic(`${art}_1`)}</span>
      <b class="hd-n" ${low ? 'style="--tone:2"' : ''}>${IC.HudUI.drawn(`${n}%`)}</b>
    </button>`;

  function picture(state, plotId, b, qualityId) {
    const indoor = IC.Rooms.envOf(plotId) === 'indoor';
    const lvl = (kind) => IC.Rooms.level(state, kind, plotId);
    const now = vNow(state);
    const phase = IC.State.getDayPhase(now).id;
    const bare = IC.GardenUI.status(state, plotId).tone === 'off'; // Aún por montar
    const hung = b && (b.status === 'drying' || b.status === 'ready_bag');
    const hyd = b ? clamp(Math.round(b.hydration || 0), 0, 100) : 100;
    const dry = b && b.status === 'growing' && hyd < 30;
    const baseY = indoor ? 234 : 250;
    const scale = indoor ? 0.82 : 1; // Dentro va algo más pequeña, para que quepa bajo la lámpara
    const at = (p) => `left:${(((190 + (p.x - 190) * scale) / 380) * 100).toFixed(1)}%;top:${(((baseY + (p.y - baseY) * scale) / 310) * 100).toFixed(1)}%`;

    let art = '';
    let over = '';
    if (hung) {
      const y = indoor ? 88 : 100;
      const k = b.status === 'ready_bag' ? 1 : clamp((now - b.dryStartV) / Math.max(1, b.dryEndV - b.dryStartV), 0, 1);
      art = `<path d="M 62 ${y} Q 190 ${y + 14} 318 ${y}" fill="none" stroke="${indoor ? '#94a3b8' : '#d4a373'}" stroke-width="2.5"/>${IC.Plants.renderHanging(b, k, y, qualityId, 2)}`;
    } else if (b) {
      const cutting = b.status === 'ready_harvest';
      const plant = IC.Plants.renderPlant(b, IC.Actions.getGrowPct(b), 190, baseY, {
        detail: 2,
        thirsty: dry,
        qualityId,
        still: cutting,
        amber: clamp((b.ripeV || 0) / (IC.Catalog.GROW_RIPENESS.untilV * 2), 0, 1),
      });
      art = scale === 1 ? plant.svg : `<g transform="translate(${190 * (1 - scale)} ${baseY * (1 - scale)}) scale(${scale})">${plant.svg}</g>`;
      if (cutting && !b.trimmed) {
        const cut = Array.isArray(b.snippedBuds) ? b.snippedBuds : [];
        over = plant.buds
          .map((p, n) => (cut.includes(n) ? '' : `<button class="snip-bud-btn" style="${at(p)};width:${((p.r * 2.1 * scale) / 3.8).toFixed(1)}%" data-action="snip-bud" data-id="${plotId}" data-bud="${n}" data-key="${n}" aria-label="Cortar cogollo ${n + 1}"></button>`))
          .join('');
      } else if (!cutting) {
        over = plant.dead.map((p) => `<button class="dead-leaf-btn" style="${at(p)}" data-action="pluck-leaf" data-id="${plotId}" data-leaf="${p.id}" data-key="${p.id}" aria-label="Quitar hoja seca"></button>`).join('');
      }
    }

    let can = '';
    if (b && b.status === 'growing') {
      const needs = hyd < 82;
      can = `
        <div class="grow-water-stream hidden" id="grow-water-stream">${pic('gota_1').repeat(3)}</div>
        <div class="grow-pour-ring hidden" id="grow-pour-ring"><div class="grow-pour-fill" id="grow-pour-fill" style="width:0%"></div></div>
        <div class="grow-watering-can ${needs ? 'ready' : 'full'} ${hyd <= 45 ? 'now' : ''}" id="grow-watering-can" data-grow-env="${plotId}" data-needs-water="${needs ? '1' : '0'}" title="${needs ? 'Arrástrala encima de la planta para regarla' : 'La tierra ya está húmeda'}">
          ${IC.GrowArt.wateringCan(lvl('wateringCan'))}
          <span class="grow-can-hint">${hyd <= 45 ? 'Arrástrala' : ''}</span>
        </div>`;
    }
    const care = b ? clamp(Math.round(b.careScore || 0), 0, 100) : 0;
    const gauges = b && !hung ? `<div class="pt-gauges">${gauge('care', 'cora', 'Cuidados', care, care < 20)}${b.status === 'growing' ? gauge('water', 'gota', 'Agua', hyd, hyd < 30) : ''}</div>` : '';

    return `
      <div class="grow-chamber ${bare ? 'bare' : ''}" id="grow-chamber" data-grow-env="${plotId}">
        <svg class="grow-chamber-svg" viewBox="0 0 380 310" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
          ${IC.GrowArt.backdrop(indoor, { lampsLvl: lvl('lights'), fanLvl: state.era > 0 ? lvl('fan') : 0, coverLvl: lvl('cover'), dryLvl: IC.Actions.getGrowDryingUpgrade(state, plotId).lvl, phase })}
          ${bare || hung ? '' : IC.GrowArt.ground(indoor, lvl('pots'), baseY, dry)}
          ${art}
          ${bare ? '' : IC.GrowArt.lighting(indoor, lvl('lights'), phase)}
        </svg>
        <div class="grow-plant-dropzone" id="grow-plant-dropzone"></div>
        ${over}
        ${gauges}
        ${can}
        ${keys(state, plotId)}
      </div>`;
  }

  // Volver y la tienda de Nico, en las esquinas de la foto
  function keys(state, plotId) {
    const near = state.era >= 1 || state.street.location === 'growshop';
    const cost = IC.Actions.getTravelEnergyCost(state, 'growshop');
    return `
      <button class="pt-key" data-action="close-grow-room" aria-label="Volver ${state.era > 0 ? 'al local' : 'a tu piso'}">${pic('flecha')}</button>
      ${
        near
          ? `<button class="pt-key shop" data-action="open-growshop" data-tab="supplies" data-plot="${plotId}">${hud('maceta')}<span>Grow Shop</span></button>`
          : `<button class="pt-key shop" data-action="travel-loc" data-id="growshop">${hud('maceta')}<span>Grow Shop<small>${IC.Actions.getTravelCostMins(state)} min${cost > 0 ? ` · ${cost} de energía` : ''}</small></span></button>`
      }`;
  }

  // =========================================================================
  // LO QUE PIDE AHORA MISMO: una tira por cosa, y solo si hace falta
  // =========================================================================
  function asks(state, plotId, b) {
    const strip = (id, tone, art, title, text, end) => `<div class="pt-say t-${tone}" data-key="${id}">${art}<p><b>${title}</b>${text ? `<small>${text}</small>` : ''}</p>${end || ''}</div>`;
    const out = [];
    if (b.diseaseId && SICK[b.diseaseId]) {
      const [ico, name, text] = SICK[b.diseaseId];
      const cure = IC.Catalog.GROW_REMEDIES[IC.Catalog.GROW_DISEASES[b.diseaseId].remedyId];
      const have = ((state.grow.supplies || {})[cure.id] || 0) > 0;
      const near = state.era >= 1 || state.street.location === 'growshop';
      const btn = have
        ? `<button class="btn btn-green" data-action="treat-plant" data-id="${plotId}" aria-label="Curar con ${esc(cure.name)}">${IC.GrowShop.bottle(cure.id)}<span>Curar</span></button>`
        : near
        ? `<button class="btn btn-amber" data-action="open-growshop" data-tab="supplies" aria-label="Comprar ${esc(cure.name)}">${IC.GrowShop.bottle(cure.id)}<span>${euros(cure.cost)}</span></button>`
        : `<button class="btn btn-amber" data-action="travel-loc" data-id="growshop" aria-label="Ir al Grow Shop a por ${esc(cure.name)}">${IC.GrowShop.bottle(cure.id)}<span>Ir a por él</span></button>`;
      out.push(strip('sick', 'bad', pic(ico), name, text, btn));
    }
    if (b.status === 'growing') {
      const dead = (b.deadLeaves || []).length;
      if ((b.hydration || 0) < 30) out.push(strip('water', 'thirst', pic('gota_1'), 'Tiene sed', 'Arrástrale la regadera encima.'));
      if (dead) out.push(strip('leaf', 'warn', pic('seca'), dead === 1 ? 'Una hoja seca' : `${dead} hojas secas`, `${dead === 1 ? 'Tócala' : 'Tócalas'} en la planta: atraen plagas.`));
    }
    if (b.status === 'ready_harvest' && !b.trimmed) {
      const total = b.totalBuds || IC.Plants.BUD_COUNT[b.training || 'natural'];
      out.push(strip('cut', 'hot', pic('tijeras'), 'Córtale los cogollos', 'Tócalos uno a uno.', `<span class="pt-count hd-n" aria-label="${(b.snippedBuds || []).length} de ${total}">${IC.HudUI.drawn(String((b.snippedBuds || []).length))}<em>/</em>${IC.HudUI.drawn(String(total))}</span>`));
    }
    return out.join('');
  }

  // =========================================================================
  // SU HOJA
  // =========================================================================
  function head(state, b, right) {
    const st = strainOf(b.strainId);
    const lin = IC.Catalog.WEED_LINEAGES[st.lineage] ? st.lineage : 'hibrida';
    const vig = b.status === 'growing' ? IC.Garden.vigour(state, b) : '';
    return `
      <header class="pt-name">
        <button class="pt-lin" data-action="pt-tip" data-id="lineage" aria-label="${esc(IC.Catalog.WEED_LINEAGES[lin].short)}"><img src="assets/cultivo/hoja_${lin}.png" alt="" /></button>
        <div>
          <h3>${esc(st.name)}</h3>
          <p>${esc(IC.Catalog.WEED_LINEAGES[lin].short)}${vig ? `<button class="pt-stamp ${vig}" data-action="pt-tip" data-id="vigour">${{ strong: 'Fuerte', weak: 'Floja', plain: 'Normal' }[vig]}</button>` : ''}</p>
        </div>
        ${right || ''}
      </header>`;
  }

  // El camino de semilla a cogollo
  function way(b, plotId, pct) {
    const cur = phaseOf(pct);
    return `
      <button class="pt-way" data-action="pt-tip" data-id="phase" aria-label="${cur.name}: ${pct} %">
        <span class="pt-rail"><i data-vgrow-fill="${plotId}" style="width:${pct}%"></i></span>
        ${phases().map((p) => pic(p.ico, p.at === cur.at ? 'step now' : pct >= p.at ? 'step' : 'step off', `left:${p.at}%`)).join('')}
        <span class="step ${pct >= 100 ? '' : 'off'}" style="left:100%">${IC.Plants.renderBudIcon(b.strainId, 'buena', 48, { dry: 0 })}</span>
      </button>
      <p class="pt-now"><b>${cur.name}</b> ${pct} %<span>${hud('chivato')}unos <b>${b.grams} g</b></span></p>`;
  }

  // Darle forma: se ofrece solo mientras se puede. Cada opción enseña cómo llegaría al final esta misma planta
  function shape(b, plotId, pct) {
    const win = IC.Catalog.GROW_TRAINING_WINDOW;
    if (b.training || pct < win.minPct || pct > win.maxPct) return '';
    const one = (id) => {
      const tr = IC.Catalog.GROW_TRAINING[id];
      const good = [tr.qualityPts > 0 ? 'sale mejor' : '', `+${more(tr.yieldMult)} % gramos`].filter(Boolean);
      const bad = [tr.careCost ? `−${tr.careCost} % cuidados` : '', tr.timeMult >= 1.1 ? 'tarda algo más' : ''].filter(Boolean);
      const art = IC.Plants.renderPlant({ strainId: b.strainId, startedAtV: b.startedAtV, plotId, training: id }, 90, 190, 234, { detail: 0, still: true }).svg;
      return `
        <button class="pt-shape" data-action="train-plant" data-id="${plotId}" data-training="${id}" data-key="${id}">
          <svg viewBox="80 70 220 166" aria-hidden="true">${art}</svg>
          <strong>${pic(SHAPES[id][0])}${esc(tr.name)}</strong>
          <small>${good.map((t) => `<i class="up">${t}</i>`).join('')}${bad.map((t) => `<i class="down">${t}</i>`).join('')}</small>
        </button>`;
    };
    return `<section class="pt-shapes"><h4>Dale forma <small>solo una vez, antes del ${win.maxPct} %</small></h4><div>${one('topped')}${one('lst')}</div></section>`;
  }

  // La lupa: el cogollo de cerca y cómo va la resina
  function lens(b, qualityId) {
    const pct = IC.Actions.getGrowPct(b);
    const growing = b.status === 'growing';
    const ripe = growing ? 'early' : IC.Actions.getRipeness(b).id;
    const mature = Math.round(clamp((clamp((pct - 60) / 40, 0, 1) - 0.25) / 0.75, 0, 1) * 5) / 5;
    const until = IC.Catalog.GROW_RIPENESS.untilV;
    const amber = Math.round(clamp((b.ripeV || 0) / (until * 2), 0, 1) * 5) / 5;
    const k = { early: 0, peak: 1, late: 2 }[ripe];
    const [title, note] = growing
      ? pct < 80 ? ['Engordando', 'La resina, todavía transparente.'] : ['Casi está', 'Si la cortas ya, pierdes.']
      : { peak: ['En su punto', `Le quedan ${spell(until - (b.ripeV || 0))} así.`], late: ['Se te ha pasado', 'Ya no saldrá tan buena.'], early: ['Cortada verde', 'Saldrá peor.'] }[ripe];
    return `
      <div class="pt-lens">
        <span class="pt-glass">${IC.Plants.renderBudIcon(b.strainId, qualityId, 104, { dry: 0, mature, amber })}<i></i></span>
        <div><span class="pt-resin">${[0, 1, 2].map((n) => pic(`resina_${n}`, n === k ? 'on' : '')).join('')}</span><h4>${title}</h4><p>${note}</p></div>
      </div>`;
  }

  // Lo que lleva encima: el abono y la forma. Si aún no lleva abono, los que tengas para echarle
  function wears(state, b, plotId) {
    const mine = state.grow.supplies || {};
    const F = IC.Catalog.GROW_FERTILIZERS;
    const fert = F[b.fertilizerId];
    const free = !fert && b.status === 'growing' ? Object.values(F).filter((f) => mine[f.id] > 0) : [];
    const bits = [];
    if (fert) bits.push(bit('fert', IC.GrowShop.bottle(fert.id), `Abono ${IC.GrowShop.colorOf(fert)}`));
    if (SHAPES[b.training]) bits.push(bit('shape', pic(SHAPES[b.training][0]), SHAPES[b.training][1]));
    return [
      bits.length ? `<div class="pt-bits"><h4>Lleva</h4><p>${bits.join('')}</p></div>` : '',
      free.length
        ? `<div class="pt-bits"><h4>Échale abono</h4><p>${free.map((f) => `<button class="pt-bit add" data-action="apply-fert" data-id="${plotId}" data-fert="${f.id}" data-key="${f.id}" aria-label="Echarle abono ${IC.GrowShop.colorOf(f)}. Tienes ${mine[f.id]}"><span>${IC.GrowShop.bottle(f.id)}<b>${mine[f.id]}</b></span>${IC.GrowShop.colorOf(f)}</button>`).join('')}</p></div>`
        : '',
    ].join('');
  }
  // Un dibujo redondo con su nombre. Al tocarlo, lo que significa
  const bit = (id, art, name) => `<button class="pt-bit" data-action="pt-tip" data-id="${id}"><span>${art}</span>${esc(name)}</button>`;

  function card(state, plotId, b, fc) {
    const env = IC.Rooms.envOf(plotId);
    const now = vNow(state);
    const odds = (title) => IC.GardenUI.odds(state, fc, env, title, b.strainId, wears(state, b, plotId));

    if (b.status === 'growing') {
      const dur = Math.max(1, b.durationVMins || 2880);
      const done = clamp(b.progressV || 0, 0, dur);
      const pct = clamp(Math.round((done / dur) * 100), 0, 100);
      const rest = Math.max(0, (b.endsAtV || now + (dur - done)) - now);
      return `
        <article class="pt-card">
          ${head(state, b, clock(rest, 'Le queda'))}
          ${way(b, plotId, pct)}
          ${shape(b, plotId, pct)}
          ${pct >= 65 ? lens(b, fc.qualityId) : ''}
          ${odds(fc.sure ? 'Saldrá' : 'Qué calidad saldrá')}
          ${pct >= IC.Catalog.GROW_RIPENESS.earlyMinPct ? `<button class="pt-go calm" data-action="harvest-early" data-id="${plotId}">${pic('tijeras')}<span>Cortarla ya<small>aún verde, sale peor</small></span></button>` : ''}
        </article>`;
    }
    if (b.status === 'ready_harvest') {
      const dryer = IC.Actions.getGrowDryingUpgrade(state, plotId).current;
      const wet = IC.Actions.computeGrowExpectedQuality(state, b, true);
      return `
        <article class="pt-card">
          ${head(state, b)}
          ${lens(b, fc.qualityId)}
          ${
            b.trimmed
              ? `<div class="pt-choose">
                   <button class="pt-go" data-action="cut-dry-plant" data-id="${plotId}">${pic('pinza')}<span>A secar<small>${Math.round((dryer.dryVMins || 720) / 60)} h</small></span></button>
                   <button class="pt-go calm" data-action="cut-wet-plant" data-id="${plotId}">${hud('chivato')}<span>Sin secar<small>sale ${esc(IC.GardenUI.nameOf(wet.qualityId).toLowerCase())}</small></span></button>
                 </div>`
              : ''
          }
          ${odds(fc.sure ? 'Bien seca, saldrá' : 'Bien seca, qué calidad saldrá')}
        </article>`;
    }
    if (b.status === 'drying') {
      const from = b.dryStartV || now;
      const to = b.dryEndV || now + 600;
      const pct = clamp(Math.round(((now - from) / Math.max(1, to - from)) * 100), 0, 100);
      return `
        <article class="pt-card">
          ${head(state, b, clock(to - now, 'Le queda'))}
          <div class="pt-way still" role="progressbar" aria-label="Secándose" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100">
            <span class="pt-rail dry"><i data-vprogress-start="${from}" data-vprogress-end="${to}" style="width:${pct}%"></i></span>
            ${pic('gota_1', 'step', 'left:0%')}${pic('pinza', 'step now', `left:${clamp(pct, 8, 90)}%`)}<span class="step off" style="left:100%">${hud('chivato')}</span>
          </div>
          <p class="pt-now"><b>Secándose</b> ${pct} %<span>${IC.GrowArt.gear('dryer', fc.dryDef.level, env)}${DRY[env][fc.dryDef.level]}</span></p>
          ${odds(fc.sure ? 'Saldrá' : 'Qué calidad saldrá')}
        </article>`;
    }
    // Curada: el premio
    const q = IC.Catalog.WEED_QUALITIES[fc.qualityId];
    return `
      <article class="pt-card">
        ${head(state, b)}
        <div class="pt-prize">
          ${IC.GardenUI.jar(b.strainId, fc.qualityId)}
          <div>
            <p class="pt-stars" aria-hidden="true">${[0, 1, 2, 3].map((n) => `<svg viewBox="0 0 24 24" class="${n <= q.tier ? 'on' : ''}"><path d="M12 2.200l3 6.500 7 .8-5.200 4.800 1.400 7L12 17.800l-6.200 3.500 1.400-7L2 9.500l7-.8z"/></svg>`).join('')}</p>
            <h4>Ha salido ${esc(IC.GardenUI.nameOf(fc.qualityId).toLowerCase())}</h4>
            <p>${hud('chivato')}<b>${IC.Actions.cropGrams(state, b, false)} g</b>${pic('cora_1')}<b>${Math.round(b.careScore || 0)} %</b></p>
          </div>
        </div>
        ${fc.qualityId === 'excelente' ? '' : IC.GardenUI.brakes(fc, env, 'Le ha faltado')}
        <button class="pt-go" data-action="collect-grow" data-id="${plotId}">${hud('chivato')}<span>Recogerla<small>${IC.State.inStore(state)}</small></span></button>
      </article>`;
  }

  // =========================================================================
  // LA BALDA: con qué se cultiva. Al tocar una pieza, qué hace y, en tu local, cuánto cuesta mejorarla
  // =========================================================================
  let picked = ''; // sitio|pieza

  function shelf(state, plotId) {
    const local = state.era > 0;
    const env = IC.Rooms.envOf(plotId);
    const kinds = local ? IC.Rooms.kindsOf(plotId).concat('wateringCan') : IC.Rooms.needs(state, plotId).concat('dryer');
    const open = kinds.find((k) => picked === `${plotId}|${k}`);
    const tools = kinds.map((kind) => {
      const i = kind === 'dryer' ? IC.Actions.getGrowDryingUpgrade(state, plotId) : IC.Actions.getGrowEquipTier(state, kind, plotId);
      const top = IC.Rooms.tiersOf(env, kind).length - 1;
      const can = local && i.next && state.cash >= i.next.cost;
      return `
        <button class="pt-tool ${kind === open ? 'on' : ''}" data-action="pt-gear" data-id="${kind}" data-plot="${plotId}" aria-expanded="${kind === open}" aria-label="${esc(i.current.name)}, nivel ${i.lvl} de ${top}${can ? '. Puedes mejorarlo' : ''}">
          ${IC.GrowArt.gear(kind, i.lvl, env)}
          <span class="pt-pips">${Array.from({ length: top }, (_, n) => `<i class="${n < i.lvl ? 'on' : ''}"></i>`).join('')}</span>
          ${can ? '<em aria-hidden="true"></em>' : ''}
        </button>`;
    });
    let detail = '';
    if (open && local) detail = IC.GrowShop.gearSheet(state, open, plotId);
    else if (open) {
      const i = open === 'dryer' ? IC.Actions.getGrowDryingUpgrade(state, plotId) : IC.Actions.getGrowEquipTier(state, open, plotId);
      detail = `<div class="pt-detail"><strong>${esc(i.current.name)}</strong><p>${esc(i.current.desc)}${i.next ? ' Nico tiene algo mejor en el Grow Shop.' : ' No lo hay mejor.'}</p></div>`;
    }
    return `<section class="pt-shelf" aria-label="Con qué cultivas"><div style="--n:${kinds.length}">${tools.join('')}</div>${detail}</section>`;
  }
  function pickGear(plotId, kind) {
    const id = `${plotId}|${kind}`;
    picked = picked === id ? '' : id;
  }

  // =========================================================================
  // LA PANTALLA ENTERA. pick: la semilla y el abono que tienes elegidos para plantar aquí
  // =========================================================================
  function render(state, plotId, pick) {
    const b = state.grow[plotId];
    const fc = b ? IC.Actions.computeGrowExpectedQuality(state, b, false) : null;
    let side;
    if (b) side = asks(state, plotId, b) + card(state, plotId, b, fc);
    else {
      const near = state.era >= 1 || state.street.location === 'growshop';
      const go = near ? '' : `<button class="pt-go" data-action="travel-loc" data-id="growshop">${hud('maceta')}<span>Al Grow Shop<small>${IC.Actions.getTravelCostMins(state)} min</small></span></button>`;
      side = IC.Actions.getMissingGrowGear(state, plotId).length
        ? IC.GrowShop.fitOut(state, plotId, go)
        : IC.GrowShop.planter(state, { plotId, env: IC.Rooms.envOf(plotId), strainId: pick.strain, fertId: pick.fert, getSeeds: go || `<button class="pt-go" data-action="open-growshop" data-tab="seeds">${hud('maceta')}<span>Ver qué tiene Nico</span></button>` });
    }
    return `
      <div class="pt">
        ${IC.HqUI.tabs(state, plotId)}
        ${IC.HqUI.keeper(state, plotId)}
        <div class="grow-room-grid">
          <div class="pt-view">${picture(state, plotId, b, fc ? fc.qualityId : 'neutra')}</div>
          <div class="pt-side">${side}</div>
          <div class="pt-rest">${shelf(state, plotId)}<div class="pt-tiles">${IC.GardenUI.panel(state)}${IC.BreedUI.panel(state)}</div></div>
        </div>
      </div>`;
  }

  // =========================================================================
  // QUÉ SIGNIFICA CADA DIBUJO
  // =========================================================================
  function meaning(state, id) {
    const plotId = IC.View.getOpenGrowRoom();
    const env = IC.Rooms.envOf(plotId || 'indoor');
    const b = plotId && state.grow[plotId];
    if (id.startsWith('brake-')) return IC.GardenUI.brakeTip(state, id.slice(6), env);
    if (!b) return null;
    const st = strainOf(b.strainId);
    const n = (k) => clamp(Math.round(b[k] || 0), 0, 100);
    if (id === 'water') {
      const hyd = n('hydration');
      return [pic('gota_1'), `Agua: ${hyd} %`, hyd >= 82 ? 'Tiene de sobra. Espera a que baje.' : hyd < 30 ? 'Lo está pasando mal. Arrástrale la regadera encima.' : 'Se riega arrastrándole la regadera encima. No hace falta cada vez que la mires.'];
    }
    if (id === 'care') return [pic('cora_1'), `Cuidados: ${n('careScore')} %`, 'Suben al regarla cuando toca, quitarle las hojas secas y cortar bien los cogollos. Es lo que más cuenta para que salga buena.'];
    if (id === 'lineage') {
      const lin = IC.Catalog.WEED_LINEAGES[st.lineage] || IC.Catalog.WEED_LINEAGES.hibrida;
      return [`<img src="assets/cultivo/hoja_${lin.id}.png" alt="" />`, lin.name, `${IC.GrowShop.homeOf(lin.id)}.`];
    }
    if (id === 'vigour') return [`<img src="assets/cultivo/hoja_${IC.Catalog.WEED_LINEAGES[st.lineage] ? st.lineage : 'hibrida'}.png" alt="" />`, 'Cómo ha salido', IC.GardenUI.vigourText(IC.Garden.vigour(state, b))];
    if (id === 'phase') {
      const pct = clamp(Math.round(IC.Actions.getGrowPct(b)), 0, 100);
      const p = phaseOf(pct);
      const win = IC.Catalog.GROW_TRAINING_WINDOW;
      const next = phases().find((x) => x.at > pct);
      return [pic(p.ico), `${p.name}: ${pct} %`, `${!b.training && pct < win.minPct ? `Al ${win.minPct} % podrás darle forma. ` : ''}${next ? `Al ${next.at} % pasa a «${next.name.toLowerCase()}».` : 'En cuanto llegue al final, se corta.'}`];
    }
    if (id === 'fert' && IC.Catalog.GROW_FERTILIZERS[b.fertilizerId]) {
      const f = IC.Catalog.GROW_FERTILIZERS[b.fertilizerId];
      return [IC.GrowShop.bottle(f.id), `Abono ${IC.GrowShop.colorOf(f)}`, IC.GrowShop.effect(f)];
    }
    if (id === 'shape' && SHAPES[b.training]) {
      const tr = IC.Catalog.GROW_TRAINING[b.training];
      return [pic(SHAPES[b.training][0]), SHAPES[b.training][1], `${tr.desc}.`];
    }
    return null;
  }

  // Un papelito junto a lo que has tocado. Se quita al tocar en otro lado o al mover la página
  let bubble = null;
  let shown = '';
  const tip = (state, id, btn) => note(btn, id, meaning(state, id));
  // m: [dibujo, título, texto]. id: el mismo dos veces seguidas lo quita
  function note(btn, id, m) {
    const same = shown === id;
    closeTip();
    if (same || !m) return;
    bubble = document.createElement('div');
    bubble.className = `pt-tip ${btn.closest('.modal-backdrop') ? 'over' : ''}`;
    bubble.setAttribute('role', 'status');
    bubble.innerHTML = `${m[0]}<div><strong>${esc(m[1])}</strong><p>${esc(m[2])}</p></div>`;
    document.body.append(bubble);
    shown = id;
    const r = btn.getBoundingClientRect();
    const w = bubble.offsetWidth;
    const h = bubble.offsetHeight;
    const x = clamp(r.left + r.width / 2 - w / 2, 8, Math.max(8, document.documentElement.clientWidth - w - 8));
    const below = r.bottom + 10 + h < window.innerHeight - 90 || r.top < h + 20;
    bubble.classList.toggle('up', !below);
    bubble.style.left = `${Math.round(x)}px`;
    bubble.style.top = `${Math.round(below ? r.bottom + 10 : r.top - h - 10)}px`;
    bubble.style.setProperty('--at', `${Math.round(clamp(r.left + r.width / 2 - x, 22, w - 22))}px`);
  }
  function closeTip() {
    if (!bubble) return false;
    bubble.remove();
    bubble = null;
    shown = '';
    return true;
  }
  document.addEventListener('click', (e) => {
    if (bubble && !e.target.closest('[data-action="pt-tip"], [data-action="dl-tip"]')) closeTip();
  });
  window.addEventListener('scroll', closeTip, { passive: true });

  IC.PlantUI = { render, pic, bit, spell, tip, note, closeTip, pickGear };
})(window);
