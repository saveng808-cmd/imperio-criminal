// Imperio Criminal — core/books.js
// Las cuentas de la banda desde la Era II: de dónde viene cada euro y en qué se va, día a día.
//
// state.books = { seen: el dinero que ya está apuntado, days: [{ d, in: { barrio: 120 }, out: { sueldos: 60 } }] }
// Lo que mueve dinero pasa por as() o move() diciendo su apartado. Lo que se escape acaba en «otros»: siempre cuadran.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const KEEP = 14; // Días que se guardan
  const SKIP = 'nada'; // Dinero que solo cambia de sitio

  const IN = {
    contactos: 'Clientes',
    barrio: 'Ventas en el barrio',
    lab: 'Lo del laboratorio, de noche',
    repartos: 'Cargas a otros barrios',
    mayor: 'Vendido a proveedores',
    tapadera: 'La tapadera',
    encargos: 'Encargos',
    apanos: 'Apaños',
    negocios: 'Negocios grandes',
    guerra: 'Cobros en los barrios',
    gente: 'Lo que devuelve tu gente',
    cobros: 'Deudas cobradas',
    otros: 'Otros ingresos',
  };
  const OUT = {
    sueldos: 'Sueldos',
    cultivo: 'Semillas y productos',
    genero: 'Hierba comprada',
    lab: 'Laboratorio',
    repartos: 'Preparar los viajes',
    policia: 'Policía',
    obras: 'Obras y equipo',
    gente: 'Fichajes y favores',
    guerra: 'Guerra por los barrios',
    encargos: 'Encargos',
    apanos: 'Apaños',
    negocios: 'Negocios grandes',
    perdido: 'No cuadra',
    otros: 'Otros gastos',
  };

  const dayOf = (state) => Math.floor((state.worldMinutes || 0) / 1440);

  function ensure(state) {
    if (!(state.era > 0)) return null;
    if (!state.books || typeof state.books !== 'object') state.books = { seen: state.cash, days: [] };
    if (!Array.isArray(state.books.days)) state.books.days = [];
    if (typeof state.books.seen !== 'number') state.books.seen = state.cash;
    return state.books;
  }

  function today(state) {
    const b = ensure(state);
    const d = dayOf(state);
    let day = b.days[b.days.length - 1];
    if (!day || day.d < d) {
      day = { d, in: {}, out: {} };
      b.days.push(day);
      if (b.days.length > KEEP) b.days.splice(0, b.days.length - KEEP);
    }
    return day;
  }

  let now = ''; // El apartado de lo que se está haciendo

  // Apunta lo que haya cambiado la caja desde la última vez
  function sweep(state, cat) {
    const b = ensure(state);
    if (!b) return;
    const diff = state.cash - b.seen;
    b.seen = state.cash;
    const name = cat || now || 'otros';
    if (Math.abs(diff) < 0.01 || name === SKIP) return;
    const side = diff > 0 ? 'in' : 'out';
    const known = (diff > 0 ? IN : OUT)[name] ? name : 'otros';
    const day = today(state);
    day[side][known] = Math.round(((day[side][known] || 0) + Math.abs(diff)) * 100) / 100;
  }

  // Todo el dinero que se mueva mientras corre run() va a ese apartado
  function as(state, cat, run) {
    if (!(state.era > 0)) return run();
    sweep(state);
    const was = now;
    now = cat;
    try {
      return run();
    } finally {
      sweep(state, cat);
      now = was;
    }
  }
  const move = (state, cat, n) => as(state, cat, () => void (state.cash += n));

  // El total de los últimos días, de más a menos
  function sum(state, days) {
    const b = ensure(state);
    if (!b) return { in: [], out: [], gain: 0, spend: 0, left: 0 };
    const from = dayOf(state) - (days - 1);
    const add = (side, names) => {
      const by = {};
      b.days.filter((d) => d.d >= from).forEach((d) => Object.entries(d[side]).forEach(([k, n]) => (by[k] = (by[k] || 0) + n)));
      return Object.entries(by).map(([id, n]) => ({ id, label: names[id] || names.otros, n: Math.round(n) })).filter((x) => x.n > 0).sort((x, y) => y.n - x.n);
    };
    const res = { in: add('in', IN), out: add('out', OUT) };
    res.gain = res.in.reduce((s, x) => s + x.n, 0);
    res.spend = res.out.reduce((s, x) => s + x.n, 0);
    res.left = res.gain - res.spend;
    return res;
  }

  // Lo que ha quedado cada día, del más viejo al de hoy
  function perDay(state, days) {
    const b = ensure(state);
    if (!b) return [];
    const last = dayOf(state);
    const total = (o) => Object.values(o).reduce((s, n) => s + n, 0);
    return Array.from({ length: days }, (_, i) => {
      const d = last - (days - 1) + i;
      const day = b.days.find((x) => x.d === d);
      return { d, gain: day ? Math.round(total(day.in)) : 0, spend: day ? Math.round(total(day.out)) : 0, known: !!day };
    });
  }

  // A qué apartado va el dinero de cada cosa que haces tú
  const BY_ACTION = {
    contactos: 'submitChatOffer acceptCounterOffer completePhoneMeetup collectClientDebt resolveClientDispute answerClient declinePhoneMessage',
    genero: 'buyFromDealer haggleDeal haggleEnd payDealerDebt buyEmployerSlot payBossDebt askDealerForStrain askDealerForMore',
    cultivo: 'buyGrowSeed buyGrowSupply multiplySeeds startWeedGrow treatPlantDisease applyFertilizerToPlant',
    obras: 'buyBreeder upgradeGrowEquipment fitOutRoom upgradeGrowDrying startBuildingUpgrade',
    mayor: 'deliverContrabandToCartel',
    encargos: 'startOp chooseOp leaveOp refreshBoard resolveNarrativeEvent',
    apanos: 'answerPetty',
    tapadera: 'collectTapaderaVault',
    policia: 'payPoliceBribe executePoliceOp useFantasmasHeatClear answerStop',
    guerra: 'startHit joinDefense hireDefense answerRival callRival collectDistrictTax faceRival',
    gente: 'payHenchmanBonus dismissHenchman answerCrew talkCrew faceCrew dayOffCrew',
    negocios: 'buyWholesaleTons unlockExportVehicle launchGlobalExport',
    [SKIP]: 'stashMattressCash withdrawMattressCash',
  };
  Object.entries(BY_ACTION).forEach(([cat, names]) =>
    names.split(' ').forEach((name) => {
      const run = IC.Actions[name];
      if (run) IC.Actions[name] = (state, ...args) => as(state, cat, () => run(state, ...args));
    })
  );

  IC.Books = { KEEP, IN, OUT, ensure, as, move, sweep, sum, perDay };
})(window);
