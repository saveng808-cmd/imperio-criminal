// Imperio Criminal — data/genes.js
// Lo que se hereda al cruzar semillas: los rasgos, qué variedad de Nico guarda cada uno, el semillero y la fama.
// Las reglas están en core/breed.js.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  // Lo que cambia cada rasgo. price: €/g · time: lo que tarda · grams: cosecha · quality: puntos de calidad ·
  // sick: riesgo de plagas · dry: lo rápido que pierde el agua · heat: calor al plantar
  const TRAITS = {
    golosa: { name: 'Golosa', does: 'Sabe tan bien que se paga un 8 % más.', price: 1.08 },
    potente: { name: 'Potente', does: 'Pega fuerte: se paga un 10 % más.', price: 1.1 },
    cargada: { name: 'Cargada', does: 'Da un 15 % más de cosecha.', grams: 1.15 },
    rapida: { name: 'Rápida', does: 'Tarda un 12 % menos.', time: 0.88 },
    resinosa: { name: 'Resinosa', does: 'Suelta más resina: sale de mejor calidad.', quality: 4 },
    dura: { name: 'Dura', does: 'La mitad de plagas y aguanta más sin agua.', sick: 0.5, dry: 0.85 },
    discreta: { name: 'Discreta', does: 'Casi no huele: menos calor al plantarla.', heat: -2 },
  };
  const MOST = 3; // Rasgos que caben en una planta

  // El rasgo que guarda cada variedad de Nico. En ella no se nota: sale en sus hijas
  const CARRIES = {
    afghan: 'resinosa',
    hindu_kush: 'dura',
    bubba_kush: 'golosa',
    granddaddy_purple: 'golosa',
    master_kush: 'discreta',
    northern_lights: 'rapida',
    pakistan_valley: 'resinosa',
    blueberry: 'golosa',
    mazar: 'cargada',
    shiskaberry: 'potente',
    thai: 'potente',
    colombian_gold: 'cargada',
    acapulco_gold: 'potente',
    durban_poison: 'dura',
    panama_red: 'resinosa',
    malawi: 'potente',
    swazi_gold: 'cargada',
    jamaican_pearl: 'golosa',
    lambs_bread: 'discreta',
    mexican_sativa: 'rapida',
    og_kush: 'dura',
    white_widow: 'resinosa',
    jack_herer: 'potente',
    girl_scout_cookies: 'golosa',
    blue_dream: 'cargada',
  };

  // El semillero. hours: lo que tarda un cruce · trays: cuántos a la vez · seeds: semillas que salen · aim: puedes buscar un rasgo
  const GEAR = [
    { level: 0, name: 'Sin semillero', cost: 0, trays: 0, hours: 0, seeds: 0, desc: 'Para cruzar dos variedades hace falta un semillero.' },
    { level: 1, name: 'Semillero de ventana', cost: 120, trays: 1, hours: 24, seeds: 2, desc: 'Un cruce cada vez. Tarda un día y salen 2 semillas.' },
    { level: 2, name: 'Semillero con manta de calor', cost: 450, trays: 2, hours: 14, seeds: 4, desc: 'Dos cruces a la vez, en 14 horas y con 4 semillas.' },
    { level: 3, name: 'Mesa de genética', cost: 2800, trays: 3, hours: 8, seeds: 6, aim: true, era: 1, desc: 'Tres a la vez, en 8 horas y con 6 semillas. Y puedes buscar el rasgo que quieras.' },
  ];

  // Lo conocida que es una variedad tuya. from: puntos de fama (0 a 100) · price: lo que sube su precio
  const FAME = [
    { from: 0, name: 'No la conoce nadie', price: 1 },
    { from: 20, name: 'Se empieza a hablar de ella', price: 1.06 },
    { from: 50, name: 'La piden por su nombre', price: 1.12 },
    { from: 100, name: 'Famosa en toda la ciudad', price: 1.2 },
  ];

  // Con esto se saluda o se contesta en los chats: de nombre liaría a cualquiera
  const TAKEN = 'eso esa ese esto esta este algo todo toda todos nadie nunca siempre bueno bien mal mucho poco una uno dos tres con sin para pero como que cuando donde pues igual entonces vamos quien hola buenas ey oye vale venga hermano tío tía bro nada gracias perdona claro hecho trato mira espera hoy mañana tarde noche luego ahora solo tengo tienes quiero quería quedamos hierba maría porro mala neutra buena excelente top índica sativa híbrida calle piso barrio dinero gramo gramos euros semilla kilo kilos madre vaya puede madremía genial brutal'.split(' ');

  // Para proponer nombre cuando no se te ocurre ninguno
  const WORDS = {
    indica: ['Persiana', 'Siesta', 'Medianoche', 'Terciopelo', 'Sótano', 'Luna Baja'],
    sativa: ['Azotea', 'Mediodía', 'Solana', 'Levante', 'Verbena', 'Relámpago'],
    hibrida: ['Portal', 'Farola', 'Soportal', 'Barrio Alto', 'Descampado', 'Callejón'],
  };

  IC.Genes = { TRAITS, MOST, CARRIES, GEAR, FAME, TAKEN, WORDS };
})(window);
