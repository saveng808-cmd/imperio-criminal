// Imperio Criminal — core/rooms.js
// Dónde se planta y con qué. En la Era I, una sola planta en el armario de Tu Piso. Desde la Era II, el local del cártel:
// tres armarios dentro y tres bancales en el patio, y cada uno con su propio equipo.
//
// state.grow.rooms = {
//   indoor, indoor2, indoor3:    { lights, pots, fan, dryer },   niveles, de 0 (no hay) al último de cada lista
//   outdoor, outdoor2, outdoor3: { soil, cover, dryer },
// }
// La regadera es la misma para todos (state.grow.upgrades.wateringCan).
// Si alguien tenía plantas en sitios que ya no existen, siguen creciendo hasta que las recoja.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const KINDS = { indoor: ['lights', 'pots', 'fan'], outdoor: ['soil', 'cover'] };
  const NAMES = { indoor: 'Armario', outdoor: 'Bancal' };

  const plotsOf = (env) => IC.Catalog.GROW_PLOTS[env];
  const all = () => plotsOf('indoor').concat(plotsOf('outdoor'));
  const envOf = (plotId) => (String(plotId).startsWith('outdoor') ? 'outdoor' : 'indoor');
  const isPlot = (plotId) => all().includes(plotId);
  const hasLocal = (state) => state.era > 0;

  // ¿Se puede plantar ahí? En el piso solo cabe una planta, y dentro
  const isOpen = (state, plotId) => isPlot(plotId) && (hasLocal(state) || plotId === 'indoor');
  // Los que se ven: los que puedes usar y los que todavía tienen algo creciendo
  const seen = (state) => all().filter((id) => isOpen(state, id) || !!(state.grow && state.grow[id]));

  const tiersOf = (env, kind) => (kind === 'dryer' ? IC.Catalog.GROW_DRYING_UPGRADES[env] : IC.Catalog.GROW_EQUIPMENT[kind].tiers);
  const kindsOf = (plotId) => KINDS[envOf(plotId)].concat('dryer');

  // Antes el equipo era común: quien ya lo había comprado lo tiene en cada sitio donde podía plantar
  function fromShared(state) {
    const up = state.grow.upgrades || {};
    const lvl = (k) => Math.max(0, Math.floor(Number(up[k]) || 0));
    const rooms = {};
    all().forEach((id) => {
      const env = envOf(id);
      const i = plotsOf(env).indexOf(id);
      const main = lvl(env === 'indoor' ? 'lights' : 'soil');
      const mine = i === 0 || !!state.grow[id] || (hasLocal(state) && i < main);
      if (!mine) rooms[id] = {};
      else if (env === 'indoor') rooms[id] = { lights: main, pots: lvl('pots'), fan: hasLocal(state) && main ? 1 : 0, dryer: lvl('indoorDryer') };
      else rooms[id] = { soil: main, cover: Math.max(0, main - 1), dryer: lvl('outdoorRopes') };
    });
    return rooms;
  }

  function ensure(state) {
    if (!state.grow.rooms || typeof state.grow.rooms !== 'object') repair(state);
    return state.grow.rooms;
  }

  // Al cargar: que no falte ninguna pieza y que cada planta sepa dónde está
  function repair(state) {
    const g = state.grow;
    if (!g.rooms || typeof g.rooms !== 'object') g.rooms = fromShared(state);
    all().forEach((id) => {
      const r = g.rooms[id] && typeof g.rooms[id] === 'object' ? g.rooms[id] : (g.rooms[id] = {});
      kindsOf(id).forEach((k) => (r[k] = Math.min(tiersOf(envOf(id), k).length - 1, Math.max(0, Math.floor(Number(r[k]) || 0)))));
      if (g[id]) g[id].plotId = id;
    });
    return g.rooms;
  }

  // De qué sitio es una pieza. Sin decirlo, del primero donde tiene sentido
  function plotOf(kind, plotId) {
    const env = kind === 'dryer' ? envOf(plotId) : KINDS.outdoor.includes(kind) ? 'outdoor' : 'indoor';
    return isPlot(plotId) && envOf(plotId) === env ? plotId : plotsOf(env)[0];
  }

  function level(state, kind, plotId) {
    if (kind === 'wateringCan') return Math.min(IC.Catalog.GROW_EQUIPMENT.wateringCan.tiers.length - 1, Math.max(0, state.grow.upgrades.wateringCan || 0));
    return ensure(state)[plotOf(kind, plotId)][kind] || 0;
  }

  function setLevel(state, kind, plotId, lvl) {
    if (kind === 'wateringCan') state.grow.upgrades.wateringCan = lvl;
    else ensure(state)[plotOf(kind, plotId)][kind] = lvl;
  }

  // Lo que hace falta para poder plantar. En el piso basta con abrir la ventana
  const needs = (state, plotId) => (envOf(plotId) === 'outdoor' ? ['soil', 'wateringCan'] : hasLocal(state) ? ['lights', 'pots', 'fan', 'wateringCan'] : ['lights', 'pots', 'wateringCan']);

  // Al abrir el local, todo lo del piso se muda al primer armario, que ya viene con ventilador. Los demás sitios
  // empiezan vacíos: cada uno se equipa aparte. Si en alguno aún crece algo de antes, se queda como está
  function onFound(state) {
    const rooms = ensure(state);
    ['indoor', 'outdoor'].forEach((env) => {
      const [home, ...rest] = plotsOf(env);
      rest.filter((id) => !state.grow[id]).forEach((id) => {
        kindsOf(id).forEach((k) => {
          rooms[home][k] = Math.max(rooms[home][k], rooms[id][k]);
          rooms[id][k] = 0;
        });
      });
    });
    all().forEach((id) => {
      if (rooms[id].lights) rooms[id].fan = Math.max(1, rooms[id].fan);
    });
  }

  // --- CÓMO SE LLAMA CADA COSA ---
  function label(state, plotId) {
    const env = envOf(plotId);
    const n = plotsOf(env).indexOf(plotId) + 1;
    return hasLocal(state) || n > 1 ? `${NAMES[env]} ${n}` : NAMES[env];
  }
  const place = (state, plotId) => `el ${label(state, plotId).toLowerCase()}`;
  // El local se llama como el cártel, y el barrio, igual
  const hqName = (state) => state.cartelName;
  const buildingName = (state, id) => (id === 'garito' ? hqName(state) : IC.Catalog.BUILDINGS[id].name.split(' / ')[0]);

  IC.Rooms = { KINDS, all, envOf, isPlot, isOpen, seen, kindsOf, tiersOf, repair, plotOf, level, setLevel, needs, onFound, label, place, hqName, buildingName };
})(window);
