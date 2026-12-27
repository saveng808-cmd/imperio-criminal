// Imperio Criminal — ui/lab.js
// El laboratorio por dentro: una mesa por nivel, el material, el sello y lo que se va a vender esta noche. Al tocar una
// mesa se elige qué se hace, se ve cómo va el lote, se contesta a quien trabaja en ella y se le aprieta o se le cuida.
// Las reglas son de core/lab.js, los textos de data/lab.js, los dibujos de ui/labart.js, el repaso del lote de
// ui/belt.js y los estilos de lab.css (más los del local, hq.css).

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const L = IC.Lab;
  const D = IC.LabData;
  const A = IC.LabArt;
  const S = IC.Staff;
  const esc = (s) => IC.View.util.esc(s);
  const euros = (n) => `${Math.round(n).toLocaleString('es-ES', { useGrouping: 'always' })} €`;
  const hm = (v) => IC.State.formatVirtualHM(v);
  const vNow = (state) => Math.floor(state.worldMinutes || 570);
  const first = (h) => IC.State.firstName(h.name);
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const quality = (id) => IC.Catalog.WEED_QUALITIES[id] || IC.Catalog.WEED_QUALITIES.neutra;
  const boxes = (n) => `${n} ${n === 1 ? 'caja' : 'cajas'}`;

  let desk = -1; // Mesa abierta
  let sure = false; // Has tocado «Tirar el lote»
  let stamping = null; // El sello que estás probando: { shape, color }
  const picks = {}; // Lo que estás eligiendo en cada mesa

  // Los dibujos cambian poco y cuesta hacerlos: se guarda el último de cada sitio
  const drawn = {};
  function once(id, parts, make) {
    const key = JSON.stringify(parts);
    if (!drawn[id] || drawn[id].key !== key) drawn[id] = { key, svg: make() };
    return drawn[id].svg;
  }

  function when(state, v) {
    const day = IC.State.getVirtualDay(v) - IC.State.getVirtualDay(vNow(state));
    return `${day < 0 ? (day === -1 ? 'ayer' : `hace ${-day} días`) : day === 0 ? 'hoy' : day === 1 ? 'mañana' : `en ${day} días,`} a las ${hm(v)}`;
  }

  // =========================================================================
  // UNA MESA, VISTA DE FRENTE
  // =========================================================================
  const inside = (state, h) => {
    const hour = (vNow(state) % 1440) / 60;
    return !!h && !h.life.off && hour >= 10 && hour < 22;
  };

  // El dibujo con quien trabaja entre la pared y la mesa. key: para guardar el dibujo de cada sitio por separado
  function scene(state, i, key, size) {
    const d = (state.lab.desks || [])[i] || {};
    const h = L.chemistOf(state, d);
    const b = d.batch;
    const at = inside(state, h);
    const p = b ? L.progress(b) : 0;
    const o = {
      i,
      gear: d.gear || 0,
      hood: state.lab.hood,
      item: b ? b.item : '',
      phase: b ? L.phaseOf(b) : 0,
      p: p >= 0.8 ? Math.floor(p * 20) / 20 : 0,
      on: at,
      stamp: { shape: state.lab.stamp.shape, color: state.lab.stamp.color },
    };
    return `${once(`${key}b`, [o.i, o.gear, o.hood], () => A.back(o))}${at ? `<span class="lb-who">${IC.Portraits.renderPortrait(h.face, { size, name: h.name })}</span>` : ''}${once(`${key}f`, [o.i, o.gear, o.item, o.phase, o.p, o.on, o.stamp], () => A.front(o))}`;
  }

  function note(state, d) {
    const h = L.chemistOf(state, d);
    if (d.batch) return `${D.GOODS[d.batch.item].steps[L.phaseOf(d.batch)]} de ${L.inText(d.batch.item)}`;
    return h ? `${first(h)}, sin nada que hacer` : 'Sin nadie';
  }

  function room(state, i) {
    const open = i < L.deskCount(state);
    const s = open ? L.status(state, i) : { text: `Nivel ${i + 1}`, tone: 'off', now: false };
    const b = open && state.lab.desks[i].batch;
    return `
      <button class="hq-room lb-room t-${s.tone} ${s.now ? 'now' : ''}" data-key="desk${i}" data-action="${open ? 'lab-open' : 'lab-goto'}" data-id="${open ? i : 'lb-level'}">
        ${scene(state, i, `r${i}`, 120)}
        <span class="hq-plate"><strong>Mesa ${i + 1}</strong><small>${esc(open ? note(state, state.lab.desks[i]) : 'Sin montar')}</small></span>
        <em>${esc(s.text)}</em>
        ${b ? `<i class="hq-bar"><b style="width:${Math.round(L.progress(b) * 100)}%"></b></i>` : ''}
      </button>`;
  }

  // =========================================================================
  // LO QUE HAY ALREDEDOR
  // =========================================================================
  const stockOf = (state, itemId) => S.labLots(state, true).filter((l) => l.itemId === itemId).reduce((n, l) => n + l.grams, 0);

  // Lo que va a comprar el barrio esta noche
  function tonight(state) {
    const v = vNow(state);
    const party = L.isParty(v);
    const next = L.partyIn(v);
    const kids = S.count(state, 'chaval');
    const list = L.goods()
      .filter((id) => D.GOODS[id].night && (!L.lockOf(state, id) || stockOf(state, id)))
      .map((id) => ({ id, want: L.wants(state, id, v), sold: L.soldTonight(state, id, v), have: stockOf(state, id) }))
      .sort((a, b) => b.want - a.want);
    return `
      <section class="card lb-card" id="lb-night">
        <h3>Esta noche <span>${cap(L.dayName(v))}${party ? ', fiesta' : ''}</span></h3>
        <ul class="lb-night">${list
          .map((x) => {
            const pct = Math.min(100, Math.round((x.sold / Math.max(1, x.want)) * 100));
            return `<li data-key="${x.id}">${A.icon(x.id, 38, state.lab.stamp)}<div><strong>${esc(L.nameOf(x.id))}</strong><small class="${x.have ? '' : 'none'}">${x.have ? `Tienes ${L.amount(x.id, x.have)}` : 'No tienes'}</small></div><p><b>${euros(x.want)}</b><small>${x.sold >= 1 ? `Vendido ${euros(x.sold)}` : 'quieren gastar'}</small></p><i style="--p:${pct}%"></i></li>`;
          })
          .join('')}</ul>
        ${
          kids
            ? `<p class="hq-note">Lo venden tus chavales de 21:00 a 4:00. ${party ? '' : `La próxima fiesta es ${next === 1 ? 'mañana' : `el ${L.dayName(v + next * 1440)}`}.`} Lo que sobre se puede mandar con un repartidor o vendérselo a un proveedor.</p>`
            : `<p class="hq-note">De noche lo venden los chavales, y no tienes ninguno.</p><button class="btn btn-secondary" data-action="crew-view" data-id="contratar" data-role="chaval">Buscar un chaval</button>`
        }
      </section>`;
  }

  function material(state) {
    const lab = state.lab;
    const o = lab.order;
    const can = L.canAuto(state);
    const row = (kind) => `
      <div class="lb-box" data-key="${kind}">
        <p><strong>${kind === 'fine' ? 'Material del bueno' : 'Material normal'}</strong><small>${lab.mat[kind] ? `Te ${lab.mat[kind] === 1 ? 'queda' : 'quedan'} ${boxes(lab.mat[kind])}` : 'No te queda'}${kind === 'fine' ? `. Sube la calidad` : ''}</small></p>
        <div>${[2, 6, 12].map((n) => `<button data-action="lab-order" data-id="${kind}" data-n="${n}" ${state.cash < L.orderCost(kind, n) ? 'disabled' : ''}><strong>${n} cajas</strong><small>${euros(L.orderCost(kind, n))}</small></button>`).join('')}</div>
      </div>`;
    return `
      <section class="card lb-card" id="lb-stuff">
        <h3>Material <span>${D.SHOP}</span></h3>
        ${o ? `<p class="lb-van"><svg viewBox="0 0 48 28" aria-hidden="true"><path d="M3 5h26v16H3zM29 10h9l7 7v4H29z" fill="#8fb7a0" stroke="#0b0806" stroke-width="2.500" stroke-linejoin="round"/><path d="M33 12.500h4l4 4.500h-8z" fill="#dff0ea"/><circle cx="12" cy="22" r="4" fill="#1b1714" stroke="#0b0806" stroke-width="2"/><circle cx="36" cy="22" r="4" fill="#1b1714" stroke="#0b0806" stroke-width="2"/></svg><span>Vienen ${boxes(o.base + o.fine)}. Llegan ${when(state, o.v)}.</span></p>` : ''}
        ${row('base')}${row('fine')}
        <label class="cw-check"><input type="checkbox" data-action="lab-auto" ${lab.auto ? 'checked' : ''} ${can || lab.auto ? '' : 'disabled'}><span>Que lo pida tu contable cuando quede poco<small>${can ? 'Gasta de la caja' : 'Necesitas un contable'}</small></span></label>
      </section>`;
  }

  const fame = (n) => D.FAME.find(([min]) => n >= min)[1];
  function stampCard(state) {
    const s = state.lab.stamp;
    const now = stamping || s;
    const same = now.shape === s.shape && now.color === s.color;
    const cost = s.chosen ? L.STAMP_COST : 0;
    const poor = state.cash < cost;
    const edit = stamping
      ? `
        <div class="lb-shapes" role="group" aria-label="Dibujo">${Object.keys(D.SHAPES).map((id) => `<button data-action="lab-shape" data-id="${id}" class="${id === now.shape ? 'on' : ''}" aria-pressed="${id === now.shape}" aria-label="${D.SHAPES[id]}">${A.pillIcon(id, now.color, 44)}</button>`).join('')}</div>
        <div class="lb-colors" role="group" aria-label="Color">${Object.entries(D.COLORS).map(([id, [name, hex]]) => `<button data-action="lab-color" data-id="${id}" class="${id === now.color ? 'on' : ''}" aria-pressed="${id === now.color}" aria-label="${name}" style="--c:${hex}"></button>`).join('')}</div>
        <button class="gs-main wide" data-action="lab-stamp" ${(same && s.chosen) || poor ? 'disabled' : ''}>${poor ? `Un sello nuevo cuesta ${euros(cost)}` : cost ? `Cambiarlo por ${euros(cost)}` : 'Que sea este'}</button>
        <p class="hq-note">${cost ? 'Con un sello nuevo hay que darse a conocer otra vez.' : 'El primero es gratis. Cambiarlo después cuesta dinero y fama.'}</p>`
      : `<button class="btn btn-secondary" data-action="lab-stamp-edit">${s.chosen ? 'Cambiar el sello' : 'Elegir tu sello'}</button>`;
    return `
      <section class="card lb-card" id="lb-stamp">
        <h3>El sello de tus pastillas</h3>
        <div class="lb-stamp">${A.pillIcon(now.shape, now.color, 86)}<div><strong>${D.SHAPES[now.shape]} ${D.COLORS[now.color][0].toLowerCase()}</strong><small>${fame(s.rep)}</small><i style="--p:${Math.round(s.rep)}%" role="img" aria-label="Fama: ${Math.round(s.rep)} de 100"></i></div></div>
        <p class="hq-note">Cuanto mejores son las que vendes, más las piden y mejor las pagan.</p>
        ${edit}
      </section>`;
  }

  // El edificio: su nivel y el extractor
  function levelCard(state, ts) {
    const def = IC.Catalog.BUILDINGS.enfermeria;
    const lvl = L.levelOf(state);
    const max = lvl >= def.maxLevel;
    const work = state.buildings.upgrading;
    const mine = work && work.buildingId === 'enfermeria';
    const cost = max ? 0 : def.upgradeCost(lvl);
    const low = lvl >= state.buildings.garito;
    const time = IC.View.util.formatDuration;
    const perks = (n) => [['Mesas', String(Math.min(L.MOST, n))], ['Las heridas duran', `un ${Math.min(60, n * 10)} % menos`]].concat(Object.keys(D.GOODS).filter((id) => D.GOODS[id].lab === n + 1 && state.era >= D.GOODS[id].era).map((id) => ['Con otro nivel', `se hace ${L.inText(id)}`]));
    const next = max ? [] : perks(lvl + 1);
    const h = state.lab.hood;
    const up = D.HOOD[h + 1];
    const foot = max
      ? '<p class="hq-max">Ya no se puede ampliar más.</p>'
      : mine
      ? `<div class="hq-work"><span>Ampliando el laboratorio</span><b data-countdown="${work.endsAt}">${time(work.endsAt - ts)}</b><i class="hq-bar"><b data-progress-start="${work.startedAt}" data-progress-end="${work.endsAt}" style="width:${Math.min(100, Math.round(((ts - work.startedAt) / Math.max(1, work.endsAt - work.startedAt)) * 100))}%"></b></i></div>`
      : `<button class="gs-main wide" data-action="upgrade-building" data-id="enfermeria" ${work || low || state.cash < cost ? 'disabled' : ''}>${work ? 'Hay otra obra en marcha' : low ? 'Amplía antes tu local' : state.cash < cost ? `Te faltan ${euros(cost - Math.floor(state.cash))}` : `Ampliar por ${euros(cost)}`}</button>`;
    return `
      <section class="card hq-local lb-card" id="lb-level">
        <h3>El laboratorio <span>Nivel ${lvl}</span></h3>
        <dl>${perks(lvl).map(([k, v], n) => `<div><dt>${k}</dt><dd>${v}${n === 0 && next[0] && next[0][1] !== v ? `<em>${next[0][1]}</em>` : ''}</dd></div>`).join('')}</dl>
        ${foot}
        <div class="lb-up"><p><strong>${D.HOOD[h].name}</strong><small>${h ? 'Huele menos y hay menos accidentes' : 'Todo el olor sale a la calle'}</small></p>${up ? `<button class="gs-more" data-action="lab-hood" ${state.cash < up.cost ? 'disabled' : ''}>${up.name}<b>${euros(up.cost)}</b></button>` : ''}</div>
      </section>`;
  }

  function ground(state) {
    const lab = state.lab;
    const n = lab.mat.base + lab.mat.fine;
    const s = lab.stamp;
    return `
      <button class="hq-room" data-key="street" data-action="lab-goto" data-id="lb-level">
        ${once('street', state.buildings.enfermeria, () => A.street(state.buildings.enfermeria))}
        <span class="hq-plate"><strong>La clínica</strong><small>Nivel ${L.levelOf(state)}</small></span>
      </button>
      <button class="hq-room ${n || lab.order ? '' : 't-warn now'}" data-key="stuff" data-action="lab-goto" data-id="lb-stuff">
        ${once('stuff', [Math.min(lab.mat.base, 11), Math.min(lab.mat.fine, 9), lab.cat], () => A.stuff(lab.mat.base, lab.mat.fine, lab.cat))}
        <span class="hq-plate"><strong>Material</strong><small>${n ? boxes(n) : 'No queda nada'}${lab.cat ? ' y Gramo, el gato' : ''}</small></span>
        ${lab.order ? `<em>Llega a las ${hm(lab.order.v)}</em>` : n ? '' : '<em>Pide más</em>'}
      </button>
      <button class="hq-room" data-key="stamp" data-action="lab-goto" data-id="lb-stamp">
        ${once('stamp', [s.shape, s.color], () => A.stampRoom(s))}
        <span class="hq-plate"><strong>Tu sello</strong><small>${D.SHAPES[s.shape]}</small></span>
      </button>`;
  }

  // =========================================================================
  // UNA MESA ABIERTA
  // =========================================================================
  // La calidad que se espera, en una barra con sus cuatro tramos
  function qualityBar(f, title) {
    const zones = [['mala', 40], ['neutra', 22], ['buena', 22], ['excelente', 16]];
    return `
      <div class="lb-q" style="--at:${Math.max(1, Math.min(99, f.pts))}%">
        <p>${esc(title)} <strong style="color:${quality(f.qualityId).color}">${esc(quality(f.qualityId).name.replace('+', ''))}</strong></p>
        <div class="lb-qbar">${zones.map(([id, w]) => `<i class="${id === f.qualityId ? 'on' : ''}" style="flex:${w};--c:${quality(id).color}"></i>`).join('')}<b></b></div>
        <ul class="lb-parts">${f.parts
          .slice()
          .sort((a, b) => b.n - a.n)
          .map((x) => `<li class="${x.n > 0 ? 'good' : 'bad'}"><b>${x.n > 0 ? '+' : '-'}${Math.abs(x.n)}</b> ${esc(x.label)}</li>`)
          .join('')}</ul>
      </div>`;
  }

  const FIT = { main: ['Su especialidad', 'good'], second: ['Sabe hacerlo', 'good'], none: ['No es lo suyo', 'bad'] };

  function pickOf(state, i) {
    const d = state.lab.desks[i];
    const h = L.chemistOf(state, d);
    const p = picks[i] || {};
    const item = p.item && !L.lockOf(state, p.item) ? p.item : d.item && !L.lockOf(state, d.item) ? d.item : h ? L.specsOf(h)[0] : 'mdma';
    return { item: L.lockOf(state, item) ? L.goods().find((id) => !L.lockOf(state, id)) : item, size: p.size || d.size, mat: p.mat || d.mat };
  }

  // Botones de los que solo vale uno
  const seg = (label, action, i, now, list) => `<div class="lb-seg"><span>${label}</span><div role="group" aria-label="${label}">${list.map(([id, t, sub]) => `<button data-action="${action}" data-id="${i}" data-choice="${id}" class="${id === now ? 'on' : ''}" aria-pressed="${id === now}">${t}${sub ? `<small>${sub}</small>` : ''}</button>`).join('')}</div></div>`;

  function chooser(state, i, h) {
    const lab = state.lab;
    const p = pickOf(state, i);
    const f = L.preview(state, i, p.item, p.size, p.mat);
    const v = vNow(state);
    const short = f.boxes - lab.mat[p.mat];
    const last = lab.desks[i].last;
    const cards = L.goods().map((id) => {
      const lock = L.lockOf(state, id);
      const fit = FIT[L.fitOf(h, id)];
      return `<button data-action="lab-pick" data-id="${i}" data-choice="${id}" class="${id === p.item ? 'on' : ''}" aria-pressed="${id === p.item}" ${lock ? 'disabled' : ''}>${A.icon(id, 44, lab.stamp)}<strong>${esc(L.nameOf(id))}</strong><small class="${lock ? '' : fit[1]}">${lock || fit[0]}</small></button>`;
    });
    const G = D.GOODS[p.item];
    const unit = L.unitOf(p.item) === 'u' ? 'cada una' : L.unitOf(p.item) === 'g' ? 'el gramo' : 'cada uno';
    const price = L.priceOf(state, { itemId: p.item, qualityId: f.qualityId });
    return `
      <section class="lb-main" data-key="choose">
        <h3>Qué hacemos ahora</h3>
        <div class="lb-goods" role="group" aria-label="Qué hacemos">${cards.join('')}</div>
        <p class="lb-note">${esc(G.note)}. ${G.night ? `${L.isParty(v) ? 'Hoy hay fiesta: esta' : 'Esta'} noche tu barrio se gastará unos ${euros(L.wants(state, p.item, v))}.` : ''}</p>
        ${seg('Lote', 'lab-size', i, p.size, Object.entries(D.SIZES).map(([id, z]) => [id, z.label]))}
        ${seg('Material', 'lab-mat', i, p.mat, Object.entries(D.BOXES).map(([id, b]) => [id, b.label, lab.mat[id] ? boxes(lab.mat[id]) : 'no queda']))}
        ${qualityBar(f, 'Saldría de calidad')}
        <dl class="cw-tiles"><div><dt>Saldrían</dt><dd>${L.amount(p.item, f.units)}</dd></div><div><dt>${IC.State.dots((Math.round(price * 10) / 10).toString().replace('.', ','))} € ${unit}</dt><dd>${euros(f.value)}</dd></div><div><dt>Estaría listo</dt><dd>${cap(when(state, f.endV))}</dd></div></dl>
        ${
          h.life.off
            ? `<p class="lb-warn">${esc(IC.Crew.nowOf(state, h).text)}. Hasta que vuelva no puede empezar nada.</p>`
            : short > 0
            ? `<button class="gs-main wide" data-action="lab-start" data-id="${i}" disabled>Hacen falta ${boxes(f.boxes)}</button><button class="btn btn-secondary" data-action="lab-goto" data-id="lb-stuff">${lab.order ? `El pedido llega ${when(state, lab.order.v)}` : 'Pedir material'}</button>`
            : `<button class="gs-main wide" data-action="lab-start" data-id="${i}">Empezar<b>Gasta ${boxes(f.boxes)} de material</b></button>`
        }
        ${repeat(state, i, h)}
        ${last ? `<p class="lb-last">Lo último de esta mesa: ${L.amount(last.item, last.units)} de ${L.inText(last.item)}, calidad ${esc(quality(last.q).name.toLowerCase().replace('+', ''))}, ${when(state, last.v)}.</p>` : ''}
      </section>`;
  }

  function repeat(state, i, h) {
    const d = state.lab.desks[i];
    const can = h.work.lvl >= 2;
    return `<label class="cw-check"><input type="checkbox" data-action="lab-repeat" data-id="${i}" ${d.repeat ? 'checked' : ''} ${can || d.repeat ? '' : 'disabled'}><span>Que siga con lo mismo al acabar<small>${can ? 'Mientras haya material' : 'Cuando tenga algo más de oficio'}</small></span></label>`;
  }

  // El lote en marcha
  function running(state, i, h) {
    const d = state.lab.desks[i];
    const b = d.batch;
    const p = L.progress(b);
    const G = D.GOODS[b.item];
    const now = L.phaseOf(b);
    const cuts = [0, 0.3, 0.5, 0.8, 1];
    const f = h ? L.forecast(state, h, Object.assign({ gear: d.gear }, b), b) : null;
    const hides = h && S.bondOf(h) === 'miedo';
    const seen = b.events.filter((e) => !e.hid);
    const at = inside(state, h);
    const line = b.wait
      ? 'Está acabado, pero no cabe en el almacén. Haz sitio y lo guardan solos.'
      : !h
      ? 'No hay nadie en esta mesa. Sienta a alguien para que lo acabe.'
      : L.isResting(b)
      ? 'Está reposando. Eso no necesita a nadie.'
      : at
      ? `Estará listo ${when(state, L.eta(state, h, { item: b.item, size: b.size, gear: d.gear }, b))}.`
      : `${esc(IC.Crew.nowOf(state, h).text)}. ${h.life.off ? 'El lote espera.' : `Estará listo ${when(state, L.eta(state, h, { item: b.item, size: b.size, gear: d.gear }, b))}.`}`;
    const check = b.check !== null ? `<p class="lb-done">Lote repasado: ${b.check >= 0 ? '+' : '-'}${Math.abs(b.check)} de calidad.</p>` : `<button class="gs-more wide" data-action="lab-check" data-id="${i}" ${p >= L.CHECK_FROM && !b.wait ? '' : 'disabled'}>Repasar el lote contigo<b>${p >= L.CHECK_FROM ? 'Quita lo que esté mal y sube la calidad' : 'Cuando vaya por la mitad'}</b></button>`;
    return `
      <section class="lb-main" data-key="run">
        <h3>${L.amount(b.item, L.outOf(b))} de ${esc(L.inText(b.item))} <span>${Math.round(p * 100)} %</span></h3>
        <ol class="lb-track">${G.steps.map((t, k) => `<li class="${k === now ? 'on' : k < now ? 'done' : ''}"><i style="--p:${Math.round(Math.max(0, Math.min(1, (p - cuts[k]) / (cuts[k + 1] - cuts[k]))) * 100)}%"></i>${esc(t)}</li>`).join('')}</ol>
        <p class="lb-note">${line}</p>
        ${seen.length ? `<ul class="lb-slips">${seen.map((e) => `<li>${esc(e.text)}<small>${cap(when(state, e.v))}</small></li>`).join('')}</ul>` : ''}
        ${f ? qualityBar(f, hides ? `Según ${first(h)}, saldrá de calidad` : 'Va a salir de calidad') : ''}
        ${hides ? `<p class="lb-warn">Te tiene miedo. Si algo ha ido mal, no te lo va a contar.</p>` : ''}
        ${check}
        ${h ? repeat(state, i, h) : ''}
        ${sure ? `<div class="cw-sure"><p>¿Tirar este lote? Pierdes el material y no se puede recuperar.</p><button class="btn btn-danger" data-action="lab-stop" data-id="${i}">Tirarlo</button><button class="btn btn-secondary" data-action="lab-sure">Seguir con él</button></div>` : '<button class="btn btn-ghost lb-drop" data-action="lab-sure">Tirar este lote</button>'}
      </section>`;
  }

  // Quién se sienta aquí y cómo os lleváis
  function person(state, i, h) {
    const d = state.lab.desks[i];
    const all = S.crewOf(state, 'quimico');
    const busy = d.batch && h && !h.life.off;
    if (!all.length) {
      return `<section class="lb-person" data-key="nobody"><h3>Esta mesa está libre</h3><p>Hace falta alguien que sepa. A cada químico se le da bien una cosa y puede aprender otra.</p><button class="gs-main wide" data-action="crew-view" data-id="contratar" data-role="quimico">Buscar un químico</button></section>`;
    }
    const pick = `<label class="cw-pick">Quién trabaja aquí<select data-action="lab-seat" data-id="${i}" ${busy ? 'disabled' : ''}><option value="" ${h ? '' : 'selected'}>Nadie</option>${all
      .map((x) => {
        const other = L.deskOf(state, x.id);
        return `<option value="${x.id}" ${x === h ? 'selected' : ''} ${other && other !== d && other.batch ? 'disabled' : ''}>${esc(first(x))}: ${esc(L.inText(L.specsOf(x)[0]))}${other && other !== d ? `, en la mesa ${state.lab.desks.indexOf(other) + 1}` : ''}</option>`;
      })
      .join('')}</select></label>`;
    if (!h) return `<section class="lb-person" data-key="empty"><h3>Esta mesa está libre</h3>${pick}${all.some((x) => !L.deskOf(state, x.id)) ? '' : `<button class="btn btn-secondary" data-action="crew-view" data-id="contratar" data-role="quimico">Buscar otro químico</button>`}</section>`;
    const bond = S.bondOf(h);
    return `
      <section class="lb-person" data-key="${h.id}">
        <header>${IC.Portraits.renderPortrait(h.face, { size: 64, name: h.name })}<div><h3>${esc(h.name)}</h3><p>${esc(IC.CrewUI.kindOf(h, h.work.lvl))}</p></div><button class="btn btn-secondary" data-action="crew-file" data-id="${h.id}">Su ficha</button></header>
        ${skills(state, h)}
        <p class="lb-bond"><strong>${esc(IC.StaffData.BONDS[bond])}</strong>${esc(D.BONDS[bond])}</p>
        <div class="cw-cols lb-shape">${IC.CrewUI.shape(state, h, true)}</div>
        ${all.length > 1 ? pick : ''}
      </section>`;
  }

  // Lo que se le da bien y lo que está aprendiendo
  function skills(state, h) {
    const [main, second] = L.specsOf(h);
    const n = Math.round(Math.min(1, h.work.learn || 0) * 100);
    const note2 = L.learnt(h) ? 'También sabe hacerlo' : n ? `Lo está aprendiendo: ${n} %` : h.work.lvl < 2 ? 'Lo podrá aprender con más oficio' : 'Puede aprenderlo';
    return `<div class="lb-skills"><div>${A.icon(main, 40, state.lab && state.lab.stamp)}<p><strong>${cap(L.inText(main))}</strong><small>Su especialidad</small></p></div><div class="${L.learnt(h) ? '' : 'yet'}">${A.icon(second, 40, state.lab && state.lab.stamp)}<p><strong>${cap(L.inText(second))}</strong><small>${note2}</small></p></div></div>`;
  }

  function gear(state, i) {
    const d = state.lab.desks[i];
    const up = D.GEAR[d.gear + 1];
    return `
      <section class="lb-gear" data-key="gear">
        <div class="lb-up"><p><strong>${D.GEAR[d.gear].name}</strong><small>${up ? 'Con mejor equipo todo sale mejor, más rápido y en más cantidad' : 'No hay nada mejor'}</small></p>${up ? `<button class="gs-more" data-action="lab-gear" data-id="${i}" ${state.cash < up.cost ? 'disabled' : ''}>${up.name}<b>${euros(up.cost)}</b></button>` : ''}</div>
      </section>`;
  }

  function question(state, h, issue) {
    return `
      <section class="lb-ask" data-key="${issue.id}">
        <p>${esc(issue.text)}</p><small>Espera hasta ${IC.Crew.when(state, issue.untilV)}</small>
        ${IC.CrewUI.answers(state, issue)}
      </section>`;
  }

  function tabs(state, now) {
    const n = L.deskCount(state);
    if (n < 2) return '';
    return `<nav class="hq-tabs lb-tabs" aria-label="Las mesas" style="--n:${n}">${Array.from({ length: n }, (_, i) => {
      const s = L.status(state, i);
      return `<button class="t-${s.tone} ${i === now ? 'on' : ''}" data-action="lab-open" data-id="${i}" ${i === now ? 'aria-current="page"' : ''}><strong>Mesa ${i + 1}</strong><small>${esc(s.text)}</small></button>`;
    }).join('')}</nav>`;
  }

  function deskPage(state, i) {
    const lab = state.lab;
    const d = lab.desks[i];
    const h = L.chemistOf(state, d);
    const issue = h && IC.Crew.issueOf(state, h);
    const asks = issue && IC.CrewData.ASKS[issue.kind].lab;
    const s = L.status(state, i);
    const n = lab.mat.base + lab.mat.fine;
    return `
      <div class="lb lb-desk ${asks ? 'asking' : ''}">
        <header class="hq-top">
          <button class="btn btn-secondary" data-action="lab-close">◀ <span>Volver al laboratorio</span><b>Atrás</b></button>
          <h2 class="lb-title">Mesa ${i + 1}</h2>
          <button class="btn btn-secondary" data-action="lab-goto" data-id="lb-stuff">${n ? boxes(n) : 'Sin material'}</button>
        </header>
        ${tabs(state, i)}
        <div class="lb-cols">
          <div class="lb-stage hq-room t-${s.tone}" data-key="stage${i}">${scene(state, i, 'stage', 200)}<em>${esc(s.text)}</em></div>
          ${asks ? question(state, h, issue) : ''}
          ${d.batch ? running(state, i, h) : h ? chooser(state, i, h) : ''}
          <div class="lb-side">${person(state, i, h)}${gear(state, i)}</div>
        </div>
      </div>`;
  }

  // =========================================================================
  // TODO JUNTO
  // =========================================================================
  function render(state, ts) {
    L.ensure(state);
    if (desk >= L.deskCount(state)) desk = -1;
    if (desk >= 0) return deskPage(state, desk);
    const stock = S.labLots(state, true);
    const old = state.lab.activeBatch;
    return `
      <div class="home two hq lb">
        <div class="hq-main">
          <header class="hq-top">
            <button class="btn btn-secondary" data-action="leave-lab">◀ <span>Volver al barrio</span><b>Barrio</b></button>
            <h2 class="hq-sign lb-sign">Clínica Dr. Nadie</h2>
            <button class="btn btn-secondary" data-action="lab-goto" data-id="lb-stuff">Material</button>
          </header>
          ${IC.BrewUI.card(state)}
          <div class="hq-house lb-house">
            <div class="hq-floor">${[0, 1].map((i) => room(state, i)).join('')}</div>
            <div class="hq-floor">${[2, 3].map((i) => room(state, i)).join('')}</div>
            <div class="hq-floor hq-ground">${ground(state)}</div>
          </div>
          ${old ? `<p class="hq-note">Queda por salir un lote de los de antes. Va directo a tu almacén.</p>` : ''}
          <section class="card lb-card lb-stock" id="lb-stock">
            <h3>Lo que tienes hecho</h3>
            ${
              stock.length
                ? `<ul>${stock.map((l) => `<li data-key="${l.key}" class="${l.held ? 'held' : ''}">${A.icon(l.itemId, 44, state.lab.stamp)}<div><strong>${esc(L.nameOf(l.itemId))}</strong><small style="--c:${quality(l.qualityId).color}">${esc(quality(l.qualityId).name.replace('+', ''))}${l.held ? ', en reserva' : ''}</small></div><p><b>${L.amount(l.itemId, l.grams)}</b><small>${euros(l.grams * L.priceOf(state, l))}</small></p></li>`).join('')}</ul>`
                : '<p class="hq-note">Todavía nada. Lo que salga de las mesas va a tu almacén.</p>'
            }
          </section>
        </div>
        <aside>${tonight(state)}${material(state)}${stampCard(state)}${levelCard(state, ts)}</aside>
      </div>`;
  }

  // Lo que se ve desde la calle: la mesa que más prisa corre
  function pin(state) {
    if (!L.isOpen(state) || !state.lab) return null;
    const rank = { hot: 6, bad: 5, warn: 4, good: 3, calm: 2, free: 1 };
    const list = Array.from({ length: L.deskCount(state) }, (_, i) => Object.assign({ i }, L.status(state, i))).sort((a, b) => rank[b.tone] - rank[a.tone]);
    return list[0] || null;
  }

  // =========================================================================
  // LOS BOTONES. run(res, sonido): espera a la respuesta y la enseña
  // =========================================================================
  function reveal(id) {
    setTimeout(() => {
      const el = document.getElementById(id);
      if (!el) return;
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      el.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
      el.classList.remove('lit');
      void el.offsetWidth;
      el.classList.add('lit');
    }, 60);
  }

  // Devuelve true si hay que volver a pintar
  function click(state, action, btn, run) {
    const { id, choice } = btn.dataset;
    const i = Number(id);
    const A2 = IC.Actions;
    const set = (k, v) => {
      picks[i] = Object.assign(pickOf(state, i), { [k]: v });
      return true;
    };
    if (action !== 'lab-sure') sure = false;
    switch (action) {
      case 'lab-open':
        desk = i;
        window.scrollTo({ top: 0 });
        return true;
      case 'lab-close':
        desk = -1;
        window.scrollTo({ top: 0 });
        return true;
      case 'lab-goto':
        desk = -1;
        reveal(id);
        return true;
      case 'lab-sure':
        sure = !sure;
        return true;
      case 'lab-pick': return set('item', choice);
      case 'lab-size': return set('size', choice);
      case 'lab-mat': return set('mat', choice);
      case 'lab-start': {
        const p = pickOf(state, i);
        run(A2.labStart(state, i, p.item, p.size, p.mat), 'upgrade');
        window.scrollTo({ top: 0 });
        return false;
      }
      case 'lab-stop': run(A2.labStop(state, i), 'click'); return false;
      case 'lab-order': run(A2.labOrder(state, id, Number(btn.dataset.n)), 'cash'); return false;
      case 'lab-gear': run(A2.labUpgrade(state, 'gear', i), 'upgrade'); return false;
      case 'lab-hood': run(A2.labUpgrade(state, 'hood', 0), 'upgrade'); return false;
      case 'lab-stamp-edit':
        stamping = { shape: state.lab.stamp.shape, color: state.lab.stamp.color };
        return true;
      case 'lab-shape':
      case 'lab-color':
        stamping = Object.assign({}, stamping || state.lab.stamp, { [action === 'lab-shape' ? 'shape' : 'color']: id });
        return true;
      case 'lab-stamp': {
        const s = stamping || state.lab.stamp;
        run(A2.labStamp(state, s.shape, s.color), 'stamp', () => (stamping = null));
        return false;
      }
      default: return false;
    }
  }
  function change(state, action, el, run) {
    const i = Number(el.dataset.id);
    if (action === 'lab-auto') run(IC.Actions.labAuto(state, el.checked), 'click');
    else if (action === 'lab-repeat') run(IC.Actions.labRepeat(state, i, el.checked), 'click');
    else if (action === 'lab-seat') run(IC.Actions.labSeat(state, i, el.value || null), 'click');
  }

  IC.LabUI = {
    render, pin, skills, click, change, scene, qualityBar, seg,
    key: () => (desk >= 0 ? `mesa${desk}` : 'lab'),
    open: (i) => (desk = i),
    reset: () => {
      desk = -1;
      sure = false;
      stamping = null;
    },
  };
})(window);
