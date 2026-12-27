// Imperio Criminal — ui/breed.js
// El semillero: elegir dos variedades y cruzarlas, ver lo que ha salido, ponerle nombre y la ficha de cada una con su ADN.
// Lo que hay que explicar lo piensas tú, en el bocadillo de arriba. La ventana, los sobres, las baldas y la ficha son los
// del Grow Shop (ui/growshop.js). Las reglas están en core/breed.js y los estilos en breed.css.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const INK = '#14100d';

  let view = 'cross'; // 'cross' | 'mine' | 'born'
  let a = '';
  let b = '';
  let slot = 'a'; // Cuál de las dos estás eligiendo
  let share = 50;
  let aim = '';
  let mine = ''; // La variedad tuya que miras
  let tray = ''; // La bandeja que has abierto
  let ideas = [];
  let typed = ''; // El nombre que le estás poniendo
  let told = ''; // El rasgo que has tocado para saber qué hace
  let note = ''; // Lo que acaba de pasar
  let better = false; // Miras el semillero siguiente
  let editing = false;
  let sure = false; // Has pulsado «Tirarla» una vez
  let painted = '';

  const B = () => IC.Breed;
  const T = () => IC.Genes.TRAITS;
  const S = () => IC.GrowShop;
  const esc = (s) => IC.View.util.esc(s);
  const euros = (n) => `${IC.State.dots(Math.round(n))} €`;
  const modal = () => document.getElementById('modal-breed');
  const root = () => document.getElementById('breed-modal-body');
  const isOpen = () => !modal().classList.contains('hidden');
  const toTop = () => root().querySelectorAll('.gs-main-area, .gs-scroll, .gs-side').forEach((e) => (e.scrollTop = 0));
  const strain = (id) => IC.Catalog.WEED_STRAINS[id];
  const canBuy = (state) => state.era > 0 || state.street.location === 'growshop';
  const bare = (s) => s.replace(/\.$/, '');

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

  // La hélice: cada peldaño es del color de la variedad de la que viene, en la proporción que tiene de ella.
  // Sin dna, la que está por hacer
  function helix(dna, cls) {
    const ids = Object.keys(dna || {});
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
      return Math.abs(s) < 4 ? '' : `<path style="--i:${i}" d="M${x} ${f(mid - s)}V${f(mid + s)}" stroke="${own ? color[own.id] : '#6f5d4a'}"/>`;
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
      return `<path d="${d}" stroke="${INK}" stroke-width="10"/><path d="${d}" stroke="${front ? '#f3e3c0' : '#94856c'}" stroke-width="4.8"/>`;
    };
    return `<svg class="gn-helix ${cls || ''}${dna ? '' : ' blank'}" viewBox="0 0 ${W} 84" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${line(false)}<g class="gn-rungs" stroke-width="5.6">${rungs}</g>${line(true)}</svg>`;
  }

  // Lo que lleva dentro: la hélice y sus porcentajes
  function genes(dna, cls) {
    const color = paints(Object.keys(dna));
    const list = B().shares(dna);
    const small = list.filter((x) => x.pct < 1);
    const row = (c, name, pct) => `<li style="--c:${c}"><span>${esc(name)}</span><b>${pct}</b></li>`;
    return `
      <div class="gn-genes" role="group" aria-label="Su ADN">${helix(dna, cls)}
        <ul class="gn-dna">${list.filter((x) => x.pct >= 1).map((x) => row(color[x.id], x.name, `${x.pct} %`)).join('')}${small.length ? row('#776b5d', `Trazas de ${small.length === 1 ? small[0].name : `${small.length} más`}`, '') : ''}</ul>
      </div>`;
  }

  // Cada rasgo tiene su dibujo, de la lámina que toque
  const TRAIT_ART = { potente: ['HudUI', 'icon', 'rayo'], rapida: ['HudUI', 'icon', 'reloj'], resinosa: ['PlantUI', 'pic', 'resina_1'] };
  const traitArt = (id) => (TRAIT_ART[id] ? IC[TRAIT_ART[id][0]][TRAIT_ART[id][1]](TRAIT_ART[id][2]) : S().art(id));
  // Los rasgos, para tocarlos y saber qué hacen. list: [{ id, p }]. Con el mejor semillero se busca el que quieras
  function traits(list, hunting) {
    return `<p class="gn-traits">${list
      .map((o) => `<button class="${(hunting ? aim : told) === o.id ? 'on' : ''}" data-action="${hunting ? 'gn-aim' : 'gn-trait'}" data-id="${o.id}" aria-pressed="${(hunting ? aim : told) === o.id}">${traitArt(o.id)}<span>${T()[o.id].name}${o.p ? `<b>${Math.round(o.p * 100)} %</b>` : ''}</span></button>`)
      .join('')}</p>`;
  }

  // Una bandeja con sus brotes, más altos cuanto menos falta. pct: 0 a 1; vacía si no se dice
  const SPROUTS = [[0.68, 17], [1.117, 25], [0.932, 35], [1.033, 46]];
  function trayArt(pct) {
    const k = pct >= 1 ? 3 : pct >= 0.66 ? 2 : pct >= 0.33 ? 1 : 0;
    const [w, h] = SPROUTS[k];
    const sprout = (x, m) => `<img src="assets/cultivo/brote_${k + 1}.png" alt="" style="left:${x}%;width:${(w * h * m).toFixed(1)}%;height:${(h * m).toFixed(1)}%">`;
    return `<span class="gn-pot">${pct === undefined ? '' : sprout(23, 0.94) + sprout(50, 1.08) + sprout(77, 0.9)}${IC.PlantUI.pic('semillero_0')}</span>`;
  }

  // =========================================================================
  // LAS BANDEJAS, en su balda. Al final, el semillero siguiente
  // =========================================================================
  const pair = (t) => (t.kind === 'seeds' ? `Semillas de ${B().nameOf(t.strain)}` : `${B().nameOf(t.a)} × ${B().nameOf(t.b)}`);

  function trays(state) {
    const g = state.genes;
    const v = Math.floor(state.worldMinutes);
    const list = g.trays.map((t) => {
      const ready = B().isReady(state, t);
      const pct = ready ? 1 : (v - t.atV) / Math.max(1, t.endV - t.atV);
      const left = IC.PlantUI.spell(t.endV - v);
      const inner = `<strong>${esc(pair(t))}</strong>${trayArt(pct)}`;
      return ready
        ? `<button class="gn-tray ready" data-key="${t.id}" data-action="gn-tray" data-id="${t.id}" aria-label="${esc(pair(t))}. ${t.kind === 'seeds' ? `Recoger ${t.n}` : 'Ver qué ha salido'}">${inner}<span class="gs-tag top">${t.kind === 'seeds' ? `Recoger ${t.n}` : '¡Ábrela!'}</span></button>`
        : `<div class="gn-tray" data-key="${t.id}">${inner}<span class="gs-tag"><span class="hd-sr">Le quedan </span>${left}</span></div>`;
    });
    for (let n = g.trays.length; n < B().gear(state).trays; n++) list.push(`<div class="gn-tray free" data-key="free${n}">${trayArt()}<span class="gs-tag">Libre</span></div>`);
    const next = B().nextGear(state);
    if (next && canBuy(state) && !B().lock(state)) {
      list.push(`<button class="gn-tray up" data-key="up" data-action="gn-better" aria-pressed="${better}" aria-label="${esc(next.name)}, ${euros(next.cost)}">${trayArt()}<em aria-hidden="true"></em><span class="gs-tag${state.cash < next.cost ? ' poor' : ''}">${euros(next.cost)}</span></button>`);
    }
    return S().shelf(list, '', list.length);
  }

  // =========================================================================
  // CRUZAR
  // =========================================================================
  // Las semillas que tienes: primero las tuyas y luego las que mejor se pagan
  const owned = (state) => {
    const seeds = state.grow.seeds;
    return Object.keys(seeds)
      .filter((id) => seeds[id] > 0 && strain(id))
      .sort((x, y) => (strain(y).made ? 1 : 0) - (strain(x).made ? 1 : 0) || strain(y).prices.excelente - strain(x).prices.excelente);
  };

  function crossView(state) {
    const seeds = state.grow.seeds;
    const have = owned(state);
    if (!have.includes(a)) a = '';
    if (!have.includes(b) || b === a) b = '';
    if (a && !b) slot = 'b';
    if (!a) slot = 'a';
    const both = a && b;
    const pv = both ? B().preview(state, a, b, share, aim) : null;

    const seat = (key, id, label) => `
      <button class="gn-seat${slot === key && !id ? ' on' : ''}" data-key="${key}${id}" data-action="gn-slot" data-id="${key}" aria-label="${label}: ${id ? `${esc(B().nameOf(id))}. Quitarla` : 'sin elegir'}">${id ? S().envelope(strain(id)) : '<span class="gn-hole" aria-hidden="true">+</span>'}</button>`;
    const bar = both
      ? `<p class="gn-split"><b>${share} %</b><b>${100 - share} %</b></p>
         <input type="range" id="gn-share" aria-label="Cuánto se parece a cada una" min="${B().EDGE[0]}" max="${B().EDGE[1]}" step="5" value="${share}" aria-valuetext="${share} % ${esc(B().nameOf(a))}, ${100 - share} % ${esc(B().nameOf(b))}" />`
      : '';
    const cards = have.map((id) =>
      S().packet(strain(id), {
        attrs: `data-action="gn-pick" data-id="${id}" aria-label="${esc(B().nameOf(id))}. ${seeds[id] === 1 ? 'Tienes 1' : `Tienes ${seeds[id]}`}"`,
        on: id === a || id === b,
        count: seeds[id],
        tag: strain(id).made ? 'Tuya' : '',
      })
    );
    const body = `
      ${trays(state)}
      <div class="gn-pair">${seat('a', a, 'La primera')}<div class="gn-mid">${helix(pv && pv.dna)}${bar}</div>${seat('b', b, 'La segunda')}</div>
      ${cards.length ? S().shelf(cards, 'Tus semillas') : '<p class="gs-empty">No te quedan semillas.</p>'}`;
    if (better && B().nextGear(state)) return { body, side: S().gearSheet(state, 'semillero', 'indoor') };
    if (!both) return { body, side: '' };

    const gear = B().gear(state);
    const no = B().full(state);
    return {
      body,
      side: S().sheet({
        key: 'cross',
        pic: `<span class="gs-window">${IC.Plants.renderBudIcon(pv.id, 'buena', 120, { tint: pv.st.leafColor })}</span>`,
        title: 'Lo que saldrá',
        sub: `${esc(IC.Catalog.WEED_LINEAGES[pv.st.lineage].short)}${S().places(pv.st)}`,
        info: `${S().numbers(state, pv.st)}<h4>${gear.aim ? '¿Cuál buscas?' : 'Puede heredar'}</h4>${traits(pv.odds, gear.aim)}`,
        buy: S().buyBtn({ attrs: 'data-action="gn-go"', text: 'Cruzarlas', small: no ? bare(no) : `En ${gear.hours} h, ${gear.seeds} semillas`, off: no }),
      }),
    };
  }

  // =========================================================================
  // LO QUE HA SALIDO
  // =========================================================================
  function bornView(state) {
    const t = state.genes.trays.find((x) => x.id === tray);
    if (!t) {
      view = 'cross';
      return crossView(state);
    }
    const st = B().newborn(t);
    const got = t.child.traits;
    return {
      body: `
        <article class="pt-card gn-born" data-key="${t.id}">
          <div class="gn-face">${S().envelope(Object.assign({}, st, { name: typed || '¿…?' }), '', 'excelente')}</div>
          <div class="gn-about">
            <h3>¡Ha salido!</h3>
            <p class="gn-sub">Hija de ${esc(B().nameOf(t.a))} y ${esc(B().nameOf(t.b))}</p>
            <p class="gn-sub">${esc(IC.Catalog.WEED_LINEAGES[st.lineage].short)}${S().places(st)}</p>
          </div>
          ${S().numbers(state, st)}
          ${genes(t.child.dna, 'fresh')}
          ${got.length ? `<ul class="gn-got">${got.map((x) => `<li>${traitArt(x)}<span><b>${T()[x].name}</b>${T()[x].does}</span></li>`).join('')}</ul>` : '<p class="gn-sub">No ha heredado ningún rasgo, pero vale para volver a cruzarla.</p>'}
        </article>`,
      side: `
        <section class="pt-card gn-naming" data-key="${t.id}">
          <label for="gn-name">¿Cómo se llama?</label>
          <input type="text" id="gn-name" maxlength="20" autocomplete="off" spellcheck="false" placeholder="Ponle nombre" value="${esc(typed)}" />
          ${ideas.length ? `<p class="gn-ideas">${ideas.map((n) => `<button data-action="gn-idea" data-id="${esc(n)}">${esc(n)}</button>`).join('')}</p>` : ''}
          <div>${S().buyBtn({ attrs: `data-action="gn-keep" data-id="${t.id}"`, text: 'Me la quedo' })}
          <button class="gs-link${sure ? ' sure' : ''}" data-action="gn-toss" data-id="${t.id}">${sure ? 'Sí, tirarla' : 'No me convence'}</button></div>
        </section>`,
    };
  }

  // =========================================================================
  // TUS VARIEDADES
  // =========================================================================
  function fameHtml(r) {
    const F = IC.Genes.FAME;
    const lvl = B().fameLevel(r.fame);
    const up = Math.round((F[lvl].price - 1) * 100);
    return `
      <div class="gn-fame">
        <p><b>${F[lvl].name}</b>${up ? `<em>+${up} % de precio</em>` : ''}</p>
        <div class="gn-meter" role="progressbar" aria-label="Fama" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(r.fame)}"><i style="width:${Math.max(1, r.fame)}%"></i>${F.slice(1, -1).map((f) => `<u style="left:${f.from}%"></u>`).join('')}</div>
      </div>`;
  }

  // Las dos de las que viene. A las tuyas se puede ir
  function mother(state, id) {
    const st = strain(id);
    if (!st) return '<li><div>Se ha perdido</div></li>';
    const inner = `${IC.Plants.renderBudIcon(id, 'buena', 46)}<strong>${esc(st.name)}</strong>`;
    return `<li data-key="${id}">${st.made ? `<button data-action="gn-mine" data-id="${id}">${inner}</button>` : `<div>${inner}</div>`}</li>`;
  }

  function mineView(state) {
    const list = B().list(state);
    if (!list.length) return { cls: 'whole', body: '<div class="gn-none"><span class="gn-hole">?</span><p class="gs-empty">Todavía no has creado ninguna. Cruza dos variedades y ponle nombre a lo que salga.</p></div>', side: '' };
    if (!list.some((r) => r.id === mine)) mine = list[0].id;
    const r = state.genes.made[mine];
    const st = strain(mine);
    const own = B().seedsOf(state, mine);
    const lot = B().batch(state, mine);
    const no = B().full(state);
    const cards = list.map((x) => {
      const n = B().seedsOf(state, x.id);
      return S().packet(strain(x.id), { attrs: `data-action="gn-mine" data-id="${x.id}" aria-label="${esc(x.name)}. ${n ? `Tienes ${n}` : 'Sin semillas'}"`, on: x.id === mine, count: n, off: !n });
    });
    const title = editing
      ? `<div class="gn-rename"><input type="text" id="gn-rename" maxlength="20" autocomplete="off" spellcheck="false" aria-label="Nombre nuevo" value="${esc(r.name)}" /><button class="pt-go" data-action="gn-save" data-id="${mine}">Guardar</button></div>`
      : `<h3>${esc(r.name)}<button class="gs-link" data-action="gn-edit" aria-label="Cambiarle el nombre">Cambiar</button></h3>`;
    const coop = state.coop && Object.keys(state.coop.profiles || {}).length;
    const poor = state.cash < lot.cost ? `Te faltan ${euros(lot.cost - Math.floor(state.cash))}` : '';
    return {
      cls: 'wide',
      body: S().shelf(cards),
      side: `
        <article class="pt-card gn-sheet" data-key="${mine}">
          <header>${title}
            <p class="gn-sub">${esc(IC.Catalog.WEED_LINEAGES[st.lineage].short)}, ${st.indica} % índica${S().places(st)}</p>
            ${own && !editing ? `<span class="pt-stamp strong">Tienes ${own}</span>` : ''}
          </header>
          ${S().numbers(state, st)}
          ${genes(r.dna)}
          ${r.traits.length ? traits(r.traits.map((id) => ({ id }))) : '<p class="gn-sub">No heredó ningún rasgo.</p>'}
          <div class="gn-from"><h4>Sus madres</h4><ul>${mother(state, r.a)}${mother(state, r.b)}</ul></div>
          <div class="gn-life"><h4>Su fama</h4>${fameHtml(r)}
            <p class="gn-when">Generación ${r.gen}, del día ${r.day}${r.by && (coop || IC.Coop.isGuest()) ? `, de ${esc(r.by)}` : ''}.${r.sold ? ` Vendidos ${IC.State.formatWeight(Math.round(r.sold))}.` : ''}</p></div>
          <footer>
            ${S().buyBtn({ attrs: `data-action="gn-more" data-id="${mine}"`, text: `Sacar ${lot.n} semillas`, small: no ? bare(no) : poor || `${euros(lot.cost)}, en ${lot.hours} h`, off: no || poor })}
            ${S().buyBtn({ attrs: `data-action="gn-use" data-id="${mine}"`, text: 'Cruzarla', small: own ? 'con otra' : 'No te quedan semillas', off: !own, calm: true })}
          </footer>
        </article>`,
    };
  }

  // Todavía sin semillero
  function lockedView(state) {
    const next = B().nextGear(state);
    const lock = piece(state).lock;
    const poor = state.cash < next.cost ? `Te faltan ${euros(next.cost - Math.floor(state.cash))}` : '';
    const go = lock
      ? S().buyBtn({ text: lock[0], small: lock[1], off: true, ico: IC.HudUI.icon('candado') })
      : canBuy(state)
      ? S().buyBtn({ attrs: 'data-action="gn-buy"', text: 'Comprar el semillero', small: poor || euros(next.cost), off: poor })
      : S().buyBtn({ attrs: 'data-action="gn-shop"', text: 'Ir al Grow Shop', small: `Nico lo vende por ${euros(next.cost)}`, ico: IC.HudUI.icon('mapa') });
    return {
      cls: 'whole',
      body: `
        <article class="pt-card gn-start">
          <div class="gn-genes">${helix({ og_kush: 34, blueberry: 33, acapulco_gold: 33 })}</div>
          <h3>Crea tu propia variedad</h3>
          <p>Juntas dos semillas distintas y sale una nueva, con parte de cada una. Le pones nombre, la plantas, la vendes y la vuelves a cruzar.</p>
          ${go}
        </article>`,
      side: '',
    };
  }

  // =========================================================================
  // LA VENTANA
  // =========================================================================
  const FAME_SAYS = ['A esta no la conoce nadie todavía. Sube cada vez que a alguien le gusta.', 'Ya se empieza a hablar de ella. Que la pruebe gente nueva.', 'La piden por su nombre. Esto marcha.', 'No se habla de otra en toda la ciudad.'];

  // Lo que piensas: de lo que acabas de tocar o, si no, de lo que toca hacer
  function line(state) {
    const gear = B().gear(state);
    if (!gear.trays) return B().lock(state) || 'De dos semillas, una que solo tenga yo.';
    if (told && T()[told]) return `${T()[told].name}. ${T()[told].does}`;
    if (note) return note;
    if (view === 'born') return sure ? 'Si la tiro, se pierde para siempre.' : 'En cuanto le ponga nombre, es mía.';
    if (view === 'mine') {
      const r = state.genes.made[mine] || B().list(state)[0];
      return !r ? 'Aquí irán las que vaya creando.' : editing ? 'A ver cómo la llamo ahora.' : FAME_SAYS[B().fameLevel(r.fame)];
    }
    const next = B().nextGear(state);
    if (better && next) return next.desc;
    const done = state.genes.trays.filter((t) => B().isReady(state, t));
    if (done.length && !(a && b)) return done.some((t) => t.kind === 'cross') ? 'Ya ha brotado. A ver qué ha salido.' : 'Ya tengo las semillas. A recogerlas.';
    if (owned(state).length < 2) return 'Me faltan semillas distintas. Nico cambia de género cada 2 o 3 días.';
    if (!a) return 'Dos que no se parezcan: así hay más que heredar.';
    if (!b) return 'Ahora la otra. Cuanto más distintas, más hay que heredar.';
    return `Gasto una semilla de cada. Puede irse unos ${B().preview(state, a, b, share, aim).drift} puntos arriba o abajo; con más mano, menos.`;
  }

  function render(state) {
    IC.Actions.getGrowEquipTier(state, 'pots'); // Prepara el cultivo en partidas antiguas
    B().ensure(state);
    const has = B().gear(state).trays > 0;
    const v = !has ? lockedView(state) : view === 'born' ? bornView(state) : view === 'mine' ? mineView(state) : crossView(state);
    const count = Object.keys(state.genes.made).length;
    const done = view === 'cross' ? 0 : state.genes.trays.filter((t) => t.id !== (view === 'born' && tray) && B().isReady(state, t)).length;
    const html = `
      ${S().head(state, { id: 'gn-title', title: 'Semillero', cls: 'mind', face: `<span class="boss-avatar">${IC.FaceUI.mine(state, 100)}</span>`, say: line(state), close: 'gn-close' })}
      ${has ? S().tabs([['cross', 'Cruzar', `${IC.PlantUI.pic('semillero_1')}${done ? `<b class="hd-badge">${done}</b>` : ''}`], ['mine', `Las tuyas${count ? ` (${count})` : ''}`, IC.PlantUI.pic('medalla')]], view, 'gn-tab') : ''}
      <div class="gs-main-area ${v.cls || ''}">
        <div class="gs-scroll">${v.body}</div>
        <div class="gs-side">${v.side}</div>
      </div>`;
    if (html === painted && isOpen()) return;
    if (root().dataset.view === view && isOpen()) IC.Paint.into(root(), html);
    else root().innerHTML = html;
    painted = html;
    root().dataset.view = view;
    modal().classList.remove('hidden');
  }

  function open(state, toView, id) {
    editing = sure = better = false;
    told = note = '';
    if (toView) view = toView;
    else if (view === 'born' || B().readyCount(state)) view = 'cross';
    if (view === 'mine' && id) mine = id;
    render(state);
  }
  const close = () => modal().classList.add('hidden');

  function show(state, id) {
    tray = id;
    ideas = B().suggest(state, id);
    typed = told = note = '';
    sure = false;
    view = 'born';
    render(state);
  }

  const cleaned = (v) => v.replace(/[<>&`]/g, '');

  // Los botones de la ventana. run(resultado, sonido, después): manda la acción y, cuando llega la respuesta, sigue
  function click(state, action, btn, run) {
    const id = btn.dataset.id || '';
    const again = () => {
      render(state);
      return true;
    };
    if (action !== 'gn-aim' && action !== 'gn-trait') told = '';
    note = '';
    if (action !== 'gn-better' && action !== 'gn-buy') better = false;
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
      // Qué hace un rasgo y, con el mejor semillero, buscarlo
      case 'gn-trait':
        told = told === id ? '' : id;
        return again();
      case 'gn-aim':
        aim = aim === id ? '' : id;
        told = aim;
        return again();
      case 'gn-better':
        better = !better;
        return again();
      case 'gn-go':
        run(IC.Actions.crossSeeds(state, a, b, share, aim), 'upgrade', () => {
          note = `En la bandeja está. En ${B().gear(state).hours} h sabré qué ha salido.`;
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
        } else {
          const more = t ? `Ya tengo ${t.n} semillas más de ${B().nameOf(t.strain)}.` : '';
          run(IC.Actions.collectCross(state, id, ''), 'upgrade', () => (note = more));
        }
        return false;
      }
      case 'gn-idea':
        typed = id;
        document.getElementById('gn-name').value = id;
        return again();
      case 'gn-keep': {
        const child = (state.genes.trays.find((x) => x.id === id) || {}).child;
        run(IC.Actions.collectCross(state, id, cleaned(document.getElementById('gn-name').value)), 'upgrade', () => {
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
        run(IC.Actions.tossCross(state, id), 'click', () => {
          view = 'cross';
          note = 'A la basura. La próxima saldrá mejor.';
        });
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
        run(IC.Actions.renameStrain(state, id, cleaned(document.getElementById('gn-rename').value)), 'click', () => (editing = false));
        return false;
      // Te lleva a ver la bandeja nueva
      case 'gn-more': {
        const lot = B().batch(state, id);
        run(IC.Actions.multiplySeeds(state, id), 'cash', () => {
          view = 'cross';
          note = `En ${lot.hours} h tendré ${lot.n} semillas más de ${B().nameOf(id)}.`;
          toTop();
        });
        return false;
      }
      case 'gn-use':
        toTop();
        a = id;
        b = '';
        slot = 'b';
        view = 'cross';
        return again();
      case 'gn-buy':
        run(IC.Actions.buyBreeder(state), 'upgrade', () => (better = false));
        return false;
      default:
        return false;
    }
  }

  // Mover la barra, escribir el nombre y darle a Intro
  function bind(getState) {
    root().addEventListener('input', (e) => {
      if (e.target.id === 'gn-share') share = Number(e.target.value);
      else if (e.target.id === 'gn-name') typed = cleaned(e.target.value);
      else return;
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
    const trays = B().ensure(state).trays;
    const ready = B().readyCount(state);
    const none = !B().gear(state).trays;
    const lock = none && B().lock(state);
    const text = lock ? `Con jardinería ${B().FROM_LVL}` : none ? euros(B().nextGear(state).cost) : ready ? 'Listo' : trays.length ? IC.PlantUI.spell(Math.min(...trays.map((t) => t.endV)) - Math.floor(state.worldMinutes)) : 'Libre';
    return `
      <button class="pt-tile ${ready ? 'ready' : ''}" data-action="gn-open" aria-label="Semillero, para cruzar variedades. ${lock || (none ? `Cuesta ${text}` : text)}">
        <span class="pt-pic">${IC.PlantUI.pic(trays.length ? 'semillero_1' : 'semillero_0')}${lock ? IC.HudUI.icon('candado') : ''}</span>
        <span><strong>Semillero</strong><small>${text}</small></span>
      </button>`;
  }

  // En la estantería de Nico: una pieza de equipo más (lo que lleva cada campo está en ui/growshop.js)
  function piece(state) {
    const now = B().gear(state);
    const next = B().nextGear(state);
    const no = next ? B().lock(state) : '';
    const fx = next && [
      ['up', now.level ? `${next.trays} cruces a la vez` : 'Cruzas dos y sale una nueva'],
      ['up', `Tarda ${next.hours} h`],
      ['up', `Salen ${next.seeds} semillas`],
      next.aim && ['up', 'Buscas el rasgo que quieras'],
    ];
    return {
      lvl: now.level,
      top: IC.Genes.GEAR.length - 1,
      now,
      next,
      art: IC.PlantUI.pic('semillero_1'),
      fx: (fx || []).filter(Boolean),
      odds: '',
      says: IC.Nico.GEAR.semillero,
      attrs: 'data-action="gn-buy"',
      lock: !no ? null : now.level ? ['No cabe en un piso', 'Cuando tengas local', IC.Nico.NO_ROOM] : [`Con jardinería ${B().FROM_LVL}`, `Vas por la ${IC.Garden.ensure(state).lvl}`, IC.Nico.WAIT],
    };
  }

  IC.BreedUI = { open, close, isOpen, click, bind, panel, piece, refresh: (state) => isOpen() && render(state) };
})(window);
