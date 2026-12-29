// Imperio Criminal — ui/bags.js
// La mesa de embolsar de tu piso. Dos cosas: la bolsa de cada encargo, que pesas tú a mano (la hierba cae a puñados desiguales
// y se afina a pellizcos, así que puede ir justa, larga o corta), y hacer chivatos de 1 g a 1 kg para guardarlos. Las reglas están en core/stash.js; los estilos, en bags.css.
// También dibuja las bolsas para el resto de ventanas (shape, icon) y lleva el arrastre que comparte con el pase (dragger).

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const { esc } = IC.View.util;

  const INK = '#120d0a';
  const MAX_BUDS = 22; // Cogollos que se dibujan en el plato
  const f1 = (n) => Math.round(n * 10) / 10;
  const weight = (g) => IC.State.formatWeight(g).replace(/(\d)(k?g)$/, '$1 $2');
  const { tenth, nice } = IC.Stash;
  const lacks = (n) => (n === 1 ? 'Le falta 1 g' : `Le faltan ${nice(n)} g`);
  const exactly = (g) => (g < 1000 ? `${nice(g)} g` : weight(g)); // Con décimas, para la báscula
  const strain = (id) => IC.Catalog.WEED_STRAINS[id] || { name: 'hierba' };
  const quality = (id) => IC.Catalog.WEED_QUALITIES[id] || IC.Catalog.WEED_QUALITIES.neutra;
  const first = (name) => IC.State.firstName(name);
  const place = (id) => ((IC.Catalog.STREET_LOCATIONS[id] || {}).name || '').split(' /')[0];
  const hm = (v) => IC.State.formatVirtualHM(v);
  const sfx = (kind) => IC.FX && IC.FX.playSfx(kind);
  const keyOf = (l) => `${l.strainId}|${l.qualityId}`;
  const svg = (d) => `<svg class="zb-ico" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const ICON = {
    ok: svg('<path d="m5 12.500 4.500 4.500L19 7.500"/>'),
    bag: svg('<path d="M7 6h10v13a1.500 1.500 0 0 1-1.500 1.500h-7A1.500 1.500 0 0 1 7 19z"/><path d="M6 3.500h12V6H6zM10 11h4"/>'),
    none: svg('<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500v5.500M12 16.200v.1"/>'),
    close: svg('<path d="m6 6 12 12M18 6 6 18"/>'),
  };

  // =========================================================================
  // LAS BOLSAS DIBUJADAS: la base está en (0, 0). El color del cierre es el de la calidad
  // =========================================================================
  const SIZES = { 1: [13, 27, 1], 5: [15, 32, 1], 10: [17, 37, 1], 20: [19, 42, 2], 50: [22, 47, 3], 100: [25, 51, 3] }; // Media anchura, alto y cogollos
  const line = `stroke="${INK}" stroke-width="3" stroke-linejoin="round"`;

  function shape(lot) {
    const { color } = quality(lot.qualityId);
    const src = IC.Plants.budSrc(lot.strainId);
    const bud = (x, y, s) => `<image href="${src}" x="${f1(x - s / 2)}" y="${f1(y - s)}" width="${f1(s)}" height="${f1(s)}"/>`;
    const shadow = '<ellipse cx="0" cy="0" rx="27" ry="4" fill="#000" opacity="0.45"/>';
    if (lot.pack >= 1000) {
      // Un kilo: un fardo de cogollos prensados, envuelto en plástico y atado con dos cintas
      if (IC.Painted.has('fardo')) {
        // Las cintas llevan el color de la calidad, y por delante asoma un cogollo de los suyos
        return `${shadow}${IC.Painted.fit('fardo', -31, -46, 62, 46)}
          <path d="M-16.900 -1.200V-32.400L-15.300 -44.700H-8.800L-12.200 -32.400V-1.200Z M12.900 -1.200V-32.400L9.300 -44.700H13.900L17.100 -32.400V-1.200Z" fill="${color}" fill-opacity="0.72" stroke="${INK}" stroke-width="0.800" stroke-linejoin="round"/>${bud(0, -4, 25)}`;
      }
      const row = (y, s, xs) => xs.map((x) => bud(x, y, s)).join('');
      const box = 'M-31 -2C-33 -12 -32 -24 -30 -32L-21 -43C-6 -46 16 -46 30 -43C32 -32 32 -20 31 -11L22 -1C6 2 -16 2 -31 -2Z';
      const strap = (x) => `<path d="M${x} 0V-32L${x + 9} -44H${x + 16}L${x + 7} -32V0Z" fill="${color}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`;
      return `${shadow}
        <path d="${box}" fill="#26331f" ${line}/>
        ${row(-28, 17, [-13, 0, 13, 23])}${row(-15, 19, [-22, -9, 4, 16, 25])}${row(-1, 19, [-23, -11, 2, 14])}
        <path d="M22 -1V-31L30 -42C32 -32 32 -20 31 -11Z" fill="#0d1409" fill-opacity="0.45"/><path d="M-30 -32H22L30 -43" fill="none" stroke="#0d1409" stroke-opacity="0.5" stroke-width="2"/>
        ${strap(-19)}${strap(4)}
        <path d="${box}" fill="#e6f4ea" fill-opacity="0.13"/><path d="${box}" fill="none" ${line}/>
        <path d="M-26 -27L-23 -8M-6 -27L-4 -14M17 -28L18 -17M-16 -39L-3 -41" fill="none" stroke="#fff" stroke-opacity="0.55" stroke-width="2" stroke-linecap="round"/>`;
    }
    if (!lot.pack) {
      // Suelta, en una bandeja
      const much = (lot.grams || 1) >= 60;
      if (IC.Painted.has('bandeja_vacia')) {
        const tray = IC.Painted.fit('bandeja_vacia', -31, -23, 62, 25);
        return `${shadow}${tray}${bud(-13, -5, 23)}${bud(13, -5, 23)}${bud(0, -4, 25)}${much ? bud(-7, -18, 23) + bud(8, -19, 22) + bud(0, -31, 21) : ''}
          <svg x="-33" y="-7" width="66" height="10" viewBox="-33 -7 66 10">${tray}</svg><path d="M-29 -7H29" stroke="${color}" stroke-width="2.200" stroke-linecap="round"/>`;
      }
      return `${shadow}
        <path d="M-28 -9H28L23 1H-23Z" fill="#6b655c" ${line}/><path d="M-23 -5H20" stroke="#fff" stroke-opacity="0.3" stroke-width="2" stroke-linecap="round"/>
        ${bud(-13, -7, 23)}${bud(13, -7, 23)}${bud(0, -7, 25)}${much ? bud(-7, -20, 23) + bud(8, -21, 22) + bud(0, -33, 21) : ''}
        <path d="M-29 -10H29" stroke="${color}" stroke-width="3.500" stroke-linecap="round"/>`;
    }
    const [w, h, n] = SIZES[lot.pack] || SIZES[100];
    const body = `M${-w} 0C${-w - 3} ${-h * 0.4} ${-w - 2} ${-h * 0.7} ${-w + 1} ${-h}H${w - 1}C${w + 2} ${-h * 0.7} ${w + 3} ${-h * 0.4} ${w} 0C${w * 0.5} 3 ${-w * 0.5} 3 ${-w} 0Z`;
    const s = w * 1.15;
    const buds = n === 1 ? bud(0, -2, w * 1.75) : n === 2 ? bud(-w * 0.36, -2, s * 1.05) + bud(w * 0.4, -h * 0.3, s * 1.05) : bud(-w * 0.38, -2, s) + bud(w * 0.42, -3, s) + bud(0, -h * 0.35, s);
    return `${shadow}
      <path d="${body}" fill="#26302a" ${line}/>${buds}<path d="${body}" fill="#dff1ea" fill-opacity="0.16"/>
      <path d="M${-w + 4} ${-h * 0.72}C${-w + 2} ${-h * 0.45} ${-w + 2} ${-h * 0.3} ${-w + 4} ${-h * 0.14}" fill="none" stroke="#fff" stroke-opacity="0.5" stroke-width="2.200" stroke-linecap="round"/>
      <path d="M${-w - 1} ${-h - 6}H${w + 1}V${-h + 1}H${-w - 1}Z" fill="${color}" ${line}/>`;
  }

  // tag: lo que pone la pegatina. Sin decir nada, el tamaño de la bolsa
  function icon(lot, size, tag) {
    const label = tag === undefined ? (lot.pack ? IC.Stash.packName(lot.pack) : '') : tag;
    return `<span class="zb-art" style="width:${size}px;height:${size}px"><svg viewBox="-33 -60 66 66" aria-hidden="true">${shape(lot)}</svg>${label ? `<b>${label}</b>` : ''}</span>`;
  }

  // '137 g sueltos, 5 de 1 g y 2 de 5 g'
  const countOf = (p, n) => `${n} de ${IC.Stash.packName(p)}`;
  function describe(l) {
    const out = IC.Stash.PACKS.filter((p) => l.packs[p]).map((p) => countOf(p, l.packs[p]));
    if (l.loose) out.unshift(l.grams === l.loose ? 'toda suelta' : `${weight(l.loose)} sueltos`);
    return out.length > 1 ? `${out.slice(0, -1).join(', ')} y ${out[out.length - 1]}` : out[0] || '';
  }

  // Qué pasará si le das esa bolsa: cómo va de peso y si la hierba es la que él espera
  const EXPECTS = { strain: 'Se la cuelas como si fuera la que pidió.', before: 'La última era mejor.', photo: 'No es la de la foto.', promise: 'No es lo que prometiste.', price: 'Por ese dinero espera algo mejor.' };
  // Por qué lo nota tanto o tan poco
  const EYES = { despiste: 'Va siempre con prisa y ni mira la bolsa.', bascula: 'Pesa todo lo que compra.' };
  const KNOWS = { novato: 'No está muy puesto en esto.', habitual: '', entendido: 'Tiene mucho ojo.' };
  const why = (w) => ([EYES[w.habit] || KNOWS[w.knows]].filter(Boolean).map((t) => ` ${t}`)[0] || '');
  const times = (p) => `${Math.round(p * 100)} de cada 100 veces`;
  function verdict(state, msg, a, grams, qualityId, strainId) {
    const w = IC.People.weighing(state, msg, a, grams);
    const risk = IC.People.risk(state, msg, a, qualityId, strainId);
    const who = (state.phone.contacts || []).find((c) => c.id === msg.contactId) || {};
    const out = [];
    if (w.diff < 0) out.push(`${lacks(-w.diff)}. Lo nota ${times(w.p)}.${why(w)}`);
    else if (w.diff > 0) out.push(who.owesMore ? `Lleva ${nice(w.diff)} g de más, como le dijiste.` : `Lleva ${nice(w.diff)} g de más. Lo nota ${times(w.p)}, y lo agradece.${why(w)}`);
    else if (who.owesMore) out.push('Le dijiste que esta vez le echarías de más.');
    if (risk.gap > 0) out.push(`${EXPECTS[risk.why]} ${risk.spot ? 'Entiende mucho: te pilla' : 'No lo ve; al probarla lo nota'} ${times(risk.p)}.${risk.why === 'strain' && risk.spot ? ' Si lo ve aquí, se va.' : ''}`);
    return { ok: !w.diff, diff: w.diff, text: out.join(' ') || (w.real ? 'Casi clavado. Nadie lo nota.' : 'Clavado.') };
  }
  // Con el cliente de otro jugador no sabes en qué se fija: solo ves lo que marca la báscula
  function weighed(a, grams, qualityId) {
    const real = tenth(grams - a.grams);
    const diff = Math.abs(real) <= IC.People.slack(a.grams) + 0.01 ? 0 : real;
    const what = diff < 0 ? `${lacks(-diff)}.` : diff > 0 ? `Lleva ${nice(diff)} g de más.` : real ? 'Casi clavado.' : 'Clavado.';
    return { ok: !diff, diff, text: `${what}${qualityId === a.qualityId ? '' : ` Han hablado de calidad ${quality(a.qualityId).name.toLowerCase()}.`}` };
  }

  // =========================================================================
  // ARRASTRAR: lo usan esta ventana y la del pase
  // =========================================================================
  // on.pick(e): qué se ha cogido, { src, into(), ... } o nada. Con held se queda donde está aunque se mueva el dedo. on.over(g) al entrar o salir del sitio. on.drop(g, roto)
  const inside = (el, x, y, pad) => {
    const r = el.getBoundingClientRect();
    return x > r.left - pad && x < r.right + pad && y > r.top - pad && y < r.bottom + pad;
  };
  function dragger(root, on) {
    let g = null;
    root.addEventListener('pointerdown', (e) => {
      if (g || e.button > 0) return;
      const got = on.pick(e);
      if (!got) return;
      e.preventDefault();
      const r = got.src.getBoundingClientRect();
      g = Object.assign(got, { id: e.pointerId, x: e.clientX, y: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, w: r.width, ghost: null, over: false });
    });
    document.addEventListener('pointermove', (e) => {
      if (!g || e.pointerId !== g.id) return;
      if (!g.ghost) {
        if (g.held || Math.hypot(e.clientX - g.x, e.clientY - g.y) < 7) return;
        g.ghost = g.src.cloneNode(true);
        g.ghost.classList.add('deal-ghost');
        g.ghost.style.width = `${g.w}px`;
        root.append(g.ghost);
        if (on.lift) on.lift(g);
      }
      const into = g.into();
      const over = !!into && inside(into, e.clientX, e.clientY, 14);
      const [up, turn] = on.tilt ? on.tilt(g, over) : [0, 4];
      g.ghost.style.transform = `translate(${e.clientX - g.dx}px, ${e.clientY - g.dy - up}px) rotate(${turn}deg)`;
      if (over !== g.over) {
        g.over = over;
        if (on.over) on.over(g);
      }
    });
    const end = (e) => {
      if (!g || e.pointerId !== g.id) return;
      const x = g;
      g = null;
      if (x.ghost) x.ghost.remove();
      on.drop(x, e.type === 'pointercancel');
    };
    document.addEventListener('pointerup', end);
    document.addEventListener('pointercancel', end);
    return { now: () => g };
  }

  // =========================================================================
  // LA VENTANA
  // =========================================================================
  let b = null; // { state, onDone, view: 'order' | 'stock', id, lot, grams, own, sel, want, note, busy }
  const root = document.getElementById('modal-bags');
  const $ = (sel) => root.querySelector(sel);
  // Tus citas y, jugando con más gente, las suyas que aún no tienen bolsa (llevan owner y name, de IC.Coop.mates). id: la que estás mirando
  const boardOf = (state, id) => IC.Stash.board(state).concat(IC.Coop.mates(state).filter((x) => x.how === 'casa' || x.msg.id === id));
  const orderNow = () => boardOf(b.state, b.id).find((x) => x.msg.id === b.id) || null;
  const homeLots = () => IC.Stash.lots(b.state, 'home');

  const SAYS = { bolsa: 'Lista', justo: 'Te sale', casa: 'Por hacer', nada: 'No tienes', espera: 'En casa' };
  function tabs(list) {
    const one = (x) => `
      <button class="zb-tab ${b.view === 'order' && b.id === x.msg.id ? 'on' : ''} is-${x.how}" data-key="${x.msg.id}" data-bag="order" data-id="${x.msg.id}" aria-pressed="${b.view === 'order' && b.id === x.msg.id}">
        ${IC.Portraits.renderPortrait(x.msg.contactId || x.msg.sender, { size: 42, name: x.msg.sender })}
        <span><strong>${esc(first(x.msg.sender))}</strong><small>${x.a.grams} g, ${hm(x.msg.meetAtV)}</small><em>${ICON[IC.Stash.isReady(x) ? 'ok' : x.how === 'nada' ? 'none' : 'bag']}${x.owner && x.how === 'casa' ? `De ${esc(x.name)}` : SAYS[x.how]}</em></span>
      </button>`;
    return `<nav class="zb-tabs">${list.map(one).join('')}${b.state.era > 0 ? '' : `<button class="zb-tab own ${b.view === 'stock' ? 'on' : ''}" data-key="own" data-bag="stock" aria-pressed="${b.view === 'stock'}">${ICON.bag}<span><strong>Hacer chivatos</strong><small>De 1 g a 1 kg</small></span></button>`}</nav>`;
  }

  // --- LA BOLSA DE UN ENCARGO ---
  const inBag = (key) => (b.lot === key ? b.grams : 0);
  const stockOf = (l) => tenth(l.grams + IC.Stash.dustOf(b.state, l.strainId, l.qualityId));
  function lotBtn(l, a) {
    const q = quality(l.qualityId);
    const left = tenth(stockOf(l) - inBag(keyOf(l)));
    return `
      <button class="deal-bag ${l.qualityId === a.qualityId ? 'exact' : ''}" style="--q:${q.color}" data-key="${keyOf(l)}" data-lot="${keyOf(l)}" ${left <= 0 ? 'data-empty="1"' : ''} aria-label="${esc(strain(l.strainId).name)}, calidad ${esc(q.name)}, ${nice(left)} gramos">
        ${icon({ strainId: l.strainId, qualityId: l.qualityId, pack: 0, grams: left }, 84, exactly(left))}
        <small>${esc(strain(l.strainId).name)}<em>${esc(q.name)}</em></small>
      </button>`;
  }

  function leaveBtn(m, cls) {
    const mins = IC.Actions.getTravelCostMins(b.state);
    return `<button class="btn ${cls || 'btn-amber'}" data-action="travel-loc" data-id="${m.locationId}">Salir hacia ${esc(place(m.locationId))}<small>+${mins} min</small></button>`;
  }
  const meetLine = (x) => `${IC.State.dots(x.a.price)} €, a las ${hm(x.msg.meetAtV)} en ${esc(place(x.msg.locationId))}`;

  function orderHtml(x, list) {
    const { msg, a } = x;
    const name = esc(first(msg.sender));
    const st = esc(strain(a.strainId).name);
    const nextUp = list.find((o) => o.msg.id !== msg.id && o.how === 'casa' && (x.owner || !o.owner));
    const more = nextUp ? `<button class="btn btn-secondary" data-bag="order" data-id="${nextUp.msg.id}">Ahora, la de ${esc(first(nextUp.msg.sender))}</button>` : '';
    if (x.owner && (x.how === 'espera' || IC.Stash.isReady(x))) {
      return `
        <section class="zb-done" data-key="theirs-${msg.id}">
          ${icon({ strainId: a.strainId, qualityId: a.qualityId, pack: 20 }, 170, '')}
          <div><h3>La bolsa de ${name} ya está hecha</h3><p>${x.how === 'espera' ? `Se queda aquí hasta que ${esc(x.name)} pase a por ella.` : `La tiene ${esc(x.name)}.`}</p><p>${meetLine(x)}</p>
          <div class="zb-btns">${more}<button class="btn btn-amber" data-bag="close">Listo</button></div></div>
        </section>`;
    }
    if (x.how === 'bolsa') {
      const bag = msg.bag;
      const q = quality(bag.qualityId);
      const { diff } = IC.People.weighing(b.state, msg, a, bag.grams);
      const odd = [bag.qualityId !== a.qualityId ? `No es la que habéis hablado (${esc(quality(a.qualityId).name)})` : '', diff < 0 ? lacks(-diff) : diff > 0 ? `Lleva ${nice(diff)} g de más` : ''].filter(Boolean).join('. ');
      return `
        <section class="zb-done" data-key="done-${msg.id}">
          ${icon({ strainId: bag.strainId, qualityId: bag.qualityId, pack: 20 }, 170, `${nice(bag.grams)} g`)}
          <div><h3>Bolsa lista para ${name}</h3><p>${nice(bag.grams)} g de ${st}, <em style="color:${q.color}">${esc(q.name)}</em></p><p>${meetLine(x)}</p>${odd ? `<p class="zb-odd">${odd}.</p>` : ''}
          <div class="zb-btns">${nextUp ? more + leaveBtn(msg, 'btn-secondary') : leaveBtn(msg)}<button class="btn btn-ghost" data-bag="undo" data-id="${msg.id}">Abrirla y volver a pesar</button></div></div>
        </section>`;
    }
    if (x.how === 'justo' && !b.own) {
      const bags = Object.keys(x.use).map((p) => icon({ strainId: a.strainId, qualityId: a.qualityId, pack: Number(p) }, 104, `${x.use[p] / p} × ${p} g`)).join('');
      return `
        <section class="zb-done" data-key="just-${msg.id}">
          <span class="zb-row">${bags}</span>
          <div><h3>Lo de ${name} te sale con tus chivatos</h3><p>${a.grams} g de ${st}, ${esc(quality(a.qualityId).name)}</p><p>${meetLine(x)}</p>
          <div class="zb-btns">${nextUp ? more + leaveBtn(msg, 'btn-secondary') : leaveBtn(msg)}<button class="btn btn-ghost" data-bag="own">Pesarle una bolsa aparte</button></div></div>
        </section>`;
    }
    const lots = homeLots().filter((l) => l.strainId === a.strainId);
    if (!lots.length) {
      return `
        <section class="zb-done" data-key="none-${msg.id}">
          <div><h3>No ${x.owner ? 'nos' : 'te'} queda ${st}</h3><p>${name} espera ${a.grams} g${x.owner ? ` de ${esc(x.name)}` : ''}: ${meetLine(x)}</p>
          <div class="zb-btns"><button class="btn btn-amber" data-action="travel-loc" data-id="trastero">Ir a Proveedores</button></div></div>
        </section>`;
    }
    return `
      <section class="deal-table zb-table" data-key="weigh-${msg.id}">
        <div class="deal-pack"><h3>${x.owner ? 'Vuestra' : 'Tu'} ${st}</h3><div class="deal-slots">${lots.map((l) => lotBtn(l, a)).join('')}</div></div>
        <div class="deal-mid">
          <div class="deal-scale" data-key="scale">
            <div class="deal-plate"></div>
            <div class="deal-body zb-body">
              <button data-bag="out" aria-label="Quitar un pellizco">−</button><div class="deal-lcd"><strong>0</strong><span></span></div><button data-bag="in" aria-label="Echar un pellizco">+</button>
              <div class="zb-gauge" style="--w:${f1((IC.People.slack(a.grams) / a.grams) * 133)}%"><i></i></div>
            </div>
          </div>
          <p class="deal-note"></p>
        </div>
        <div class="zb-out"><h3>Para ${name}</h3><p>${x.owner ? `Ha quedado con ${esc(x.name)}<br>` : ''}${a.grams} g de ${st}, ${esc(quality(a.qualityId).name)}<br>${meetLine(x)}</p><button class="btn btn-amber" data-bag="seal">Cerrar la bolsa</button></div>
      </section>`;
  }

  // Sitio de cada cogollo en el plato: siempre el mismo para que el montón no baile
  function budStyle(i) {
    const a = i * 2.399;
    const r = Math.sqrt(i) * 14;
    return `left:calc(50% + ${(Math.cos(a) * r * 1.5).toFixed(1)}px);bottom:${(12 + Math.max(0, 13 - Math.abs(Math.sin(a) * r * 0.55)) + (i % 3) * 5).toFixed(1)}px;--r:${((i * 67) % 120) - 60}deg`;
  }

  function paintScale() {
    const plate = $('.deal-plate');
    if (!plate) return;
    const x = orderNow();
    const a = x.a;
    const v = b.grams ? (x.owner ? weighed(a, b.grams, b.lot.split('|')[1]) : verdict(b.state, x.msg, a, b.grams, b.lot.split('|')[1])) : null;
    $('.deal-scale').classList.toggle('ok', !!v && v.ok);
    $('.deal-lcd strong').textContent = b.grams.toFixed(1).replace('.', ',');
    $('.deal-lcd span').textContent = `de ${a.grams} g`;
    const gauge = $('.zb-gauge');
    gauge.style.setProperty('--p', `${Math.min(100, (b.grams / a.grams) * 66.7).toFixed(1)}%`); // Lo hablado cae a dos tercios
    gauge.dataset.is = !v ? '' : v.ok ? 'ok' : v.diff > 0 ? 'more' : 'less';
    const shown = b.grams ? Math.max(1, Math.min(MAX_BUDS, Math.round(b.grams / Math.max(0.25, a.grams / 13)))) : 0;
    if (plate.dataset.of !== (b.lot || '')) plate.innerHTML = '';
    plate.dataset.of = b.lot || '';
    while (plate.children.length > shown) plate.lastElementChild.remove();
    while (plate.children.length < shown) {
      const [s, q] = b.lot.split('|');
      const bud = document.createElement('i');
      bud.style.cssText = budStyle(plate.children.length);
      bud.innerHTML = IC.Plants.renderBudIcon(s, q, 50);
      plate.append(bud);
    }
    $('.deal-note').textContent = v ? v.text : 'Mantén pulsada la hierba y ve echando. Para afinar, a pellizcos con − y +.';
    $('[data-bag="out"]').disabled = !b.grams;
    $('[data-bag="seal"]').disabled = b.grams < IC.Stash.LEAST;
  }

  // --- HACER CHIVATOS ---
  const wantText = () => Object.keys(b.want).filter((p) => b.want[p] > 0).map((p) => `${p}:${b.want[p]}`).join(';');
  function stockHtml() {
    const lots = homeLots();
    if (!lots.length) {
      return `<section class="zb-done" data-key="empty"><div><h3>No tienes hierba en casa</h3><p>Lo que compras o cosechas llega suelto o en paquetes de kilo. Aquí lo pasas a chivatos, que es lo que se vende en la calle.</p></div></section>`;
    }
    if (!lots.some((l) => keyOf(l) === b.sel)) {
      b.sel = keyOf(lots[0]);
      b.want = {};
    }
    const l = lots.find((x) => keyOf(x) === b.sel);
    const p = IC.Stash.preview(b.state, l.strainId, l.qualityId, wantText());
    const biggest = (x) => IC.Stash.PACKS.filter((n) => x.packs[n]).pop() || 0;
    const pick = (x) => `
      <button class="zb-lot ${keyOf(x) === b.sel ? 'on' : ''}" style="--q:${quality(x.qualityId).color}" data-key="${keyOf(x)}" data-bag="lot" data-id="${keyOf(x)}" aria-pressed="${keyOf(x) === b.sel}">
        ${icon({ strainId: x.strainId, qualityId: x.qualityId, pack: x.loose ? 0 : biggest(x), grams: x.loose || x.grams }, 54, '')}
        <span><strong>${esc(strain(x.strainId).name)}</strong><small><em>${esc(quality(x.qualityId).name)}</em>, ${weight(x.grams)}</small><small class="zb-what">${describe(x)}</small></span>
      </button>`;
    const row = (size) => {
      const n = b.want[size] || 0;
      const have = l.packs[size] || 0;
      const add = p.have - (n ? 0 : have * size) - p.need >= size; // Las que ya tienes de los tamaños que haces no se tocan
      return `
        <li class="${n ? 'on' : ''} ${size > l.grams ? 'far' : ''}" data-key="${size}">
          ${icon({ strainId: l.strainId, qualityId: l.qualityId, pack: size }, 46, '')}
          <span><strong>${IC.Stash.packName(size)}</strong><small>${have ? `tienes ${have}` : `${Math.min(IC.Stash.PER_SLOT, IC.Stash.capOf(size) / size)} por hueco`}</small></span>
          <button data-bag="less" data-id="${size}" aria-label="Una menos de ${IC.Stash.packName(size)}" ${n ? '' : 'disabled'}>−</button><b>${n}</b><button data-bag="more" data-id="${size}" aria-label="Una más de ${IC.Stash.packName(size)}" ${add ? '' : 'disabled'}>+</button>
        </li>`;
    };
    const low = l.loose >= 100 || l.loose + (l.packs[100] || 0) * 100 >= 1000;
    const room = p.free < 1 ? 'no te queda ningún hueco libre' : p.free === 1 ? 'te queda 1 hueco libre' : `te quedan ${p.free} huecos libres`;
    const sum = p.n ? `Usas ${weight(p.need)} de ${weight(p.have)}. ${p.why && p.why !== 'Elige cuántas' ? `<em>${p.why}.</em>` : `${IC.State.sharedClock() ? room[0].toUpperCase() + room.slice(1) : `Tardas ${p.mins} min y ${room}`}.`}` : b.note || 'Elige cuántas quieres de cada tamaño. A la calle sales con las de 1 a 50 g; el resto se queda en casa.';
    return `
      <section class="zb-stock" data-key="stock">
        <div class="zb-lots">${lots.map(pick).join('')}</div>
        <div class="zb-make">
          <ul>${IC.Stash.PACKS.map(row).join('')}</ul>
          <div class="zb-foot"><p>${sum}</p><div>${low ? '<button class="btn btn-secondary" data-bag="pack">Juntar en bolsas grandes</button>' : ''}<button class="btn btn-amber" data-bag="make" ${p.n && !p.why ? '' : 'disabled'}>${p.n > 1 ? `Hacer ${p.n} bolsas` : p.n ? 'Hacer 1 bolsa' : 'Embolsar'}</button></div></div>
        </div>
      </section>`;
  }

  // --- PINTAR ---
  const signature = () => JSON.stringify([IC.State.getSlots(b.state), IC.Stash.signature(b.state), IC.Stash.orders(b.state).map((m) => [m.id, m.meetAtV, m.locationId]), IC.Coop.mates(b.state).map((x) => [x.msg.id, x.how, x.name])]);
  function paint() {
    const { state } = b;
    const list = boardOf(state, b.id);
    if (b.view === 'order' && !list.some((x) => x.msg.id === b.id)) {
      b.view = 'stock';
      b.lot = null;
      b.grams = 0;
    }
    // Lo que tenías en el plato puede haberlo gastado otro
    const lot = b.lot && homeLots().find((l) => keyOf(l) === b.lot);
    if (b.lot && !(lot && lot.grams > 0)) {
      b.lot = null;
      b.grams = 0;
    } else if (lot) b.grams = Math.min(b.grams, stockOf(lot));
    b.sig = signature();
    const space = IC.Stash.room(state);
    IC.Paint.into($('.zb-box'), `
      <header class="zb-head"><div><h2 id="bags-title">La mesa de embolsar</h2><p class="${space.full ? 'full' : ''}">${space.over ? space.text : `${space.used} de ${space.total} huecos ocupados`}</p></div><button class="deal-x" data-bag="close" aria-label="Cerrar">${ICON.close}</button></header>
      ${tabs(list)}
      ${b.view === 'order' ? orderHtml(orderNow(), list) : stockHtml()}`);
    paintScale();
    // En el móvil las hierbas van en fila: la elegida, siempre a la vista
    const on = b.seen !== b.sel && $('.zb-lot.on');
    if (on) {
      b.seen = b.sel;
      on.scrollIntoView({ block: 'nearest', inline: 'center' });
    }
  }

  // --- ECHAR HIERBA ---
  // Cae a puñados desiguales y sin parar sola: hay que soltar a tiempo y rematar a pellizcos
  const rnd = (from, to) => from + Math.random() * (to - from);
  const agreedGrams = () => orderNow().a.grams;
  const handful = () => tenth(Math.max(rnd(0.1, 0.4), agreedGrams() * rnd(0.04, 0.12)));
  const pinch = () => tenth(Math.max(rnd(0.06, 0.24), IC.People.slack(agreedGrams()) * rnd(0.5, 1.2)));

  function addWeed(key, amount) {
    const l = homeLots().find((x) => keyOf(x) === key);
    if (!l || !orderNow() || b.busy) return false;
    if (b.lot !== key) {
      b.lot = key;
      b.grams = 0;
      paint(); // La que había en el plato vuelve a su bandeja
    }
    const most = Math.min(stockOf(l), agreedGrams() * 2 + 5);
    if (b.grams >= most) return false;
    b.grams = Math.min(most, tenth(b.grams + amount));
    sfx('drop');
    paintGrams(l);
    return true;
  }
  // Al echar o quitar solo cambian la báscula y lo que queda en la bandeja
  function paintGrams(l) {
    paintScale();
    const tag = root.querySelector(`[data-lot="${b.lot}"] .zb-art b`);
    if (tag) tag.textContent = exactly(tenth(stockOf(l) - b.grams));
  }
  function pour() {
    const g = b && drag.now();
    if (!g || !(g.over || g.held) || !addWeed(g.key, handful())) return;
    g.poured = true;
    b.timer = setTimeout(pour, 150);
  }
  // Un pellizco más o menos. n: los que llevas sin soltar el botón; a partir de unos cuantos va más deprisa
  function nudge(by, n) {
    if (b.busy) return false;
    const amount = pinch() * Math.max(1, Math.min(4, (n - 5) / 3));
    const on = b.lot || ($('.deal-bag.exact') || $('.deal-bag[data-lot]')).dataset.lot;
    if (by > 0) return addWeed(on, tenth(amount));
    if (!b.grams) return false;
    b.grams = Math.max(0, tenth(b.grams - amount));
    sfx('click');
    paintGrams(homeLots().find((l) => keyOf(l) === b.lot));
    return true;
  }

  const drag = dragger(root, {
    pick(e) {
      const btn = b && !b.busy && e.target.closest('[data-lot]');
      if (!btn || btn.dataset.empty) return null;
      clearTimeout(b.timer);
      // Dejando el dedo quieto encima también cae
      b.timer = setTimeout(() => {
        const g = drag.now();
        if (!g || g.ghost) return;
        g.held = true;
        pour();
      }, 230);
      return { key: btn.dataset.lot, src: btn.querySelector('.zb-art'), into: () => $('.deal-scale') };
    },
    lift() {
      clearTimeout(b.timer);
      $('.zb-box').classList.add('dragging-bag');
    },
    tilt: (g, over) => (over ? [34, 118] : [0, 4]),
    over(g) {
      clearTimeout(b.timer);
      if (g.over) b.timer = setTimeout(pour, 130);
    },
    drop(g, broken) {
      if (!b) return;
      clearTimeout(b.timer);
      $('.zb-box').classList.remove('dragging-bag');
      if (!broken && !g.poured && (g.over || !g.ghost)) addWeed(g.key, handful()); // Un toque, un puñado
    },
  });

  // --- BOTONES ---
  function run(res, then) {
    const me = b;
    me.busy = true;
    const done = (real) => {
      me.busy = false;
      me.onDone(real);
      if (b !== me) return;
      if (real.ok) then(real);
      paint();
    };
    if (res.pending) res.onDone(done);
    else done(res);
  }
  function show(view, id) {
    Object.assign(b, { view, id: id || null, lot: null, grams: 0, own: false, note: '' });
    clearTimeout(b.timer);
    paint();
  }
  function step(size, by) {
    const btn = root.querySelector(`[data-bag="${by > 0 ? 'more' : 'less'}"][data-id="${size}"]`);
    if (!btn || btn.disabled) return false;
    b.want[size] = Math.max(0, (b.want[size] || 0) + by);
    sfx(by > 0 ? 'drop' : 'click');
    paint();
    return true;
  }

  const ACTS = {
    close: () => close(),
    order: (id) => show('order', id),
    stock: () => show('stock'),
    own() {
      b.own = true;
      paint();
    },
    seal() {
      if (b.grams < IC.Stash.LEAST) return;
      clearTimeout(b.timer);
      const x = orderNow();
      const q = b.lot.split('|')[1];
      run(x.owner ? IC.Actions.prepareFor(b.state, x.owner, b.id, q, b.grams) : IC.Actions.prepareBag(b.state, b.id, q, b.grams), () => {
        sfx('stamp');
        b.lot = null;
        b.grams = 0;
        b.own = false;
      });
    },
    undo: (id) => run(IC.Actions.undoBag(b.state, id), () => sfx('click')),
    lot(id) {
      b.sel = id;
      b.want = {};
      b.note = '';
      paint();
    },
    make() {
      const [s, q] = b.sel.split('|');
      run(IC.Actions.makeBags(b.state, s, q, wantText()), (res) => {
        sfx('stamp');
        b.want = {};
        b.note = esc(res.message);
      });
    },
    pack() {
      const [s, q] = b.sel.split('|');
      run(IC.Actions.packUp(b.state, s, q), (res) => {
        sfx('stamp');
        b.want = {};
        b.note = esc(res.message);
      });
    },
  };
  // Los botones que siguen contando si los dejas pulsados. n: cuántas veces van ya
  const HOLD = {
    more: (id) => step(id, 1),
    less: (id) => step(id, -1),
    in: (id, n) => nudge(1, n),
    out: (id, n) => nudge(-1, n),
  };
  root.addEventListener('click', (e) => {
    if (!b) return;
    const btn = e.target.closest('[data-bag]');
    if (btn && !btn.disabled) {
      const act = btn.dataset.bag;
      if (HOLD[act]) {
        // Con el dedo ya se ha sumado al pulsar; con el teclado, no
        if (e.detail === 0) HOLD[act](btn.dataset.id, 0);
        return;
      }
      if (b.busy) return;
      if (['order', 'stock', 'own', 'lot', 'close'].includes(act)) sfx('click');
      ACTS[act](btn.dataset.id);
      return;
    }
    const lot = e.detail === 0 && !b.busy && e.target.closest('[data-lot]');
    if (lot && !lot.dataset.empty) addWeed(lot.dataset.lot, handful());
  });
  let hold = null;
  const letGo = () => clearTimeout(hold);
  root.addEventListener('pointerdown', (e) => {
    const btn = b && !b.busy && e.button < 1 && e.target.closest('[data-bag]');
    const act = btn && !btn.disabled && HOLD[btn.dataset.bag];
    if (!act) return;
    letGo();
    let n = 0;
    const go = () => {
      if (!b || !act(btn.dataset.id, n)) return;
      n += 1;
      hold = setTimeout(go, n === 1 ? 420 : Math.max(btn.dataset.id ? 45 : 120, 150 - n * 8)); // Los pellizcos, con calma
    };
    go();
  });
  document.addEventListener('pointerup', letGo);
  document.addEventListener('pointercancel', letGo);

  // --- ABRIR Y CERRAR ---
  // Con local propio embolsa tu gente: aquí solo se preparan las citas que te quedaran de antes
  const useful = (state) => IC.Stash.atHome(state) && (!(state.era > 0) || IC.Stash.orders(state).length > 0);
  // msgId: el encargo que vas a preparar. lotKey: la hierba con la que quieres hacer chivatos
  function open(state, msgId, lotKey, onDone) {
    if (!useful(state)) return false;
    close();
    const list = boardOf(state, msgId);
    const pick = list.find((x) => x.msg.id === msgId) || (lotKey ? null : list.find((x) => x.how === 'casa')); // Las tuyas van delante
    b = { state, onDone: onDone || (() => {}), view: pick ? 'order' : 'stock', id: pick ? pick.msg.id : null, lot: null, grams: 0, own: false, sel: lotKey || '', want: {}, note: '', busy: false };
    root.innerHTML = '<div class="deal-box zb-box"></div>';
    root.classList.remove('hidden');
    paint();
    return true;
  }
  function close() {
    if (!b) return;
    clearTimeout(b.timer);
    letGo();
    b = null;
    root.classList.add('hidden');
    root.innerHTML = '';
  }
  // Lo llama el reloj del juego: solo repinta si algo ha cambiado por fuera
  function refresh(state) {
    if (!b) return;
    b.state = state;
    if (!useful(state)) close();
    else if (!drag.now() && !b.busy && b.sig !== signature()) paint();
  }

  IC.Bags = { shape, icon, describe, verdict, dragger, open, close, refresh, isOpen: () => !!b };
})(window);
