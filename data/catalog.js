// Imperio Criminal — data/catalog.js
// Progresión completa en 4 Eras:
// Era 0: La Esquina (vendiendo bolsitas para El Tuerto hasta traición o independencia)
// Era 1: Banda de Barrio (fundas tu cártel, compras instalaciones, reclutas tu primera gente)
// Era 2: Cártel Regional (guerra de facciones, 6 distritos, laboratorio propio)
// Era 3: Zar Internacional (exportación de toneladas en lanchas, avionetas, contenedores y narcosubmarinos)

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const ERAS = [
    {
      id: 0,
      key: 'esquina',
      name: 'Era I · La Esquina',
      subtitle: 'Menudeo por gramos (5€/g)',
      goalHint: 'Compra lotes (5g por 20€, 10g por 35€), trabaja para distintos cárteles y ahorra 1.800€ + 45 Respeto para fundar tu propio cártel.',
    },
    {
      id: 1,
      key: 'banda',
      name: 'Era II · Banda de Barrio',
      subtitle: 'Tu propio nombre en la calle',
      goalHint: 'Levanta tu Sede, recluta a tu primera gente y alcanza El Garito Nv.2 y 95 Respeto para entrar en la Guerra de Facciones.',
    },
    {
      id: 2,
      key: 'cartel',
      name: 'Era III · Cártel Regional',
      subtitle: 'Dominio de ciudad y producción',
      goalHint: 'Domina distritos, soborna mandos policiales y alcanza El Garito Nv.3 y 220 Respeto para abrir Rutas Internacionales.',
    },
    {
      id: 3,
      key: 'zar',
      name: 'Era IV · El Patrón',
      subtitle: 'Exportación global por aire y mar',
      goalHint: 'Produce toneladas y expórtalas en avionetas, contenedores y narcosubmarinos a los 6 mercados mundiales.',
    },
  ];

  const RANKS = [
    { minRespect: 0, title: 'Camello de Esquina' },
    { minRespect: 15, title: 'Pasador de Barrio' },
    { minRespect: 45, title: 'Jefe de Bloque' },
    { minRespect: 95, title: 'Capo Local' },
    { minRespect: 160, title: 'Señor de la Frontera' },
    { minRespect: 240, title: 'Patrón del Pacífico' },
    { minRespect: 420, title: 'El Patrón (Zar Global)' },
  ];

  const STATS_META = {
    fuerza: {
      id: 'fuerza',
      name: 'Fuerza',
      desc: 'Supervivencia en emboscadas, tiroteos y golpes territoriales.',
    },
    labia: {
      id: 'labia',
      name: 'Labia / Calle',
      desc: 'Mejores precios vendiendo en la calle, tratos limpios y sobornos.',
    },
    conduccion: {
      id: 'conduccion',
      name: 'Conducción',
      desc: 'Acelera rutas en coche, lanchas y avionetas; evade controles.',
    },
    astucia: {
      id: 'astucia',
      name: 'Astucia',
      desc: 'Aumenta botines, detecta traiciones y reduce riesgo en aduanas.',
    },
  };

  // Edificios de La Sede (en Era 1 empiezas con El Garito Nv.1 y compras los demás uno a uno!)
  const BUILDINGS = {
    garito: {
      id: 'garito',
      name: 'El Garito (Sede Central)',
      icon: '🏛',
      maxLevel: 6,
      unlockCost: 0,
      desc: 'Centro de tu cártel. Limita el nivel del resto de edificios, el cupo de sicarios (1-6) y desbloquea policía y rutas globales.',
      effectText: (lvl) => `Tope edificios Nv.${lvl} · Cupo banda: ${lvl} · Policía rango ${Math.min(4, lvl)} · Prod. +${(lvl * 0.4).toFixed(1)} t/h`,
      upgradeCost: (lvl) => 950 * lvl * lvl,
      upgradeDuration: (lvl) => 60 * lvl * lvl,
    },
    garaje: {
      id: 'garaje',
      name: 'El Garaje / Hangar',
      icon: '🔧',
      maxLevel: 6,
      unlockCost: 450,
      desc: 'Reduce un 5% por nivel el tiempo de rutas y envíos internacionales, y aumenta la capacidad de carga (+8%/nv).',
      effectText: (lvl) => (lvl === 0 ? 'Sin construir — Cómpralo para acelerar rutas' : `-${lvl * 5}% tiempo rutas/envíos · +${lvl * 8}% carga`),
      upgradeCost: (lvl) => 600 * lvl * lvl,
      upgradeDuration: (lvl) => 45 * lvl * lvl,
    },
    tapadera: {
      id: 'tapadera',
      name: 'Negocio Tapadera',
      icon: '🏪',
      maxLevel: 6,
      unlockCost: 550,
      desc: 'Blanquea dinero (150€ × nivel/hora) y enfría Calor Policial (-5% × nivel/hora). Caja fuerte tope: 1.200€ × nivel.',
      effectText: (lvl) => (lvl === 0 ? 'Sin construir — Cómpralo para generar ingresos pasivos' : `${(150 * lvl).toLocaleString('es-ES')}€/h · -${lvl * 5}% Calor/h · Caja ${(1200 * lvl).toLocaleString('es-ES')}€`),
      upgradeCost: (lvl) => 750 * lvl * lvl,
      upgradeDuration: (lvl) => 55 * lvl * lvl,
    },
    enfermeria: {
      id: 'enfermeria',
      name: 'Enfermería / Laboratorio',
      icon: '✚',
      maxLevel: 6,
      unlockCost: 500,
      desc: 'Reduce un 10%/nv el tiempo tras salir herido y produce kilos/toneladas puras para tu cártel (+0.6 t/h por nivel).',
      effectText: (lvl) => (lvl === 0 ? 'Sin construir — Cómpralo para curarte y producir carga' : `-${lvl * 10}% tiempo herida · +${(lvl * 0.6).toFixed(1)} t/h producción`),
      upgradeCost: (lvl) => 650 * lvl * lvl,
      upgradeDuration: (lvl) => 50 * lvl * lvl,
    },
  };

  // --- 4 CALIDADES VISUALES (estilo Schedule I: Rojo -> Azul -> Morado -> Amarillo Oro) ---
  const WEED_QUALITIES = {
    mala: {
      id: 'mala',
      name: 'Mala',
      short: 'Mala',
      color: '#EF4444',
      bg: 'rgba(239, 68, 68, 0.16)',
      stars: '★☆☆☆',
      tier: 0,
      rangeLabel: '2–3€/g',
      trustBonus: -2,
    },
    neutra: {
      id: 'neutra',
      name: 'Neutra',
      short: 'Neutra',
      color: '#3B82F6',
      bg: 'rgba(59, 130, 246, 0.16)',
      stars: '★★☆☆',
      tier: 1,
      rangeLabel: '3–6€/g',
      trustBonus: 2,
    },
    buena: {
      id: 'buena',
      name: 'Buena',
      short: 'Buena',
      color: '#A855F7',
      bg: 'rgba(168, 85, 247, 0.18)',
      stars: '★★★☆',
      tier: 2,
      rangeLabel: '7–10€/g',
      trustBonus: 5,
    },
    excelente: {
      id: 'excelente',
      name: 'Excelente+',
      short: 'Top+',
      color: '#FACC15',
      bg: 'rgba(250, 204, 21, 0.18)',
      stars: '★★★★',
      tier: 3,
      rangeLabel: '10–30€/g',
      trustBonus: 10,
    },
  };

  // --- CLASIFICACIÓN BOTÁNICA: 2 FAMILIAS PURAS + CRUCE (HÍBRIDA) Y CULTIVO INTERIOR / EXTERIOR ---
  const WEED_LINEAGES = {
    indica: {
      id: 'indica',
      name: 'Índica Pura',
      short: 'Índica',
      icon: '🟣',
      color: '#C084FC',
      bg: 'rgba(192, 132, 252, 0.16)',
      preferredEnv: 'indoor',
      desc: 'Compacta, resinosa y de floración rápida. Ideal para cultivo en Interior.',
    },
    sativa: {
      id: 'sativa',
      name: 'Sativa Pura',
      short: 'Sativa',
      icon: '☀️',
      color: '#FACC15',
      bg: 'rgba(250, 204, 21, 0.16)',
      preferredEnv: 'outdoor',
      desc: 'Planta alta y de floración larga. Rinde al máximo al aire libre en Exterior.',
    },
    hibrida: {
      id: 'hibrida',
      name: 'Híbrida',
      short: 'Híbrida',
      icon: '🧬',
      color: '#4ADE80',
      bg: 'rgba(74, 222, 128, 0.16)',
      preferredEnv: 'both',
      desc: 'Cruce equilibrado entre Índica y Sativa. Se adapta bien a Interior y Exterior.',
    },
  };

  const GROW_ENVIRONMENTS = {
    indoor: {
      id: 'indoor',
      name: 'Interior (Armario / Focos)',
      short: '🏠 Interior',
      icon: '🏠',
      color: '#C084FC',
      heatGain: 2,
      minRespect: 0,
      desc: 'Discreto (+2% Calor) y rápido. Ideal para Índicas Puras e Híbridas; las Sativas se quedan sin altura.',
    },
    outdoor: {
      id: 'outdoor',
      name: 'Exterior (Monte / Terraza)',
      short: '☀️ Exterior',
      icon: '☀️',
      color: '#FACC15',
      heatGain: 6,
      minRespect: 6,
      desc: 'Gran cosecha al sol pero floración más larga y +6% Calor. Ideal para Sativas Puras e Híbridas.',
    },
  };

  const GROW_DRYING_UPGRADES = {
    indoor: [
      {
        level: 0,
        name: 'Secado improvisado (caja)',
        icon: '📦',
        cost: 0,
        dryVMins: 14 * 60, // 14h virtuales
        qualityPts: 4,
        yieldMult: 1.0,
        desc: 'Secado básico sin equipo dentro de casa. Lento y sin mejora extra de calidad.',
      },
      {
        level: 1,
        name: 'Deshumidificador y Armario Secador',
        icon: '💨',
        cost: 85,
        dryVMins: 9 * 60, // 9h virtuales
        qualityPts: 16,
        yieldMult: 1.08,
        desc: 'Máquina de secado interior con control de humedad: mejora notablemente la calidad (+16 pts) y acelera el secado.',
      },
      {
        level: 2,
        name: 'Cámara Curadora Automática',
        icon: '⚙️',
        cost: 240,
        dryVMins: 6 * 60, // 6h virtuales
        qualityPts: 26,
        yieldMult: 1.18,
        desc: 'Máquina profesional dentro de tu piso: curado perfecto (+26 pts calidad, ideal para sacar ★★★★ Top+) y +18% peso seco.',
      },
    ],
    outdoor: [
      {
        level: 0,
        name: 'Secado básico en el suelo',
        icon: '🪨',
        cost: 0,
        dryVMins: 16 * 60, // 16h virtuales
        qualityPts: 4,
        yieldMult: 1.0,
        desc: 'Secado improvisado al raso. Tarda bastante y no potencia los tricomas.',
      },
      {
        level: 1,
        name: 'Cuerdas de Secado al Aire',
        icon: '🪢',
        cost: 65,
        dryVMins: 10 * 60, // 10h virtuales
        qualityPts: 16,
        yieldMult: 1.08,
        desc: 'Cuerdas tensadas para colgar las ramas boca abajo en exterior: seca uniforme y sube la calidad (+16 pts).',
      },
      {
        level: 2,
        name: 'Cobertizo con Cuerdas y Ventilación',
        icon: '🏚',
        cost: 190,
        dryVMins: 7 * 60, // 7h virtuales
        qualityPts: 26,
        yieldMult: 1.18,
        desc: 'Instalación completa de cuerdas a la sombra con corriente de aire: curado gourmet (+26 pts calidad) y +18% cosecha seca.',
      },
    ],
  };

  // --- 3 FERTILIZANTES DEL GROW SHOP (en orden estricto de precio: Rojo -> Azul -> Verde) ---
  const GROW_FERTILIZERS = {
    fert_red: {
      id: 'fert_red',
      name: 'Fertilizante Rojo · Engorde Brutal',
      short: '🔴 Rojo (+Prod / -Cal)',
      icon: '🔴',
      color: '#EF4444',
      bg: 'rgba(239, 68, 68, 0.16)',
      cost: 15,
      yieldMult: 1.45,
      timeMult: 1.0,
      qualityPts: -16,
      desc: 'El más barato: dispara la producción (+45% gramos), pero sacrifica la calidad (-16 pts). Ideal para menudeo masivo.',
    },
    fert_blue: {
      id: 'fert_blue',
      name: 'Fertilizante Azul · Turbo-Flora',
      short: '🔵 Azul (Más rápido)',
      icon: '🔵',
      color: '#3B82F6',
      bg: 'rgba(59, 130, 246, 0.16)',
      cost: 28,
      yieldMult: 1.0,
      timeMult: 0.68,
      qualityPts: 0,
      desc: 'Precio medio: acelera el ciclo completo (-32% tiempo de cultivo) sin penalizar calidad ni peso.',
    },
    fert_green: {
      id: 'fert_green',
      name: 'Fertilizante Verde · Elixir Orgánico',
      short: '🟢 Verde (+Calidad / +Tiempo)',
      icon: '🟢',
      color: '#22C55E',
      bg: 'rgba(34, 197, 94, 0.16)',
      cost: 45,
      yieldMult: 1.05,
      timeMult: 1.25,
      qualityPts: 20,
      desc: 'El más caro: nutrición lenta orgánica (+25% tiempo de espera), pero eleva muchísimo la calidad (+20 pts hacia ★★★★ Top+).',
    },
  };

  // --- ENFERMEDADES Y PLAGAS + PRODUCTOS FITOSANITARIOS DEL GROW SHOP ---
  const GROW_REMEDIES = {
    neem: {
      id: 'neem',
      name: 'Aceite de Neem',
      icon: '🧴',
      color: '#A3E635',
      cost: 18,
      cures: 'arana_roja',
      desc: 'Elimina al instante la 🕷 Araña Roja y protege las hojas.',
    },
    fungicida: {
      id: 'fungicida',
      name: 'Fungicida Orgánico',
      icon: '🧪',
      color: '#38BDF8',
      cost: 22,
      cures: 'oidio',
      desc: 'Erradica el 🍄 Oídio / Moho Blanco antes de que pudra los cogollos.',
    },
    calmag: {
      id: 'calmag',
      name: 'Cal-Mag Revitalizante',
      icon: '💊',
      color: '#F59E0B',
      cost: 20,
      cures: 'carencia',
      desc: 'Corrige la 🍂 Carencia de Nutrientes y devuelve el verde sano a la planta.',
    },
  };

  const GROW_DISEASES = {
    arana_roja: {
      id: 'arana_roja',
      name: 'Araña Roja',
      icon: '🕷',
      remedyId: 'neem',
      carePenaltyPerMin: 0.08,
      growthMult: 0.6,
      desc: 'Ácaros chupando la savia. Reduce el cuidado y frena el crecimiento hasta aplicar Aceite de Neem.',
    },
    oidio: {
      id: 'oidio',
      name: 'Oídio (Moho Blanco)',
      icon: '🍄',
      remedyId: 'fungicida',
      carePenaltyPerMin: 0.11,
      growthMult: 0.72,
      desc: 'Hongo peligroso en los cogollos. Arruina la calidad rápido si no aplicas Fungicida Orgánico.',
    },
    carencia: {
      id: 'carencia',
      name: 'Carencia de Nutrientes',
      icon: '🍂',
      remedyId: 'calmag',
      carePenaltyPerMin: 0.065,
      growthMult: 0.55,
      desc: 'Hojas amarillentas y tallo débil. Frena la floración hasta aplicar Cal-Mag Revitalizante.',
    },
  };

  // --- EQUIPAMIENTO DEL GROW SHOP (Regaderas, Macetas, Luces Interior, Suelo Exterior) ---
  // Nv.0 = Sin equipo (NO puedes plantar hasta comprar lo básico en el Grow Shop!)
  const GROW_EQUIPMENT = {
    wateringCan: {
      id: 'wateringCan',
      category: 'Regadera / Riego',
      icon: '💧',
      tiers: [
        { level: 0, name: 'Sin regadera', cost: 0, careBonus: 0, dryRateMult: 1.0, minHydFloor: 0, desc: 'Necesitas comprar al menos una regadera básica en el Grow Shop para poder cultivar.' },
        { level: 1, name: 'Regadera Básica', cost: 18, careBonus: 0, dryRateMult: 1.0, minHydFloor: 0, desc: 'Desbloquea el riego de plantas (Interior y Exterior).' },
        { level: 2, name: 'Regadera de Ducha Fina', cost: 55, careBonus: 3, dryRateMult: 0.85, minHydFloor: 0, desc: '+3% cuidado extra por riego, la humedad dura un 15% más y puedes regar todas las plantas a la vez.' },
        { level: 3, name: 'Riego por Goteo Programado', cost: 145, careBonus: 6, dryRateMult: 0.65, minHydFloor: 18, desc: '+6% cuidado, humedad dura un 35% más y nunca baja del 18%.' },
      ],
    },
    pots: {
      id: 'pots',
      category: 'Macetas (Interior)',
      icon: '🪴',
      tiers: [
        { level: 0, name: 'Sin macetas', cost: 0, yieldMult: 1.0, qualityPts: 0, diseaseMult: 1.0, desc: 'Necesitas macetas y tierra del Grow Shop para poder plantar en Interior.' },
        { level: 1, name: 'Macetas y Tierra Básica', cost: 25, yieldMult: 1.0, qualityPts: 0, diseaseMult: 1.0, desc: 'Desbloquea el cultivo en maceta dentro de casa.' },
        { level: 2, name: 'Macetas de Tela Air-Pot', cost: 75, yieldMult: 1.18, qualityPts: 4, diseaseMult: 0.8, desc: '+18% cosecha, +4 pts calidad y -20% riesgo de enfermedades.' },
        { level: 3, name: 'Macetas Hidro Inteligentes', cost: 180, yieldMult: 1.35, qualityPts: 9, diseaseMult: 0.62, desc: '+35% cosecha, +9 pts calidad y -38% riesgo de enfermedades.' },
      ],
    },
    lights: {
      id: 'lights',
      category: 'Armario y Luces (Interior)',
      icon: '💡',
      tiers: [
        { level: 0, name: 'Sin armario ni focos', cost: 0, timeMult: 1.0, qualityPts: 0, heatMod: 0, desc: 'Aún no tienes armario de cultivo en Tu Piso. Cómpralo en el Grow Shop para instalarlo.' },
        { level: 1, name: 'Armario + Lámpara LED', cost: 45, timeMult: 1.0, qualityPts: 0, heatMod: 0, desc: 'Instala el armario de cultivo en Tu Piso y desbloquea el cultivo Interior.' },
        { level: 2, name: 'Panel LED Full Spectrum', cost: 120, timeMult: 0.86, qualityPts: 10, heatMod: 0, desc: 'Caben 2 plantas en Interior. -14% tiempo de floración y +10 pts calidad.' },
        { level: 3, name: 'Focos LED Pro + Filtro Carbón', cost: 280, timeMult: 0.76, qualityPts: 18, heatMod: -1, desc: 'Caben 3 plantas en Interior. -24% tiempo, +18 pts calidad y -1% Calor al plantar.' },
      ],
    },
    soil: {
      id: 'soil',
      category: 'Sustrato y Mallas (Exterior)',
      icon: '☀️',
      tiers: [
        { level: 0, name: 'Sin preparación exterior', cost: 0, yieldMult: 1.0, qualityPts: 0, heatMod: 0, diseaseMult: 1.0, desc: 'Necesitas sustrato y pala del Grow Shop para preparar tu parcela Exterior.' },
        { level: 1, name: 'Pala y Sustrato Exterior', cost: 35, yieldMult: 1.0, qualityPts: 0, heatMod: 0, diseaseMult: 1.0, desc: 'Desbloquea el cultivo en Exterior (ideal para Sativas Puras).' },
        { level: 2, name: 'Sustrato Coco + Malla Camuflaje', cost: 95, yieldMult: 1.18, qualityPts: 6, heatMod: -2, diseaseMult: 0.8, desc: 'Caben 2 plantas en Exterior. +18% cosecha, +6 pts calidad, -2% Calor y -20% plagas.' },
        { level: 3, name: 'Invernadero Oculto Solar', cost: 240, yieldMult: 1.32, qualityPts: 14, heatMod: -3, diseaseMult: 0.55, desc: 'Caben 3 plantas en Exterior. +32% cosecha, +14 pts calidad, -3% Calor y -45% plagas.' },
      ],
    },
  };

  function getSeedPrice(strainId) {
    const st = WEED_STRAINS[strainId] || WEED_STRAINS.og_kush;
    const base = st.prices.neutra * 2 + Math.round(st.prices.excelente * 0.65);
    return Math.max(8, Math.min(42, base));
  }

  const GROW_STAGES = [
    { minPct: 0, id: 'germinando', icon: '🌱', name: 'Germinando' },
    { minPct: 20, id: 'plantula', icon: '🌿', name: 'Plántula' },
    { minPct: 40, id: 'vegetativo', icon: '🪴', name: 'Crecimiento Vegetativo' },
    { minPct: 65, id: 'floracion', icon: '🌸', name: 'Floración' },
    { minPct: 88, id: 'maduracion', icon: '✨', name: 'Maduración de Tricomas' },
  ];

  // Huecos de cultivo: el primero es el de siempre; el 2 y el 3 llegan mejorando luces o sustrato
  const GROW_PLOTS = {
    indoor: ['indoor', 'indoor2', 'indoor3'],
    outdoor: ['outdoor', 'outdoor2', 'outdoor3'],
  };

  // Poda durante el crecimiento: una sola decisión por planta, y le cambia la forma
  const GROW_TRAINING = {
    natural: { id: 'natural', icon: '🌲', name: 'Natural', yieldMult: 1, timeMult: 1, qualityPts: 0, careCost: 0, desc: 'Sin podar' },
    topped: { id: 'topped', icon: '✂️', name: 'Podar la punta', yieldMult: 1.25, timeMult: 1.1, qualityPts: 0, careCost: 8, desc: 'Dos colas grandes: +25% gramos, tarda algo más y se estresa (-8% Cuidado)' },
    lst: { id: 'lst', icon: '🪢', name: 'Guiar las ramas', yieldMult: 1.08, timeMult: 1.05, qualityPts: 8, careCost: 0, desc: 'Más luz para todos los cogollos: +8 pts de calidad y +8% gramos' },
  };
  const GROW_TRAINING_WINDOW = { minPct: 25, maxPct: 60 };

  // Momento del corte. Una vez madura, está en su punto durante untilV minutos virtuales
  const GROW_RIPENESS = {
    early: { id: 'early', name: 'Temprana', color: '#bae6fd', qualityPts: -10, yieldMult: 0.85, resin: 'Resina todavía transparente' },
    peak: { id: 'peak', name: 'En su punto', color: '#fde68a', qualityPts: 6, yieldMult: 1, resin: 'Resina lechosa' },
    late: { id: 'late', name: 'Pasada', color: '#f59e0b', qualityPts: -6, yieldMult: 1, resin: 'Resina ámbar' },
    untilV: 30 * 60,
    earlyMinPct: 88,
  };

  // --- 25 VARIEDADES DE MARIHUANA (10 Índicas Puras, 10 Sativas Puras, 5 Híbridas) ---
  // Precios por gramo respetando: Mala 2-3€, Neutra 3-6€, Buena 7-10€, Excelente 10-30€
  const WEED_STRAINS = {
    // 🟣 ÍNDICAS PURAS (Interior)
    afghan: {
      id: 'afghan',
      name: 'Afghan',
      lineage: 'indica',
      preferredEnv: 'indoor',
      growTimeMult: 0.85,
      desc: 'Índica clásica de montaña, compacta y muy resinosa. Florece rápido en Interior.',
      leafColor: '#A855F7',
      prices: { mala: 2, neutra: 4, buena: 7, excelente: 14 },
    },
    hindu_kush: {
      id: 'hindu_kush',
      name: 'Hindu Kush',
      lineage: 'indica',
      preferredEnv: 'indoor',
      growTimeMult: 0.88,
      desc: 'Índica pura terrosa y relajante. Muy estable y agradecida en armario de Interior.',
      leafColor: '#9333EA',
      prices: { mala: 2, neutra: 4, buena: 8, excelente: 16 },
    },
    bubba_kush: {
      id: 'bubba_kush',
      name: 'Bubba Kush',
      lineage: 'indica',
      preferredEnv: 'indoor',
      growTimeMult: 0.9,
      desc: 'Cogollos densos con aroma a café y tierra. Muy buscada para desconectar de noche.',
      leafColor: '#A78BFA',
      prices: { mala: 2, neutra: 5, buena: 8, excelente: 19 },
    },
    granddaddy_purple: {
      id: 'granddaddy_purple',
      name: 'Granddaddy Purple',
      lineage: 'indica',
      preferredEnv: 'indoor',
      growTimeMult: 0.96,
      desc: 'La joya morada de Interior. Aroma dulce a uva y precios de lujo en calidad Top+.',
      leafColor: '#C084FC',
      prices: { mala: 3, neutra: 6, buena: 10, excelente: 30 },
    },
    master_kush: {
      id: 'master_kush',
      name: 'Master Kush',
      lineage: 'indica',
      preferredEnv: 'indoor',
      growTimeMult: 0.9,
      desc: 'Índica potente y compacta de la vieja escuela. Poco olor y gran producción bajo focos.',
      leafColor: '#8B5CF6',
      prices: { mala: 2, neutra: 5, buena: 8, excelente: 18 },
    },
    northern_lights: {
      id: 'northern_lights',
      name: 'Northern Lights',
      lineage: 'indica',
      preferredEnv: 'indoor',
      growTimeMult: 0.86,
      desc: 'Leyenda del cultivo en Interior: rápida, discreta y con pegada brutal.',
      leafColor: '#818CF8',
      prices: { mala: 3, neutra: 5, buena: 9, excelente: 22 },
    },
    pakistan_valley: {
      id: 'pakistan_valley',
      name: 'Pakistan Valley',
      lineage: 'indica',
      preferredEnv: 'indoor',
      growTimeMult: 0.88,
      desc: 'Genética pura pakistaní cargada de tricomas. Compacta y perfecta para Interior.',
      leafColor: '#A855F7',
      prices: { mala: 2, neutra: 4, buena: 8, excelente: 17 },
    },
    blueberry: {
      id: 'blueberry',
      name: 'Blueberry',
      lineage: 'indica',
      preferredEnv: 'indoor',
      growTimeMult: 0.94,
      desc: 'Sabor inconfundible a frutos del bosque y tonos azulados. Muy cotizada entre entendidos.',
      leafColor: '#60A5FA',
      prices: { mala: 3, neutra: 5, buena: 9, excelente: 24 },
    },
    mazar: {
      id: 'mazar',
      name: 'Mazar',
      lineage: 'indica',
      preferredEnv: 'indoor',
      growTimeMult: 0.92,
      desc: 'Índica pesada de cogollos duros como piedras. Muy rentable en cultivo interior.',
      leafColor: '#9333EA',
      prices: { mala: 2, neutra: 5, buena: 9, excelente: 20 },
    },
    shiskaberry: {
      id: 'shiskaberry',
      name: 'Shiskaberry',
      lineage: 'indica',
      preferredEnv: 'indoor',
      growTimeMult: 0.92,
      desc: 'Índica dulce de efecto narcótico. Alcanza precios top en calidad Excelente+.',
      leafColor: '#E879F9',
      prices: { mala: 3, neutra: 6, buena: 10, excelente: 26 },
    },

    // ☀️ SATIVAS PURAS (Exterior)
    thai: {
      id: 'thai',
      name: 'Thai',
      lineage: 'sativa',
      preferredEnv: 'outdoor',
      growTimeMult: 1.4,
      desc: 'Sativa pura tropical altísima y de floración larga. Necesita sol de Exterior.',
      leafColor: '#FACC15',
      prices: { mala: 2, neutra: 4, buena: 7, excelente: 15 },
    },
    colombian_gold: {
      id: 'colombian_gold',
      name: 'Colombian Gold',
      lineage: 'sativa',
      preferredEnv: 'outdoor',
      growTimeMult: 1.38,
      desc: 'Clásico dorado de Santa Marta. Crece gigante en Exterior y deja gran margen.',
      leafColor: '#EAB308',
      prices: { mala: 3, neutra: 5, buena: 9, excelente: 24 },
    },
    acapulco_gold: {
      id: 'acapulco_gold',
      name: 'Acapulco Gold',
      lineage: 'sativa',
      preferredEnv: 'outdoor',
      growTimeMult: 1.42,
      desc: 'Sativa mítica de tonos dorados. Lenta en florecer pero una mina de oro en Exterior.',
      leafColor: '#F59E0B',
      prices: { mala: 3, neutra: 6, buena: 10, excelente: 28 },
    },
    durban_poison: {
      id: 'durban_poison',
      name: 'Durban Poison',
      lineage: 'sativa',
      preferredEnv: 'outdoor',
      growTimeMult: 1.25,
      desc: 'Sativa pura sudafricana, energética y dulce. Muy resistente al aire libre.',
      leafColor: '#A3E635',
      prices: { mala: 2, neutra: 5, buena: 9, excelente: 22 },
    },
    panama_red: {
      id: 'panama_red',
      name: 'Panama Red',
      lineage: 'sativa',
      preferredEnv: 'outdoor',
      growTimeMult: 1.45,
      desc: 'Sativa legendaria de pistilos rojizos. Larga floración en Exterior, muy codiciada.',
      leafColor: '#FB923C',
      prices: { mala: 3, neutra: 6, buena: 10, excelente: 27 },
    },
    malawi: {
      id: 'malawi',
      name: 'Malawi',
      lineage: 'sativa',
      preferredEnv: 'outdoor',
      growTimeMult: 1.5,
      desc: 'Una de las sativas africanas más potentes del planeta. Exige sol directo y paciencia.',
      leafColor: '#FBBF24',
      prices: { mala: 3, neutra: 5, buena: 9, excelente: 23 },
    },
    swazi_gold: {
      id: 'swazi_gold',
      name: 'Swazi Gold',
      lineage: 'sativa',
      preferredEnv: 'outdoor',
      growTimeMult: 1.32,
      desc: 'Sativa cítrica de cosecha abundante en Exterior. Muy agradecida al aire libre.',
      leafColor: '#FDE047',
      prices: { mala: 2, neutra: 4, buena: 8, excelente: 18 },
    },
    jamaican_pearl: {
      id: 'jamaican_pearl',
      name: 'Jamaican Pearl',
      lineage: 'sativa',
      preferredEnv: 'outdoor',
      growTimeMult: 1.28,
      desc: 'Sativa caribeña adaptada a exteriores templados. Sabor tropical y subidón limpio.',
      leafColor: '#84CC16',
      prices: { mala: 2, neutra: 5, buena: 8, excelente: 19 },
    },
    lambs_bread: {
      id: 'lambs_bread',
      name: "Lamb's Bread",
      lineage: 'sativa',
      preferredEnv: 'outdoor',
      growTimeMult: 1.35,
      desc: 'Sativa jamaicana mítica de efecto cerebral creativo. Brilla cultivada al sol.',
      leafColor: '#BEF264',
      prices: { mala: 3, neutra: 5, buena: 9, excelente: 25 },
    },
    mexican_sativa: {
      id: 'mexican_sativa',
      name: 'Mexican Sativa',
      lineage: 'sativa',
      preferredEnv: 'outdoor',
      growTimeMult: 1.22,
      desc: 'Sativa rápida y económica de Exterior. Buena puerta de entrada para cosechas grandes.',
      leafColor: '#4ADE80',
      prices: { mala: 2, neutra: 3, buena: 7, excelente: 12 },
    },

    // 🧬 HÍBRIDAS (Interior / Exterior)
    og_kush: {
      id: 'og_kush',
      name: 'OG Kush',
      lineage: 'hibrida',
      preferredEnv: 'both',
      growTimeMult: 1.0,
      desc: 'Híbrida clásica de barrio. Versátil en Interior y Exterior; la base del menudeo.',
      leafColor: '#4ADE80',
      prices: { mala: 2, neutra: 3, buena: 7, excelente: 11 },
    },
    white_widow: {
      id: 'white_widow',
      name: 'White Widow',
      lineage: 'hibrida',
      preferredEnv: 'both',
      growTimeMult: 1.05,
      desc: 'Híbrida mítica cubierta de resina blanca. Funciona igual de bien en Interior que en Exterior.',
      leafColor: '#2DD4BF',
      prices: { mala: 2, neutra: 4, buena: 8, excelente: 17 },
    },
    jack_herer: {
      id: 'jack_herer',
      name: 'Jack Herer',
      lineage: 'hibrida',
      preferredEnv: 'both',
      growTimeMult: 1.1,
      desc: 'Híbrida especiada de efecto limpio y potente. Deja gran margen en calidad Buena y Top+.',
      leafColor: '#34D399',
      prices: { mala: 3, neutra: 5, buena: 9, excelente: 22 },
    },
    girl_scout_cookies: {
      id: 'girl_scout_cookies',
      name: 'Girl Scout Cookies',
      lineage: 'hibrida',
      preferredEnv: 'both',
      growTimeMult: 1.12,
      desc: 'Híbrida californiana dulce y demoledora. Una de las más caras y buscadas del mercado.',
      leafColor: '#10B981',
      prices: { mala: 3, neutra: 6, buena: 10, excelente: 28 },
    },
    blue_dream: {
      id: 'blue_dream',
      name: 'Blue Dream',
      lineage: 'hibrida',
      preferredEnv: 'both',
      growTimeMult: 1.08,
      desc: 'Cruce equilibrado de Blueberry y Haze. Gran rendimiento tanto en armario como al sol.',
      leafColor: '#38BDF8',
      prices: { mala: 3, neutra: 5, buena: 9, excelente: 21 },
    },
  };

  function evaluateGrowMatch(strainId, envId) {
    const st = WEED_STRAINS[strainId] || WEED_STRAINS.og_kush;
    const lin = st.lineage || 'hibrida';
    if (lin === 'indica') {
      if (envId === 'indoor') {
        return {
          rating: 'optimal',
          yieldMult: 1.15,
          timeMult: 0.85 * (st.growTimeMult || 0.9),
          qualityBonus: 1,
          color: '#4ade80',
          label: '✅ Óptimo: Índica compacta en Interior (rápida + mayor calidad)',
        };
      }
      return {
        rating: 'ok',
        yieldMult: 0.92,
        timeMult: 1.05 * (st.growTimeMult || 0.9),
        qualityBonus: 0,
        color: '#fbbf24',
        label: '⚠ Subóptimo: las Índicas rinden mejor controladas en Interior',
      };
    }
    if (lin === 'sativa') {
      if (envId === 'outdoor') {
        return {
          rating: 'optimal',
          yieldMult: 1.45,
          timeMult: 1.15 * (st.growTimeMult || 1.35),
          qualityBonus: 1,
          color: '#4ade80',
          label: '✅ Óptimo: Sativa al sol en Exterior (+45% cosecha, floración más larga)',
        };
      }
      return {
        rating: 'bad',
        yieldMult: 0.62,
        timeMult: 1.3 * (st.growTimeMult || 1.35),
        qualityBonus: -1,
        color: '#f87171',
        label: '❌ Mal entorno: las Sativas crecen demasiado altas para Interior (-38% cosecha)',
      };
    }
    // Híbrida: versátil en ambos entornos
    return {
      rating: 'good',
      yieldMult: envId === 'outdoor' ? 1.2 : 1.05,
      timeMult: (envId === 'outdoor' ? 1.12 : 0.96) * (st.growTimeMult || 1.05),
      qualityBonus: 0,
      color: '#38bdf8',
      label:
        envId === 'outdoor'
          ? '🧬 Híbrida versátil: buena cosecha en Exterior (+20%)'
          : '🧬 Híbrida versátil: cultivo equilibrado y discreto en Interior',
    };
  }

  function getStreetPricePerGram(strainId, qualityId) {
    const st = WEED_STRAINS[strainId] || WEED_STRAINS.og_kush;
    return st.prices[qualityId] || 3;
  }

  function getWholesaleCost(strainId, qualityId, grams) {
    const retail = getStreetPricePerGram(strainId, qualityId);
    // Descuento realista por volumen (5g ~75% del retail, 10g ~65%, 25g ~58%)
    const disc = grams >= 25 ? 0.56 : grams >= 10 ? 0.65 : 0.75;
    return Math.max(grams, Math.round(retail * grams * disc));
  }

  function getTrustTierInfo(trust) {
    const t = Math.max(0, Math.min(100, Math.round(Number(trust) || 0)));
    if (t >= 75) {
      return {
        tier: 3,
        label: 'Socio VIP',
        color: '#FACC15',
        priceMult: 0.8,
        priceModLabel: '-20% precio',
        maxCreditValue: 280,
        creditHours: 48,
      };
    }
    if (t >= 45) {
      return {
        tier: 2,
        label: 'De fiar',
        color: '#4ADE80',
        priceMult: 0.92,
        priceModLabel: '-8% precio',
        maxCreditValue: 110,
        creditHours: 36,
      };
    }
    if (t >= 20) {
      return {
        tier: 1,
        label: 'Conocido',
        color: '#38BDF8',
        priceMult: 1.04,
        priceModLabel: '+4% precio',
        maxCreditValue: 40,
        creditHours: 24,
      };
    }
    return {
      tier: 0,
      label: 'Desconfiado',
      color: '#F87171',
      priceMult: 1.2,
      priceModLabel: '+20% (te intenta timar)',
      maxCreditValue: 15,
      creditHours: 18,
    };
  }

  function getDealerOfferPrice(strainId, qualityId, grams, trust) {
    const base = getWholesaleCost(strainId, qualityId, grams);
    const info = getTrustTierInfo(trust);
    return Math.max(grams, Math.round(base * info.priceMult));
  }

  // --- CATÁLOGO DE OTRAS DROGAS Y CONTRABANDO POR TIERS (para recados Era I, entrega a cárteles y fabricación Era II+) ---
  const CONTRABAND_CATALOG = {
    purple_drank: {
      id: 'purple_drank',
      name: 'Purple Drank',
      tier: 1,
      unit: 'g',
      icon: '🥤',
      color: '#A855F7',
      bg: 'rgba(168, 85, 247, 0.18)',
      baseValue: 18,
      labLevelReq: 1,
      preferredCartel: 'tuerto',
      desc: 'Jarabe con codeína y refresco morado. Muy cotizado en afters; en Era I se lo entregas a los cárteles.',
    },
    mdma: {
      id: 'mdma',
      name: 'Éxtasis (MDMA)',
      tier: 1,
      unit: 'g',
      icon: '💊',
      color: '#EC4899',
      bg: 'rgba(236, 72, 153, 0.18)',
      baseValue: 24,
      labLevelReq: 1,
      preferredCartel: 'tuerto',
      desc: 'Pastillas de discoteca. Poco peso y gran valor rápido.',
    },
    joyas: {
      id: 'joyas',
      name: 'Joyas Robadas',
      tier: 2,
      unit: 'u',
      icon: '💎',
      color: '#FACC15',
      bg: 'rgba(250, 204, 21, 0.18)',
      baseValue: 68,
      labLevelReq: 99, // Solo robos / recados
      preferredCartel: 'puerto',
      desc: 'Relojes y cadenas sin número de serie. Los del Puerto las colocan fuera del país al instante.',
    },
    cristal: {
      id: 'cristal',
      name: 'Cristal (Meta)',
      tier: 2,
      unit: 'g',
      icon: '🧊',
      color: '#38BDF8',
      bg: 'rgba(56, 189, 248, 0.18)',
      baseValue: 45,
      labLevelReq: 2,
      preferredCartel: 'perros',
      desc: 'Metanfetamina cristalizada. Demasiado caliente para menudear solo: los cárteles pagan bien por ella.',
    },
    cocaina: {
      id: 'cocaina',
      name: 'Cocaína Pura',
      tier: 3,
      unit: 'g',
      icon: '❄️',
      color: '#E2E8F0',
      bg: 'rgba(226, 232, 240, 0.18)',
      baseValue: 78,
      labLevelReq: 3,
      preferredCartel: 'puerto',
      desc: 'Escama de alta pureza. Tier 3: en Era I no tienes compradores propios y debes pasársela a un cártel.',
    },
    sinteticos: {
      id: 'sinteticos',
      name: 'Sintéticos Top',
      tier: 3,
      unit: 'g',
      icon: '🧪',
      color: '#F87171',
      bg: 'rgba(248, 113, 113, 0.18)',
      baseValue: 96,
      labLevelReq: 4,
      preferredCartel: 'perros',
      desc: 'Compuestos de laboratorio de alto voltaje. Máximo valor por gramo y altísimo riesgo.',
    },
  };

  // --- CONTACTOS DEL SUBMUNDO (CÍRCULO DELINCUENTE SERIO) ---
  // Solo te abren la puerta cuando un contacto normal de tu agenda llega a MUCHA CONFIANZA (70+) y te recomienda.
  const UNDERWORLD_CONTACTS = [
    {
      id: 'beto_desguace',
      name: 'Beto "El Desguace"',
      roleTag: '🕶 Círculo Delincuente · Desguace ilegal',
      vouchedBy: ['ruben_taller', 'javi_bmx'],
      minVouchTrust: 70,
      minRespect: 6,
      specialty: 'Coches embargados, alijos ocultos y Purple Drank / Cocaína',
      vouchText:
        'Oye tío, llevo tiempo tratando contigo y sé que eres de fiar y discreto. Te voy a abrir una puerta más seria: le pasé tu contacto a Beto "El Desguace". No mueve porros, mueve mercancía caliente de coches robados. Ojo que esto ya conlleva peligro real.',
    },
    {
      id: 'miki_cerrajero',
      name: 'Miki "El Cerrajero"',
      roleTag: '🕶 Círculo Delincuente · Palos y Joyas',
      vouchedBy: ['carla_bar', 'el_chino'],
      minVouchTrust: 72,
      minRespect: 10,
      specialty: 'Palos rápidos a pisos vacíos, Joyas y Éxtasis de clubes',
      vouchText:
        'Hermano, me has demostrado que tienes cabeza y sabes guardar un secreto. Le he hablado de ti a Miki "El Cerrajero", un peso pesado del barrio en palos rápidos y fiestas privadas. Si te escribe algún día, prepárate: paga bien pero la poli le vigila de cerca.',
    },
    {
      id: 'vero_quimica',
      name: 'Vero "La Química"',
      roleTag: '🕶 Círculo Delincuente · Sintéticos y Meta',
      vouchedBy: ['nacho_poligono', 'carla_bar', 'dani_flaco'],
      minVouchTrust: 75,
      minRespect: 15,
      specialty: 'Recogidas de Cristal (Meta) y bolsas de laboratorio',
      vouchText:
        'Como ya tengo plena confianza en ti, te paso un contacto gordo: Vero "La Química". Mueve cristal y pastillas por el polígono. Solo llama muy de vez en cuando para trabajos arriesgados; si la cagas te quema rápido.',
    },
    {
      id: 'sandro_guante',
      name: 'Sandro "El Guante"',
      roleTag: '🕶 Círculo Delincuente · Clubes VIP',
      vouchedBy: ['sergio_pub', 'ruben_taller'],
      minVouchTrust: 78,
      minRespect: 22,
      specialty: 'Cocaína pura y Sintéticos de reservados VIP',
      vouchText:
        'Te has ganado mi respeto en la calle. Te voy a presentar a Sandro "El Guante", controla la trastienda de los clubes privados. Sus encargos son rarísimos y muy peligrosos, pero te ponen en el radar de los cárteles grandes.',
    },
  ];

  // --- RECADOS PELIGROSOS DEL SUBMUNDO (1 cada ~3-4 días virtuales, temporizador real y riesgo de complicación) ---
  const SIDE_ERRAND_TEMPLATES = [
    {
      id: 'errand_desguace_lean',
      fixerId: 'beto_desguace',
      minRespect: 6,
      itemId: 'purple_drank',
      minAmt: 2,
      maxAmt: 3,
      energyCost: 18,
      heatGain: 10,
      durationSecs: 45,
      baseDanger: 0.28,
      title: 'Maletero caliente en el desguace',
      text: 'Me dio tu número un conocido de confianza. Acaba de entrar un coche robado con {amt}g de 🥤 Purple Drank escondidos antes de despiezarlo. Tardarás unos {dur}s ({e}⚡ · peligro {risk}%). Si te atreves, lo sacas y se lo colocas a un cártel.',
    },
    {
      id: 'errand_desguace_coca',
      fixerId: 'beto_desguace',
      minRespect: 14,
      itemId: 'cocaina',
      minAmt: 1,
      maxAmt: 2,
      energyCost: 22,
      heatGain: 14,
      durationSecs: 65,
      baseDanger: 0.38,
      title: 'Doble fondo vigilado',
      text: 'Trabajo serio: hay {amt}g de ❄️ Cocaína Pura en el salpicadero de un coche precintado cerca del desguace. La zona está caliente ({dur}s · {e}⚡ · peligro {risk}%). Si sale bien, los cárteles te dan un buen pellizco.',
    },
    {
      id: 'errand_cerrajero_mdma',
      fixerId: 'miki_cerrajero',
      minRespect: 10,
      itemId: 'mdma',
      minAmt: 2,
      maxAmt: 3,
      energyCost: 18,
      heatGain: 11,
      durationSecs: 50,
      baseDanger: 0.32,
      title: 'Recogida en after vigilado',
      text: 'Un contacto me aseguró que eres discreto. Un DJ se ha asustado con una patrulla y quiere soltar {amt}g de 💊 Éxtasis (MDMA) en el callejón trasero ({dur}s · {e}⚡ · peligro {risk}%). ¿Entras o pasas?',
    },
    {
      id: 'errand_cerrajero_joyas',
      fixerId: 'miki_cerrajero',
      minRespect: 12,
      itemId: 'joyas',
      minAmt: 1,
      maxAmt: 2,
      energyCost: 22,
      heatGain: 14,
      durationSecs: 65,
      baseDanger: 0.4,
      title: 'Palo nocturno a piso vacío',
      text: 'Tengo el soplo de un piso con {amt} 💎 Joyas sin registrar, pero el edificio tiene cámaras y alarma ({dur}s · {e}⚡ · peligro {risk}%). Si las sacas, Los del Puerto te las quitan de las manos.',
    },
    {
      id: 'errand_quimica_cristal',
      fixerId: 'vero_quimica',
      minRespect: 15,
      itemId: 'cristal',
      minAmt: 1,
      maxAmt: 2,
      energyCost: 22,
      heatGain: 14,
      durationSecs: 60,
      baseDanger: 0.4,
      title: 'Extracción en nave del polígono',
      text: 'Me dicen que sabes moverte sin hacer ruido. Hay que recoger {amt}g de 🧊 Cristal (Meta) en una nave donde hubo una redada ayer ({dur}s · {e}⚡ · peligro {risk}%). Mucho ojo con la secreta.',
    },
    {
      id: 'errand_guante_sint',
      fixerId: 'sandro_guante',
      minRespect: 22,
      itemId: 'sinteticos',
      minAmt: 1,
      maxAmt: 2,
      energyCost: 26,
      heatGain: 16,
      durationSecs: 75,
      baseDanger: 0.46,
      title: 'Maletín requisado en reservado VIP',
      text: 'Encargo delicado: sacar {amt}g de 🧪 Sintéticos Top de la puerta trasera de un club privado antes de que llegue la inspección ({dur}s · {e}⚡ · peligro {risk}%). Si fallas, te comes el marrón entero.',
    },
  ];

  // --- ERA II+: TÉCNICAS DE CAMUFLAJE PARA TRANSPORTES DE GRANDES CANTIDADES EN LA CIUDAD ---
  const CAMOUFLAGE_METHODS = [
    {
      id: 'obra',
      name: 'Disfraz de Trabajador de Obra',
      icon: '🦺',
      cost: 45,
      maxGrams: 300,
      durationSecs: 30,
      baseRisk: 0.22,
      payoutMult: 1.16,
      bestDistricts: ['zona_industrial', 'muelles_sur'],
      desc: 'Chaleco reflectante, casco y caja de herramientas con doble fondo. Ideal para cruzar Zona Industrial y Muelles.',
    },
    {
      id: 'maletin',
      name: 'Traje de Negocios + Maletín',
      icon: '💼',
      cost: 120,
      maxGrams: 600,
      durationSecs: 35,
      baseRisk: 0.18,
      payoutMult: 1.28,
      bestDistricts: ['distrito_financiero', 'suburbio_digital'],
      desc: 'Elegante y discreto. Ninguna patrulla registra a un ejecutivo con maletín blindado en el Distrito Financiero.',
    },
    {
      id: 'coche_alquilado',
      name: 'Coche Alquilado (Matrícula Limpia)',
      icon: '🚗',
      cost: 190,
      maxGrams: 2000,
      durationSecs: 25,
      baseRisk: 0.16,
      payoutMult: 1.22,
      bestDistricts: ['barrio_asfalto', 'mercado_viejo'],
      desc: 'Turismo alquilado a nombre de un testaferro con la carga oculta en el hueco de la rueda de repuesto. Rápido y limpio.',
    },
    {
      id: 'furgoneta_frio',
      name: 'Furgoneta de Catering / Pescado',
      icon: '🚐',
      cost: 340,
      maxGrams: 5000,
      durationSecs: 48,
      baseRisk: 0.13,
      payoutMult: 1.32,
      bestDistricts: ['muelles_sur', 'mercado_viejo', 'zona_industrial'],
      desc: 'Hielo seco y cajas de marisco que anulan perros policía. Permite mover varios kilos de golpe por toda la ciudad.',
    },
    {
      id: 'ambulancia',
      name: 'Ambulancia Privada Falsa',
      icon: '🚑',
      cost: 680,
      maxGrams: 15000,
      durationSecs: 40,
      baseRisk: 0.08,
      payoutMult: 1.42,
      bestDistricts: ['distrito_financiero', 'suburbio_digital', 'barrio_asfalto'],
      desc: 'Camilla hueca y luces prioritarias. Cruzas cualquier control urbano moviendo hasta 15 kg con riesgo mínimo.',
    },
  ];

  // --- ERA 0: 3 PROVEEDORES INDEPENDIENTES (eres un tercero: puedes tratar con todos según tu Respeto y Confianza) ---
  const STREET_EMPLOYERS = {
    tuerto: {
      id: 'tuerto',
      name: 'El Tuerto (Barrio Sur)',
      dealerName: 'El Tuerto',
      dealerTitle: 'Camello Veterano · Barrio Sur',
      minRespect: 0,
      color: '#F59E0B',
      betrayalThreshold: 90,
      qualityWeights: { mala: 0.34, neutra: 0.46, buena: 0.17, excelente: 0.03 },
      restockGramsMin: 16,
      restockGramsMax: 28,
      restockAddMin: 8,
      restockAddMax: 16,
      maxStockPerSlot: 42,
      backroomChance: 0.48,
      packSizes: [1, 5, 10],
      greeting: '¿Qué pasa, chaval? Aquí no eres de los míos, solo un tercero. Si pagas a tiempo te hago buen precio.',
      desc: 'Camello veterano de barrio. Stock modesto pero accesible desde el Día 1. Si te ganas su confianza te fía y rebaja precios.',
      creditGrams: 5,
    },
    puerto: {
      id: 'puerto',
      name: 'Los del Puerto (Estibadores)',
      dealerName: 'Sonia "La Muellera"',
      dealerTitle: 'Contacto · Los del Puerto',
      minRespect: 10,
      color: '#38BDF8',
      betrayalThreshold: 98,
      qualityWeights: { mala: 0.1, neutra: 0.4, buena: 0.38, excelente: 0.12 },
      restockGramsMin: 26,
      restockGramsMax: 48,
      restockAddMin: 14,
      restockAddMax: 26,
      maxStockPerSlot: 85,
      backroomChance: 0.62,
      packSizes: [5, 10, 20],
      greeting: 'Vienes recomendado del muelle. Traemos género fresco en cajas: no marees y paga puntual si pides fiado.',
      desc: 'Contrabandistas clásicos. Variedades Neutra y Buena con stock estable; buenos descuentos si alcanzas confianza alta.',
      creditGrams: 10,
    },
    perros: {
      id: 'perros',
      name: 'Los Perros del Asfalto',
      dealerName: 'Rafa "El Perro"',
      dealerTitle: 'Suministro · Perros del Asfalto',
      minRespect: 20,
      color: '#F87171',
      betrayalThreshold: 85,
      qualityWeights: { mala: 0.08, neutra: 0.22, buena: 0.42, excelente: 0.28 },
      restockGramsMin: 35,
      restockGramsMax: 65,
      restockAddMin: 18,
      restockAddMax: 34,
      maxStockPerSlot: 120,
      backroomChance: 0.72,
      packSizes: [5, 10, 25],
      greeting: 'Aquí se mueve calidad morada y oro. Si te pasas de listo te la clavo en el precio; si cumples, nos forramos.',
      desc: 'Banda dura del polígono. Tienen las mejores calidades (Buena y Excelente+), pero exigen respeto y puntualidad.',
      creditGrams: 15,
    },
  };

  // --- ERA 0: LOCALIZACIONES EXPLORABLES ---
  const STREET_LOCATIONS = {
    piso: {
      id: 'piso',
      name: 'Tu Piso',
      icon: '🏠',
      art: 'assets/scene_piso.jpg',
      desc: 'Tu cuarto clandestino: esconde billetes, descansa y cuida tu armario de cultivo interior.',
    },
    growshop: {
      id: 'growshop',
      name: 'Grow Shop',
      icon: '🏪',
      art: 'assets/scene_growshop.jpg',
      desc: 'La Hoja Verde: compra focos, macetas, regaderas, semillas, fertilizantes (🔴/🔵/🟢) y remedios.',
    },
    callejon: {
      id: 'callejon',
      name: 'El Callejón',
      icon: '🌃',
      art: 'assets/art_callejon.jpg',
      desc: 'Callejón oscuro detrás de los bares. Punto discreto para pases de 1g a 10g.',
    },
    esquina: {
      id: 'esquina',
      name: 'La Esquina',
      icon: '🌿',
      art: 'assets/scene_esquina.jpg',
      desc: 'Esquina del barrio junto a la parada. Zona rápida de paso para entregas y clientes vecinos.',
    },
    parque: {
      id: 'parque',
      name: 'El Puente',
      icon: '🌉',
      art: 'assets/art_control.jpg',
      desc: 'Bajada del puente bajo la lluvia. Zona habitual de clientes del barrio.',
    },
    trastero: {
      id: 'trastero',
      name: 'Proveedores / Almacén',
      icon: '📦',
      art: 'assets/art_muelles.jpg',
      desc: 'Cambia de cártel proveedor, compra lotes (5g/20€, 10g/35€, 25g/75€, 50g/135€) o liquida tus deudas.',
    },
    gimnasio: {
      id: 'gimnasio',
      name: 'El Gimnasio',
      icon: '🏋️',
      art: 'assets/scene_piso_empty.jpg',
      desc: 'Un sótano con hierros viejos y un saco. Abre de 7:00 a 23:00.',
    },
    // No sale en el mapa: aquí te llevan
    comisaria: {
      id: 'comisaria',
      name: 'La Comisaría',
      icon: '🚓',
      art: 'assets/scene_comisaria.jpg',
      desc: 'Una silla, una lámpara y un reloj que no avanza.',
      noMap: true,
    },
  };

  // --- FASES DEL DÍA VIRTUAL (Reloj del juego: 1s real = 1 min virtual, viaje = +15 min virtuales) ---
  const DAY_PHASES = [
    { id: 'madrugada', name: 'Madrugada', icon: '🌑', startHour: 3, endHour: 6, heatMod: -1, desc: 'Calles vacías. Ideal para dormir en Tu Piso hasta la mañana.' },
    { id: 'manana', name: 'Mañana', icon: '🌅', startHour: 6, endHour: 14, heatMod: -1, desc: 'Mañana tranquila (-Calor). Activos vecinos, taller y facultad.' },
    { id: 'tarde', name: 'Tarde', icon: '🌇', startHour: 14, endHour: 21, heatMod: 0, desc: 'Hora punta en el barrio. Proveedores y clientes habituales activos.' },
    { id: 'noche', name: 'Noche', icon: '🌙', startHour: 21, endHour: 27, heatMod: 1, desc: 'Vida nocturna: pedidos más grandes (bares/after), pero más patrullas (+Calor).' },
  ];

  const WEED_KNOWLEDGE_META = {
    novato: {
      id: 'novato',
      label: '🌱 Novato',
      shortDesc: 'No entiende de variedades ni precios top',
      color: '#94a3b8',
      anyChance: 0.78,
      premiumMod: -10,
      capMult: 0.78,
    },
    habitual: {
      id: 'habitual',
      label: '🌿 Habitual',
      shortDesc: 'Conoce precios de calle',
      color: '#4ade80',
      anyChance: 0.42,
      premiumMod: 0,
      capMult: 1.0,
    },
    entendido: {
      id: 'entendido',
      label: '🔥 Entendido',
      shortDesc: 'Valora y paga calidad Buena / Top+',
      color: '#facc15',
      anyChance: 0.14,
      premiumMod: 14,
      capMult: 1.22,
    },
  };

  // --- RED INICIAL DE 5 CONOCIDOS DEL BARRIO (con horarios realistas de mañana/tarde/noche) ---
  const INITIAL_KNOWN_CONTACTS = [
    {
      id: 'javi_bmx',
      name: 'Javi "BMX"',
      relation: 'Colega del instituto',
      weedKnowledge: 'habitual',
      locationId: 'parque',
      preferredPhases: ['manana', 'tarde', 'noche'],
      minGrams: 1,
      maxGrams: 2,
      trust: 60,
      heat: 2,
      texts: [
        'Ey bro, soy Javi. ¿Tienes {g}g? Quedamos a las {hora} bajo El Puente, llevo {p}€ justos 🌿',
        'Tío, ¿te viene bien a las {hora} en El Puente? Pillo {g}g ({p}€).',
      ],
    },
    {
      id: 'dani_flaco',
      name: 'Dani "El Flaco"',
      relation: 'Vecino del 3ºB (Mañana/Tarde)',
      weedKnowledge: 'entendido',
      locationId: 'esquina',
      preferredPhases: ['manana', 'tarde'],
      minGrams: 1,
      maxGrams: 2,
      trust: 55,
      heat: 1,
      texts: [
        'Ey vecino, ¿puedes bajar {g}g a La Esquina sobre las {hora}? Tengo {p}€.',
        '¿Estás libre a las {hora}? Nos vemos en La Esquina para {g}g ({p}€).',
      ],
    },
    {
      id: 'carla_bar',
      name: 'Carla (Bar Centro)',
      relation: 'Camarera (Tarde/Noche)',
      weedKnowledge: 'habitual',
      locationId: 'callejon',
      preferredPhases: ['tarde', 'noche'],
      minGrams: 2,
      maxGrams: 3,
      trust: 55,
      heat: 2,
      texts: [
        'Salgo del bar a las {hora}. ¿Me traes {g}g al Callejón? Tengo {p}€ en mano.',
        'A las {hora} hago descanso en el bar. Bájame {g}g al Callejón ({p}€).',
      ],
    },
    {
      id: 'ruben_taller',
      name: 'Rubén "Chispa"',
      relation: 'Mecánico del taller (Mañana/Tarde)',
      weedKnowledge: 'habitual',
      locationId: 'callejon',
      preferredPhases: ['manana', 'tarde'],
      minGrams: 2,
      maxGrams: 3,
      trust: 50,
      heat: 2,
      texts: [
        'A las {hora} cierro el taller un rato. Pásame {g}g por el Callejón, pago {p}€.',
        'Oye crack, a las {hora} estoy en el Callejón para pillar {g}g ({p}€).',
      ],
    },
    {
      id: 'marga_barrio',
      name: 'Marga',
      relation: 'Amiga de Carla (Tarde/Noche)',
      weedKnowledge: 'novato',
      locationId: 'esquina',
      preferredPhases: ['tarde', 'noche'],
      minGrams: 1,
      maxGrams: 3,
      trust: 45,
      heat: 2,
      texts: [
        'Hola! Soy Marga, ¿puedes traer {g}g a La Esquina a las {hora}? Llevo {p}€.',
        '¿Tienes {g}g? A las {hora} paso por La Esquina ({p}€).',
      ],
    },
  ];

  // --- NUEVOS CLIENTES RECOMENDADOS POR TUS CONOCIDOS (con horario realista) ---
  const REFERRAL_POOL = [
    {
      id: 'sofia_uni',
      name: 'Sofía (Facultad)',
      weedKnowledge: 'novato',
      referredById: 'carla_bar',
      referredByName: 'Carla (Bar Centro)',
      preferredPhases: ['manana', 'tarde'],
      minRespect: 2,
      locationId: 'parque',
      minGrams: 3,
      maxGrams: 5,
      heat: 2,
      introText: 'Hola, me pasó tu número {ref} del bar. ¿Tienes {g}g ({p}€)? Quedamos a las {hora} en El Puente.',
      texts: [
        'Hola! Soy Sofía. ¿Puedes bajar {g}g ({p}€) a El Puente a las {hora}?',
      ],
    },
    {
      id: 'el_chino',
      name: 'El Chino',
      weedKnowledge: 'entendido',
      referredById: 'ruben_taller',
      referredByName: 'Rubén "Chispa"',
      preferredPhases: ['tarde', 'noche'],
      minRespect: 4,
      locationId: 'callejon',
      minGrams: 4,
      maxGrams: 6,
      heat: 3,
      introText: 'Buenas, vengo de parte de {ref} el del taller. A las {hora} quiero {g}g ({p}€) en el Callejón.',
      texts: [
        'Soy El Chino, a las {hora} estoy en el Callejón para {g}g ({p}€).',
      ],
    },
    {
      id: 'nacho_poligono',
      name: 'Nacho "Polígono"',
      weedKnowledge: 'entendido',
      referredById: 'javi_bmx',
      referredByName: 'Javi "BMX"',
      preferredPhases: ['tarde', 'noche'],
      minRespect: 10,
      locationId: 'callejon',
      minGrams: 5,
      maxGrams: 10,
      heat: 4,
      introText: 'Ey, me dio tu contacto {ref}. A las {hora} necesito {g}g en el Callejón, pago {p}€ al contado.',
      texts: [
        'Nacho por aquí. A las {hora} aparco junto al Callejón para {g}g ({p}€).',
      ],
    },
    {
      id: 'sergio_pub',
      name: 'Sergio (Portero)',
      weedKnowledge: 'novato',
      referredById: 'dani_flaco',
      referredByName: 'Dani "El Flaco"',
      preferredPhases: ['noche'],
      minRespect: 15,
      locationId: 'parque',
      minGrams: 6,
      maxGrams: 10,
      heat: 4,
      introText: 'Me recomendó {ref}, tu vecino. Antes de abrir la sala a las {hora} quiero {g}g ({p}€) en El Puente.',
      texts: [
        'Soy Sergio el portero. ¿Nos vemos a las {hora} en El Puente para {g}g ({p}€)?',
      ],
    },
    {
      id: 'kiko_after',
      name: 'Kiko (After Sur)',
      weedKnowledge: 'entendido',
      referredById: 'el_chino',
      referredByName: 'El Chino',
      preferredPhases: ['noche', 'madrugada'],
      minRespect: 22,
      locationId: 'parque',
      minGrams: 10,
      maxGrams: 15,
      heat: 5,
      introText: 'Vengo recomendado por {ref}. Para la fiesta necesito {g}g ({p}€) en El Puente a las {hora}.',
      texts: [
        'Kiko por aquí. A las {hora} en El Puente para {g}g ({p}€).',
      ],
    },
  ];

  // --- POSIBLES TRAMPAS (POLI DE SECRETA O PALO CALLEJERO DISFRAZADOS DE RECOMENDACIÓN) ---
  const TRAP_TEMPLATES = [
    {
      trapType: 'secreta',
      sender: 'Álvaro "Contacto"',
      locationId: 'callejon',
      grams: 4,
      payout: 30, // Sospechoso: ofrece más de 5€/g y prisa rara
      claimedRefId: 'dani_flaco',
      claimedRefName: 'Dani "El Flaco"',
      text: 'Buenas, me dio tu teléfono un conocido de Dani. Necesito 4g URGENTE en el Callejón, te pago 30€ si vienes ya mismo.',
    },
    {
      trapType: 'palo',
      sender: 'Desconocido (Sin foto)',
      locationId: 'parque',
      grams: 5,
      payout: 35,
      claimedRefId: 'javi_bmx',
      claimedRefName: 'Javi "BMX"',
      text: 'Eh tío, vengo de parte de un colega de Javi. Trae 5g y cambio de 50€ a la zona oscura de El Puente, corre.',
    },
    {
      trapType: 'secreta',
      sender: 'Marcos "Cliente Nuevo"',
      locationId: 'callejon',
      grams: 3,
      payout: 25,
      claimedRefId: 'carla_bar',
      claimedRefName: 'Carla (Bar Centro)',
      text: 'Hola, me dijo Carla que vendes marihuana. ¿Puedes traer 3 gramos exactos al Callejón ahora? Te doy 25€.',
    },
  ];

  // --- ERA 0: TRABAJOS CALLEJEROS (venta rápida anónima: menos margen y más Calor que tus clientes del móvil) ---
  const STREET_HUSTLES = [
    {
      id: 'vender_parque',
      title: 'Mover porros sueltos en el parque',
      category: 'esquina',
      categoryLabel: 'Rápido (-28%)',
      gramsNeeded: 2,
      payoutMult: 0.72,
      durationSecs: 35,
      energyCost: 12,
      baseHeat: 5,
      respectGain: 1,
      desc: 'Venta rápida a desconocidos (~72% del precio de calle). Más Calor y menos margen que tus clientes del móvil.',
      art: 'assets/art_callejon.jpg',
    },
    {
      id: 'reparto_bici',
      title: 'Reparto en bici por los portales',
      category: 'esquina',
      categoryLabel: 'Rápido (-25%)',
      gramsNeeded: 5,
      payoutMult: 0.75,
      durationSecs: 60,
      energyCost: 20,
      baseHeat: 9,
      respectGain: 1,
      desc: 'Liquida 5g rápido por los portales (~75% del valor de calle). Gasta bastante Energía y sube el Calor.',
      art: 'assets/art_control.jpg',
    },
    {
      id: 'after_clandestino',
      title: 'Suministrar en garito nocturno',
      category: 'esquina',
      categoryLabel: 'Volumen (-22%)',
      gramsNeeded: 10,
      payoutMult: 0.78,
      durationSecs: 95,
      energyCost: 30,
      baseHeat: 14,
      respectGain: 2,
      desc: 'Coloca 10g de golpe a un portero nocturno (~78% del valor). Saca liquidez rápida a costa de mucho Calor.',
      art: 'assets/art_muelles.jpg',
    },
  ];

  // --- ERA 1+: PLANTILLAS DE ENCARGOS DE CÁRTEL ---
  const JOB_TEMPLATES = {
    ruta: [
      {
        title: 'Contrabando Nocturno por el Puente',
        category: 'ruta',
        categoryLabel: 'Ruta en coche',
        durationSecs: 30,
        energyCost: 15,
        baseReward: 380,
        baseHeat: 6,
        tonsBonus: 0.25,
        eventPool: ['control_rutinario', 'alijo_abandonado'],
        desc: 'Cruza dos furgonetas sin matrícula antes del cambio de turno policial.',
      },
      {
        title: 'Entrega Exprés en los Muelles',
        category: 'ruta',
        categoryLabel: 'Ruta en coche',
        durationSecs: 45,
        energyCost: 20,
        baseReward: 560,
        baseHeat: 8,
        tonsBonus: 0.4,
        eventPool: ['control_rutinario', 'trato_muelles', 'alijo_abandonado'],
        desc: 'Lleva cajas selladas desde la Zona Industrial hasta el muelle 7.',
      },
    ],
    trato: [
      {
        title: 'Intercambio de Mercancía en el Puerto',
        category: 'trato',
        categoryLabel: 'Trato con dealers',
        durationSecs: 38,
        energyCost: 18,
        baseReward: 440,
        baseHeat: 7,
        tonsBonus: 0.35,
        eventPool: ['trato_muelles', 'propuesta_despacho'],
        desc: 'Reúnete con un intermediario nervioso para cerrar un lote de alto margen.',
      },
      {
        title: 'Cita Privada en el Reservado',
        category: 'trato',
        categoryLabel: 'Trato con dealers',
        durationSecs: 55,
        energyCost: 22,
        baseReward: 620,
        baseHeat: 9,
        tonsBonus: 0.5,
        eventPool: ['propuesta_despacho', 'trato_muelles', 'extorsion_calle'],
        desc: 'Un emisario ofrece un encargo delicado que requiere cabeza fría.',
      },
    ],
    sucio: [
      {
        title: 'Limpieza de Filtraciones en el Barrio',
        category: 'sucio',
        categoryLabel: 'Trabajo sucio',
        durationSecs: 48,
        energyCost: 24,
        baseReward: 500,
        baseHeat: 13,
        tonsBonus: 0.2,
        eventPool: ['chivato_barrio', 'extorsion_calle'],
        desc: 'Alguien está vendiendo tus rutas y cobrando peaje donde no debe.',
      },
      {
        title: 'Asalto a Alijo de El Tuerto / Rivales',
        category: 'sucio',
        categoryLabel: 'Trabajo sucio',
        durationSecs: 65,
        energyCost: 28,
        baseReward: 740,
        baseHeat: 16,
        tonsBonus: 0.7,
        eventPool: ['extorsion_calle', 'chivato_barrio', 'alijo_abandonado'],
        desc: 'Roba mercancía almacenada en territorio caliente y amplía tu stock.',
      },
    ],
  };

  const POLICE_CONTACTS = [
    {
      id: 'patrullero',
      name: 'Patrullero',
      requiredHq: 1,
      cost: 250,
      durationSecs: 24 * 3600,
      durationLabel: '24h',
      benefit: 'Las patrullas de la calle no te paran, y avisa de los controles en rutas (desvío limpio, sin pérdidas).',
    },
    {
      id: 'sargento',
      name: 'Sargento',
      requiredHq: 2,
      cost: 800,
      durationSecs: 24 * 3600,
      durationLabel: '24h',
      benefit: 'Reduce -5% de Calor cada hora y acorta recuperación un 20%.',
    },
    {
      id: 'inspector',
      name: 'Inspector de Aduanas',
      requiredHq: 3,
      cost: 2200,
      durationSecs: 48 * 3600,
      durationLabel: '48h',
      benefit: '+15% ingresos Tapadera, +15% botín y -12% riesgo en aduanas de exportación.',
    },
    {
      id: 'comisario',
      name: 'Comisario Jefe',
      requiredHq: 4,
      cost: 6000,
      durationSecs: 48 * 3600,
      durationLabel: '48h',
      benefit: 'Desbloquea las 3 Operaciones Policiales ofensivas y cobertura aérea parcial.',
    },
  ];

  const POLICE_OPS = [
    {
      id: 'precintar',
      name: 'Precintar Local',
      cost: 1200,
      cooldownSecs: 18 * 3600,
      effectSecs: 12 * 3600,
      desc: 'Congela operaciones de una facción rival durante 12h (+6% control en ataques).',
    },
    {
      id: 'redada_ruta',
      name: 'Redada en Ruta',
      cost: 1500,
      cooldownSecs: 12 * 3600,
      effectSecs: 0,
      desc: 'La policía intercepta un envío rival y tu banda confisca 2.200€–3.200€ + 0.8 toneladas.',
    },
    {
      id: 'orden_captura',
      name: 'Orden de Captura',
      cost: 2000,
      cooldownSecs: 24 * 3600,
      effectSecs: 6 * 3600,
      desc: 'Bloquea al líder rival 6h (+15% control extra al atacar sus distritos).',
    },
  ];

  const FACTIONS = {
    puerto: {
      id: 'puerto',
      name: 'Los del Puerto',
      archetype: 'Contrabandistas clásicos',
      desc: 'Valoran el Código de Calle. Si son aliados reducen el riesgo de Contenedores marítimos.',
      color: '#38BDF8',
    },
    firma: {
      id: 'firma',
      name: 'La Firma',
      archetype: 'Cuello blanco y políticos',
      desc: 'Valoran la discreción y la corrupción policial. Facilitan blanqueo y rutas aéreas.',
      color: '#A78BFA',
    },
    perros: {
      id: 'perros',
      name: 'Los Perros del Asfalto',
      archetype: 'Banda callejera agresiva',
      desc: 'Solo respetan Fuerza y Miedo. Sus antiguos jefes controlaban tu vieja esquina.',
      color: '#F87171',
    },
    fantasmas: {
      id: 'fantasmas',
      name: 'Los Fantasmas',
      archetype: 'Hackers y falsificadores',
      desc: 'Borran tu Calor Policial y falsifican manifiestos de carga si ganas su confianza (+15).',
      color: '#34D399',
    },
  };

  const DISTRICTS = [
    { id: 'muelles_sur', name: 'Muelles del Sur', faction: 'puerto', maxDailyTax: 1100, desc: 'Contenedores nocturnos y aduanas permeables.' },
    { id: 'distrito_financiero', name: 'Distrito Financiero', faction: 'firma', maxDailyTax: 1900, desc: 'Despachos blindados y blanqueo de capitales.' },
    { id: 'barrio_asfalto', name: 'Barrio del Asfalto', faction: 'perros', maxDailyTax: 950, desc: 'Tu antiguo barrio: esquinas, talleres y peaje callejero.' },
    { id: 'suburbio_digital', name: 'Suburbio Tecnológico', faction: 'fantasmas', maxDailyTax: 1400, desc: 'Servidores en sótanos y pasaportes falsos.' },
    { id: 'mercado_viejo', name: 'Mercado Viejo', faction: 'puerto', maxDailyTax: 1200, desc: 'Almacenes de contrabando y subastas privadas.' },
    { id: 'zona_industrial', name: 'Zona Industrial', faction: 'perros', maxDailyTax: 1650, desc: 'Naves de empaquetado y pistas clandestinas.' },
  ];

  const HENCHMAN_ROLES = {
    maton: { id: 'maton', name: 'Matón', icon: '🥊', bonusDesc: '+2 Fuerza efectiva y protección de alijos.', hireBaseCost: 550 },
    conductor: { id: 'conductor', name: 'Conductor', icon: '🏎', bonusDesc: '-10% duración en rutas de coche y lanchas.', hireBaseCost: 500 },
    contable: { id: 'contable', name: 'Contable', icon: '📒', bonusDesc: '+25% ingresos en Negocio Tapadera asignado.', hireBaseCost: 680 },
    hacker: { id: 'hacker', name: 'Hacker', icon: '💻', bonusDesc: '-3% Calor/h y -5% detección en aduanas.', hireBaseCost: 750 },
  };

  const HENCHMAN_TRAITS = {
    leal: { id: 'leal', name: 'Leal', desc: 'Lealtad decae un 50% más lento; resiste sobornos rivales.' },
    codicioso: { id: 'codicioso', name: 'Codicioso', desc: '+15% botín en rutas secundarias; roba si su lealtad baja de 25.' },
    impulsivo: { id: 'impulsivo', name: 'Impulsivo', desc: '+1 Fuerza extra, pero añade riesgo de +5% Calor.' },
    ex_policia: { id: 'ex_policia', name: 'Ex-policía', desc: 'Baja el Calor de sus rutas; pierde lealtad con crueldad extrema.' },
  };

  const HENCHMAN_NAMES = [
    'Mateo "El Buitre"', 'Valeria "Sombra"', 'Héctor "Tuercas"', 'Nadia "Cifra"',
    'Bruno "Maza"', 'Sofía "Faro"', 'Kiko "Navaja"', 'Elena "Pluma"',
    'Dante "Válvula"', 'Ramiro "Sargento"', 'Lucía "Código"', 'Tito "Asfalto"',
  ];

  // --- ERA 3: FLOTA DE EXPORTACIÓN DE TONELADAS (MODO ESCOBAR) ---
  const EXPORT_VEHICLES = [
    {
      id: 'lancha',
      name: 'Lancha Rápida "Go-Fast"',
      icon: '🚤',
      capacityTons: 0.5,
      unlockCost: 0, // Disponible al entrar en Era 3
      runCost: 600,
      durationSecs: 45,
      baseRisk: 0.24,
      heatGain: 10,
      desc: 'Motores fueraborda de 1200 CV rozando las olas de noche. Rápida y ágil para media tonelada.',
    },
    {
      id: 'avioneta',
      name: 'Avioneta Cessna (Pista Selva)',
      icon: '🛩',
      capacityTons: 2.0,
      unlockCost: 6500,
      runCost: 2200,
      durationSecs: 65,
      baseRisk: 0.22,
      heatGain: 14,
      desc: 'Vuelo rasante por debajo del radar militar. Mueve 2 toneladas a pistas clandestinas.',
    },
    {
      id: 'contenedor',
      name: 'Contenedor en Buque Mercante',
      icon: '🚢',
      capacityTons: 6.0,
      unlockCost: 18000,
      runCost: 5500,
      durationSecs: 110,
      baseRisk: 0.18,
      heatGain: 12,
      desc: 'Oculto entre fruta y maquinaria pesada. 6 toneladas de golpe; aliado con Los del Puerto baja el riesgo.',
    },
    {
      id: 'submarino',
      name: 'Narcosubmarino Artesanal',
      icon: '🔱',
      capacityTons: 12.0,
      unlockCost: 45000,
      runCost: 11000,
      durationSecs: 95,
      baseRisk: 0.12,
      heatGain: 16,
      desc: 'Semisumergible de fibra de vidrio construido en astillero secreto. Indetectable por radar: 12 toneladas puras.',
    },
  ];

  // Coordenadas normalizadas (x%, y%) sobre nuestro mapa táctico mundial SVG (1000 x 500)
  const EXPORT_ORIGIN = { name: 'Tu Cártel (Costa Sur)', x: 280, y: 310 };

  const EXPORT_DESTINATIONS = [
    {
      id: 'mexico',
      name: 'Ciudad de México',
      region: 'Norteamérica',
      x: 205,
      y: 235,
      pricePerTon: 14500,
      customsRisk: 0.06,
      preferred: ['lancha', 'avioneta'],
      desc: 'Puerta rápida al norte. Pago ágil y riesgo aduanero moderado.',
    },
    {
      id: 'miami',
      name: 'Miami (EE.UU.)',
      region: 'Costa Este EE.UU.',
      x: 270,
      y: 205,
      pricePerTon: 19500,
      customsRisk: 0.12,
      preferred: ['lancha', 'avioneta', 'submarino'],
      desc: 'Clásico corredor del Caribe. Demanda feroz, guardacostas muy activos.',
    },
    {
      id: 'nuevayork',
      name: 'Nueva York (EE.UU.)',
      region: 'Costa Este EE.UU.',
      x: 300,
      y: 160,
      pricePerTon: 24000,
      customsRisk: 0.16,
      preferred: ['contenedor', 'submarino'],
      desc: 'El mayor mercado urbano de América. Aduanas duras, beneficios brutales.',
    },
    {
      id: 'madrid',
      name: 'Galicia / Madrid (España)',
      region: 'Europa Occidental',
      x: 472,
      y: 165,
      pricePerTon: 27500,
      customsRisk: 0.14,
      preferred: ['submarino', 'contenedor'],
      desc: 'Las rías gallegas son la puerta de Europa. Ideal para narcosubmarinos transatlánticos.',
    },
    {
      id: 'rotterdam',
      name: 'Róterdam (Países Bajos)',
      region: 'Europa Norte',
      x: 505,
      y: 132,
      pricePerTon: 29000,
      customsRisk: 0.17,
      preferred: ['contenedor', 'submarino'],
      desc: 'El mayor puerto de contenedores de Europa. Mueve toneladas al corazón del continente.',
    },
    {
      id: 'tokio',
      name: 'Tokio (Japón)',
      region: 'Asia-Pacífico',
      x: 845,
      y: 180,
      pricePerTon: 39000,
      customsRisk: 0.24,
      preferred: ['submarino', 'contenedor'],
      desc: 'Mercado de lujo extremo. Aduanas implacables, pero cada tonelada vale una fortuna.',
    },
  ];

  // --- EVENTOS NARRATIVOS (6 originales + Traición de El Tuerto + Crisis de Exportación) ---
  const NARRATIVE_EVENTS = {
    recado_complicacion: {
      id: 'recado_complicacion',
      title: '🚨 ¡EL GOLPE SE HA TORCIDO!',
      art: 'assets/art_control.jpg',
      summary:
        'Justo cuando tenías el paquete en la mano salta una alarma y aparecen luces azules doblando la esquina. Te han visto salir con la bolsa.',
      options: [
        {
          key: 'A',
          label: 'Abrirte paso a lo bestia con la mercancía encima',
          reqLabel: 'Fuerza ≥ 5 O Conducción ≥ 5 (45% riesgo herida)',
          check: (s, eff) => eff.fuerza >= 5 || eff.conduccion >= 5,
          outcomeText:
            'Saltas vallas y esquivas un placaje por los pelos. Consigues escapar con la mercancía entera, pero medio distrito está ardiendo.',
          effects: {
            heat: 22,
            respect: 5,
            moral: -5,
            injuryRisk: 0.45,
            injuryStat: 'fuerza',
            errandOutcome: 'keep',
          },
        },
        {
          key: 'B',
          label: 'Untar al vigilante / distraer a la patrulla con 35€',
          reqLabel: 'Labia ≥ 5 O Astucia ≥ 5 (cuesta 35€)',
          check: (s, eff) => (eff.labia >= 5 || eff.astucia >= 5) && s.cash >= 35,
          outcomeText:
            'Mantienes la sangre fría, le deslizas 35€ al guarda y sales por el patio interior con la bolsa intacta y sin que nadie te siga.',
          effects: {
            cash: -35,
            heat: 10,
            respect: 3,
            errandOutcome: 'keep',
          },
        },
        {
          key: 'C',
          label: 'Soltar el paquete en un contenedor y salir limpio',
          reqLabel: 'Sin requisito (pierdes el botín)',
          check: () => true,
          outcomeText:
            'Tiras el paquete antes de cruzar el control y sigues caminando como si nada. Te libras de acabar herido o detenido, pero el contacto del submundo no quedará nada contento.',
          effects: {
            heat: 8,
            respect: -2,
            errandOutcome: 'drop',
          },
        },
      ],
    },
    trampa_cliente: {
      id: 'trampa_cliente',
      title: '¡ERA UNA TRAMPA!',
      art: 'assets/art_callejon.jpg',
      summary:
        'Al acercarte a hacer el pase te das cuenta tarde: no venía de parte de nadie. Dos figuras salen de detrás de los contenedores (poli de paisano o buscavidas dispuestos a darte el palo).',
      options: [
        {
          key: 'A',
          label: 'Soltar la mercancía y salir corriendo por los portales',
          reqLabel: 'Conducción ≥ 4 (o huida rápida)',
          check: () => true,
          outcomeText: 'Escapas por los pelos tirando la bolsa en una alcantarilla. Pierdes los gramos del pase y sube el Calor, pero sigues libre.',
          effects: { heat: 16, respect: -2, loseTrapGrams: true },
        },
        {
          key: 'B',
          label: 'Engañarles y hacerte el loco ("solo vine a esperar a un colega")',
          reqLabel: 'Labia ≥ 5 O Astucia ≥ 5',
          check: (s, eff) => eff.labia >= 5 || eff.astucia >= 5,
          outcomeText: 'Mantienes la sangre fría, guardas los gramos en el forro y sales andando despacio sin que puedan tocarte.',
          effects: { heat: 6, respect: 4 },
        },
        {
          key: 'C',
          label: 'Plantar cara y abrirte paso a empujones',
          reqLabel: 'Fuerza ≥ 5 (riesgo herida)',
          check: (s, eff) => eff.fuerza >= 5,
          outcomeText: 'Le das un golpe seco al primero y sales disparado con tu mochila intacta. Se corre la voz de que no es fácil robarte.',
          effects: { heat: 20, respect: 6, injuryRisk: 0.4, injuryStat: 'fuerza' },
        },
      ],
    },
    traicion_tuerto: {
      id: 'traicion_tuerto',
      title: '¡Traición de El Tuerto!',
      art: 'assets/art_callejon.jpg',
      summary:
        'Al volver del reparto, dos matones de El Tuerto te cierran el callejón. "El jefe dice que te has quedado dinero y que la poli te sigue. Entrega todo o no sales". Es el momento de romper cadenas y fundar tu propio cártel.',
      options: [
        {
          key: 'A',
          label: 'Reventarlos y robar el alijo oculto de El Tuerto',
          reqLabel: 'Fuerza ≥ 4 (o agallas)',
          check: () => true,
          outcomeText:
            'Pillas a uno desprevenido, te haces con el maletín de emergencia de El Tuerto (+650€) y te quedas su calle. Nace tu propio cártel.',
          effects: { cash: 650, moral: -10, heat: 12, respect: 14, unlockCartel: true, tons: 0.3 },
        },
        {
          key: 'B',
          label: 'Engañarlos con un falso aviso policial y robar su agenda',
          reqLabel: 'Labia ≥ 4 O Astucia ≥ 4',
          check: (s, eff) => eff.labia >= 4 || eff.astucia >= 4,
          outcomeText:
            'Lanzas una bengala y gritas "¡Redada!". Mientras corren, te llevas su libreta de clientes y 500€ en metálico. Ahora tú mandas.',
          effects: { cash: 500, moral: 8, heat: 4, respect: 16, unlockCartel: true, tons: 0.25 },
        },
        {
          key: 'C',
          label: 'Escapar por las azoteas sin mirar atrás',
          reqLabel: 'Sin requisito (limpio)',
          check: () => true,
          outcomeText:
            'Saltas la valla bajo la lluvia con tus ahorros intactos y una lección grabada a fuego: nunca más trabajarás para otro. Alquilas tu primer sótano.',
          effects: { cash: 320, moral: 12, heat: 0, respect: 12, unlockCartel: true, tons: 0.15 },
        },
      ],
    },
    trato_muelles: {
      id: 'trato_muelles',
      title: 'Trato en los Muelles',
      art: 'assets/art_muelles.jpg',
      summary: 'El contacto trae la mercancía pactada, pero se ven luces azules policiales patrullando cerca del espigón.',
      options: [
        {
          key: 'A',
          label: 'Calmar al contacto y dividir carga',
          reqLabel: 'Labia ≥ 6',
          check: (s, eff) => eff.labia >= 6,
          outcomeText: 'Mantienes el pulso firme, repartís la mercancía por dos salidas y nadie dispara un tiro.',
          effects: { cash: 600, moral: 5, factions: { puerto: 10 }, respect: 6, tons: 0.3 },
        },
        {
          key: 'B',
          label: 'Encañonarle y quedarte todo',
          reqLabel: 'Moral ≤ -10',
          check: (s) => s.moral <= -10,
          outcomeText: 'Le quitas hasta las llaves del camión. El dinero entra rápido, pero en el puerto no olvidan.',
          effects: { cash: 1100, moral: -10, heat: 20, factions: { puerto: -25 }, respect: 8, tons: 0.6 },
        },
        {
          key: 'C',
          label: 'Abrirte paso a tiros',
          reqLabel: 'Fuerza (riesgo herida)',
          check: () => true,
          outcomeText: 'Lluvia de casquillos entre los contenedores. Sales con parte del botín y las sirenas detrás.',
          effects: { cash: 500, heat: 30, injuryRisk: 0.45, injuryStat: 'fuerza', tons: 0.2 },
        },
      ],
    },
    control_rutinario: {
      id: 'control_rutinario',
      title: 'Control Rutinario',
      art: 'assets/art_control.jpg',
      summary: 'Una patrulla ha montado un control en el puente en plena entrega nocturna con el maletero cargado.',
      options: [
        {
          key: 'A',
          label: 'Desvío limpio sin perder carga',
          reqLabel: 'Patrullero sobornado O Conducción ≥ 7',
          check: (s, eff, now) => s.police.patrulleroUntil > now || eff.conduccion >= 7,
          outcomeText: 'Tomas el callejón de servicio antes de entrar al puente. Entrega limpia e intacta.',
          effects: { cash: 450, respect: 6, tons: 0.25 },
        },
        {
          key: 'B',
          label: 'Soborno improvisado en el acto',
          reqLabel: 'Labia ≥ 7',
          check: (s, eff) => eff.labia >= 7,
          outcomeText: 'Un sobre doblado bajo los papeles del seguro hace que el agente mire hacia otro lado.',
          effects: { cash: 250, moral: -5, tons: 0.2 },
        },
        {
          key: 'C',
          label: 'Embestir el control y huir',
          reqLabel: 'Sin requisito (riesgo herida)',
          check: () => true,
          outcomeText: 'Aceleras a fondo rompiendo la valla. Consigues escapar, pero media comisaría busca tu matrícula.',
          effects: { cash: 400, heat: 35, injuryRisk: 0.5, injuryStat: 'conduccion' },
        },
      ],
    },
    chivato_barrio: {
      id: 'chivato_barrio',
      title: 'El Chivato del Barrio',
      art: 'assets/art_callejon.jpg',
      summary: 'Un joven del vecindario está filtrando tus horarios y matrículas a Los Perros del Asfalto.',
      options: [
        {
          key: 'A',
          label: 'Pagarle para que trabaje como doble agente',
          reqLabel: 'Moral ≥ 10 y 200€',
          check: (s) => s.moral >= 10 && s.cash >= 200,
          outcomeText: 'Le das una salida y un sueldo. Los Fantasmas valoran el movimiento y te conectan a su red.',
          effects: { cash: -200, moral: 10, factions: { fantasmas: 15 }, respect: 7 },
        },
        {
          key: 'B',
          label: 'Darle un escarmiento público',
          reqLabel: 'Moral ≤ -5',
          check: (s) => s.moral <= -5,
          outcomeText: 'Todo el barrio capta el mensaje. Tu nombre impone respeto, pero las llamadas al 112 se disparan.',
          effects: { moral: -15, respect: 15, heat: 15 },
        },
        {
          key: 'C',
          label: 'Usarlo para tender una trampa falsa',
          reqLabel: 'Astucia ≥ 6',
          check: (s, eff) => eff.astucia >= 6,
          outcomeText: 'Le filtras una ruta señuelo y desplumas a los que acudieron a emboscarte.',
          effects: { cash: 700, respect: 10, tons: 0.3 },
        },
      ],
    },
    propuesta_despacho: {
      id: 'propuesta_despacho',
      title: 'Propuesta de Despacho',
      art: 'assets/art_callejon.jpg',
      summary: 'Un emisario de La Firma te pide sacar del mapa un local molesto antes de la subasta municipal, sin ruido.',
      options: [
        {
          key: 'A',
          label: 'Cortar suministros y forzar cierre legal',
          reqLabel: 'Astucia ≥ 7',
          check: (s, eff) => eff.astucia >= 7,
          outcomeText: 'Inspecciones mágicas y cortes de luz cierran el negocio en 48 horas. Impecable.',
          effects: { cash: 1200, factions: { firma: 15 }, heat: 0, respect: 10 },
        },
        {
          key: 'B',
          label: 'Destrozar el local de madrugada',
          reqLabel: 'Fuerza ≥ 8',
          check: (s, eff) => eff.fuerza >= 8,
          outcomeText: 'El local queda en ruinas, pero el ruido molesta a los trajes de La Firma.',
          effects: { cash: 900, moral: -10, heat: 25, factions: { firma: -10 } },
        },
        {
          key: 'C',
          label: 'Avisar al dueño y rechazar el encargo',
          reqLabel: 'Moral ≥ 15',
          check: (s) => s.moral >= 15,
          outcomeText: 'El dueño te debe una vida y Los del Puerto aplauden tu código. La Firma toma nota en tu contra.',
          effects: { moral: 15, factions: { puerto: 10, firma: -15 }, respect: 8 },
        },
      ],
    },
    alijo_abandonado: {
      id: 'alijo_abandonado',
      title: 'Alijo Abandonado',
      art: 'assets/art_muelles.jpg',
      summary: 'Encuentras una furgoneta averiada en un polígono con el sello intacto de Los del Puerto.',
      options: [
        {
          key: 'A',
          label: 'Devolver la carga intacta',
          reqLabel: 'Moral ≥ 5',
          check: (s) => s.moral >= 5,
          outcomeText: 'Los estibadores te reciben con una propina y te abren sus muelles como a uno de los suyos.',
          effects: { cash: 300, moral: 15, factions: { puerto: 25 }, respect: 8 },
        },
        {
          key: 'B',
          label: 'Vaciarla y quemar pruebas',
          reqLabel: 'Sin requisito',
          check: () => true,
          outcomeText: 'Te llevas un botín enorme en metálico y 0.8 toneladas de carga, dejando cenizas y enemigos.',
          effects: { cash: 1400, moral: -15, factions: { puerto: -30 }, heat: 15, tons: 0.8 },
        },
        {
          key: 'C',
          label: 'Vender la ubicación a Los Fantasmas',
          reqLabel: 'Astucia ≥ 8',
          check: (s, eff) => eff.astucia >= 8,
          outcomeText: 'Sin mancharte las manos, cobras por las coordenadas y ganas puntos con los hackers.',
          effects: { cash: 950, factions: { fantasmas: 15 }, respect: 7 },
        },
      ],
    },
    extorsion_calle: {
      id: 'extorsion_calle',
      title: 'Extorsión en tu Calle',
      art: 'assets/art_callejon.jpg',
      summary: 'Dos matones de Los Perros del Asfalto entran en tu territorio exigiendo cuota de protección.',
      options: [
        {
          key: 'A',
          label: 'Mandar patrulla a detenerlos',
          reqLabel: 'Comisario Jefe activo',
          check: (s, eff, now) => s.police.comisarioUntil > now,
          outcomeText: 'Una llamada al Comisario los saca esposados por la puerta trasera. La Firma sonríe.',
          effects: { factions: { firma: 10, perros: -20 }, moral: -10, respect: 8 },
        },
        {
          key: 'B',
          label: 'Sacarlos a golpes tú mismo',
          reqLabel: 'Fuerza ≥ 7',
          check: (s, eff) => eff.fuerza >= 7,
          outcomeText: 'Salen volando sobre la acera. Nadie vuelve a pedirte cuota en esta manzana.',
          effects: { respect: 15, heat: 10, factions: { perros: -15 } },
        },
        {
          key: 'C',
          label: 'Negociar una tregua comercial',
          reqLabel: 'Labia ≥ 8 y 150€',
          check: (s, eff) => eff.labia >= 8 && s.cash >= 150,
          outcomeText: 'Pagas un gesto simbólico y pactas reparto de esquinas sin sangre.',
          effects: { cash: -150, moral: 10, factions: { perros: 10 }, respect: 6 },
        },
      ],
    },
    intercepcion_envio: {
      id: 'intercepcion_envio',
      title: '¡Alerta en Radar Internacional!',
      art: 'assets/art_control.jpg',
      summary: 'Tu envío transfronterizo ha sido detectado por patrullas de aduanas cerca del punto de descarga. Tienes segundos para dar una orden por radio satélite.',
      options: [
        {
          key: 'A',
          label: 'Activar manifiestos falsos y soborno en puerto',
          reqLabel: 'Inspector activo O Astucia ≥ 8',
          check: (s, eff, now) => s.police.inspectorUntil > now || eff.astucia >= 8,
          outcomeText: 'El cargamento pasa sellado como maquinaria agrícola. Cobras el 100% del envío sin perder un gramo.',
          effects: { exportOutcome: 'full', respect: 18, heat: 6 },
        },
        {
          key: 'B',
          label: 'Maniobra evasiva a ras de agua / nubes',
          reqLabel: 'Conducción ≥ 7',
          check: (s, eff) => eff.conduccion >= 7,
          outcomeText: 'Tu piloto apaga transpondedores y descarga el 80% de la carga en una cala secundaria.',
          effects: { exportOutcome: 'partial', respect: 12, heat: 14 },
        },
        {
          key: 'C',
          label: 'Soltar media carga al mar y salvar la nave',
          reqLabel: 'Sin requisito (salvas 50%)',
          check: () => true,
          outcomeText: 'Se pierde la mitad del lote en el océano, pero salvas el vehículo y a tu tripulación.',
          effects: { exportOutcome: 'half', respect: 5, heat: 18 },
        },
      ],
    },
  };

  IC.Catalog = {
    ERAS,
    RANKS,
    STATS_META,
    BUILDINGS,
    WEED_QUALITIES,
    WEED_LINEAGES,
    GROW_ENVIRONMENTS,
    GROW_DRYING_UPGRADES,
    GROW_FERTILIZERS,
    GROW_REMEDIES,
    GROW_DISEASES,
    GROW_EQUIPMENT,
    getSeedPrice,
    GROW_STAGES,
    GROW_PLOTS,
    GROW_TRAINING,
    GROW_TRAINING_WINDOW,
    GROW_RIPENESS,
    WEED_STRAINS,
    evaluateGrowMatch,
    CONTRABAND_CATALOG,
    UNDERWORLD_CONTACTS,
    SIDE_ERRAND_TEMPLATES,
    CAMOUFLAGE_METHODS,
    getStreetPricePerGram,
    getWholesaleCost,
    getTrustTierInfo,
    getDealerOfferPrice,
    STREET_EMPLOYERS,
    STREET_LOCATIONS,
    DAY_PHASES,
    WEED_KNOWLEDGE_META,
    INITIAL_KNOWN_CONTACTS,
    REFERRAL_POOL,
    TRAP_TEMPLATES,
    STREET_HUSTLES,
    JOB_TEMPLATES,
    POLICE_CONTACTS,
    POLICE_OPS,
    FACTIONS,
    DISTRICTS,
    HENCHMAN_ROLES,
    HENCHMAN_TRAITS,
    HENCHMAN_NAMES,
    EXPORT_VEHICLES,
    EXPORT_ORIGIN,
    EXPORT_DESTINATIONS,
    NARRATIVE_EVENTS,
  };
})(window);
