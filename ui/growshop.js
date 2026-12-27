// Imperio Criminal — ui/growshop.js
// El Grow Shop de Nico. Cada pestaña es una estantería (sobres de semillas, botes y equipo) con sus cartelitos de precio.
// Al tocar algo sale su ficha, con lo que hace en dos o tres dibujos, y lo explica Nico en su bocadillo (data/nico.js).
// También se pinta aquí lo de plantar (elegir semilla y abono) y lo de montar un sitio vacío, dentro de ui/plant.js.
// Las láminas, assets/hud/tienda.webp y sobres.webp, salen de tools/marcador. Las reglas están en core/growshop.js.
(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const FEW = 6; // Al plantar, los sobres que se ven antes de «Ver todas»
  const PACK = [3, 0.9]; // Llevándote tres te hace un 10 %
  const TABS = [
    ['seeds', 'Semillas', 'sobre'],
    ['supplies', 'Abonos', 'rojo'],
    ['equip', 'Equipo', 'armario'],
  ];
  const HOME = { indica: 'Su sitio es el armario', sativa: 'Su sitio es un patio, al sol', hibrida: 'Se da bien dentro y fuera' };
  const homeOf = (lineage) => HOME[lineage] || HOME.hibrida;
  // El dibujo de cada bote. El de los remedios se llama como ellos
  const BOTTLES = { fert_red: 'rojo', fert_blue: 'azul', fert_green: 'verde' };
  const CURES = { neem: ['bicho', 'Quita la araña roja'], fungicida: ['moho', 'Quita el moho blanco'], calmag: ['amarilla', 'Cura las hojas amarillas'] };
  // Cómo le sienta el sitio a cada semilla
  const FIT = {
    optimal: { tag: 'Ideal aquí', tone: 'good', indoor: 'Este es su sitio: crece antes y sale mejor.', outdoor: 'Este es su sitio: da mucha más cosecha.' },
    good: { tag: '', tone: '', indoor: 'Se da bien aquí.', outdoor: 'Se da bien aquí y suelta algo más de cosecha.' },
    ok: { tag: '', tone: 'warn', indoor: 'Aquí aguanta.', outdoor: 'Aquí aguanta, pero en el armario rinde más.' },
    bad: { tag: 'Mal sitio', tone: 'bad', indoor: 'En el armario se queda sin altura: da poco y sale peor.', outdoor: 'No es su sitio.' },
  };

  let tab = 'seeds';
  let gearOf = 'indoor'; // La habitación que estás equipando
  const pick = { seeds: '', supplies: '', equip: '' }; // Lo que miras en cada estantería
  const rack = { key: '', ids: [] }; // En qué orden están los sobres
  let about = false; // Nico habla de lo que acabas de tocar. Si no, de cómo tiene la tienda
  let showAll = false;
  let painted = '';

  const esc = (s) => IC.View.util.esc(s);
  const euros = (n) => `${IC.State.dots(Math.round(n))} €`;
  const strains = () => IC.Catalog.WEED_STRAINS;
  const modal = () => document.getElementById('modal-growshop');
  const isOpen = () => !modal().classList.contains('hidden');
  const cashOf = (state) => Math.floor(state.cash);

  // --- DIBUJOS ---
  const art = (name, cls) => `<i class="gs-i g-${name}${cls ? ` ${cls}` : ''}" aria-hidden="true"></i>`;
  const bottle = (id) => art(BOTTLES[id] || id, 'gs-bottle');
  const colorOf = (f) => f.name.match(/Rojo|Azul|Verde/)[0].toLowerCase();
  const titleOf = (f) => (IC.Catalog.GROW_FERTILIZERS[f.id] ? `Abono ${colorOf(f)}` : f.name);
  const pips = (lvl, top) => `<span class="pt-pips" role="img" aria-label="Nivel ${lvl} de ${top}">${Array.from({ length: top }, (_, n) => `<i class="${n < lvl ? 'on' : ''}"></i>`).join('')}</span>`;

  // Lo que hace una cosa, en flechas: hacia arriba lo bueno y hacia abajo lo malo. list: [[tono, texto, dibujo]]
  const fx = (list) => (list.length ? `<ul class="gs-fx">${list.map(([tone, text, ico]) => `<li class="${tone}">${ico || ''}${text}</li>`).join('')}</ul>` : '');
  const pct = (m) => Math.round(Math.abs(m - 1) * 100);
  function fertFx(f) {
    return [
      f.yieldMult > 1 && ['up', `+${pct(f.yieldMult)} % de cosecha`],
      f.timeMult < 1 && ['up', `Crece un ${pct(f.timeMult)} % antes`],
      f.qualityPts > 0 && ['up', 'Sale mejor'],
      f.qualityPts < 0 && ['down', 'Sale peor'],
      f.timeMult > 1 && ['down', `Tarda un ${pct(f.timeMult)} % más`],
    ].filter(Boolean);
  }
  const effect = (f) => fertFx(f).map((x) => x[1]).join('. ').concat('.');

  // Un sobre, con el cogollo asomando por la ventana. extra: lo que va pegado encima
  const envelope = (st, extra, quality) => `
    <span class="gs-envelope lin-${st.lineage}">
      <span class="gs-window">${IC.Plants.renderBudIcon(st.id, quality || 'buena', 64)}</span><i></i>
      <span class="gs-flap">${esc(IC.Catalog.WEED_LINEAGES[st.lineage].short)}</span>
      <strong${/\S{10}/.test(st.name) ? ' class="long"' : ''}>${esc(st.name)}</strong>${extra || ''}
    </span>`;

  // Un sobre para elegir. o: { attrs, on, off, count, tag, tagTone, foot }. foot: lo que va debajo
  function packet(st, o) {
    const extra = `${o.tag ? `<em class="${o.tagTone || ''}">${o.tag}</em>` : ''}${o.count ? `<b class="gs-count">×${o.count}</b>` : ''}`;
    return `
      <button class="gs-packet${o.on ? ' on' : ''}${o.off ? ' off' : ''}" ${o.attrs} aria-pressed="${!!o.on}">${envelope(st, extra)}${o.foot || ''}</button>`;
  }

  // El cartelito del precio. En rojo si no te llega
  const tag = (state, cost) => `<span class="gs-tag${state.cash < cost ? ' poor' : ''}">${euros(cost)}</span>`;
  // Una balda. n: cuántas cosas caben a lo ancho; sin decirlo, las que quepan
  const shelf = (items, name, n) => `${name ? `<h3 class="gs-sign">${name}</h3>` : ''}<div class="gs-shelf"${n ? ` style="--n:${n}"` : ''}>${items.join('')}</div>`;
  // Una balda sin nada
  const gap = (text, cls) => `<p class="gs-gap${cls || ''}"><svg class="gs-web" viewBox="0 0 90 70" aria-hidden="true"><path d="M0 0L86 9M0 0L66 45M0 0L15 68M31 3Q29 13 22 15Q13 17 6 24M53 6Q49 24 38 26Q25 30 10 44M75 8Q69 35 53 36Q37 44 13 58"/></svg>${text}</p>`;
  // Algo en una balda que no es un sobre. o: { id, key, label, art, on, off, count, flag, tag }
  const item = (o) => `
    <button class="gs-item${o.on ? ' on' : ''}${o.off ? ' off' : ''}" data-action="gs-look" data-id="${o.id}" data-key="${o.id}" aria-pressed="${!!o.on}" aria-label="${esc(o.label)}">
      <span class="gs-art">${o.art}${o.count ? `<b class="gs-count">×${o.count}</b>` : ''}${o.flag || ''}</span>${o.tag}
    </button>`;

  // Un botón de comprar. o: { attrs, text, small, off, calm, sticker, ico }
  const buyBtn = (o) => `
    <button class="pt-go${o.calm ? ' calm' : ''}" ${o.attrs || ''} ${o.off ? 'disabled' : ''}>${o.ico || ''}<span>${o.text}${o.small ? `<small>${o.small}</small>` : ''}</span>${o.sticker ? `<em>${o.sticker}</em>` : ''}</button>`;
  const lacks = (state, cost) => (state.cash < cost ? `Te faltan ${euros(cost - cashOf(state))}` : '');

  // La ficha de lo que has tocado. o: { key, pic, title, sub, own, info, buy }
  const sheet = (o) => `
    <section class="gs-detail pt-card" data-key="${o.key}">
      <span class="gs-pic">${o.pic}</span>
      <div class="gs-name"><h3>${esc(o.title)}</h3>${o.sub ? `<p>${o.sub}</p>` : ''}</div>
      ${o.own ? `<span class="pt-stamp strong">Tienes ${o.own}</span>` : ''}
      ${o.info ? `<div class="gs-info">${o.info}</div>` : ''}
      ${o.buy ? `<div class="gs-buy">${o.buy}</div>` : ''}
    </section>`;

  // Un dato: su dibujo y la cifra
  const fact = (ico, what, text) => `<li title="${what}">${IC.HudUI.icon(ico)}<span class="hd-sr">${what}: </span><b>${text}</b></li>`;
  // Dónde se planta para echar las cuentas: una sativa, en el patio si lo tienes
  const plotFor = (state, st) => (st.lineage === 'sativa' && IC.Rooms.isOpen(state, 'outdoor') ? 'outdoor' : 'indoor');
  function numbers(state, st) {
    const p = IC.Actions.computeGrowPreview(state, plotFor(state, st), st.id, '');
    return `<ul class="pt-facts">${fact('fajo', 'Suele pagarse a', `${st.prices.neutra}–${IC.State.dots(st.prices.excelente)} €/g`)}${fact('reloj', 'Lo que tarda', IC.PlantUI.spell(p.durationVMins))}${fact('chivato', 'Lo que dará', `${p.grams} g`)}</ul>`;
  }
  // Dónde se da bien, en dibujos
  const places = (st) => `<span class="gs-home" title="${homeOf(st.lineage)}">${st.lineage === 'sativa' ? '' : art('armario')}${st.lineage === 'indica' ? '' : IC.HudUI.icon('sol')}<span class="hd-sr">${homeOf(st.lineage)}</span></span>`;

  // =========================================================================
  // LAS SEMILLAS
  // =========================================================================
  // El orden se decide al entrar, con lo que queda por delante: si se te acaba una, su sobre no salta de sitio
  function rackOf(state) {
    const shop = IC.Shop.ensure(state);
    const ids = Object.keys(shop.seeds).filter((id) => strains()[id]);
    const key = [shop.cameV].concat(ids).join('|');
    if (rack.key !== key) {
      const order = { indica: 0, hibrida: 1, sativa: 2 };
      const rank = (id) => (IC.Shop.seedsLeft(state, id) > 0 ? 0 : 3) + order[strains()[id].lineage];
      rack.key = key;
      rack.ids = ids.sort((a, b) => rank(a) - rank(b) || strains()[a].name.localeCompare(strains()[b].name));
    }
    return rack.ids;
  }

  function seedsTab(state) {
    const ids = rackOf(state);
    if (!ids.length) return { body: shelf([gap('Hoy no queda ni una semilla.')], '', 1) + shelf([gap('', ' far')], '', 1), side: '' };
    if (!ids.includes(pick.seeds)) pick.seeds = ids[0];
    const items = ids.map((id) => {
      const st = strains()[id];
      const left = IC.Shop.seedsLeft(state, id);
      const fresh = left > 0 && IC.Shop.isFresh(state, id) && IC.Shop.cameToday(state);
      const price = IC.Catalog.getSeedPrice(id);
      return packet(st, {
        attrs: `data-action="gs-look" data-id="${id}" aria-label="${esc(st.name)}, ${esc(IC.Catalog.WEED_LINEAGES[st.lineage].short.toLowerCase())}. ${left > 0 ? `${euros(price)}. ${left === 1 ? 'Queda 1' : `Quedan ${left}`}` : 'Agotada'}"`,
        on: id === pick.seeds,
        off: left <= 0,
        count: left,
        tag: left <= 0 ? 'Agotada' : fresh ? 'Nueva' : '',
        tagTone: left <= 0 ? 'gone' : 'new',
        foot: tag(state, price),
      });
    });
    return { body: shelf(items), side: seedSheet(state, strains()[pick.seeds]) };
  }

  function seedSheet(state, st) {
    const left = IC.Shop.seedsLeft(state, st.id);
    const one = IC.Catalog.getSeedPrice(st.id);
    const buy = (n) => {
      const cost = n >= PACK[0] ? Math.round(one * n * PACK[1]) : one * n;
      const no = left < n ? `Solo ${left === 1 ? 'queda 1' : `quedan ${left}`}` : lacks(state, cost);
      return buyBtn({ attrs: `data-action="buy-grow-seed" data-id="${st.id}" data-qty="${n}"`, text: `Comprar ${n}`, small: no || euros(cost), off: no, calm: n > 1, sticker: n >= PACK[0] && !no ? '−10 %' : '' });
    };
    return sheet({
      key: st.id,
      pic: `<span class="gs-window">${IC.Plants.renderBudIcon(st.id, 'buena', 120)}</span>`,
      title: st.name,
      sub: `${esc(IC.Catalog.WEED_LINEAGES[st.lineage].short)}${places(st)}`,
      own: state.grow.seeds[st.id] || 0,
      info: `${numbers(state, st)}${noYard(state, st) ? fx([['down', 'Sin patio da poco']]) : ''}`,
      buy: left > 0 ? buy(1) + buy(PACK[0]) : buyBtn({ text: 'Agotada', small: `Trae género ${IC.Shop.nextText(state)}`, off: true }),
    });
  }
  const noYard = (state, st) => st.lineage === 'sativa' && !IC.Rooms.isOpen(state, 'outdoor');

  // =========================================================================
  // LOS BOTES
  // =========================================================================
  // El remedio que le hace falta a alguna de tus plantas y que no tienes
  function hurry(state) {
    const D = IC.Catalog.GROW_DISEASES;
    const sick = IC.Rooms.all().map((id) => state.grow[id]).filter((b) => b && D[b.diseaseId]);
    return sick.map((b) => D[b.diseaseId].remedyId).find((id) => !(state.grow.supplies[id] > 0)) || '';
  }

  function suppliesTab(state) {
    const ferts = Object.values(IC.Catalog.GROW_FERTILIZERS);
    const cures = Object.values(IC.Catalog.GROW_REMEDIES);
    const need = hurry(state);
    if (!ferts.concat(cures).some((f) => f.id === pick.supplies)) pick.supplies = need || ferts[0].id;
    const one = (f) => {
      const left = IC.Shop.suppliesLeft(state, f.id);
      return item({
        id: f.id,
        label: `${titleOf(f)}. ${left > 0 ? `${euros(f.cost)}. ${left === 1 ? 'Queda 1' : `Quedan ${left}`}` : 'Agotado'}`,
        art: bottle(f.id),
        on: f.id === pick.supplies,
        off: left <= 0,
        count: left,
        flag: left <= 0 ? '<em class="gone">Agotado</em>' : f.id === need ? '<em class="need" aria-hidden="true">!</em>' : '',
        tag: tag(state, f.cost),
      });
    };
    return { body: shelf(ferts.map(one), 'Abonos', 3) + shelf(cures.map(one), 'Remedios', 3), side: supplySheet(state, pick.supplies, need) };
  }

  function supplySheet(state, id, need) {
    const f = IC.Catalog.GROW_FERTILIZERS[id] || IC.Catalog.GROW_REMEDIES[id];
    const left = IC.Shop.suppliesLeft(state, id);
    const no = left > 0 ? lacks(state, f.cost) : `Trae género ${IC.Shop.nextText(state)}`;
    const cure = CURES[id];
    return sheet({
      key: id,
      pic: bottle(id),
      title: titleOf(f),
      own: state.grow.supplies[id] || 0,
      info: fx(cure ? [['cure', cure[1], IC.PlantUI.pic(cure[0])]].concat(id === need ? [['must', 'Tu planta lo necesita']] : []) : fertFx(f)),
      buy: buyBtn({ attrs: `data-action="buy-grow-supply" data-id="${id}"`, text: left > 0 ? 'Comprar' : 'Agotado', small: no || euros(f.cost), off: no }),
    });
  }

  // =========================================================================
  // EL EQUIPO
  // =========================================================================
  // Lo que ganas al pasar de una pieza a la siguiente
  function gearFx(state, kind, plotId, now, next) {
    if (!now.level && IC.Rooms.needs(state, plotId).includes(kind)) return [['must', 'Hace falta para plantar']];
    const by = (k) => (next[k] || 1) / (now[k] || 1);
    const up = (yes, text) => (yes ? [['up', text]] : []);
    return [].concat(
      up(next.dryVMins, `Seca en ${Math.round(next.dryVMins / 60)} h`),
      up(by('yieldMult') > 1, `+${pct(by('yieldMult'))} % de cosecha`),
      up(by('timeMult') < 1, `Crece un ${pct(by('timeMult'))} % antes`),
      up((next.qualityPts || 0) > (now.qualityPts || 0), 'Sale mejor'),
      up(by('diseaseMult') < 1, `Un ${pct(by('diseaseMult'))} % menos de plagas`),
      up((next.heatMod || 0) < (now.heatMod || 0), 'Llama menos la atención'),
      up(by('dryRateMult') < 1, `Se seca un ${pct(by('dryRateMult'))} % más despacio`),
      up((next.steadyCare || 0) > (now.steadyCare || 0), 'Cada riego la cuida más'),
      up(state.era > 0 && kind === 'wateringCan' && next.level === 2, 'Riega todas a la vez')
    );
  }

  // Una pieza tal como la necesitan la estantería y la ficha. El semillero da la suya (ui/breed.js)
  function piece(state, kind, plotId) {
    if (kind === 'semillero') return IC.BreedUI.piece(state);
    const env = IC.Rooms.envOf(plotId);
    const dryer = kind === 'dryer';
    const i = dryer ? IC.Actions.getGrowDryingUpgrade(state, plotId) : IC.Actions.getGrowEquipTier(state, kind, plotId);
    return {
      lvl: i.lvl,
      top: IC.Rooms.tiersOf(env, kind).length - 1,
      now: i.current,
      next: i.next,
      art: IC.GrowArt.gear(kind, i.next ? i.lvl + 1 : i.lvl, env),
      fx: i.next ? gearFx(state, kind, plotId, i.current, i.next) : [],
      odds: i.next ? IC.GardenUI.boost(state, kind, plotId) : '',
      says: IC.Nico.GEAR[dryer ? `${env}Dryer` : kind],
      attrs: dryer ? `data-action="upgrade-grow-drying" data-id="${plotId}" data-plot="${plotId}"` : `data-action="buy-grow-equip" data-id="${kind}" data-plot="${plotId}"`,
      lock: '',
    };
  }

  // La ficha de una pieza. También sale en la balda de la planta, en tu local. all: el botón de montarlo todo, si falta más de una
  function gearSheet(state, kind, plotId, all) {
    const p = piece(state, kind, plotId);
    const no = p.next && !p.lock ? lacks(state, p.next.cost) : '';
    return sheet({
      key: `${kind}|${plotId}|${p.lvl}`,
      pic: p.art,
      title: (p.next || p.now).name,
      sub: pips(p.lvl, p.top),
      info: p.next ? fx(p.fx) + p.odds : `<p class="gs-top">${IC.PlantUI.pic('medalla')}No lo hay mejor</p>`,
      buy: !p.next
        ? ''
        : p.lock
        ? buyBtn({ text: p.lock[0], small: p.lock[1], off: true, ico: IC.HudUI.icon('candado') })
        : buyBtn({ attrs: p.attrs, text: p.lvl ? 'Mejorar' : 'Comprar', small: no || euros(p.next.cost), off: no }) + (all || ''),
    });
  }

  function equipTab(state) {
    if (!IC.Rooms.isPlot(gearOf) || !IC.Rooms.isOpen(state, gearOf)) gearOf = 'indoor';
    const flat = state.era === 0;
    const own = flat ? IC.Rooms.needs(state, gearOf) : IC.Rooms.kindsOf(gearOf);
    const rest = flat ? ['dryer', 'semillero'] : ['wateringCan', 'semillero'];
    const all = own.concat(rest);
    const lack = IC.Actions.getMissingGrowGear(state, gearOf);
    const P = {};
    all.forEach((k) => (P[k] = piece(state, k, gearOf)));
    // Sin haber tocado nada: lo primero que falta, y si no falta nada, lo primero que te puedas permitir
    const can = (k) => P[k].next && !P[k].lock;
    if (!P[pick.equip]) pick.equip = lack.length ? lack[0].id : all.find((k) => can(k) && state.cash >= P[k].next.cost) || all.find(can) || all[0];
    const one = (k) => {
      const p = P[k];
      return item({
        id: k,
        label: p.next ? `${p.next.name}, ${euros(p.next.cost)}` : `${p.now.name}. No lo hay mejor`,
        art: p.art,
        on: k === pick.equip,
        off: !!p.lock,
        flag: p.lock ? IC.HudUI.icon('candado') : '',
        tag: p.next ? tag(state, p.next.cost) : '<span class="gs-tag top">Lo mejor</span>',
      });
    };
    const cost = lack.reduce((n, m) => n + m.cost, 0);
    const no = lacks(state, cost);
    const fit = lack.length > 1 ? buyBtn({ attrs: `data-action="fit-out" data-id="${gearOf}"`, text: 'Todo junto', small: no || euros(cost), off: no, calm: true }) : '';
    const rooms = flat
      ? ''
      : `<div class="hq-tabs gs-rooms" role="group" aria-label="Elige un sitio">${IC.Rooms.all()
          .map((id) => {
            const bare = IC.Actions.getMissingGrowGear(state, id).some((m) => m.id !== 'wateringCan');
            return `<button class="${id === gearOf ? 'on' : ''}" data-action="gs-room" data-id="${id}" aria-pressed="${id === gearOf}"><strong>${esc(IC.Rooms.label(state, id))}</strong><small>${bare ? 'Por montar' : 'Montado'}</small></button>`;
          })
          .join('')}</div>`;
    return {
      body: rooms + shelf(own.map(one), '', flat ? 3 : own.length) + shelf(rest.map(one), flat ? '' : 'Para todo el local', flat ? 3 : own.length),
      side: gearSheet(state, pick.equip, gearOf, lack.some((m) => m.id === pick.equip) ? fit : ''),
    };
  }

  // =========================================================================
  // NICO
  // =========================================================================
  function stockLine(state) {
    const shop = IC.Shop.ensure(state);
    const when = IC.Shop.nextText(state);
    const left = Object.values(shop.seeds).filter((n) => n > 0).length;
    if (left <= 3) return `Me pillas casi sin nada. Traigo género ${when}.`;
    if (IC.Shop.cameToday(state)) return `Me acaba de llegar todo esto. Vuelvo a traer ${when}.`;
    return `Es lo que me queda. Traigo más ${when}.`;
  }

  // Lo que dice: de lo que has tocado; si no, el consejo de hoy; y si no, cómo tiene la tienda
  function line(state) {
    const N = IC.Nico;
    const id = pick[tab];
    if (about && tab === 'seeds' && strains()[id]) return noYard(state, strains()[id]) ? N.NO_YARD : N.SEEDS[id] || strains()[id].desc;
    if (about && tab === 'supplies' && N.SUPPLIES[id]) return N.SUPPLIES[id];
    if (about && tab === 'equip' && id) {
      const p = piece(state, id, gearOf);
      return p.lock ? p.lock[2] : p.next ? p.says[p.lvl] : N.TOP;
    }
    const tip = IC.Garden.todaysTip(state);
    if (tab === 'supplies' && hurry(state)) return N.HURRY;
    if (tab === 'equip') {
      if (IC.Actions.getMissingGrowGear(state, gearOf).length) return state.era === 0 ? N.BASICS : N.BARE;
      if (!tip) return IC.Rooms.kindsOf(gearOf).concat('wateringCan').filter((k) => state.era > 0 || k !== 'fan').some((k) => piece(state, k, gearOf).next) ? N.ALWAYS : N.ALL_TOP;
    }
    return tip || stockLine(state);
  }
  function speak(state) {
    if (IC.FX) IC.FX.triggerSpriteTalk('#growshop-modal-body .npc-sprite-frame', 'nico_growshop', line(state), 'Nico');
  }

  // =========================================================================
  // LA VENTANA
  // =========================================================================
  // La cabecera, también para el semillero. o: { id, title, face, say, ask, close, cls }
  const head = (state, o) => `
    <header class="gs-head ${o.cls || ''}">
      <span class="gs-face">${o.face}</span>
      <h2 id="${o.id}"><span>${o.title}</span></h2>
      <span class="gs-cash" role="img" aria-label="Tienes ${euros(cashOf(state))}">${IC.HudUI.icon('fajo')}<b class="hd-n">${IC.HudUI.drawn(`${IC.State.dots(cashOf(state))}€`)}</b></span>
      <button class="gs-close" data-action="${o.close}" aria-label="Salir"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>
      <p class="gs-say">${esc(o.say).replace(/ (?=[%€])/g, '&nbsp;')}</p>
      ${o.ask || ''}
    </header>`;
  const tabs = (list, on, action) => `<nav class="gs-tabs">${list.map(([id, label, ico]) => `<button class="${on === id ? 'on' : ''}" data-action="${action}" data-id="${id}" ${on === id ? 'aria-current="page"' : ''}>${ico}<span>${label}</span></button>`).join('')}</nav>`;

  function render(state) {
    const root = document.getElementById('growshop-modal-body');
    IC.Actions.getGrowEquipTier(state, 'pots'); // Prepara el cultivo en partidas antiguas
    const view = tab === 'supplies' ? suppliesTab(state) : tab === 'equip' ? equipTab(state) : seedsTab(state);
    const html = `
      ${head(state, {
        id: 'gs-title',
        title: 'La&nbsp;Hoja Verde',
        face: IC.Portraits.renderPortrait('nico_growshop', { size: 100, mood: 'happy', name: 'Nico' }),
        say: line(state),
        ask: IC.Garden.canAsk(state) ? `<button class="gs-ask" data-action="ask-nico" aria-label="Pedirle un consejo" title="Pedirle un consejo">${art('bombilla')}</button>` : '',
        close: 'gs-close',
      })}
      ${tabs(TABS.map(([id, label, ico]) => [id, label, art(ico)]), tab, 'growshop-tab')}
      <div class="gs-main-area">
        <div class="gs-scroll">${view.body}</div>
        <div class="gs-side" aria-live="polite">${view.side}</div>
      </div>`;
    if (html === painted && isOpen()) return;
    if (root.dataset.tab === tab && isOpen()) IC.Paint.into(root, html);
    else root.innerHTML = html;
    painted = html;
    root.dataset.tab = tab;
    modal().classList.remove('hidden');
  }

  // plotId: si vienes de una habitación, se abre por ella
  function open(state, toTab, plotId) {
    if (state.era === 0 && state.street.location !== 'growshop') {
      IC.View.showToast('Para comprar tienes que ir al Grow Shop. Lo tienes en el mapa.', 'error');
      return;
    }
    if (IC.Rooms.isPlot(plotId)) gearOf = plotId;
    if (toTab) tab = toTab;
    rack.key = pick.seeds = pick.supplies = pick.equip = '';
    about = false;
    render(state);
    speak(state);
  }

  const close = () => modal().classList.add('hidden');

  // =========================================================================
  // PLANTAR
  // =========================================================================
  // En la hoja de pergamino de ui/plant.js. o: { plotId, env, strainId, fertId, getSeeds }. getSeeds: el botón para ir a por semillas
  function planter(state, o) {
    const mine = state.grow.seeds;
    const rank = { optimal: 0, good: 1, ok: 2, bad: 3 };
    const list = Object.keys(mine)
      .filter((id) => mine[id] > 0 && strains()[id])
      .map((id) => ({ st: strains()[id], fit: IC.Catalog.evaluateGrowMatch(id, o.env).rating }))
      .sort((a, b) => rank[a.fit] - rank[b.fit] || b.st.prices.excelente - a.st.prices.excelente);
    if (!list.length) return `<article class="pt-card gs-plant"><h3>No te quedan semillas</h3><p>Nico cambia de género cada 2 o 3 días.</p>${o.getSeeds}</article>`;

    const cur = list.find((x) => x.st.id === o.strainId) || list[0];
    const at = list.indexOf(cur);
    const all = showAll || list.length <= FEW || at >= FEW;
    const cards = (all ? list : list.slice(0, FEW))
      .map(({ st, fit }) =>
        packet(st, {
          attrs: `data-action="gs-seed" data-id="${st.id}" data-plot="${o.plotId}" aria-label="${esc(st.name)}. ${mine[st.id] === 1 ? 'Tienes 1' : `Tienes ${mine[st.id]}`}${FIT[fit].tag ? `. ${FIT[fit].tag}` : ''}"`,
          on: st === cur.st,
          count: mine[st.id],
          tag: FIT[fit].tag,
          tagTone: FIT[fit].tone,
        })
      )
      .join('');

    const sup = state.grow.supplies;
    const fert = IC.Catalog.GROW_FERTILIZERS[o.fertId] && sup[o.fertId] > 0 ? IC.Catalog.GROW_FERTILIZERS[o.fertId] : null;
    const chip = (id, pic, name, aria, n) =>
      `<button class="${(fert ? fert.id : '') === id ? 'on' : ''}" data-action="gs-fert" data-id="${id}" data-plot="${o.plotId}" aria-pressed="${(fert ? fert.id : '') === id}" aria-label="${aria}" ${n === 0 ? 'disabled' : ''}><span>${pic}${n ? `<b>${n}</b>` : ''}</span>${name}</button>`;
    const ferts = Object.values(IC.Catalog.GROW_FERTILIZERS)
      .map((f) => chip(f.id, bottle(f.id), colorOf(f).replace(/^./, (c) => c.toUpperCase()), `Abono ${colorOf(f)}: ${sup[f.id] > 0 ? `tienes ${sup[f.id]}` : 'no tienes'}`, sup[f.id] || 0))
      .join('');

    const prev = IC.Actions.computeGrowPreview(state, o.plotId, cur.st.id, fert ? fert.id : '');
    return `
      <article class="pt-card gs-plant">
        <h3>¿Qué plantas?</h3>
        <div class="gs-grid">${cards}</div>
        ${list.length > FEW && at < FEW ? `<button class="gs-link" data-action="gs-all">${showAll ? 'Ver menos' : `Ver las ${list.length}`}</button>` : ''}
        <p class="gs-fit ${FIT[cur.fit].tone}">${FIT[cur.fit][o.env]}</p>
        <h3>¿Con abono?</h3>
        <div class="gs-ferts">${chip('', '<i class="gs-none" aria-hidden="true"></i>', 'Sin nada', 'Sin abono')}${ferts}</div>
        ${fert ? fx(fertFx(fert)) : ''}
        <ul class="pt-facts">${fact('chivato', 'Lo que dará', `unos ${prev.grams} g`)}${fact('reloj', 'Lo que tarda', IC.PlantUI.spell(prev.durationVMins))}${fact('sirena', 'Lo que llama la atención', `+${prev.heatGain} % calor`)}</ul>
        ${IC.GardenUI.odds(state, prev.quality, o.env, 'Bien cuidada, puede salir', cur.st.id)}
        <button class="pt-go" data-action="start-grow" data-id="${o.plotId}" data-strain="${cur.st.id}" data-fert="${fert ? fert.id : ''}">${IC.PlantUI.pic('semilla')}<span>Plantar ${esc(cur.st.name)}</span></button>
      </article>`;
  }

  // Lo que falta para poder plantar en un cuarto vacío, y el botón que lo monta todo
  function fitOut(state, plotId, away) {
    const env = IC.Rooms.envOf(plotId);
    const missing = IC.Actions.getMissingGrowGear(state, plotId);
    const cost = missing.reduce((n, m) => n + m.cost, 0);
    const name = IC.Rooms.label(state, plotId);
    const items = IC.Rooms.needs(state, plotId)
      .map((kind) => {
        const lack = missing.find((m) => m.id === kind);
        const i = IC.Actions.getGrowEquipTier(state, kind, plotId);
        return `<li class="${lack ? '' : 'have'}">${IC.GrowArt.gear(kind, Math.max(1, i.lvl), env)}<span>${esc(lack ? lack.name : i.current.name)}</span><b>${lack ? euros(lack.cost) : 'La tienes'}</b></li>`;
      })
      .join('');
    return `
      <article class="pt-card gs-plant gs-fitout">
        <h3>${state.era === 0 ? 'Monta tu armario' : `${esc(name)}, por montar`}</h3>
        <ul>${items}</ul>
        ${away || `<button class="pt-go" data-action="fit-out" data-id="${plotId}" ${state.cash < cost ? 'disabled' : ''}><span>${lacks(state, cost) || `Montarlo por ${euros(cost)}`}</span></button>`}
      </article>`;
  }

  IC.GrowShop = {
    render,
    open,
    close,
    isOpen,
    planter,
    fitOut,
    gearSheet,
    // Piezas que usan la pantalla de la planta y el semillero
    sheet,
    buyBtn,
    art,
    bottle,
    effect,
    colorOf,
    homeOf,
    envelope,
    packet,
    shelf,
    head,
    tabs,
    numbers,
    places,
    setRoom: (state, id) => {
      gearOf = id;
      pick.equip = '';
      about = false;
      render(state);
    },
    refresh: (state) => isOpen() && render(state),
    setTab: (state, id) => {
      tab = TABS.some((t) => t[0] === id) ? id : 'seeds';
      about = false;
      render(state);
    },
    // Tocar algo de la estantería: sale su ficha y Nico te cuenta
    look: (state, id) => {
      pick[tab] = id;
      about = true;
      render(state);
      speak(state);
    },
    // Tras pedirle consejo, el consejo
    listen: (state) => {
      about = false;
      if (!isOpen()) return;
      render(state);
      speak(state);
    },
    toggleAll: () => (showAll = !showAll),
  };
})(window);
