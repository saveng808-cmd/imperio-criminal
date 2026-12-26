// Imperio Criminal — ui/breed.js
// El semillero: elegir dos variedades y cruzarlas, ver lo que ha salido, ponerle nombre y la ficha de cada una con su ADN.
// Las reglas están en core/breed.js y los estilos en breed.css. La ventana y los sobres son los del Grow Shop.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const INK = '#0b0806';
  const HOME = { indica: 'Su sitio es el armario', sativa: 'Su sitio es un patio, al sol', hibrida: 'Se da bien dentro y fuera' };

  let view = 'cross'; // 'cross' | 'mine' | 'born'
  let a = '';
  let b = '';
  let slot = 'a'; // Cuál de las dos estás eligiendo
  let share = 50;
  let aim = '';
  let mine = ''; // La variedad tuya que miras
  let tray = ''; // La bandeja que has abierto
  let ideas = [];
  let editing = false;
  let sure = false; // Has pulsado «Tirarla» una vez
  let painted = '';

  const B = () => IC.Breed;
  const T = () => IC.Genes.TRAITS;
  const esc = (s) => IC.View.util.esc(s);
  const euros = (n) => `${Math.round(n).toLocaleString('es-ES', { useGrouping: 'always' })} €`;
  const lasts = (v) => IC.GrowShop.lasts(v);
  const modal = () => document.getElementById('modal-breed');
  const root = () => document.getElementById('breed-modal-body');
  const isOpen = () => !modal().classList.contains('hidden');
  // En el móvil baja todo junto; en el ordenador, solo la parte de la izquierda
  const toTop = () => root().querySelectorAll('.gs-main-area, .gs-scroll').forEach((e) => (e.scrollTop = 0));
  const strain = (id) => IC.Catalog.WEED_STRAINS[id];
  const canBuy = (state) => state.era > 0 || state.street.location === 'growshop';

  // =========================================================================
  // DIBUJOS
  // =========================================================================
  function hsl(hex) {
    const [r, g, bl] = [0, 1, 2].map((i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255);
    const mx = Math.max(r, g, bl);
    const d = mx - Math.min(r, g, bl);
    return d ? 60 * (mx === r ? ((g - bl) / d + 6) % 6 : mx === g ? (bl - r) / d + 2 : (r - g) / d + 4) : 0;
  }

  // Un color para cada parte del ADN. Hay variedades del mismo color: aquí se separan para que no se confundan
  function paints(ids) {
    const used = [];
    const out = {};
    ids.forEach((id) => {
      let h = hsl(strain(id).leafColor);
      for (let i = 0; i < 11 && used.some((u) => Math.min(Math.abs(u - h), 360 - Math.abs(u - h)) < 26); i++) h = (h + 31) % 360;
      used.push(h);
      out[id] = `hsl(${Math.round(h)} 68% ${h > 210 && h < 300 ? 66 : 56}%)`;
    });
    return out;
  }

  // La hélice: cada peldaño es del color de la variedad de la que viene, en la proporción que tiene de ella
  function helix(dna, cls) {
    const ids = Object.keys(dna);
    const color = paints(ids);
    const W = 360;
    const mid = 42;
    const amp = 28;
    const turns = 2.25;
    const at = (t) => t * Math.PI * 2 * turns + 0.5;
    const f = (n) => n.toFixed(1);
    const N = 32;
    let edge = 0;
    const stops = ids.map((id) => ({ id, to: (edge += dna[id]) }));
    const rungs = Array.from({ length: N }, (_, i) => {
      const t = i / (N - 1);
      const s = Math.sin(at(t)) * amp;
      const own = stops.find((x) => t * 100 <= x.to + 0.01) || stops[stops.length - 1];
      const x = f(10 + t * (W - 20));
      return Math.abs(s) < 4 ? '' : `<path style="--i:${i}" d="M${x} ${f(mid - s)}V${f(mid + s)}" stroke="${color[own.id]}"/>`;
    }).join('');
    // Cada hebra va a ratos por delante y a ratos por detrás
    const strand = (sign, front) => {
      let d = '';
      let on = false;
      for (let i = 0; i <= 120; i++) {
        const t = i / 120;
        const p = at(t);
        const show = Math.cos(p) * sign >= -0.03 === front;
        if (show) d += `${on ? 'L' : 'M'}${f(10 + t * (W - 20))} ${f(mid + Math.sin(p) * amp * sign)}`;
        on = show;
      }
      return d;
    };
    const line = (front) => {
      const d = strand(1, front) + strand(-1, front);
      return `<path d="${d}" stroke="${INK}" stroke-width="9"/><path d="${d}" stroke="${front ? '#efe2c6' : '#8d8069'}" stroke-width="4.6"/>`;
    };
    return `<svg class="gn-helix ${cls || ''}" viewBox="0 0 ${W} 84" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${line(false)}<g class="gn-rungs" stroke-width="5.4">${rungs}</g>${line(true)}</svg>`;
  }

  // Lo que lleva dentro, con sus porcentajes
  function legend(dna) {
    const color = paints(Object.keys(dna));
    const list = B().shares(dna);
    const small = list.filter((x) => x.pct < 1);
    const row = (c, name, pct) => `<li style="--c:${c}"><span>${esc(name)}</span><b>${pct}</b></li>`;
    return `<ul class="gn-dna">${list.filter((x) => x.pct >= 1).map((x) => row(color[x.id], x.name, `${x.pct} %`)).join('')}${small.length ? row('#776b5d', `Trazas de ${small.length === 1 ? small[0].name : `${small.length} más`}`, '') : ''}</ul>`;
  }

  const ICONS = {
    golosa: '<path d="M12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zM8.300 8.700 4 6v6l4 0M15.700 15.300 20 18v-6l-4 0"/>',
    potente: '<path d="M13.500 3 6 13.500h5L10.500 21 18 10.500h-5z"/>',
    cargada: '<path d="M5 20h14M7 20l1.500-9h7L17 20M9 11c-2-2-1.500-5 1-6 .5-1.500 3.500-1.500 4 0 2.500 1 3 4 1 6"/>',
    rapida: '<path d="M12 5.500a7.500 7.500 0 1 1 0 15 7.500 7.500 0 0 1 0-15zM12 9v4.200l3 1.800M9.500 2.500h5"/>',
    resinosa: '<path d="M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M9.500 4.800 12 7l2.500-2.200M9.500 19.200 12 17l2.500 2.200"/>',
    dura: '<path d="M12 3l7.500 2.800v5.700c0 4.500-3 7.900-7.500 9.500-4.500-1.600-7.500-5-7.500-9.500V5.800z"/>',
    discreta: '<path d="M3 12s3.300-6 9-6 9 6 9 6-3.300 6-9 6-9-6-9-6zM4.500 4.500l15 15"/>',
  };
  const icon = (t) => `<svg class="gn-ico" viewBox="0 0 24 24" aria-hidden="true">${ICONS[t]}</svg>`;

  // Una bandeja con sus brotes, más altos cuanto menos falta. pct: 0 a 1; vacía si no se dice
  const SPROUTS = [[0.68, 9], [1.117, 11], [0.932, 19], [1.033, 27]];
  function trayArt(pct) {
    const k = pct >= 1 ? 3 : pct >= 0.66 ? 2 : pct >= 0.33 ? 1 : 0;
    const [w, h] = SPROUTS[k];
    const sprout = (x, m) => `<image href="assets/cultivo/brote_${k + 1}.png" x="${(x - (w * h * m) / 2).toFixed(1)}" y="${(32 - h * m).toFixed(1)}" width="${(w * h * m).toFixed(1)}" height="${(h * m).toFixed(1)}"/>`;
    return `<svg class="gn-tray-art" viewBox="0 ${pct === undefined ? 13 : 0} 84 50" aria-hidden="true">
      <path d="M8 29h68l-3 4H11z" fill="#2c1f14" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
      ${pct === undefined ? '' : sprout(23, 0.94) + sprout(42, 1.06) + sprout(61, 0.9)}
      <path d="M5 32h74l-5 14H10z" fill="#5b4128" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M8 36h68M28 33l1 12M55 33l-1 12" stroke="${INK}" stroke-opacity="0.5" stroke-width="1.6"/><path d="M8.500 34h67" stroke="#a37c50" stroke-width="1.4"/></svg>`;
  }

  // =========================================================================
  // PIEZAS
  // =========================================================================
  const pair = (t) => (t.kind === 'seeds' ? `Semillas de ${B().nameOf(t.strain)}` : `${B().nameOf(t.a)} × ${B().nameOf(t.b)}`);

  function trays(state) {
    const g = state.genes;
    if (view === 'mine' && !g.trays.length) return '';
    const v = Math.floor(state.worldMinutes);
    const list = g.trays.map((t) => {
      const ready = B().isReady(state, t);
      const pct = ready ? 1 : (v - t.atV) / Math.max(1, t.endV - t.atV);
      const text = ready ? (t.kind === 'seeds' ? `Recoger ${t.n}` : 'Ver qué ha salido') : `Queda ${lasts(t.endV - v)}`;
      return `<li data-key="${t.id}" class="${ready ? 'ready' : ''}">
        ${ready ? `<button data-action="gn-tray" data-id="${t.id}" aria-label="${text}: ${esc(pair(t))}">` : '<div>'}
        ${trayArt(pct)}<span><strong>${esc(pair(t))}</strong><small>${text}</small>${ready ? '' : `<i class="gn-prog"><b style="width:${Math.round(pct * 100)}%"></b></i>`}</span>
        ${ready ? '</button>' : '</div>'}</li>`;
    });
    const free = B().gear(state).trays - g.trays.length;
    if (free > 0) list.push(`<li data-key="free" class="free"><div>${trayArt()}<span><strong>${free === 1 ? 'Bandeja libre' : `${free} bandejas libres`}</strong><small>${free === 1 ? 'Aquí cabe un cruce' : 'Un cruce en cada una'}</small></span></div></li>`);
    return `<ul class="gn-trays">${list.join('')}</ul>`;
  }

  // Lo que se espera de una variedad: precio, tiempo y cosecha en el sitio donde mejor se da
  function numbers(state, st) {
    const plot = st.lineage === 'sativa' && IC.Rooms.isOpen(state, 'outdoor') ? 'outdoor' : 'indoor';
    const p = IC.Actions.computeGrowPreview(state, plot, st.id, '');
    return IC.GrowShop.facts([
      ['Suele pagarse a', `${st.prices.neutra}–${IC.State.dots(st.prices.excelente)} €/g`],
      ['Tarda', lasts(p.durationVMins)],
      ['Da unos', `${p.grams} g`],
    ]);
  }

  // =========================================================================
  // CRUZAR
  // =========================================================================
  function crossView(state) {
    const seeds = state.grow.seeds;
    const have = Object.keys(seeds).filter((id) => seeds[id] > 0 && strain(id)).sort((x, y) => (strain(y).made ? 1 : 0) - (strain(x).made ? 1 : 0) || strain(y).prices.excelente - strain(x).prices.excelente);
    if (!have.includes(a)) a = '';
    if (!have.includes(b) || b === a) b = '';
    if (a && !b) slot = 'b';
    if (!a) slot = 'a';
    if (have.length < 2) {
      return { body: `<p class="gs-empty">${have.length ? `Solo te quedan semillas de ${esc(B().nameOf(have[0]))}.` : 'No te quedan semillas.'} Para cruzar hacen falta dos variedades distintas. Nico cambia de género cada 2 o 3 días.</p>` };
    }

    const both = a && b;
    const pv = both ? B().preview(state, a, b, share, aim) : null;
    const seat = (key, id, label) => `
      <button class="gn-seat ${slot === key ? 'on' : ''} ${id ? `lin-${strain(id).lineage}` : 'empty'}" data-action="gn-slot" data-id="${key}" aria-pressed="${slot === key}" aria-label="${label}: ${id ? esc(B().nameOf(id)) : 'sin elegir'}">
        ${id ? `<span class="gs-window">${IC.Plants.renderBudIcon(id, 'buena', 64)}</span><strong>${esc(B().nameOf(id))}</strong>` : `<i aria-hidden="true">+</i><strong>${label}</strong>`}
      </button>`;
    const middle = both
      ? `${helix(pv.dna)}
         <div class="gn-share">
           <input type="range" id="gn-share" aria-label="Cuánto se parece a cada una" min="${B().EDGE[0]}" max="${B().EDGE[1]}" step="5" value="${share}" aria-valuetext="${share} % ${esc(B().nameOf(a))}, ${100 - share} % ${esc(B().nameOf(b))}" /></div>
         <p class="gn-split"><b>${share} %</b><span>Mueve la barra para que salga más a una o a la otra</span><b>${100 - share} %</b></p>`
      : `<p class="gn-hint">${a ? 'Ahora la otra. Cuanto más distintas, más sorpresas.' : 'Elige dos variedades de las que tienes.'}</p>`;
    const cards = have
      .map((id) =>
        IC.GrowShop.packet(strain(id), {
          attrs: `data-action="gn-pick" data-id="${id}"`,
          on: id === a || id === b,
          note: seeds[id] === 1 ? 'Tienes 1' : `Tienes ${seeds[id]}`,
          tag: strain(id).made ? 'Tuya' : '',
        })
      )
      .join('');
    const body = `
      <div class="gn-pair">${seat('a', a, 'La primera')}<div class="gn-mid">${middle}</div>${seat('b', b, 'La segunda')}</div>
      <h3 class="gs-h">Tus semillas</h3><div class="gs-grid">${cards}</div>`;
    if (!both) return { body };

    const gear = B().gear(state);
    const no = B().full(state);
    const odds = pv.odds
      .map((o) => {
        const inner = `${icon(o.id)}<span><b>${T()[o.id].name}</b>${T()[o.id].does}</span><em>${Math.round(o.p * 100)} %</em>`;
        return `<li>${gear.aim ? `<button data-action="gn-aim" data-id="${o.id}" class="${aim === o.id ? 'on' : ''}" aria-pressed="${aim === o.id}">${inner}</button>` : `<div>${inner}</div>`}</li>`;
      })
      .join('');
    const lin = IC.Catalog.WEED_LINEAGES[pv.st.lineage];
    return {
      body,
      side: `
        <section class="gs-detail gn-side" aria-live="polite">
          <div><h3>Lo que saldrá</h3><p class="gs-where">${esc(lin.short)}. ${HOME[pv.st.lineage]}.</p></div>
          ${numbers(state, pv.st)}
          <div class="gn-may"><h4>${gear.aim ? 'Puede heredar. Toca el que buscas' : 'Puede heredar'}</h4><ul class="gn-odds">${odds}</ul></div>
          <p class="gn-drift">Nunca sale clavado: se puede ir unos ${pv.drift} puntos. Con más jardinería, menos.</p>
          <button class="gs-main wide" data-action="gn-go" ${no ? 'disabled' : ''}>Cruzarlas</button>
          <p class="gs-why">${no || `Gastas una semilla de cada una. Sale en ${gear.hours} h, con ${gear.seeds} semillas.`}</p>
        </section>`,
    };
  }

  // =========================================================================
  // LO QUE HA SALIDO
  // =========================================================================
  function traitList(ids) {
    if (!ids.length) return '<p class="gn-plain">No ha heredado ningún rasgo. Aun así sirve para volver a cruzarla.</p>';
    return `<ul class="gn-traits">${ids.map((t) => `<li>${icon(t)}<span><b>${T()[t].name}</b>${T()[t].does}</span></li>`).join('')}</ul>`;
  }

  function bornView(state) {
    const t = state.genes.trays.find((x) => x.id === tray);
    if (!t) {
      view = 'cross';
      return crossView(state);
    }
    const st = B().newborn(t);
    const lin = IC.Catalog.WEED_LINEAGES[st.lineage];
    return {
      body: `
        <div class="gn-born" data-key="${t.id}">
          <div class="gn-face lin-${st.lineage}"><span class="gs-window">${IC.Plants.renderBudIcon(st.id, 'excelente', 120)}</span></div>
          <div class="gn-about">
            <h3>Ha salido esto</h3>
            <p class="gs-where">Hija de ${esc(B().nameOf(t.a))} y ${esc(B().nameOf(t.b))}. ${esc(lin.short)}: ${HOME[st.lineage].toLowerCase()}.</p>
            ${numbers(state, st)}
          </div>
          <div class="gn-genes"><h4>Su ADN</h4>${helix(t.child.dna, 'fresh')}${legend(t.child.dna)}</div>
          <div class="gn-got"><h4>Lo que ha heredado</h4>${traitList(t.child.traits)}</div>
          <div class="gn-naming">
            <label for="gn-name">¿Cómo se llama?</label>
            <div><input type="text" id="gn-name" maxlength="20" autocomplete="off" spellcheck="false" placeholder="Ponle nombre" value="" /><button class="gs-main" data-action="gn-keep" data-id="${t.id}">Me la quedo</button></div>
            ${ideas.length ? `<p class="gn-ideas"><span>Por ejemplo</span>${ideas.map((n) => `<button data-action="gn-idea" data-id="${esc(n)}">${esc(n)}</button>`).join('')}</p>` : ''}
            <button class="gn-toss ${sure ? 'sure' : ''}" data-action="gn-toss" data-id="${t.id}">${sure ? 'Se pierde para siempre. Tirarla' : 'No me convence'}</button>
          </div>
        </div>`,
    };
  }

  // =========================================================================
  // TUS VARIEDADES
  // =========================================================================
  function fameHtml(r) {
    const F = IC.Genes.FAME;
    const lvl = B().fameLevel(r.fame);
    const next = F[lvl + 1];
    const up = Math.round((F[lvl].price - 1) * 100);
    return `
      <div class="gn-fame">
        <h4>Su fama</h4>
        <p><b>${F[lvl].name}</b>${up ? `<em>+${up} % de precio</em>` : ''}</p>
        <div class="gn-meter" role="progressbar" aria-label="Fama" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(r.fame)}"><i style="width:${Math.max(1, r.fame)}%"></i>${F.slice(1, -1).map((f) => `<u style="left:${f.from}%"></u>`).join('')}</div>
        <small>${next ? 'Sube cada vez que a alguien le gusta, y más si es la primera vez que la prueba.' : 'No se puede ser más famosa.'}${r.sold ? ` Llevas vendidos ${IC.State.formatWeight(Math.round(r.sold))}.` : ''}</small>
      </div>`;
  }

  function mother(state, id, pct) {
    const st = strain(id);
    if (!st) return '<li><div><strong>Se ha perdido</strong></div></li>';
    const inner = `${IC.Plants.renderBudIcon(id, 'buena', 40)}<span><strong>${esc(st.name)}</strong><small>${st.made ? `Generación ${B().genOf(state, id)}` : esc(IC.Catalog.WEED_LINEAGES[st.lineage].short)}</small></span>`;
    return `<li data-key="${id}">${st.made ? `<button data-action="gn-mine" data-id="${id}">${inner}</button>` : `<div>${inner}</div>`}</li>`;
  }

  function mineView(state) {
    const list = B().list(state);
    if (!list.length) return { body: '<p class="gs-empty">Todavía no has creado ninguna. Cruza dos variedades y ponle nombre a lo que salga.</p>' };
    if (!list.some((r) => r.id === mine)) mine = list[0].id;
    const r = state.genes.made[mine];
    const st = strain(mine);
    const own = B().seedsOf(state, mine);
    const lot = B().batch(state, mine);
    const no = B().full(state);
    const cards = list
      .map((x) => IC.GrowShop.packet(strain(x.id), { attrs: `data-action="gn-mine" data-id="${x.id}"`, on: x.id === mine, note: B().seedsOf(state, x.id) ? `Tienes ${B().seedsOf(state, x.id)}` : 'Sin semillas', tone: B().seedsOf(state, x.id) ? '' : 'warn' }))
      .join('');
    const title = editing
      ? `<div class="gn-rename"><input type="text" id="gn-rename" maxlength="20" autocomplete="off" spellcheck="false" aria-label="Nombre nuevo" value="${esc(r.name)}" /><button class="gs-main" data-action="gn-save" data-id="${mine}">Guardar</button></div>`
      : `<h3>${esc(r.name)}<button class="gn-edit" data-action="gn-edit" aria-label="Cambiarle el nombre">Cambiar nombre</button></h3>`;
    const coop = state.coop && Object.keys(state.coop.profiles || {}).length;
    const guest = IC.Coop.isGuest();
    return {
      body: `
        <div class="gn-mine">
          <div class="gn-strip">${cards}</div>
          <article class="gn-sheet" data-key="${mine}">
            <header>${title}<p class="gs-where">${esc(IC.Catalog.WEED_LINEAGES[st.lineage].short)}, ${st.indica} % índica. ${HOME[st.lineage]}.</p><p class="gn-when">Generación ${r.gen}, creada el día ${r.day}${r.by && (coop || guest) ? ` por ${esc(r.by)}` : ''}.</p></header>
            ${numbers(state, st)}
            <div class="gn-genes"><h4>Su ADN</h4>${helix(r.dna)}${legend(r.dna)}</div>
            <div class="gn-got"><h4>Lo que ha heredado</h4>${traitList(r.traits)}</div>
            <div class="gn-from"><h4>Sus madres</h4><ul class="gn-mothers">${mother(state, r.a)}${mother(state, r.b)}</ul></div>
            ${fameHtml(r)}
            <footer>
              <button class="gs-main" data-action="gn-more" data-id="${mine}" ${no || state.cash < lot.cost ? 'disabled' : ''}>Sacar ${lot.n} semillas<b>${euros(lot.cost)}</b></button>
              <button class="gs-more" data-action="gn-use" data-id="${mine}" ${own ? '' : 'disabled'}>Cruzarla con otra</button>
              <p class="gs-why">${no || (state.cash < lot.cost ? `Te faltan ${euros(lot.cost - Math.floor(state.cash))} para las semillas.` : `${own ? `Tienes ${own}. ` : 'No te queda ninguna. '}Tardan ${lot.hours} h en salir.`)}</p>
            </footer>
          </article>
        </div>`,
    };
  }

  // Todavía sin semillero
  function lockedView(state) {
    const next = B().nextGear(state);
    const no = B().lock(state);
    const poor = state.cash < next.cost;
    const go = canBuy(state)
      ? `<button class="gs-main wide" data-action="gn-buy" ${no || poor ? 'disabled' : ''}>Comprar el semillero<b>${euros(next.cost)}</b></button>`
      : `<p class="gs-why">Lo vende Nico por ${euros(next.cost)}. Pásate por el Grow Shop.</p>`;
    return {
      body: `
        <div class="gn-start">
          ${helix({ og_kush: 34, blueberry: 33, acapulco_gold: 33 })}
          <h3>Crea tu propia variedad</h3>
          <p>Junta dos semillas distintas y sale una nueva, con parte de cada una. Le pones nombre, la plantas, la vendes, y la puedes volver a cruzar las veces que quieras.</p>
          <p>Cada variedad guarda un rasgo que no se le nota, pero que pueden heredar sus hijas: dar más cosecha, crecer antes, pagarse mejor…</p>
          ${no ? `<p class="gn-no">${no}</p>` : ''}${go}${!no && poor && canBuy(state) ? `<p class="gs-why">Te faltan ${euros(next.cost - Math.floor(state.cash))}.</p>` : ''}
        </div>`,
    };
  }

  // =========================================================================
  // LA VENTANA
  // =========================================================================
  function headline(state) {
    const gear = B().gear(state);
    if (!gear.trays) return 'De dos semillas, una que solo tienes tú.';
    const n = B().readyCount(state);
    if (n) return n === 1 ? 'Hay una bandeja lista.' : `Hay ${n} bandejas listas.`;
    return `${gear.name}.`;
  }

  function render(state) {
    IC.Actions.getGrowEquipTier(state, 'pots'); // Prepara el cultivo en partidas antiguas
    B().ensure(state);
    const has = B().gear(state).trays > 0;
    const v = !has ? lockedView(state) : view === 'born' ? bornView(state) : view === 'mine' ? mineView(state) : crossView(state);
    const count = Object.keys(state.genes.made).length;
    const next = B().nextGear(state);
    const up = has && next && canBuy(state) && !B().lock(state) ? `<button class="gs-ask" data-action="gn-buy" ${state.cash < next.cost ? 'disabled' : ''} title="${esc(next.desc)}">${esc(next.name)}, ${euros(next.cost)}</button>` : '';
    const html = `
      <header class="gs-head gn-head">
        <div><h2 id="gn-title">Semillero</h2><p>${headline(state)}</p></div>
        ${up}
        <button class="gs-close" data-action="gn-close" aria-label="Cerrar el semillero">✕</button>
      </header>
      ${
        has
          ? `<nav class="gs-tabs">${[['cross', 'Cruzar'], ['mine', `Tus variedades${count ? ` (${count})` : ''}`]].map(([id, label]) => `<button class="${view === id ? 'on' : ''}" data-action="gn-tab" data-id="${id}" ${view === id ? 'aria-current="page"' : ''}>${label}</button>`).join('')}<span>${euros(Math.floor(state.cash))}</span></nav>`
          : ''
      }
      <div class="gs-main-area ${v.side ? 'split' : ''}">
        <div class="gs-scroll">${has && view !== 'born' ? trays(state) : ''}${v.body}</div>
        ${v.side || ''}
      </div>`;
    if (html === painted && isOpen()) return;
    if (root().dataset.view === view && isOpen()) IC.Paint.into(root(), html);
    else root().innerHTML = html;
    painted = html;
    root().dataset.view = view;
    modal().classList.remove('hidden');
  }

  function open(state, toView, id) {
    editing = sure = false;
    if (toView) view = toView;
    else if (view === 'born') view = 'cross';
    if (view === 'mine' && id) mine = id;
    render(state);
  }
  const close = () => modal().classList.add('hidden');

  function show(state, id) {
    tray = id;
    ideas = B().suggest(state, id);
    sure = false;
    view = 'born';
    render(state);
  }

  // Los botones de la ventana. run(resultado, sonido, después): manda la acción y, cuando llega la respuesta, sigue
  function click(state, action, btn, run) {
    const id = btn.dataset.id || '';
    const again = () => {
      render(state);
      return true;
    };
    switch (action) {
      case 'gn-open':
        IC.GrowShop.close();
        open(state, '', id);
        return true;
      case 'gn-close':
        close();
        return true;
      case 'gn-tab':
        view = id;
        editing = false;
        toTop();
        return again();
      case 'gn-slot':
        slot = id;
        if (id === 'a') a = '';
        else b = '';
        return again();
      case 'gn-pick':
        if (id === a) a = '';
        else if (id === b) b = '';
        else if (slot === 'a') a = id;
        else b = id;
        aim = '';
        if (a && b) {
          slot = 'b';
          toTop();
        }
        return again();
      case 'gn-aim':
        aim = aim === id ? '' : id;
        return again();
      case 'gn-go':
        run(IC.Actions.crossSeeds(state, a, b, share, aim), 'upgrade', () => {
          a = b = aim = '';
          share = 50;
          toTop();
        });
        return false;
      case 'gn-tray': {
        const t = state.genes.trays.find((x) => x.id === id);
        if (t && t.kind === 'cross') {
          show(state, id);
          if (IC.FX) IC.FX.playSfx('upgrade');
        } else run(IC.Actions.collectCross(state, id, ''), 'upgrade');
        return false;
      }
      case 'gn-idea':
        document.getElementById('gn-name').value = id;
        return true;
      case 'gn-keep': {
        const child = (state.genes.trays.find((x) => x.id === id) || {}).child;
        run(IC.Actions.collectCross(state, id, document.getElementById('gn-name').value.replace(/[<>&`]/g, '')), 'upgrade', () => {
          view = 'mine';
          if (child) mine = child.id;
        });
        return false;
      }
      case 'gn-toss':
        if (!sure) {
          sure = true;
          return again();
        }
        run(IC.Actions.tossCross(state, id), 'click', () => (view = 'cross'));
        return false;
      case 'gn-mine':
        mine = id;
        editing = false;
        return again();
      case 'gn-edit':
        editing = true;
        render(state);
        document.getElementById('gn-rename').select();
        return true;
      case 'gn-save':
        run(IC.Actions.renameStrain(state, id, document.getElementById('gn-rename').value.replace(/[<>&`]/g, '')), 'click', () => (editing = false));
        return false;
      case 'gn-more':
        run(IC.Actions.multiplySeeds(state, id), 'cash');
        return false;
      case 'gn-use':
        toTop();
        a = id;
        b = '';
        slot = 'b';
        view = 'cross';
        return again();
      case 'gn-buy':
        run(IC.Actions.buyBreeder(state), 'upgrade');
        return false;
      default:
        return false;
    }
  }

  // Mover la barra y darle a Intro al escribir el nombre
  function bind(getState) {
    root().addEventListener('input', (e) => {
      if (e.target.id !== 'gn-share') return;
      share = Number(e.target.value);
      render(getState());
    });
    root().addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || !['gn-name', 'gn-rename'].includes(e.target.id)) return;
      root().querySelector(`[data-action="${e.target.id === 'gn-name' ? 'gn-keep' : 'gn-save'}"]`).click();
    });
    modal().addEventListener('click', (e) => {
      if (e.target === modal()) close();
    });
  }

  // =========================================================================
  // FUERA DE LA VENTANA
  // =========================================================================
  // Debajo de la planta, junto a tu jardinería
  function panel(state) {
    const g = B().ensure(state);
    const gear = B().gear(state);
    const ready = B().readyCount(state);
    const first = g.trays[0];
    const left = first && g.trays.reduce((m, t) => Math.min(m, t.endV), Infinity) - Math.floor(state.worldMinutes);
    const text = !gear.trays
      ? B().lock(state) || `Cruza dos semillas y saca una variedad tuya. El semillero cuesta ${euros(B().nextGear(state).cost)}.`
      : ready
      ? ready === 1 && g.trays.length === 1 && first.kind === 'cross' ? `Ha brotado el cruce de ${esc(pair(first).replace(' × ', ' con '))}.` : 'Hay algo listo en las bandejas.'
      : first
      ? `${g.trays.length === 1 ? esc(pair(first)) : `${g.trays.length} bandejas en marcha`}. Queda ${lasts(left)}.`
      : 'Bandeja libre. Junta dos variedades y ponle nombre a lo que salga.';
    return `
      <button class="gd-panel gn-panel ${ready ? 'ready' : ''}" data-action="gn-open">
        ${trayArt(gear.trays ? (ready ? 1 : first ? 0.5 : undefined) : undefined)}
        <span><strong>Semillero</strong> ${Object.keys(g.made).length ? `<em>${Object.keys(g.made).length === 1 ? '1 variedad tuya' : `${Object.keys(g.made).length} variedades tuyas`}</em>` : ''}<small>${text}</small></span>
      </button>`;
  }

  // En el mostrador de Nico
  function gearRow(state) {
    const now = B().gear(state);
    const next = B().nextGear(state);
    const top = IC.Genes.GEAR.length - 1;
    const no = next ? B().lock(state) : '';
    const poor = next && state.cash < next.cost;
    return `
      <li class="gs-row gs-gear" data-key="semillero">
        <span class="gs-tile gn-tile">${trayArt(now.level ? 1 : undefined)}</span>
        <div>
          <strong>Semillero</strong>
          <span class="gs-pips" role="img" aria-label="Nivel ${now.level} de ${top}">${Array.from({ length: top }, (_, n) => `<i class="${n < now.level ? 'on' : ''}"></i>`).join('')}</span>
          <p>${next ? `<b>${esc(next.name)}.</b> ${esc(next.desc)}` : esc(now.desc)}</p>
          <small><span>${no || (now.level ? `Ahora: ${esc(now.name)}` : 'Para cruzar semillas y crear las tuyas')}</span>${poor && !no ? '<span>No te llega</span>' : ''}</small>
        </div>
        ${next ? `<button class="gs-main" data-action="gn-buy" ${no || poor ? 'disabled' : ''} aria-label="Comprar ${esc(next.name)} por ${next.cost} euros">${now.level ? 'Mejorar' : 'Comprar'}<b>${euros(next.cost)}</b></button>` : '<span class="gs-done">Lo mejor</span>'}
      </li>`;
  }

  IC.BreedUI = { open, close, isOpen, click, bind, panel, gearRow, helix, refresh: (state) => isOpen() && render(state) };
})(window);
