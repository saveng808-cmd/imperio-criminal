// Imperio Criminal — core/climb.js
// El camino de la Era II: cinco metas con premio que enseñan todo lo que se puede montar en el barrio, y el salto a la
// Era III, que se da con un botón. Los textos están en data/climb.js y la pantalla en ui/climb.js.
//
//   state.climb = { got: { meta: minuto en que la cumples }, paid: { meta: minuto en que recoges el premio },
//                   crops: cosechas embolsadas por jardineros, sold: gramos vendidos por tu gente, lots: lotes del
//                   laboratorio, fromV: cuándo empezó la era,
//                   end: cómo acabó { v, days, sold, deals, people, money, bond, seen } }
// Quien fundó su cártel con las reglas antiguas (core/road.js) no necesita las metas para dar el salto: son un extra.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const D = IC.ClimbData;

  const vNow = (state) => Math.floor(state.worldMinutes || 570);
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const fail = (message) => ({ ok: false, message });
  const ok = (message, more) => Object.assign({ ok: true, message: message || '' }, more);
  const defOf = (id) => D.GOALS.find((g) => g.id === id);

  function ensure(state) {
    let c = state.climb;
    if (!c || typeof c !== 'object') {
      const end = state.road && state.road.end;
      c = state.climb = { got: {}, paid: {}, crops: 0, sold: 0, lots: 0, fromV: end && end.v ? end.v : vNow(state), end: null };
    }
    if (!c.got || typeof c.got !== 'object') c.got = {};
    if (!c.paid || typeof c.paid !== 'object') c.paid = {};
    ['crops', 'sold', 'lots'].forEach((k) => {
      if (!Number.isFinite(c[k])) c[k] = 0;
    });
    return c;
  }
  const active = (state) => state.era === 1;
  // Las metas solo son obligatorias para quien empezó con las reglas de ahora
  const strict = (state) => !!(state.road && state.road.end && state.road.end.rules === 2);

  // Lo que va haciendo tu gente: 'crops', 'sold' o 'lots'
  function count(state, what, n) {
    if (!active(state) || !(n > 0)) return;
    ensure(state)[what] += n;
    check(state);
  }

  function countOf(state, id) {
    const c = ensure(state);
    if (id === 'jardin') return c.crops;
    if (id === 'calle') return Math.floor(c.sold);
    if (id === 'coche') return state.deals && Array.isArray(state.deals.cars) ? state.deals.cars.filter((x) => !IC.Deals.CARS[x.kind].own).length : 0;
    if (id === 'labo') return c.lots;
    if (id === 'kilo') return state.deals && state.deals.done ? Math.floor(state.deals.done.worth || 0) : 0;
    return 0;
  }

  // El premio del laboratorio te lo da quien mejor lo hace
  const chemist = (state) => state.henchmen.filter((h) => h.role === 'quimico' && h.work).sort((a, b) => b.work.lvl - a.work.lvl)[0] || null;

  function leapInfo(state) {
    const n = IC.Road.nextEra(state) || { local: 2, respect: 0 };
    const c = ensure(state);
    const left = strict(state) ? D.GOALS.filter((g) => g.id !== 'salto' && !c.got[g.id]).length : 0;
    const local = state.buildings.garito || 0;
    const respect = Math.floor(state.respect);
    const foe = IC.Foe.needed(state); // El Franquicias sigue en tu barrio
    return { local, needLocal: n.local, respect, needRespect: n.respect, left, foe, strict: strict(state), total: D.GOALS.length - 1, ready: local >= n.local && respect >= n.respect && !left && !foe };
  }

  function goals(state) {
    const c = ensure(state);
    return D.GOALS.map((g) => {
      const last = g.id === 'salto';
      const done = !!c.got[g.id];
      const h = g.id === 'labo' ? chemist(state) : null;
      const now = last ? 0 : done ? g.need : Math.min(g.need, countOf(state, g.id));
      return Object.assign({}, g, {
        who: h ? h.face : g.who || (last ? '' : 'el_pirri'),
        name: h ? IC.State.firstName(h.name) : g.name,
        now,
        share: clamp(now / g.need, 0, 1),
        done,
        ready: done && !c.paid[g.id] && !last,
        paid: !!c.paid[g.id],
        last,
      });
    });
  }
  const current = (state) => goals(state).find((g) => !g.done) || goals(state)[D.GOALS.length - 1];
  const waiting = (state) => goals(state).filter((g) => g.ready);

  const rank = (b) => (b.status === 'growing' ? IC.Actions.getGrowPct(b) : { ready_harvest: 101, drying: 102, ready_bag: 103 }[b.status] || 0);
  // Lo primero que te falta para la meta que toca: { kind, role, id, name }. Nada si solo queda esperar
  function todo(state) {
    const S = IC.Staff;
    const hire = (role) => ({ kind: 'fichar', role });
    const team = (role) => state.henchmen.filter((h) => h.role === role);
    switch (current(state).id) {
      case 'jardin': {
        const list = team('jardinero');
        if (!list.length) return hire('jardinero');
        const mine = list.flatMap((h) => S.roomsOf(state, h));
        if (mine.length) {
          // La que va más adelantada de las que cuidan
          const b = mine.map((id) => ({ id, b: state.grow[id] })).filter((x) => x.b).sort((x, y) => rank(y.b) - rank(x.b))[0];
          return b ? { kind: 'crece', id: b.id, status: b.b.status, pct: Math.floor(IC.Actions.getGrowPct(b.b)) } : null;
        }
        const ready = IC.Rooms.all().filter((id) => !IC.Actions.getMissingGrowGear(state, id).length);
        return { kind: 'cuidar', id: ready.find((id) => state.grow[id]) || ready[0] || IC.Rooms.all()[0], name: IC.State.firstName(list[0].name) };
      }
      case 'calle':
        return team('chaval').length ? null : hire('chaval');
      case 'coche':
        return { kind: 'coche' };
      case 'labo':
        if (!IC.Lab.isOpen(state)) return { kind: 'laboratorio' };
        return team('quimico').length ? { kind: 'mesa' } : hire('quimico');
      case 'kilo':
        return { kind: 'negocios' };
      default:
        return null;
    }
  }

  // Apunta las que se acaban de cumplir
  function check(state) {
    if (!active(state)) return [];
    const c = ensure(state);
    const news = D.GOALS.filter((g) => g.id !== 'salto' && !c.got[g.id] && countOf(state, g.id) >= g.need);
    news.forEach((g) => {
      c.got[g.id] = vNow(state);
      IC.State.addLog(state, `Meta cumplida: ${g.title}. Tienes un premio por recoger.`, 'success');
    });
    return news;
  }

  const PRIZES = {
    jardin(state) {
      const dear = Object.keys(IC.Catalog.WEED_STRAINS).sort((a, b) => IC.Catalog.getSeedPrice(b) - IC.Catalog.getSeedPrice(a)).slice(0, 6);
      const id = pick(dear);
      state.grow.supplies.fert_green = (state.grow.supplies.fert_green || 0) + 3;
      state.grow.seeds[id] = (state.grow.seeds[id] || 0) + 2;
      return { text: `+3 abonos completos y 2 semillas de ${IC.Catalog.WEED_STRAINS[id].name}` };
    },
    calle(state) {
      IC.Books.move(state, 'otros', 300);
      return { text: '+300 €', gained: 300 };
    },
    coche(state) {
      state.deals.cars.forEach((c) => {
        c.seen = 0;
      });
      return { text: 'Matrículas nuevas: a tus coches ya no los conoce nadie' };
    },
    labo(state) {
      const lab = IC.Lab.ensure(state);
      if (!lab || !lab.mat) return null;
      Object.keys(lab.mat).forEach((k) => {
        lab.mat[k] += Math.round(8 / Object.keys(lab.mat).length);
      });
      return { text: '+8 cajas de material para el laboratorio' };
    },
    kilo(state) {
      Object.values(state.deals.people).forEach((p) => {
        if (p.met) p.trust = clamp(p.trust + 10, 0, 100);
      });
      return { text: 'Los socios de El Pirri se fían más de ti' };
    },
  };

  function claim(state, id) {
    const g = defOf(id);
    const c = ensure(state);
    if (!g || !PRIZES[id]) return fail('Esa meta no existe.');
    if (!c.got[id]) return fail('Todavía no la has cumplido.');
    if (c.paid[id]) return fail('Ese premio ya lo has recogido.');
    const p = PRIZES[id](state);
    if (!p) return fail('Ahora mismo no se puede recoger.');
    c.paid[id] = vNow(state);
    IC.State.addLog(state, `Premio de «${g.title}»: ${p.text}.`, 'success');
    IC.State.saveState(state);
    return ok(p.text, { gained: p.gained || 0 });
  }

  // Lo que falta para el salto, dicho en una frase
  function lacks(state) {
    const i = leapInfo(state);
    if (i.left) return i.left === 1 ? 'Te falta una meta.' : `Te faltan ${i.left} metas.`;
    if (i.local < i.needLocal) return `Amplía tu local a nivel ${i.needLocal}.`;
    if (i.respect < i.needRespect) return `Te faltan ${i.needRespect - i.respect} de respeto.`;
    if (i.foe) return 'Antes tienes que ganarle a El Franquicias.';
    return '';
  }

  // Cierra la Era II y deja apuntado cómo acabó. El cambio de era lo hace core/actions.js
  function close(state) {
    const c = ensure(state);
    const v = vNow(state);
    Object.keys(PRIZES).forEach((id) => c.got[id] && !c.paid[id] && claim(state, id)); // Que no se quede ningún premio atrás
    const rel = state.pirri ? state.pirri.rel : 60;
    c.end = {
      v,
      days: Math.max(1, Math.round((v - c.fromV) / 1440)),
      sold: Math.round(c.sold),
      deals: state.deals && state.deals.done ? state.deals.done.n : 0,
      people: state.henchmen.length,
      money: Math.floor(state.cash),
      bond: rel >= 70 ? 'bien' : rel >= 35 ? 'normal' : 'mal',
      seen: false,
    };
  }
  function seen(state) {
    const c = ensure(state);
    if (c.end) c.end.seen = true;
    return ok('');
  }

  // Lo que tiene que enterarse la pantalla para volver a pintarse
  function signature(state) {
    if (!(state.era > 0) || !state.climb) return '';
    const c = state.climb;
    if (!active(state)) return c.end && !c.end.seen ? 'fin' : '';
    return [Object.keys(c.got).length, Object.keys(c.paid).length, c.crops, Math.floor(c.sold / 5), c.lots, countOf(state, 'coche'), countOf(state, 'kilo'), Math.floor(state.respect)].join('|');
  }

  IC.Climb = { ensure, active, count, goals, current, todo, waiting, check, claim, leapInfo, lacks, close, seen, signature };
})(window);
