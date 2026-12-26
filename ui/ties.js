// Imperio Criminal — ui/ties.js
// Quién con quién: las fotos de tu gente en el corcho, unidas con hilos según cómo se llevan. Tocas a dos personas y ves qué
// hay entre ellas y qué puedes hacer. Va dentro de la ventana del corcho (ui/board.js).
// Las reglas están en core/ties.js; los textos, en data/ties.js; los estilos, en board.css.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const { esc } = IC.View.util;

  let picked = []; // A quién has tocado: nadie, una persona o dos
  let order = []; // Cómo están puestas las fotos, para que no bailen mientras miras
  let said = null; // { key, text, win }: cómo ha ido lo último que has hecho con dos personas

  const first = (h) => IC.State.firstName(h.name);
  const euros = (n) => `${IC.State.dots(Math.round(n))} €`;
  const glue = (t) => esc(t).replace(/(\d) (€|g|%)/g, '$1&nbsp;$2');
  const byId = (state, id) => IC.Crew.byId(state, id);
  const keyOf = (a, b) => [a.id, b.id].sort().join('|');
  const label = (id) => IC.TiesData.LEVELS[id].label;
  const two = (a, b) => `${first(a)} y ${first(b)}`;

  // La cara que pone: contenta si tiene a alguien, de malas si no se habla con alguien
  function moodOf(state, h) {
    const list = IC.Ties.listOf(state, h);
    if (list.some((x) => x.level === 'pareja' || x.level === 'una')) return 'happy';
    return list.some((x) => x.level === 'guerra') ? 'angry' : 'neutral';
  }
  const photo = (state, h, size) => IC.Portraits.renderPortrait(h.face || h.id, { size, name: h.name, mood: moodOf(state, h) });

  // =========================================================================
  // LAS FOTOS Y LOS HILOS
  // =========================================================================
  // Los amigos, cerca; quien no se aguanta, enfrente: así los hilos se siguen mejor
  function arrange(state) {
    const list = state.henchmen;
    if (order.length === list.length && list.every((h) => order.includes(h.id))) return;
    const n = list.length;
    const ring = list.slice();
    const near = Array.from({ length: n }, (_, d) => Math.cos((2 * Math.PI * d) / n));
    const bond = (a, b) => (IC.Ties.level(state, a, b) === 'pareja' ? 200 : IC.Ties.nOf(state, a, b));
    const pull = (i) => ring.reduce((sum, o, j) => sum + (i === j ? 0 : bond(ring[i], o) * near[Math.abs(i - j)]), 0);
    const swap = (i, j) => ([ring[i], ring[j]] = [ring[j], ring[i]]);
    for (let again = true, k = 0; again && k < 12; k++) {
      again = false;
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          const was = pull(i) + pull(j);
          swap(i, j);
          if (pull(i) + pull(j) > was + 0.01) again = true;
          else swap(i, j);
        }
      }
    }
    order = ring.map((h) => h.id);
  }

  // Sitios repartidos en un óvalo. w, h: lo que ocupa una foto
  function spots(n, rx, ry, w, h) {
    const STEPS = 720;
    const from = -Math.PI / 2 - Math.PI / n;
    const many = n > 5;
    const square = n > 10 ? 1 : n > 6 ? 0.6 : 0; // De óvalo a rectángulo, según la gente que haya
    const ring = Array.from({ length: STEPS }, (_, i) => {
      const a = from + (i / STEPS) * 2 * Math.PI;
      const out = 1 + square * (1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) - 1);
      return [rx * out * Math.cos(a), ry * out * Math.sin(a)];
    });
    if (!many) {
      const len = ring.map(() => 0);
      for (let i = 1; i < STEPS; i++) len[i] = len[i - 1] + Math.hypot(ring[i][0] - ring[i - 1][0], ring[i][1] - ring[i - 1][1]);
      const all = len[STEPS - 1] + Math.hypot(ring[STEPS - 1][0] - ring[0][0], ring[STEPS - 1][1] - ring[0][1]);
      return Array.from({ length: n }, (_, k) => ring[len.findIndex((l) => l >= (all * k) / n)]);
    }
    // Para que no se pisen: la mayor separación con la que entran todas, contada en fotos
    const apart = (p, q) => Math.max(Math.abs(p[0] - q[0]) / w, Math.abs(p[1] - q[1]) / h);
    const lay = (d) => ring.reduce((out, p) => (apart(p, out[out.length - 1]) >= d && apart(p, out[0]) >= d ? out.concat([p]) : out), [ring[0]]);
    let lo = 0.1;
    let hi = 4;
    for (let k = 0; k < 14; k++) {
      const d = (lo + hi) / 2;
      if (lay(d).length >= n) lo = d;
      else hi = d;
    }
    return lay(lo).slice(0, n);
  }

  const WIDTH = { pareja: 5, una: 4.2, bien: 2.4, mal: 2.4, guerra: 4.2 };
  const HEART = '<path d="M0 5.500C-7 0.500-5-5 -1.800-4.600-0.700-4.500 0-3.200 0-3.200S0.700-4.500 1.800-4.600C5-5 7 0.500 0 5.500Z" fill="#fff"/>';
  const CROSS = '<path d="M-3.600-3.600 3.600 3.600M3.600-3.600-3.600 3.600" stroke="#fff" stroke-width="2.600" stroke-linecap="round"/>';
  // c: el centro del corcho. Los hilos se curvan hacia él para no pasar por detrás de las fotos de en medio
  function thread(p, q, level, off, c) {
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    if (c) [0, 1].forEach((i) => (mid[i] += (c[i] - mid[i]) * 0.4));
    mid[1] += 6 + len * 0.05; // Un hilo cuelga un poco
    const d = `M${p[0].toFixed(1)} ${p[1].toFixed(1)}Q${mid[0].toFixed(1)} ${mid[1].toFixed(1)} ${q[0].toFixed(1)} ${q[1].toFixed(1)}`;
    const w = WIDTH[level] || 2;
    const mark = level === 'pareja' ? HEART : level === 'guerra' ? CROSS : '';
    const top = [(p[0] + q[0]) / 4 + mid[0] / 2, (p[1] + q[1]) / 4 + mid[1] / 2]; // El punto más bajo de la curva
    return `<g class="ck-thread ${level} ${off ? 'off' : ''}"><path class="under" d="${d}" stroke-width="${w + 2.6}"/><path d="${d}" stroke-width="${w}"/>${level === 'pareja' ? `<path class="split" d="${d}" stroke-width="1.400"/>` : ''}${mark ? `<g class="mark" transform="translate(${top[0].toFixed(1)} ${top[1].toFixed(1)})"><circle r="9"/>${mark}</g>` : ''}</g>`;
  }

  // Hasta cuánta gente, y lo que mide el corcho de alto y cada foto: en el móvil y en el ordenador
  const FIT = [[2, [190, 84], [230, 96]], [4, [306, 82], [330, 92]], [6, [370, 74], [370, 88]], [8, [420, 66], [400, 80]], [10, [450, 62], [420, 76]], [13, [510, 55], [440, 68]], [16, [560, 50], [450, 64]], [99, [600, 46], [480, 58]]];
  function cork(state, W, wide) {
    arrange(state);
    const people = order.map((id) => byId(state, id));
    const n = people.length;
    const [H, size] = FIT.find(([most]) => n <= most)[wide ? 2 : 1];
    const tall = size + 31; // Con el borde y el nombre
    const at = {};
    const mid = [W / 2, H / 2];
    spots(n, Math.min((W - size - 24) / 2, 90 + n * 32), (H - tall - 20) / 2, size + 12, tall).forEach(([x, y], i) => (at[people[i].id] = [W / 2 + x, H / 2 + y]));
    const on = (x) => !picked.length || (picked.length === 1 ? x.a.id === picked[0] || x.b.id === picked[0] : picked.includes(x.a.id) && picked.includes(x.b.id));
    const all = IC.Ties.pairs(state);
    const lines = all.slice().reverse().sort((a, b) => on(a) - on(b)).map((x) => thread(at[x.a.id], at[x.b.id], x.level, !on(x), mid));
    if (picked.length === 2 && !all.some(on)) lines.push(thread(at[picked[0]], at[picked[1]], 'nada', false, mid));
    const close = new Set(picked.concat(...(picked.length === 1 ? all.filter(on).map((x) => [x.a.id, x.b.id]) : [])));
    return `
      <div class="ck-cork ck-people" data-key="people" style="height:${H}px">
        <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${lines.join('')}</svg>
        ${people
          .map((h, i) => {
            const sel = picked.includes(h.id);
            const ties = IC.Ties.listOf(state, h).slice(0, 3).map((x) => `${label(x.level).toLowerCase()} con ${first(x.h)}`);
            return `<button class="ck-photo ${sel ? 'on' : ''} ${picked.length && !close.has(h.id) ? 'dim' : ''}" data-key="${h.id}" data-board="who" data-id="${h.id}" aria-pressed="${sel}" aria-label="${esc(`${first(h)}${ties.length ? `: ${ties.join(', ')}` : ''}`)}" style="left:${((at[h.id][0] / W) * 100).toFixed(2)}%;top:${at[h.id][1].toFixed(1)}px;width:${size + 12}px;--r:${[-3, 2, -1.5, 3, -2, 1.5][i % 6]}deg">${photo(state, h, size)}<span>${esc(first(h))}</span></button>`;
          })
          .join('')}
      </div>`;
  }

  const legend = () =>
    `<ul class="ck-legend" data-key="legend">${['bien', 'una', 'pareja', 'mal', 'guerra']
      .map((id) => `<li><svg viewBox="0 0 34 20" aria-hidden="true">${thread([2, 6], [32, 6], id)}</svg>${esc(label(id))}</li>`)
      .join('')}</ul>`;

  // =========================================================================
  // LO QUE HAY, CON PALABRAS
  // =========================================================================
  // Lo que cambia que se lleven bien o mal
  function means(a, b, level) {
    if (a.role === 'chaval' && b.role === 'chaval') return IC.Ties.sells(level) || 'De momento venden igual juntos que por separado';
    if (IC.Ties.RANK[level] > 0) return 'Trabajar con alguien que te cae bien sube el ánimo';
    return level === 'guerra' ? 'Verse la cara todos los días les va quemando' : level === 'mal' ? 'Si sigue así, acabarán discutiendo' : 'Aún no han tenido mucho trato';
  }

  function row(state, a, b, level, only) {
    return `<li data-key="${keyOf(a, b)}"><button class="ck-tie" data-tone="${IC.TiesData.LEVELS[level].tone}" data-board="pair" data-id="${a.id}" data-choice="${b.id}">
      <span class="ck-faces">${only ? '' : photo(state, a, 44)}${photo(state, b, 44)}</span><span><b>${esc(only ? first(b) : two(a, b))}</b><small>${esc(label(level))}</small></span></button></li>`;
  }

  function nobody(state) {
    const list = IC.Ties.pairs(state).slice(0, 6);
    return `
      <section class="ck-more" data-key="top">
        <h3>${list.length ? 'Lo que más se nota' : 'Todavía se están conociendo'}</h3>
        ${list.length ? `<ul class="ck-ties">${list.map((x) => row(state, x.a, x.b, x.level)).join('')}</ul>` : '<p class="ck-lead">Con el tiempo se harán amigos o se cogerán manía, según cómo sea cada cual y las horas que pasen juntos.</p>'}
      </section>`;
  }

  function one(state, h) {
    const list = IC.Ties.listOf(state, h);
    return `
      <section class="ck-more" data-key="one-${h.id}">
        <h3>${esc(first(h))}</h3>
        ${list.length ? `<ul class="ck-ties">${list.map((x) => row(state, h, x.h, x.level, true)).join('')}</ul>` : ''}
        <p class="ck-lead">${list.length ? 'Toca a otra persona para ver qué hay entre las dos.' : 'De momento, ni bien ni mal con nadie. Toca a otra persona para ver si encajarían.'}</p>
      </section>`;
  }

  function couple(state, a, b) {
    const level = IC.Ties.level(state, a, b);
    const bad = IC.Ties.RANK[level] < 0;
    const sit = IC.Ties.whyNoSit(state, a, b);
    const eat = IC.Ties.whyNoMeal(state, a, b);
    const p = IC.Ties.sitChance(state, a, b);
    const { SIT, EAT } = IC.Ties;
    const last = said && said.key === keyOf(a, b) ? said : null;
    const them = [a, b].every((h) => IC.Crew.isFemale(h.name)) ? 'las' : 'los';
    const button = (act, name, sub, why, side) =>
      `<button class="ck-act" data-key="${act}" data-board="${act}" data-id="${a.id}" data-choice="${b.id}" ${why ? 'disabled' : ''}><span>${name}<small>${glue(why || sub)}</small></span>${side}</button>`;
    return `
      <section class="ck-pair" data-key="pair-${keyOf(a, b)}" data-tone="${IC.TiesData.LEVELS[level].tone}">
        <header><span class="ck-faces">${photo(state, a, 62)}${photo(state, b, 62)}</span><div><h3>${esc(two(a, b))}</h3><p>${esc(label(level))}</p></div></header>
        ${last ? `<p class="ck-said ${last.win ? '' : 'bad'}" role="status">${esc(last.text)}</p>` : ''}
        <ul><li>${glue(means(a, b, level))}</li><li>${esc(IC.Ties.guess(a, b))}</li></ul>
        <div class="ck-acts">
          ${bad ? button('sit', `Sentar${them} a hablar`, `Con tu labia. Gastas ${SIT.energy} de energía`, sit, `<b class="${p >= 0.65 ? 'good' : p >= 0.45 ? 'mid' : 'low'}">${Math.round(p * 100)}&nbsp;%</b>`) : ''}
          ${button('eat', 'Pagarles una comida', 'Una al día', eat, `<b>−${glue(euros(EAT.cost))}</b>`)}
        </div>
      </section>`;
  }

  // Lo de dentro de la ventana. W: lo que mide el corcho por dentro
  function html(state, W, wide) {
    picked = picked.filter((id) => byId(state, id));
    if (state.henchmen.length < 2) return '<p class="ck-lead" data-key="lead">Aquí verás cómo se lleva tu gente entre ella. Para eso hacen falta, como poco, dos personas.</p>';
    const who = picked.map((id) => byId(state, id));
    return `
      <p class="ck-lead" data-key="lead">Quien se lleva bien vende más si está en la misma calle. Quien se lleva mal, menos.</p>
      ${cork(state, W, wide)}
      ${legend()}
      ${who.length === 2 ? couple(state, who[0], who[1]) : who.length ? one(state, who[0]) : nobody(state)}`;
  }

  // =========================================================================
  // LO QUE SE TOCA. again: volver a pintar
  // =========================================================================
  function run(app, action, a, b, again) {
    app.whenDone(IC.Actions[action](app.state(), a, b), (res) => {
      // Cómo ha ido se lee aquí mismo
      if (res.ok) said = { key: [a, b].sort().join('|'), text: res.message, win: !!res.win };
      app.act(res.ok ? Object.assign({}, res, { message: '' }) : res, res.win ? 'stamp' : 'click');
      again();
    });
  }
  const ACTS = {
    who(app, id, btn, again) {
      picked = picked.includes(id) ? picked.filter((x) => x !== id) : picked.length === 1 ? picked.concat(id) : [id];
      again();
    },
    pair(app, id, btn, again) {
      picked = [id, btn.dataset.choice];
      again();
    },
    sit: (app, id, btn, again) => run(app, 'sitPair', id, btn.dataset.choice, again),
    eat: (app, id, btn, again) => run(app, 'feedPair', id, btn.dataset.choice, again),
  };

  // Al abrir: las fotos se recolocan y, si vienes de una ficha, ya está elegida esa persona
  function reset(id) {
    picked = id ? [id] : [];
    order = [];
    said = null;
  }

  IC.TiesUI = { html, reset, ACTS };
})(window);
