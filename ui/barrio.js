// Imperio Criminal — ui/barrio.js
// Lo que se ve de la vida del barrio: quién se te acerca y qué le contestas, quién vende en tu sitio,
// dónde hay ambiente y el botón de quedarte por aquí. Las reglas están en core/barrio.js y los estilos en barrio.css.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const esc = (s) => IC.View.util.esc(s);
  const glue = (s) => esc(s).replace(/(\d) (g|€|%|min)(?![\wáéíóú])/g, '$1\u00a0$2');
  const hm = (v) => IC.State.formatVirtualHM(v);
  const pct = (n) => `${Math.round(n * 100)} %`;
  const tone = (c) => (c >= 0.6 ? 'good' : c >= 0.4 ? 'mid' : 'low');
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const nameOf = (id) => IC.BarrioData.PEOPLE[id] || 'Alguien';
  const portrait = (id, name, size, mood) => IC.Portraits.renderPortrait(id, { size, name, mood });
  const STAT = { fuerza: 'Fuerza', labia: 'Labia', conduccion: 'Conducción', astucia: 'Astucia' };

  const CLOCK = '<svg class="hm-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.500"/><path d="M12 7v5.300l3.500 2"/></svg>';
  const CROWD = '<svg class="hm-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8.500" r="3.200"/><path d="M3 19.500c0-3.600 2.400-5.700 6-5.700s6 2.100 6 5.700"/><path d="M15.500 5.700a3.200 3.200 0 0 1 0 5.700M17.500 14.200c2.200.8 3.500 2.600 3.500 5.300"/></svg>';
  const EYE = '<svg class="hm-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.500 12C5 7.700 8.200 5.700 12 5.700s7 2 9.500 6.300c-2.500 4.300-5.700 6.300-9.500 6.300S5 16.300 2.500 12z"/><circle cx="12" cy="12" r="2.800"/></svg>';

  const DOOR = '<svg class="hm-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 20.500V4.500c0-.600.400-1 1-1h10c.600 0 1 .400 1 1v16M3.500 20.500h17"/><circle cx="14.500" cy="12.500" r="1.100"/></svg>';

  // =========================================================================
  // QUIÉN TIENES DELANTE
  // =========================================================================
  function optHtml(o) {
    const sub = o.why || cap([o.lot, o.note, o.stat && `${STAT[o.stat]} ${o.lvl}`, o.stat && o.cost && `cuesta ${IC.State.dots(o.cost)} €`, o.energy && `gasta ${o.energy} de energía`, o.mins && `${o.mins} min`].filter(Boolean).join(', '));
    const side = o.why ? '' : o.stat ? `<b class="${tone(o.chance)}">${pct(o.chance)}</b>` : o.pays ? `<b class="good">+${IC.State.dots(o.pays)} €</b>` : o.cost ? `<b class="low">-${IC.State.dots(o.cost)} €</b>` : '';
    return `<button class="br-opt" data-action="street-answer" data-id="${o.id}" ${o.why ? 'disabled' : ''}><span>${glue(o.label)}${sub ? `<small>${glue(sub)}</small>` : ''}</span>${side}</button>`;
  }

  function panel(state) {
    const s = IC.Barrio.view(state);
    if (!s || s.knock) return ''; // Hasta que no abras no se sabe quién es
    const mood = s.end ? { good: 'happy', bad: 'angry' }[s.end.tone] || 'neutral' : 'neutral';
    return `
      <section class="br-talk ${s.end ? `done ${s.end.tone}` : ''}" data-key="${esc(`${s.id}-${s.face}`)}" aria-label="${esc(s.name)}">
        ${s.face ? `<div class="br-who">${portrait(s.face, s.name, 150, mood)}</div>` : ''}
        <header><strong>${esc(s.name)}</strong>${s.end ? '' : `<i class="br-left" style="--left:${pct(s.left).replace(' ', '')}" title="Lo que va a esperar"></i>`}</header>
        <p class="br-say ${s.tell ? 'tell' : ''}">${s.tell ? glue(s.text) : `«${glue(s.text)}»`}</p>
        ${s.hint ? `<p class="br-hint">${EYE}${esc(s.hint)}</p>` : ''}
        ${s.got.length ? `<ul class="br-got">${s.got.map((g) => `<li class="${g.good ? 'good' : ''}">${glue(g.text)}</li>`).join('')}</ul>` : ''}
        ${s.end ? '<button class="br-bye" data-action="street-done">Seguir</button>' : `<div class="br-opts">${s.opts.map(optHtml).join('')}</div>`}
      </section>`;
  }

  // =========================================================================
  // LA ESCENA: ambiente, quien vigila, quien vende en tu sitio y quedarte por aquí
  // =========================================================================
  function pills(state) {
    const zone = state.street.location;
    if (!IC.Barrio.ZONES.includes(zone) || !state.barrio) return '';
    const o = IC.Barrio.occasion(state, zone);
    const w = state.barrio.watch;
    const f = IC.Fest.on(state, Math.floor(state.worldMinutes));
    return (
      (f && !(o && o.fest) ? `<p class="br-pill fs-pill">${CLOCK}<span>${esc(f.name)} <small>hasta las ${hm(f.toV)}</small></span></p>` : '') +
      (o ? `<p class="br-pill">${CROWD}<span>${esc(cap(o.text))} <small>hasta las ${hm(o.toV)}</small></span></p>` : '') +
      (w && w.zone === zone ? `<p class="br-pill">${EYE}<span>El Pipas vigila <small>hasta las ${hm(w.untilV)}</small></span></p>` : '')
    );
  }

  const alone = (state) => !IC.Coop.getPresence(state);
  const canHang = (state) => alone(state) && !state.street.watch && IC.Barrio.clearFor(state, Math.floor(state.worldMinutes)) && !(state.barrio && state.barrio.ev);

  // El botón de la puerta: en Tu Piso y, desde la Era II, junto al local
  function doorSpot(state) {
    const s = IC.Barrio.view(state);
    if (!s || !s.knock) return '';
    const [x, y] = state.era > 0 ? [25, 40] : [82, 90];
    return `<button class="bldg-hotspot sk-spot br-knock" style="left:${x}%;top:${y}%" data-action="open-door" title="Ver quién es">
        <div class="bldg-pin-card"><span class="bldg-lvl-shield">${DOOR}</span><span class="bldg-pin-name">Llaman a la puerta <small>abrir</small></span></div>
      </button>`;
  }

  function spots(state, zone) {
    if (zone === 'piso') return state.barrio ? doorSpot(state) : '';
    if (!IC.Barrio.ZONES.includes(zone) || !IC.Barrio.idle(state) || !state.barrio) return '';
    const r = state.barrio.rivals[zone];
    const early = state.phone.messages.some((m) => m.kind === 'client_order' && m.status === 'accepted' && m.locationId === zone);
    return (
      (canHang(state) && !early
        ? `<button class="bldg-hotspot sk-spot br-hang" style="left:53%;top:89%" data-action="hang-around" title="Esperar en la calle hasta que pase algo">
            <div class="bldg-pin-card"><span class="bldg-lvl-shield">${CLOCK}</span><span class="bldg-pin-name">Quedarte por aquí <small>a ver qué cae</small></span></div>
          </button>`
        : '') +
      (r
        ? `<button class="bldg-hotspot sk-spot br-rival" style="left:78%;top:74%" data-action="street-face" title="${r.share ? 'Os repartís la acera' : 'Mientras esté aquí, nadie se te acerca a comprar'}">
            <div class="bldg-pin-card">${portrait(r.who, nameOf(r.who), 34)}<span class="bldg-pin-name">${esc(nameOf(r.who))} ${r.share ? 'vende a tu lado' : 'vende en tu sitio'} <small>hasta las ${hm(r.untilV)}</small></span></div>
          </button>`
        : '')
    );
  }

  // =========================================================================
  // LA LÍNEA «AHORA» Y EL MAPA DEL MÓVIL
  // =========================================================================
  function urgent(state) {
    const s = state.barrio ? IC.Barrio.view(state) : null;
    if (!s || s.end) return null;
    if (s.knock) return { text: 'Llaman a la puerta', label: 'Abrir', action: 'open-door' };
    return { text: !s.face ? s.name : s.tell ? `Está pasando algo en ${IC.Barrio.placeName(state.street.location)}` : `${s.name} te está hablando`, label: 'Ver', action: 'goto-street' };
  }

  function line(state) {
    const v = Math.floor(state.worldMinutes);
    const o = IC.Barrio.today(state).find((x) => x.fromV <= v && x.toV - v >= 40);
    if (!o) return null;
    const where = o.fest ? `${cap(o.text)}, en ${IC.Barrio.placeName(o.zone)}` : `En ${IC.Barrio.placeName(o.zone)} hay ${o.text}`;
    if (state.street.location !== o.zone) return { text: `${where}${o.fest ? ',' : ''} hasta las ${hm(o.toV)}. Buen sitio para vender`, label: 'Ir', action: 'travel-loc', id: o.zone };
    return canHang(state) ? { text: `${where}. Quédate a ver qué cae`, label: 'Quedarse', action: 'hang-around' } : null;
  }

  function pinBadge(state, zone) {
    const o = IC.Barrio.ZONES.includes(zone) && IC.Barrio.occasion(state, zone);
    return o ? `<i class="br-pin" title="${esc(cap(o.text))}">${CROWD}</i>` : '';
  }

  function mapNotes(state) {
    if ((state.tutorialStep || 0) < 3 || !state.barrio) return '';
    const v = Math.floor(state.worldMinutes);
    const rows = IC.Barrio.today(state).map((o) => `<li><strong>${esc(IC.Barrio.placeName(o.zone))}</strong><div><span class="${o.fromV <= v ? 'on' : ''}">${hm(o.fromV)} a ${hm(o.toV)}</span><em>${esc(cap(o.text))}</em></div></li>`);
    const rivals = Object.keys(state.barrio.rivals).map((z) => {
      const r = state.barrio.rivals[z];
      return `<li><strong>${esc(IC.Barrio.placeName(z))}</strong><div><em>${esc(nameOf(r.who))} ${r.share ? 'vende a tu lado' : 'vende en tu sitio'} hasta las ${hm(r.untilV)}</em></div></li>`;
    });
    // El día señalado de hoy o el de mañana
    const f = IC.Fest.next(state);
    if (f) rows.unshift(`<li class="fs-row"><strong>${esc(f.name)}</strong><div><span class="${f.on ? 'on' : ''}">${esc(IC.Fest.when(state, f))}</span><em>${esc(IC.Fest.def(f.id).say)}</em></div></li>`);
    if (!rows.length && !rivals.length) return '';
    return `<h3 class="ph-group">Hoy en la calle</h3><ul class="pl-notes br-notes">${rows.concat(rivals).join('')}</ul>${rows.length ? '<p class="ph-empty small">Donde hay ambiente se te acerca más gente y paga algo mejor.</p>' : ''}`;
  }

  // =========================================================================
  // CON EL RELOJ
  // =========================================================================
  let heard = null; // Lo último que has oído, para decirlo solo una vez
  let game = null;

  function refresh(state) {
    const s = state.barrio && state.street ? IC.Barrio.view(state) : null;
    const bar = document.querySelector('.br-left');
    if (bar && s) bar.style.setProperty('--left', pct(s.left).replace(' ', ''));
    const key = s ? `${s.id}|${s.text}` : '';
    if (game !== state) {
      game = state;
      heard = key;
      return;
    }
    if (key === heard) return;
    heard = key;
    if (!s || !IC.FX) return;
    const drawer = document.getElementById('burner-phone');
    const seen = (sel) => {
      const el = document.querySelector(sel);
      return el && el.offsetParent && drawer.classList.contains('hidden') ? el : null;
    };
    const box = seen('.br-who .npc-sprite-frame');
    if (s.knock) {
      IC.FX.playSfx('knock');
      if (!seen('.br-knock')) IC.Phone.notifyStreet(s);
    } else if (!box && !seen('.br-talk')) {
      if (s.end) return;
      IC.FX.playSfx('buzz');
      IC.Phone.notifyStreet(s);
    } else if (s.tell || !box) IC.FX.playSfx('click');
    else IC.FX.triggerSpriteTalk(box, s.face, s.text, s.name);
  }

  function reveal() {
    const el = document.querySelector('.br-talk') || document.querySelector('.scene-stage');
    if (!el) return;
    const still = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' });
  }

  IC.BarrioUI = { panel, pills, spots, urgent, line, pinBadge, mapNotes, refresh, reveal };
})(window);
