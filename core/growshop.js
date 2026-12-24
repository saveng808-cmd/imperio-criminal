// Imperio Criminal — core/growshop.js
// Lo que hay en las estanterías del Grow Shop: se gasta, otros clientes también compran y Nico repone cada 2 o 3 días.
(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const DAY = 1440;
  const OPENS = 9 * 60; // El reparto llega a las 9:00
  const KINDS = [7, 9]; // Cuántas variedades hay tras un reparto
  const MIN_NEW = 3; // De ellas, las que como poco no estaban antes
  const LEAVES = 0.5; // Probabilidad de que lo que sobró se lo haya llevado otro
  // Cuánto trae de cada abono y cada cuánto se queda sin él. max: lo que cabe en la estantería
  const FERTS = {
    fert_red: { n: [2, 3], miss: 0.2, max: 4 },
    fert_blue: { n: [1, 2], miss: 0.35, max: 3 },
    fert_green: { n: [1, 2], miss: 0.5, max: 2 },
  };
  const REMEDY = [2, 3]; // De los remedios siempre trae: sin ellos se te muere la planta

  const vNow = (state) => Math.floor(state.worldMinutes || 570);
  const dayOf = (v) => Math.floor((v - OPENS) / DAY);
  const int = ([a, b]) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const seedIds = () => Object.keys(IC.Catalog.WEED_STRAINS);
  const supplyIds = () => Object.keys(IC.Catalog.GROW_FERTILIZERS).concat(Object.keys(IC.Catalog.GROW_REMEDIES));

  // Las caras se ven menos y vienen menos
  function rarity(id) {
    const p = IC.Catalog.getSeedPrice(id);
    return p <= 20 ? { weight: 4, n: [3, 6] } : p <= 27 ? { weight: 3, n: [2, 5] } : { weight: 1.5, n: [1, 3] };
  }

  function draw(pool) {
    let r = Math.random() * pool.reduce((s, id) => s + rarity(id).weight, 0);
    return pool.find((id) => (r -= rarity(id).weight) <= 0) || pool[pool.length - 1];
  }

  const lineageOf = (id) => IC.Catalog.WEED_STRAINS[id].lineage;

  // indoorOnly: quien solo tiene un armario no saca nada de las que piden sol, así que trae como mucho una
  function deliver(shop, v, indoorOnly) {
    const before = Object.keys(shop.seeds).filter((id) => shop.seeds[id] > 0);
    const goal = int(KINDS);
    let sun = 0;
    const kept = before.filter((id) => Math.random() >= LEAVES && (!indoorOnly || lineageOf(id) !== 'sativa' || ++sun < 2));
    while (kept.length > goal - MIN_NEW) kept.splice(Math.floor(Math.random() * kept.length), 1);
    const seeds = {};
    kept.forEach((id) => (seeds[id] = shop.seeds[id]));
    const fresh = [];
    const add = (pool) => {
      const sunny = indoorOnly && Object.keys(seeds).some((id) => lineageOf(id) === 'sativa');
      const free = pool.filter((id) => !seeds[id] && !before.includes(id) && !(sunny && lineageOf(id) === 'sativa'));
      if (!free.length) return;
      const id = draw(free);
      seeds[id] = int(rarity(id).n);
      fresh.push(id);
    };
    // Que siempre haya algo de cada linaje, y así algo para el armario y algo para el patio
    ['indica', 'sativa', 'hibrida'].forEach((lin) => {
      if (!Object.keys(seeds).some((id) => lineageOf(id) === lin)) add(seedIds().filter((id) => lineageOf(id) === lin));
    });
    while (Object.keys(seeds).length < goal || fresh.length < MIN_NEW) {
      const had = fresh.length;
      add(seedIds());
      if (fresh.length === had) break;
    }

    const supplies = {};
    Object.keys(FERTS).forEach((id) => {
      const f = FERTS[id];
      const left = shop.supplies[id] || 0;
      supplies[id] = Math.random() < f.miss ? left : Math.min(f.max, left + int(f.n));
    });
    Object.keys(IC.Catalog.GROW_REMEDIES).forEach((id) => (supplies[id] = Math.max(shop.supplies[id] || 0, int(REMEDY))));

    shop.seeds = seeds;
    shop.supplies = supplies;
    shop.fresh = fresh;
    shop.day = dayOf(v);
    shop.cameV = shop.day * DAY + OPENS;
    shop.nextV = shop.cameV + pick([2, 3]) * DAY;
    return fresh;
  }

  // Lo que se llevan los demás entre reparto y reparto. Nadie más se lleva el último remedio
  function othersBuy(shop) {
    for (let i = int([1, 3]); i > 0; i--) {
      const have = Object.keys(shop.seeds).filter((id) => shop.seeds[id] > 0);
      if (have.length) shop.seeds[pick(have)] -= 1;
    }
    Object.keys(shop.supplies).forEach((id) => {
      if (shop.supplies[id] > (FERTS[id] ? 0 : 1) && Math.random() < 0.5) shop.supplies[id] -= 1;
    });
  }

  function ensure(state) {
    const g = state.grow;
    if (!g) return null;
    const s = g.shop;
    if (!s || typeof s !== 'object' || !s.seeds || !s.supplies || !Number.isFinite(s.nextV)) {
      g.shop = { seeds: {}, supplies: {}, fresh: [], day: 0, cameV: 0, nextV: 0 };
      deliver(g.shop, vNow(state), !state.era);
    }
    return g.shop;
  }

  // Una vez por segundo de juego
  function tick(state, summary) {
    const shop = ensure(state);
    if (!shop) return;
    const v = vNow(state);
    if (v >= shop.nextV) {
      const fresh = deliver(shop, v, !state.era);
      summary.growShop = fresh;
      IC.State.addLog(state, `Nico ha recibido género en el Grow Shop: ${namesOf(fresh)}.`, 'info');
      return;
    }
    // De un día para otro como mucho una tanda, aunque hayas estado fuera
    if (dayOf(v) > shop.day) {
      shop.day = dayOf(v);
      othersBuy(shop);
    }
  }

  function namesOf(ids) {
    const names = ids.map((id) => IC.Catalog.WEED_STRAINS[id].name);
    if (names.length > 3) return `${names.slice(0, 2).join(', ')} y ${names.length - 2} variedades más`;
    return names.length > 1 ? `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}` : names[0] || 'abonos';
  }

  const own = (map, id) => (Object.prototype.hasOwnProperty.call(map, id) && map[id] > 0 ? map[id] : 0);
  const seedsLeft = (state, id) => own(ensure(state).seeds, id);
  const suppliesLeft = (state, id) => own(ensure(state).supplies, id);

  function take(state, kind, id, n) {
    ensure(state)[kind][id] -= n;
  }

  // Cuándo vuelve a haber género, dicho como lo diría Nico
  function nextText(state) {
    const shop = ensure(state);
    const days = Math.floor(shop.nextV / DAY) - Math.floor(vNow(state) / DAY);
    return days <= 0 ? 'hoy a las 9:00' : days === 1 ? 'mañana a las 9:00' : `en ${days} días`;
  }

  IC.Shop = { ensure, tick, seedsLeft, suppliesLeft, take, nextText, namesOf, isFresh: (state, id) => ensure(state).fresh.includes(id), cameToday: (state) => vNow(state) - ensure(state).cameV < DAY, supplyIds };
})(window);
