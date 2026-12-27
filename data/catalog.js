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
      goalHint: 'Compra barato, vende bien y cumple tus metas. Con 1.800 €, 200 de respeto y tres cosechas tuyas montas tu propio cártel, si El Tuerto te deja.',
    },
    {
      id: 1,
      key: 'banda',
      name: 'Era II · Banda de Barrio',
      subtitle: 'Tu propio nombre en la calle',
      goalHint: 'Cumple las metas de tu camino, amplía el local a nivel 2 y llega a 400 de respeto. Entonces podrás dar el salto a toda la ciudad.',
    },
    {
      id: 2,
      key: 'cartel',
      name: 'Era III · Cártel Regional',
      subtitle: 'Dominio de ciudad y producción',
      goalHint: 'Domina distritos, soborna mandos policiales, amplía el local a nivel 3 y hazte respetar para abrir Rutas Internacionales.',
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
    { minRespect: 20, title: 'Pasador de Barrio' },
    { minRespect: 90, title: 'Jefe de Bloque' },
    { minRespect: 200, title: 'Capo Local', era: 1 }, // Desde esa era, como poco este
    { minRespect: 400, title: 'Señor de la Frontera', era: 2 },
    { minRespect: 800, title: 'Patrón del Pacífico', era: 3 },
    { minRespect: 1400, title: 'El Patrón (Zar Global)' },
  ];

  const STATS_META = {
    armas: {
      id: 'armas',
      name: 'Armas',
      desc: 'Que no te tiemble el pulso cuando algo se tuerce. Y que se lo piensen dos veces.',
    },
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

  // Los edificios de tu barrio. El primero es el local del cártel y se llama como él (IC.State.buildingName)
  const hqYield = (lvl) => 40 + Math.max(1, lvl) * 20; // Gramos que da cada planta en tu local
  const BUILDINGS = {
    garito: {
      id: 'garito',
      name: 'Tu local',
      icon: '🏛',
      maxLevel: 6,
      unlockCost: 0,
      desc: 'Aquí se planta, se guarda y se reparte. Cuanto más grande, más da cada planta, más cabe en el almacén y más gente puedes tener. Los demás edificios no pueden pasar de su nivel.',
      effectText: (lvl) => `Plantas de ${hqYield(lvl)} g · Almacén de ${6 + lvl * 6} huecos · Banda de ${1 + lvl * 3} · Policía hasta el rango ${Math.min(4, lvl)}`,
      upgradeCost: (lvl) => 950 * lvl * lvl,
      upgradeDuration: (lvl) => 60 * lvl * lvl,
    },
    garaje: {
      id: 'garaje',
      name: 'El Garaje / Hangar',
      icon: '🔧',
      maxLevel: 6,
      unlockCost: 450,
      desc: 'Aquí se guardan los coches de la empresa: uno de entrada y otro más cada dos niveles. También acorta los viajes de tu gente y aumenta lo que cargan.',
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
      effectText: (lvl) => (lvl === 0 ? 'Sin construir — Cómpralo para generar ingresos pasivos' : `${(150 * lvl).toLocaleString('es-ES', { useGrouping: 'always' })}€/h · -${lvl * 5}% Calor/h · Caja ${(1200 * lvl).toLocaleString('es-ES', { useGrouping: 'always' })}€`),
      upgradeCost: (lvl) => 750 * lvl * lvl,
      upgradeDuration: (lvl) => 55 * lvl * lvl,
    },
    enfermeria: {
      id: 'enfermeria',
      name: 'El laboratorio',
      icon: '✚',
      maxLevel: 6,
      unlockCost: 1500,
      desc: 'Por delante, una clínica de barrio. Por detrás, mesas para tus químicos. Con cada nivel cabe una mesa más, hasta cuatro, y tu gente y tú os curáis antes.',
      effectText: (lvl) => `${lvl < 2 ? 'Una mesa' : `${Math.min(4, lvl)} mesas`} · Las heridas duran un ${Math.min(60, Math.max(1, lvl) * 10)} % menos`,
      upgradeCost: (lvl) => 1200 * lvl * lvl,
      upgradeDuration: (lvl) => 55 * lvl * lvl,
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
        qualityPts: 0,
        yieldMult: 1.0,
        desc: 'Una caja de cartón y paciencia. Tarda y se pierde calidad por el camino.',
      },
      {
        level: 1,
        name: 'Deshumidificador y Armario Secador',
        icon: '💨',
        cost: 130,
        dryVMins: 9 * 60, // 9h virtuales
        qualityPts: 4,
        yieldMult: 1.08,
        desc: 'Seca en 9 h con la humedad controlada: sale mejor y pierde menos peso (+8% gramos).',
      },
      {
        level: 2,
        name: 'Cámara Curadora Automática',
        icon: '⚙️',
        cost: 480,
        dryVMins: 6 * 60, // 6h virtuales
        qualityPts: 8,
        yieldMult: 1.18,
        desc: 'Seca y cura en 6 h como los profesionales: la calidad que tenía la planta se queda dentro. +18% gramos.',
      },
    ],
    outdoor: [
      {
        level: 0,
        name: 'Secado básico en el suelo',
        icon: '🪨',
        cost: 0,
        dryVMins: 16 * 60, // 16h virtuales
        qualityPts: 0,
        yieldMult: 1.0,
        desc: 'Al raso y en el suelo. Tarda y se pierde calidad por el camino.',
      },
      {
        level: 1,
        name: 'Cuerdas de Secado al Aire',
        icon: '🪢',
        cost: 100,
        dryVMins: 10 * 60, // 10h virtuales
        qualityPts: 4,
        yieldMult: 1.08,
        desc: 'Las ramas cuelgan boca abajo y secan por igual en 10 h: sale mejor y pierde menos peso (+8% gramos).',
      },
      {
        level: 2,
        name: 'Cobertizo con Cuerdas y Ventilación',
        icon: '🏚',
        cost: 390,
        dryVMins: 7 * 60, // 7h virtuales
        qualityPts: 8,
        yieldMult: 1.18,
        desc: 'A la sombra y con corriente de aire, en 7 h: la calidad que tenía la planta se queda dentro. +18% gramos.',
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
      qualityPts: -12,
      desc: 'El más barato: dispara la producción (+45% gramos), pero sacrifica la calidad. Para vender mucho y barato.',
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
      cost: 60,
      yieldMult: 1.05,
      timeMult: 1.25,
      qualityPts: 8,
      desc: 'El más caro: alimento lento (+25% tiempo de espera) que sube la calidad. En una planta que ha salido fuerte es donde luce.',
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
      category: 'Regadera',
      icon: '💧',
      tiers: [
        { level: 0, name: 'Sin regadera', cost: 0, careBonus: 0, dryRateMult: 1.0, minHydFloor: 0, desc: 'Necesitas comprar al menos una regadera básica en el Grow Shop para poder cultivar.' },
        { level: 1, name: 'Regadera Básica', cost: 18, careBonus: 0, steadyCare: 10, dryRateMult: 1.0, minHydFloor: 0, desc: 'Desbloquea el riego de plantas (Interior y Exterior).' },
        { level: 2, name: 'Regadera de Ducha Fina', cost: 75, careBonus: 1, steadyCare: 17, dryRateMult: 0.85, minHydFloor: 0, desc: 'Cada riego cuida más, la humedad dura un 15% más y puedes regar todas las plantas a la vez.' },
        { level: 3, name: 'Riego por Goteo Programado', cost: 260, careBonus: 2, steadyCare: 30, dryRateMult: 0.65, minHydFloor: 18, desc: 'La planta se cuida casi sola: la humedad dura un 35% más, nunca baja del 18% y cada riego cuenta más.' },
      ],
    },
    pots: {
      id: 'pots',
      category: 'Maceta',
      icon: '🪴',
      tiers: [
        { level: 0, name: 'Sin macetas', cost: 0, yieldMult: 1.0, qualityPts: 0, diseaseMult: 1.0, desc: 'Necesitas macetas y tierra del Grow Shop para poder plantar en Interior.' },
        { level: 1, name: 'Macetas y Tierra Básica', cost: 25, yieldMult: 1.0, qualityPts: 0, diseaseMult: 1.0, desc: 'Desbloquea el cultivo en maceta dentro de casa.' },
        { level: 2, name: 'Macetas de Tela Air-Pot', cost: 110, yieldMult: 1.18, qualityPts: 2, diseaseMult: 0.8, desc: 'Las raíces respiran: +18% cosecha, algo más de calidad y -20% riesgo de plagas.' },
        { level: 3, name: 'Macetas Hidro Inteligentes', cost: 380, yieldMult: 1.35, qualityPts: 5, diseaseMult: 0.62, desc: 'Agua y alimento justos: +35% cosecha, más calidad y -38% riesgo de plagas.' },
      ],
    },
    lights: {
      id: 'lights',
      category: 'Armario y luz',
      icon: '💡',
      tiers: [
        { level: 0, name: 'Sin armario ni focos', cost: 0, timeMult: 1.0, qualityPts: 0, heatMod: 0, desc: 'Sin armario y sin luz no crece nada. Los tiene Nico en el Grow Shop.' },
        { level: 1, name: 'Armario + Lámpara LED', cost: 45, timeMult: 1.0, qualityPts: 0, heatMod: 0, desc: 'Montas el armario y ya puedes plantar dentro.' },
        { level: 2, name: 'Panel LED Full Spectrum', cost: 190, timeMult: 0.86, qualityPts: 4, heatMod: 0, desc: 'La planta tarda un 14% menos y sale mejor.' },
        { level: 3, name: 'Focos LED Pro + Filtro Carbón', cost: 680, timeMult: 0.76, qualityPts: 8, heatMod: -1, desc: 'Tarda un 24% menos y sale bastante mejor. El filtro se come el olor: -1% Calor al plantar.' },
      ],
    },
    // Desde aquí, lo que solo tiene sentido en un local propio
    fan: {
      id: 'fan',
      category: 'Ventilador',
      icon: '🌀',
      tiers: [
        { level: 0, name: 'Sin ventilador', cost: 0, timeMult: 1.0, qualityPts: 0, diseaseMult: 1.25, desc: 'Con tres armarios juntos el aire se carga. Sin ventilador no se puede plantar aquí.' },
        { level: 1, name: 'Ventilador de pinza', cost: 35, timeMult: 1.0, qualityPts: 0, diseaseMult: 1.0, desc: 'Mueve el aire del armario. Lo justo para que la planta respire.' },
        { level: 2, name: 'Extractor silencioso', cost: 140, timeMult: 1.0, qualityPts: 2, diseaseMult: 0.85, desc: 'Saca el aire caliente: -15% riesgo de plagas y sale algo mejor.' },
        { level: 3, name: 'Clima controlado', cost: 420, timeMult: 0.95, qualityPts: 4, diseaseMult: 0.7, desc: 'Temperatura y humedad clavadas: -30% riesgo de plagas, sale mejor y tarda un 5% menos.' },
      ],
    },
    soil: {
      id: 'soil',
      category: 'Bancal y tierra',
      icon: '⛏',
      tiers: [
        { level: 0, name: 'Sin preparar', cost: 0, yieldMult: 1.0, qualityPts: 0, desc: 'Aquí solo hay escombros. Hace falta una pala y tierra buena para poder plantar.' },
        { level: 1, name: 'Bancal con tierra básica', cost: 35, yieldMult: 1.0, qualityPts: 0, desc: 'Preparas la tierra y ya puedes plantar al sol. Es el sitio de las sativas.' },
        { level: 2, name: 'Tierra de coco', cost: 90, yieldMult: 1.25, qualityPts: 2, desc: 'La raíz corre más: +25% cosecha y algo más de calidad.' },
        { level: 3, name: 'Tierra viva abonada', cost: 300, yieldMult: 1.5, qualityPts: 6, desc: 'La mejor tierra que hay: +50% cosecha y bastante más calidad.' },
      ],
    },
    cover: {
      id: 'cover',
      category: 'Cubierta',
      icon: '🕸',
      optional: true,
      tiers: [
        { level: 0, name: 'A la vista', cost: 0, yieldMult: 1.0, qualityPts: 0, heatMod: 0, diseaseMult: 1.0, desc: 'Cualquiera que se asome al patio ve lo que tienes.' },
        { level: 1, name: 'Malla de camuflaje', cost: 60, yieldMult: 1.08, qualityPts: 4, heatMod: -2, diseaseMult: 0.7, desc: 'Tapa las vistas y el sol fuerte: -2% Calor al plantar, -30% plagas y sale mejor.' },
        { level: 2, name: 'Invernadero oculto', cost: 260, yieldMult: 1.13, qualityPts: 7, heatMod: -3, diseaseMult: 0.42, desc: 'Bajo techo y sin que se note: -3% Calor al plantar, -58% plagas, más cosecha y mejor.' },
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

  // Dónde se puede plantar. En la Era I solo el primero de dentro; con local propio, los seis (core/rooms.js)
  const GROW_PLOTS = {
    indoor: ['indoor', 'indoor2', 'indoor3'],
    outdoor: ['outdoor', 'outdoor2', 'outdoor3'],
  };

  // Poda durante el crecimiento: una sola decisión por planta, y le cambia la forma
  const GROW_TRAINING = {
    natural: { id: 'natural', icon: '🌲', name: 'Natural', yieldMult: 1, timeMult: 1, qualityPts: 0, careCost: 0, desc: 'Sin podar' },
    topped: { id: 'topped', icon: '✂️', name: 'Podar la punta', yieldMult: 1.25, timeMult: 1.1, qualityPts: 0, careCost: 8, desc: 'Dos colas grandes: +25% gramos, tarda algo más y se estresa (-8% Cuidado)' },
    lst: { id: 'lst', icon: '🪢', name: 'Guiar las ramas', yieldMult: 1.08, timeMult: 1.05, qualityPts: 5, careCost: 0, desc: 'Más luz para todos los cogollos: sale mejor y da un 8% más' },
  };
  const GROW_TRAINING_WINDOW = { minPct: 25, maxPct: 60 };

  // Momento del corte. Una vez madura, está en su punto durante untilV minutos virtuales
  const GROW_RIPENESS = {
    early: { id: 'early', name: 'Temprana', color: '#bae6fd', qualityPts: -10, yieldMult: 0.85, resin: 'Resina todavía transparente' },
    peak: { id: 'peak', name: 'En su punto', color: '#fde68a', qualityPts: 4, yieldMult: 1, resin: 'Resina lechosa' },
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

  // Lo que vale siempre. Lo que se paga hoy sube y baja (core/market.js), y los proveedores lo notan a medias
  const basePrice = (strainId, qualityId) => (WEED_STRAINS[strainId] || WEED_STRAINS.og_kush).prices[qualityId] || 3;
  const getStreetPricePerGram = (strainId, qualityId) => IC.Market.street(strainId, basePrice(strainId, qualityId));
  const getTradePrice = (strainId, qualityId) => IC.Market.trade(strainId, basePrice(strainId, qualityId));

  // Lo que se pide por gramo en la calle. Un gramo suelto no baja de 5 €, y dos no bajan de 9, salvo que sea mala
  function fairUnit(strainId, qualityId, grams) {
    const unit = getStreetPricePerGram(strainId, qualityId);
    if (qualityId === 'mala' || grams > 2) return unit;
    return Math.max(unit, grams > 1 ? 4.5 : 5);
  }

  function getWholesaleCost(strainId, qualityId, grams) {
    const retail = getTradePrice(strainId, qualityId);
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
      desc: 'Jarabe morado que se bebe en vaso doble. Se vende todas las noches.',
    },
    extasis: {
      id: 'extasis',
      name: 'Éxtasis',
      tier: 1,
      unit: 'u',
      unitName: 'pastillas',
      icon: '💊',
      color: '#F472B6',
      bg: 'rgba(244, 114, 182, 0.18)',
      baseValue: 6,
      labLevelReq: 1,
      preferredCartel: 'tuerto',
      desc: 'Pastillas de colores con tu sello. Los viernes y los sábados no hay manos para tantas.',
    },
    mdma: {
      id: 'mdma',
      name: 'MDMA',
      tier: 1,
      unit: 'g',
      icon: '🟤',
      color: '#D9A05B',
      bg: 'rgba(217, 160, 91, 0.18)',
      baseValue: 24,
      labLevelReq: 1,
      preferredCartel: 'tuerto',
      desc: 'En bolsitas pequeñas. Poco peso y mucho dinero.',
    },
    joyas: {
      id: 'joyas',
      name: 'Joyas robadas',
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
      name: 'Cristal',
      tier: 2,
      unit: 'g',
      icon: '🧊',
      color: '#38BDF8',
      bg: 'rgba(56, 189, 248, 0.18)',
      baseValue: 45,
      labLevelReq: 2,
      preferredCartel: 'perros',
      desc: 'Demasiado caliente para venderlo en tu calle: va a otros barrios o a tus proveedores.',
    },
    cocaina: {
      id: 'cocaina',
      name: 'Cocaína',
      tier: 3,
      unit: 'g',
      icon: '❄️',
      color: '#E2E8F0',
      bg: 'rgba(226, 232, 240, 0.18)',
      baseValue: 78,
      labLevelReq: 3,
      preferredCartel: 'puerto',
      desc: 'La que más pagan en el Distrito Financiero.',
    },
    sinteticos: {
      id: 'sinteticos',
      name: 'Sintéticos',
      tier: 3,
      unit: 'g',
      icon: '🧪',
      color: '#F87171',
      bg: 'rgba(248, 113, 113, 0.18)',
      baseValue: 96,
      labLevelReq: 4,
      preferredCartel: 'perros',
      desc: 'Lo que más vale por gramo, y lo que más llama la atención.',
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
        'Oye, llevo tiempo tratando contigo y sé que eres de fiar y que no hablas de más. Te voy a abrir una puerta más seria: le pasé tu contacto a Beto "El Desguace". No mueve porros, mueve mercancía caliente de coches robados. Ojo que esto ya conlleva peligro real.',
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
        'Mira, me has demostrado que tienes cabeza y sabes guardar un secreto. Le he hablado de ti a Miki "El Cerrajero", un peso pesado del barrio en palos rápidos y fiestas privadas. Si te escribe algún día, prepárate: paga bien pero la poli le vigila de cerca.',
    },
    {
      id: 'vero_quimica',
      name: 'Vero "La Química"',
      roleTag: '🕶 Círculo Delincuente · Sintéticos y Meta',
      vouchedBy: ['nacho_poligono', 'carla_bar', 'dani_flaco'],
      minVouchTrust: 75,
      minRespect: 15,
      specialty: 'Recogidas de cristal y bolsas de laboratorio',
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

  // --- GOLPES DEL SUBMUNDO (uno cada 3 o 4 días). Cómo se juegan está en data/jobs.js ---
  const SIDE_ERRAND_TEMPLATES = [
    {
      id: 'errand_desguace_lean', fixerId: 'beto_desguace', minRespect: 6, itemId: 'purple_drank', minAmt: 2, maxAmt: 3, energyCost: 18, heatGain: 10, baseDanger: 0.28,
      title: 'Maletero caliente en el desguace',
      text: 'Me dio tu número un conocido de confianza. Acaba de entrar un coche robado con {amt} g de Purple Drank dentro, y mañana lo prensan. Si te atreves, lo sacas y se lo colocas a un cártel.',
    },
    {
      id: 'errand_desguace_coca', fixerId: 'beto_desguace', minRespect: 14, itemId: 'cocaina', minAmt: 1, maxAmt: 2, energyCost: 22, heatGain: 14, baseDanger: 0.38,
      title: 'Doble fondo vigilado',
      text: 'Trabajo serio. Hay {amt} g de cocaína en el salpicadero de un coche precintado, y alguien lo vigila a ratos. Si sale bien, los cárteles te dan un buen pellizco.',
    },
    {
      id: 'errand_cerrajero_mdma', fixerId: 'miki_cerrajero', minRespect: 10, itemId: 'mdma', minAmt: 2, maxAmt: 3, energyCost: 18, heatGain: 11, baseDanger: 0.32,
      title: 'Recogida detrás del after',
      text: 'Me aseguran que no te vas de la lengua. Un DJ se ha asustado con una patrulla y quiere soltar {amt} g de MDMA en el callejón de atrás. ¿Entras o pasas?',
    },
    {
      id: 'errand_cerrajero_joyas', fixerId: 'miki_cerrajero', minRespect: 12, itemId: 'joyas', minAmt: 1, maxAmt: 2, energyCost: 22, heatGain: 14, baseDanger: 0.4,
      title: 'Un piso vacío',
      text: 'Tengo el soplo de un piso con {amt} joyas sin registrar. El edificio tiene cámaras y alarma, ya te aviso. Si las sacas, Los del Puerto te las quitan de las manos.',
    },
    {
      id: 'errand_quimica_cristal', fixerId: 'vero_quimica', minRespect: 15, itemId: 'cristal', minAmt: 1, maxAmt: 2, energyCost: 22, heatGain: 14, baseDanger: 0.4,
      title: 'La nave del polígono',
      text: 'Me dicen que sabes moverte sin hacer ruido. En una nave donde hubo redada ayer se dejaron {amt} g de cristal. Mucho ojo con la secreta.',
    },
    {
      id: 'errand_guante_sint', fixerId: 'sandro_guante', minRespect: 22, itemId: 'sinteticos', minAmt: 1, maxAmt: 2, energyCost: 24, heatGain: 16, baseDanger: 0.44,
      title: 'La puerta de atrás del club',
      text: 'Encargo delicado: sacar {amt} g de sintéticos de un club privado antes de que llegue la inspección. Pagan rarísimo y pagan mucho.',
    },
  ];

  // --- ERA II+: TÉCNICAS DE CAMUFLAJE PARA TRANSPORTES DE GRANDES CANTIDADES EN LA CIUDAD ---
  const CAMOUFLAGE_METHODS = [
    {
      id: 'mochila',
      name: 'Mochila',
      icon: '🎒',
      cost: 0,
      maxGrams: 120,
      durationSecs: 30,
      baseRisk: 0.2,
      payoutMult: 1,
      bestDistricts: ['barrio_asfalto', 'mercado_viejo'],
      desc: 'A pie, con los apuntes de alguien encima. No cuesta nada, pero cabe poco.',
    },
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
      dealerTitle: 'Lleva toda la vida en el Barrio Sur',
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
      greeting: '¿Otra vez por aquí? Mira la mesa y dime. Quien me paga a tiempo se lleva buen precio.',
      desc: 'Camello veterano de barrio. Stock modesto pero accesible desde el Día 1. Si te ganas su confianza te fía y rebaja precios.',
      creditGrams: 5,
    },
    puerto: {
      id: 'puerto',
      name: 'Los del Puerto (Estibadores)',
      dealerName: 'Sonia "La Muellera"',
      dealerTitle: 'Descarga barcos con Los del Puerto',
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
      dealerTitle: 'Corre con Los Perros del Asfalto',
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
      desc: 'Aquí compras a los proveedores. Cuanto más te llevas de golpe, más barato te sale el gramo.',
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
      relation: 'Amigo de toda la vida',
      weedKnowledge: 'habitual',
      locationId: 'parque',
      preferredPhases: ['manana', 'tarde', 'noche'],
      minGrams: 1,
      maxGrams: 2,
      trust: 60,
      heat: 2,
      texts: [
        'Ey, soy Javi. ¿Tienes {g}g? Quedamos a las {hora} bajo El Puente, llevo {p}€ justos 🌿',
        'Oye, ¿te viene bien a las {hora} en El Puente? Pillo {g}g ({p}€).',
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
        'Buenas, a las {hora} estoy en el Callejón para pillar {g}g ({p}€).',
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
  // Quien te escribe para tenderte una trampa. Siempre pagan demasiado bien, tienen demasiada prisa o preguntan de más.
  // {f}: el contacto del que dicen venir  {g}: gramos  {p}: lo que ofrecen
  const TRAP_TEMPLATES = [
    { trapType: 'secreta', sender: 'Álvaro "Contacto"', locationId: 'callejon', grams: 4, payout: 30, text: 'Buenas, me dio tu teléfono un conocido de {f}. Necesito {g} URGENTE en el Callejón, te pago {p} si vienes ya mismo.' },
    { trapType: 'palo', sender: 'Desconocido (Sin foto)', locationId: 'parque', grams: 5, payout: 35, text: 'Vengo de parte de un colega de {f}. Trae {g} y cambio de 50€ a la zona oscura de El Puente, corre.' },
    { trapType: 'secreta', sender: 'Marcos "Cliente Nuevo"', locationId: 'callejon', grams: 3, payout: 25, text: 'Hola, me dijo {f} que vendes marihuana. ¿Puedes traer {g} exactos al Callejón ahora? Te doy {p}.' },
    { trapType: 'secreta', sender: 'Ernesto "Muy Normal"', locationId: 'esquina', grams: 4, payout: 32, text: 'Buenos días. Soy un consumidor habitual. {f} me ha facilitado su contacto. Deseo adquirir {g} de sustancia por {p}.' },
    { trapType: 'palo', sender: 'Nene', locationId: 'callejon', grams: 5, payout: 45, text: 'ey soy amigo de {f}. {g} por {p}. ven sin nadie y al fondo del todo, donde no hay luz' },
    { trapType: 'secreta', sender: 'Sandra "Universidad"', locationId: 'parque', grams: 3, payout: 26, text: 'Hola!! Me ha hablado de ti {f}. Quería {g}, pago {p}. ¿Y tú de dónde lo sacas? ¿Tienes más en casa? ¿Dónde vives?' },
    { trapType: 'palo', sender: 'Primo de alguien', locationId: 'esquina', grams: 6, payout: 60, text: 'Me manda {f}. {g}, {p}, sin regatear. Trae también lo que tengas de más, que a lo mejor me lo quedo todo.' },
    { trapType: 'secreta', sender: 'Javier "Fontanero"', locationId: 'esquina', grams: 4, payout: 34, text: 'Hola, soy fontanero, de verdad. {f} me ha dado tu número. Necesito {g} hoy mismo. Pago {p} y me haces recibo, si puede ser.' },
    { trapType: 'palo', sender: 'Número oculto', locationId: 'parque', grams: 5, payout: 50, text: '{f} dice que llevas buen material. {g} por {p}. Aparca lejos y deja el móvil en casa, que hay mucho lío.' },
    { trapType: 'secreta', sender: 'Carlota "La Nueva"', locationId: 'callejon', grams: 3, payout: 28, text: 'Hola, acabo de llegar al barrio y {f} me ha dicho que preguntara por ti. ¿{g} por {p}? Mis compañeros... mis amigos también quieren conocerte.' },
  ];

    const POLICE_CONTACTS = [
    {
      id: 'patrullero',
      name: 'Patrullero',
      requiredHq: 1,
      cost: 250,
      durationSecs: 24 * 3600,
      durationLabel: '24h',
      benefit: 'Las patrullas de la calle no te paran, y en tus encargos no te encuentras controles.',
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
    { id: 'muelles_sur', name: 'Muelles del Sur', faction: 'puerto', maxDailyTax: 450, desc: 'Contenedores nocturnos y aduanas permeables.' },
    { id: 'distrito_financiero', name: 'Distrito Financiero', faction: 'firma', maxDailyTax: 800, desc: 'Despachos blindados y blanqueo de capitales.' },
    { id: 'barrio_asfalto', name: 'Barrio del Asfalto', faction: 'perros', maxDailyTax: 400, desc: 'Tu antiguo barrio: esquinas, talleres y peaje callejero.' },
    { id: 'suburbio_digital', name: 'Suburbio Tecnológico', faction: 'fantasmas', maxDailyTax: 600, desc: 'Servidores en sótanos y pasaportes falsos.' },
    { id: 'mercado_viejo', name: 'Mercado Viejo', faction: 'puerto', maxDailyTax: 500, desc: 'Almacenes de contrabando y subastas privadas.' },
    { id: 'zona_industrial', name: 'Zona Industrial', faction: 'perros', maxDailyTax: 700, desc: 'Naves de empaquetado y pistas clandestinas.' },
  ];

  // Los oficios de tu gente. wage: lo que cobra al día al empezar; cut: lo que se queda (%) de lo que vende o reparte.
  // Cómo es cada uno y lo que contesta está en data/staff.js
  const HENCHMAN_ROLES = {
    jardinero: { id: 'jardinero', name: 'Jardinero', nameF: 'Jardinera', group: 'Jardineros', bonusDesc: 'Cuida tus plantas: riega, cura, corta, pone a secar y vuelve a plantar con tus semillas.', hireBaseCost: 180, wage: 45 },
    chaval: { id: 'chaval', name: 'Chaval del barrio', nameF: 'Chavala del barrio', group: 'Chavales del barrio', bonusDesc: 'Vende lo que hay en el almacén a tus contactos y por el barrio.', hireBaseCost: 90, wage: 0, cut: 20 },
    conductor: { id: 'conductor', name: 'Repartidor', nameF: 'Repartidora', group: 'Repartidores', bonusDesc: 'Lleva cargas grandes a otros barrios.', hireBaseCost: 260, wage: 35, cut: 10 },
    quimico: { id: 'quimico', name: 'Químico', nameF: 'Química', group: 'Químicos', bonusDesc: 'Hace otras drogas en tu laboratorio. A cada uno se le da bien una.', hireBaseCost: 420, wage: 110 },
    contable: { id: 'contable', name: 'Contable', group: 'Contables', bonusDesc: 'Lleva las cuentas, recoge el dinero de todos y le paga a la policía.', hireBaseCost: 400, wage: 60 },
    maton: { id: 'maton', name: 'Matón', nameF: 'Matona', group: 'Matones', bonusDesc: 'Va con los chavales para que no les roben. Suma 2 de Fuerza.', hireBaseCost: 320, wage: 40 },
    hacker: { id: 'hacker', name: 'Hacker', group: 'Hackers', bonusDesc: 'Lleva las cámaras: tu gente se relaja menos y la policía se entera de menos.', hireBaseCost: 380, wage: 50 },
  };

  const HENCHMAN_TRAITS = {
    leal: { id: 'leal', name: 'Leal', desc: 'Aguanta mucho y no se vende fácil.' },
    codicioso: { id: 'codicioso', name: 'Codicioso', nameF: 'Codiciosa', desc: 'Trae un poco más de dinero, pero siempre quiere más.' },
    impulsivo: { id: 'impulsivo', name: 'Impulsivo', nameF: 'Impulsiva', desc: 'Suma 1 de Fuerza. Se mete en peleas y llama la atención de la policía.' },
    ex_policia: { id: 'ex_policia', name: 'Ex-policía', desc: 'Se sabe los trucos y casi nunca cae. Lleva mal la crueldad.' },
  };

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

  // --- EVENTOS NARRATIVOS ---
  const NARRATIVE_EVENTS = {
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
    getTradePrice,
    fairUnit,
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
    POLICE_CONTACTS,
    POLICE_OPS,
    FACTIONS,
    DISTRICTS,
    HENCHMAN_ROLES,
    hqYield,
    HENCHMAN_TRAITS,
    EXPORT_VEHICLES,
    EXPORT_ORIGIN,
    EXPORT_DESTINATIONS,
    NARRATIVE_EVENTS,
  };
})(window);
