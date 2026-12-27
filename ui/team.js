// Imperio Criminal — ui/team.js
// La ventana de los golpes en equipo: tres puestos en fila. Primero se elige quién va a cada uno y luego se ve por cuál vais
// y cómo ha salido cada cosa. Las reglas están en core/team.js y los estilos en team.css.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const T = IC.Team;

  const esc = (s) => IC.View.util.esc(s);
  const euros = (n) => `${Math.round(n).toLocaleString('es-ES', { useGrouping: 'always' })} €`;
  const hm = (v) => IC.State.formatVirtualHM(v);
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const root = () => document.getElementById('modal-team');
  const X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  let open = false;
  let at = 0; // El puesto que estás mirando
  let uid = '';
  let painted = '';

  const levelOf = (n) => (n >= 0.62 ? ['bien', 'Se le da bien'] : n >= 0.5 ? ['medio', 'Se apaña'] : ['mal', 'No es lo suyo']);

  // La cara de quien ocupa un puesto
  function face(state, who, size) {
    if (!who) return '';
    if (who.h) {
      const h = IC.Crew.byId(state, who.h);
      if (h) return IC.Portraits.renderPortrait(h.face || h.id, { size, name: h.name });
    }
    if (who.p) {
      if (who.p === T.meOf(state)) return `<span class="boss-avatar">${IC.FaceUI.mine(state, size)}</span>`;
      const view = IC.Coop.getPresence(state);
      const p = view && view.players.find((x) => x.id === who.p);
      return `<span class="boss-avatar">${(p && IC.Portraits.renderFace(p.face, { size })) || IC.MatesUI.portrait(null, size)}</span>`;
    }
    return '<i class="tm-gap" aria-hidden="true"></i>';
  }
  const label = (state, who) => (who.p && who.p === T.meOf(state) ? 'Tú' : who.name || 'Otra persona');

  // =========================================================================
  // LOS TRES PUESTOS
  // =========================================================================
  function post(state, job, i) {
    const d = T.defFor(job).posts[i];
    const p = job.posts[i];
    const picking = job.st === 'busca';
    const now = job.st === 'marcha' && job.turn === i;
    const done = p.n !== null;
    const grade = done ? T.gradeOf(p.n) : '';
    const note = done ? IC.TeamData.WORD[grade] : now ? (p.who.p ? (p.who.p === T.meOf(state) ? 'Te toca' : 'En ello') : `Hasta ${hm(p.readyV)}`) : p.who ? '' : picking ? 'Elegir' : '';
    const cls = `tm-post ${picking && at === i ? 'sel' : ''} ${now ? 'now' : ''} ${now && p.who.p && p.who.p === T.meOf(state) ? 'mine' : ''} ${done ? `done ${grade}` : ''} ${p.who ? '' : 'empty'}`;
    const inner = `
        <span class="tm-pic op-art" data-art="${d.art}">${p.who ? face(state, p.who, 92) : '<i class="tm-gap" aria-hidden="true"></i>'}${IC.CrewUI.art(d.icon)}</span>
        <span class="tm-text"><strong>${esc(d.name)}</strong><span>${p.who ? esc(label(state, p.who)) : 'Nadie todavía'}</span>${note ? `<em>${esc(note)}</em>` : ''}</span>`;
    return picking ? `<button class="${cls}" data-key="p${i}" data-action="team-post" data-id="${i}" aria-pressed="${at === i}">${inner}</button>` : `<div class="${cls}" data-key="p${i}">${inner}</div>`;
  }

  // Quién puede ir al puesto que estás mirando
  function picker(state, job) {
    const d = T.defFor(job).posts[at];
    const p = job.posts[at];
    const me = T.meOf(state);
    if (p.who && p.who.p && p.who.p !== me) return `<p class="tm-say">${esc(cap(d.que))} es cosa de ${esc(p.who.name)}.</p>`;
    const mine = d.roles.some((id) => IC.Trade.is(state, id));
    const one = (key, on, action, id, pic, name, grade, text) => `
      <button class="tm-who ${grade}" data-key="${key}" data-action="${action}" data-id="${id}" aria-pressed="${on}">${pic}<span><strong>${esc(name)}</strong><small>${esc(text)}</small></span></button>`;
    const list = T.candidates(state, at).map(({ h, n }) => one(`w${h.id}`, false, 'team-send', h.id, IC.Portraits.renderPortrait(h.face || h.id, { size: 52, name: h.name }), IC.State.firstName(h.name), ...levelOf(n)));
    const now = p.who && p.who.h ? IC.Crew.byId(state, p.who.h) : null;
    if (now) list.unshift(one(`w${now.id}`, true, 'team-clear', '', IC.Portraits.renderPortrait(now.face || now.id, { size: 52, name: now.name }), IC.State.firstName(now.name), 'on', 'Va a este puesto'));
    const you = p.who && p.who.p === me;
    return `
      <h3>¿Quién va a ${esc(d.que)}?</h3>
      <div class="tm-people">
        ${one('wyo', you, you ? 'team-clear' : 'team-take', '', `<span class="boss-avatar">${IC.FaceUI.mine(state, 52)}</span>`, 'Tú', you ? 'on' : mine ? 'bien' : 'medio', you ? 'Vas a este puesto' : mine ? 'Es tu oficio' : 'Lo juegas tú')}
        ${list.join('')}
      </div>`;
  }

  function foot(state, job) {
    const D = T.defFor(job);
    if (job.st === 'fin') {
      const { how, cash } = job.end;
      return `<div class="tm-end ${how}"><strong>${cash ? `+${euros(cash)}` : 'Nada'}</strong><p>${{ bien: 'Los tres puestos han salido redondos.', medio: 'Ha salido, con algún tropiezo.', mal: 'Se ha salvado algo.', pillado: 'La policía lo ha parado todo.' }[how]}</p></div>
        <button class="btn btn-amber" data-action="team-close">Cerrar</button>`;
    }
    if (job.st === 'busca') {
      const left = job.posts.filter((p) => !p.who).length;
      return `<button class="btn btn-ghost" data-action="team-pass">Esta vez no</button>
        <button class="btn btn-amber" data-action="team-go" ${left ? 'disabled' : ''}>${left ? (left === 1 ? 'Falta una persona' : `Faltan ${left} personas`) : 'Empezar'}</button>`;
    }
    const p = job.posts[job.turn];
    const d = D.posts[job.turn];
    if (p.who.p && p.who.p === T.meOf(state)) {
      const why = T.playWhy(state);
      return `<button class="btn btn-ghost" data-action="team-swap">Que lo haga otra persona</button>
        <button class="btn btn-amber" data-action="team-play" ${why ? 'disabled' : ''}>${why ? esc(why) : `${esc(cap(d.que))} (${T.ENERGY} de energía)`}</button>`;
    }
    const who = p.who.name || 'Alguien';
    return `<p class="tm-say">${esc(who)} se encarga de ${esc(d.que)}.${p.who.p ? '' : ` Acaba sobre las ${hm(p.readyV)}.`} Puedes seguir con lo tuyo.</p>
      ${p.who.p && !T.coverWhy(state) ? '<button class="btn btn-secondary" data-action="team-swap">Que lo haga otra persona</button>' : ''}`;
  }

  function html(state, job) {
    const D = T.defFor(job);
    return `
      <header>${IC.Portraits.renderPortrait(D.who, { size: 62, name: D.name })}<div><h2 id="tm-title">${esc(D.title)}</h2><p>${esc(D.name)}. ${job.st === 'fin' ? 'Ya está acabado' : `Hasta ${euros(job.st === 'busca' ? T.topOf(job) : job.base)}`}</p></div><button class="gs-close" data-action="team-close" aria-label="Cerrar">${X}</button></header>
      <div class="tm-body">
        <div class="tm-posts">${[0, 1, 2].map((i) => post(state, job, i)).join('')}</div>
        ${job.st === 'busca' ? `<section class="tm-pick" data-key="pick">${picker(state, job)}</section>` : ''}
      </div>
      <footer data-key="foot">${foot(state, job)}</footer>`;
  }

  // =========================================================================
  // LA VENTANA
  // =========================================================================
  // El siguiente puesto por cubrir, para no tener que tocarlo
  function step(job) {
    const i = [1, 2, 3].map((n) => (at + n) % 3).find((n) => !job.posts[n].who);
    if (i !== undefined) at = i;
  }
  function draw(state, quiet) {
    const job = T.jobOf(state);
    if (!open) return;
    if (!job || job.uid !== uid || state.op) return close();
    const next = html(state, job);
    if (next === painted) return;
    IC.Paint.into(root().firstElementChild, next, quiet);
    painted = next;
  }
  function show(state) {
    const job = T.jobOf(state);
    if (!job || state.op) return false;
    if (uid !== job.uid || !open) at = Math.max(0, job.posts.findIndex((p) => !p.who));
    uid = job.uid;
    open = true;
    painted = '';
    root().innerHTML = '<div class="ow-box tm-box"></div>';
    root().classList.remove('hidden');
    draw(state);
    const b = root().querySelector('.tm-posts button, footer .btn-amber');
    if (b) b.focus({ preventScroll: true });
    return true;
  }
  function close() {
    open = false;
    painted = '';
    root().classList.add('hidden');
    root().innerHTML = '';
  }

  // =========================================================================
  // FUERA DE LA VENTANA
  // =========================================================================
  // Para la línea «Ahora»
  function urgent(state) {
    const job = T.openOf(state);
    if (!job) return null;
    const D = T.defFor(job);
    if (job.st === 'busca') return { text: `${D.name} busca a tres personas: ${euros(T.topOf(job))}`, label: 'Ver', action: 'team-open' };
    const p = job.posts[job.turn];
    return p.who.p && p.who.p === T.meOf(state) ? { text: `Te toca ${D.posts[job.turn].que}`, label: 'Ir', action: 'team-open', hot: true } : null;
  }
  // En Tu gente, mientras hay uno
  function card(state) {
    const job = T.jobOf(state);
    if (!job) return '';
    const D = T.defFor(job);
    const text = job.st === 'busca' ? 'Hace falta un equipo de tres' : job.st === 'fin' ? (job.end.cash ? `Acabado: +${euros(job.end.cash)}` : 'No ha salido') : `Ahora toca ${D.posts[job.turn].que}`;
    return `<button class="tm-card" data-key="team" data-action="team-open">${IC.Portraits.renderPortrait(D.who, { size: 58, name: D.name })}<span><strong>${esc(D.title)}</strong><small>${esc(text)}</small></span><span class="tm-dots" aria-hidden="true">${job.posts.map((p) => `<i class="${p.n !== null ? T.gradeOf(p.n) : p.who ? 'on' : ''}"></i>`).join('')}</span></button>`;
  }

  IC.TeamUI = {
    open: show, close, refresh: (state) => draw(state, true), isOpen: () => open, urgent, card,
    uid: () => uid,
    post: () => at,
    // Tocar un puesto
    pick(state, i) {
      at = Number(i);
      draw(state);
    },
    // Ha entrado alguien: al siguiente
    placed(state) {
      const job = T.openOf(state);
      if (job && job.st === 'busca' && job.posts[at].who) step(job);
      draw(state);
    },
  };
})(window);
