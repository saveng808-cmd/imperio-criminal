// Imperio Criminal — ui/mates.js
// Quienes jugáis juntos, cuando coincidís: de pie en la escena, con lo que acaban de decir encima, y lo que podéis hacer al
// tocarlos. Dónde anda cada uno lo dice core/coop.js; pasarse bolsas está en core/stash.js, y los estilos, en mates.css.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const { esc } = IC.View.util;

  // Dónde se pone cada uno en cada sitio, en % desde la izquierda: donde no hay ni botones ni clientes. Cada uno que llega coge
  // el siguiente hueco
  const SPOTS = {
    piso: [92, 71, 14, 30],
    growshop: [14, 30, 88, 45],
    trastero: [10, 90, 34, 66],
    gimnasio: [90, 10, 74, 58],
    comisaria: [14, 86, 30, 70],
    esquina: [90, 77, 35, 50],
  };
  const STREET = [13, 88, 29, 75];
  const PHONE = [88, 13, 67, 35]; // En el móvil los botones van debajo de la escena: solo hay que dejar sitio al cliente, en el centro

  let app = null; // { state, act, refresh }
  let open = ''; // A quién tienes delante, por su seña del chat

  const packs = (n, pack) => (n === 1 ? `una bolsa de ${IC.Stash.packName(pack)}` : `${n} bolsas de ${IC.Stash.packName(pack)}`);
  const strainName = (id) => (IC.Catalog.WEED_STRAINS[id] || { name: 'hierba' }).name;
  const hm = (v) => IC.State.formatVirtualHM(v);

  // La cara de un jugador. Quien aún no ha elegido una sale en sombra
  const portrait = (face, size) => IC.Portraits.renderFace(face, { size }) || IC.Portraits.renderPortrait('', { size, name: 'sin foto' });

  // Los demás jugadores que están en ese sitio, parados
  function at(state, place) {
    const view = IC.Coop.getPresence(state);
    return view ? view.players.filter((p) => !p.you && p.at === place && !p.go) : [];
  }
  const here = (state) => (state.street.travelingTo ? [] : at(state, state.street.location));

  // =========================================================================
  // EN LA ESCENA
  // =========================================================================
  // busy: te está hablando otra persona, así que ahora no se les puede tocar
  function layer(state, busy) {
    const all = here(state);
    const spots = SPOTS[state.street.location] || STREET;
    const small = all.length > 2 || state.street.location === 'piso'; // En el piso hay muchos botones
    return all
      .filter((p) => busy || p.id !== open)
      .slice(0, spots.length)
      .map((p, i) => {
        const said = IC.TalkUI.saying(p.id);
        const typing = !said && IC.TalkUI.isWriting(state, p.id);
        return `
        <button class="mt-who ${spots[i] > 50 ? 'right' : ''} ${PHONE[i] > 50 ? 'm-right' : ''} ${small ? 'small' : ''}" data-key="mt-${p.id}" data-mate="open" data-id="${p.id}" style="--x:${spots[i]}%;--m:${PHONE[i]}%;--c:${IC.TalkUI.tone(state, p.id)}" aria-label="${esc(p.name)} está aquí" ${busy ? 'disabled' : ''}>
          ${said ? `<span class="mt-say">${esc(said)}</span>` : typing ? '<span class="mt-say ph-typing" aria-label="Escribiendo"><i></i><i></i><i></i></span>' : ''}
          ${portrait(p.face, 150)}${IC.DayUI.crown(p.crown)}
          <span class="mt-name">${esc(p.name)}${p.sleeping ? ' <small>durmiendo</small>' : ''}</span>
        </button>`;
      })
      .join('');
  }

  // Los huecos que ocupáis, para que nadie más se ponga ahí: { wide, phone }
  function taken(state) {
    const n = here(state).length;
    return { wide: (SPOTS[state.street.location] || STREET).slice(0, n), phone: PHONE.slice(0, n) };
  }

  // Desde la Era II, junto al local: quién anda por casa
  function pins(state) {
    const all = here(state);
    if (!all.length) return '';
    return `<button class="bldg-hotspot mt-home" style="left:32%;top:9%" data-mate="open" data-id="${all[0].id}">
        <div class="bldg-pin-card">${all.map((p) => portrait(p.face, 34)).join('')}<span class="bldg-pin-name">${esc(IC.Tell.listing(all.map((p) => p.name)))} <small>${all.length > 1 ? 'están' : 'está'} en el local</small></span></div>
      </button>`;
  }

  // En el mapa del móvil
  function pinBadge(state, place) {
    const all = at(state, place);
    return all.length ? `<i class="mt-pin" title="${esc(IC.Tell.listing(all.map((p) => p.name)))}">${all.slice(0, 2).map((p) => portrait(p.face, 24)).join('')}</i>` : '';
  }

  // =========================================================================
  // DELANTE DE ALGUIEN
  // =========================================================================
  // Lo que puedes darle de lo que llevas encima: primero, lo que le falta para una cita
  function gifts(state, p) {
    const bags = state.era > 0 || state.street.location === 'piso' ? [] : IC.Stash.list(state, 'out').filter((l) => l.pack && l.pack <= IC.Stash.POCKET);
    const wants = IC.Coop.mates(state)
      .filter((m) => m.owner === p.id && (m.how === 'casa' || m.how === 'nada'))
      .filter((m) => IC.Stash.combo(bags.filter((l) => l.strainId === m.a.strainId && l.qualityId === m.a.qualityId), m.a.grams))
      .map((m) => ({ act: 'for', id: m.msg.id, label: `Darle ${m.a.grams} g de ${strainName(m.a.strainId)}`, sub: `Es lo que le falta para ${IC.State.firstName(m.msg.sender)}` }));
    const rest = bags
      .sort((a, b) => b.grams - a.grams)
      .slice(0, 4)
      .map((l) => ({
        act: 'bag',
        id: IC.Stash.keyOf(l),
        label: `Pasarle ${packs(1, l.pack)} de ${strainName(l.strainId)}`,
        sub: l.grams > l.pack ? `Llevas ${packs(l.grams / l.pack, l.pack)}` : 'Llevas una',
      }));
    return wants.concat(rest);
  }

  function doing(state, p) {
    const said = IC.TalkUI.saying(p.id);
    if (said) return `«${said}»`;
    if (p.sleeping) return 'Está durmiendo.';
    const v = Math.floor(state.worldMinutes);
    const next = IC.Coop.mates(state).filter((m) => m.owner === p.id).sort((a, b) => (a.msg.meetAtV || 0) - (b.msg.meetAtV || 0))[0];
    if (!next) return state.era > 0 || state.street.location === 'piso' ? 'No tiene ninguna cita ahora.' : 'Os cubrís las espaldas: así es más difícil que os pare la policía.';
    const who = IC.State.firstName(next.msg.sender);
    const place = next.msg.locationId === state.street.location ? 'aquí' : `en ${IC.Barrio.placeName(next.msg.locationId)}`;
    return next.msg.meetAtV > v ? `Ha quedado ${place} con ${who} a las ${hm(next.msg.meetAtV)}.` : `${who} le está esperando ${place}.`;
  }

  function panel(state) {
    if (!open) return '';
    const p = here(state).find((x) => x.id === open);
    if (!p) {
      open = ''; // Se ha ido
      return '';
    }
    const duel = IC.Day.view(state);
    const jobs = IC.Duo.mates(state).length ? IC.Jobs.ensure(state).list.filter((j) => !j.taken && !IC.Jobs.info(state, j.uid, null, true).why).length : 0;
    const opts = gifts(state, p).concat(
      { act: 'talk', id: p.id, label: 'Escribirle', sub: '' },
      jobs ? { act: 'jobs', id: p.id, label: 'Hacer un encargo juntos', sub: 'Entre dos pagan más' } : [],
      duel && !duel.k ? { act: 'dare', id: p.id, label: 'Retarle', sub: 'A ver quién gana hoy' } : []
    );
    const score = IC.DayUI.short(state);
    return `
      <section class="br-talk done mt-card" data-key="mt-${p.id}" aria-label="${esc(p.name)}" style="--c:${IC.TalkUI.tone(state, p.id)}">
        <div class="br-who">${portrait(p.face, 150)}</div>
        <header><strong>${esc(p.name)}</strong></header>
        <p class="br-say tell">${esc(doing(state, p))}${score ? ` <b>Reto: ${esc(score)}.</b>` : ''}</p>
        <div class="br-opts">${opts.map((o) => `<button class="br-opt" data-mate="${o.act}" data-id="${esc(o.id)}"><span>${esc(o.label)}${o.sub ? `<small>${esc(o.sub)}</small>` : ''}</span></button>`).join('')}</div>
        <button class="br-bye" data-mate="close">Seguir a lo tuyo</button>
      </section>`;
  }

  // ¿Se ve en la escena, sin nada delante, o estáis en un encargo entre dos? Entonces ya ves lo que dice y no hace falta avisar
  function sees(id) {
    if (document.querySelector(`.du-bar[data-mate-id="${id}"]`)) return !document.hidden;
    if (!here(app.state()).some((p) => p.id === id)) return false; // Se acaba de ir
    const el = document.querySelector(`.mt-who[data-id="${id}"], .mt-card[data-key="mt-${id}"]`);
    if (!el || document.hidden || Array.from(document.querySelectorAll('#burner-phone, [id^="modal-"]')).some((x) => x.getClientRects().length > 0)) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.top >= 60 && r.bottom <= window.innerHeight + 8;
  }

  // =========================================================================
  // BOTONES
  // =========================================================================
  const ACTS = {
    open(id) {
      IC.LiveUI.leave();
      open = id;
      app.refresh();
      const card = document.querySelector('.mt-card');
      if (card) card.scrollIntoView({ block: 'nearest' });
    },
    close() {
      open = '';
      app.refresh();
    },
    talk(id) {
      IC.TalkUI.openWith(app.state(), id);
    },
    dare(id) {
      IC.TalkUI.openWith(app.state(), id, true);
    },
    jobs() {
      IC.Phone.openJobs(app.state());
    },
    bag(key, btn) {
      const [strainId, qualityId, pack] = key.split('|');
      app.act(IC.Actions.passBag(app.state(), open, strainId, qualityId, Number(pack)), btn);
    },
    for(msgId, btn) {
      app.act(IC.Actions.passFor(app.state(), open, msgId), btn);
    },
  };

  function init(hooks) {
    app = hooks;
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mate]');
      if (!btn) return;
      if (IC.FX && !/^(bag|for)$/.test(btn.dataset.mate)) IC.FX.playSfx('click');
      ACTS[btn.dataset.mate](btn.dataset.id, btn);
    });
  }

  IC.MatesUI = { init, layer, taken, pins, pinBadge, panel, portrait, here, sees, signature: () => open, reset: () => (open = '') };
})(window);
