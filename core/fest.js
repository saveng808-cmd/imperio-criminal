// Imperio Criminal — core/fest.js
// Los días señalados: el derbi, la verbena, un diluvio, la huelga... Qué cambia cada uno está en data/fest.js.
//
// No se guarda nada: qué día toca y cuál es sale de la seed de la partida, así que es lo mismo para todos los jugadores.
// Cada tramo de cuatro días trae uno, nunca dos seguidos, y no se repite ninguno hasta que han salido todos.
// El día empieza a las 4:00, como en core/barrio.js: la madrugada es de la noche anterior.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const { FESTS } = IC.FestData;

  const DAY = 1440;
  const FIRST = 2; // Los dos primeros días son tranquilos
  const EVERY = 4;
  const AHEAD = 1; // Días de antes que se sabe
  const IDS = Object.keys(FESTS);

  const vNow = (state) => Math.floor(state.worldMinutes || 570);
  const dayOf = (v) => Math.floor((v - 240) / DAY);
  const hash01 = (str) => (IC.State.hashString(str) % 10007) / 10007;
  const seedOf = (state) => (state.world && state.world.seed) || '';

  // En qué orden salen. Al acabar la lista se baraja otra vez, sin repetir el último
  const orders = {};
  function orderOf(seed, round) {
    const key = `${seed}:${round}`;
    if (!orders[key]) {
      const list = IDS.map((id) => ({ id, n: hash01(`${seed}:señalados:${round}:${id}`) })).sort((a, b) => a.n - b.n).map((x) => x.id);
      if (round > 0 && orderOf(seed, round - 1)[IDS.length - 1] === list[0]) list.push(list.shift());
      orders[key] = list;
    }
    return orders[key];
  }

  // Lo de un día, o null. El de la partida que hay puesta se recuerda: se pregunta muchas veces por segundo
  const days = {};
  let forSeed = null;
  function of(state, day) {
    // Sin El Patio en la partida es que quien la ha abierto tiene el juego sin actualizar: allí no hay días señalados
    if (!state.patio || (state.tutorialStep || 0) < 3 || day < FIRST) return null;
    const seed = seedOf(state);
    if (seed !== forSeed) {
      forSeed = seed;
      Object.keys(days).forEach((k) => delete days[k]);
    }
    if (days[day] !== undefined) return days[day];
    const n = Math.floor((day - FIRST) / EVERY);
    if ((day - FIRST) % EVERY !== Math.floor(hash01(`${seed}:cuando:${n}`) * (EVERY - 1))) return (days[day] = null);
    const id = orderOf(seed, Math.floor(n / IDS.length))[n % IDS.length];
    const F = FESTS[id];
    return (days[day] = { id, day, name: F.name, fromV: day * DAY + F.from * 60, toV: day * DAY + F.to * 60 });
  }

  // El que hay en marcha ahora mismo
  const on = (state, v) => {
    const f = of(state, dayOf(v));
    return f && v >= f.fromV && v < f.toV ? f : null;
  };
  // El de hoy o el de mañana, mientras no haya acabado
  function next(state) {
    const v = vNow(state);
    for (let d = dayOf(v); d <= dayOf(v) + AHEAD; d++) {
      const f = of(state, d);
      if (f && f.toV > v) return Object.assign({ on: v >= f.fromV, today: d === dayOf(v) }, f);
    }
    return null;
  }

  // El ambiente que trae a una parte del día (core/barrio.js). El suyo va entero, con su horario, en la primera de sus partes:
  // en las demás no hay otro ({ empty }). Tampoco cuando ese día no apetece estar en la calle. null = lo que tocaría cualquier día
  function crowd(state, day, slotId) {
    const f = of(state, day);
    if (!f) return null;
    const { crowd: c, quiet } = FESTS[f.id];
    const i = c ? c.slots.indexOf(slotId) : -1;
    if (i > 0 || (quiet && quiet.includes(slotId))) return { empty: true };
    return i === 0 ? { zone: c.zone, text: c.text, fest: f.id, fromV: f.fromV, toV: f.toV } : null;
  }

  // Lo que cambia ahora mismo: un número por el que multiplicar (viaje: minutos que sumar)
  const slotNow = (v) => {
    const h = (((v - 240) % DAY) + DAY) % DAY / 60 + 4;
    return h >= 12 && h < 17 ? 'mediodia' : h >= 20 ? 'noche' : '';
  };
  function mod(state, what, zone, v) {
    const f = on(state, v === undefined ? vNow(state) : v);
    const none = what === 'viaje' ? 0 : 1;
    if (!f) return none;
    const m = FESTS[f.id].mods[what];
    if (m === undefined) return none;
    if (typeof m === 'number') return m;
    if (m[zone] !== undefined) return m[zone];
    const s = slotNow(v === undefined ? vNow(state) : v);
    return s && m[s] !== undefined ? m[s] : none;
  }

  // Cuánto dura en palabras, para enseñarlo
  function when(state, f) {
    const v = vNow(state);
    const hm = (x) => IC.State.formatVirtualHM(x);
    if (v >= f.fromV) return `Hasta las ${hm(f.toV)}`;
    return `${dayOf(f.fromV) === dayOf(v) ? 'Hoy' : 'Mañana'}, de ${hm(f.fromV)} a ${hm(f.toV)}`;
  }

  IC.Fest = { of, on, next, crowd, mod, when, dayOf, def: (id) => FESTS[id], IDS, _test: { orderOf, reset: () => (forSeed = null) } };
})(window);
