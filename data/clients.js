// Imperio Criminal — data/clients.js
// Base ampliada de clientes. Se suma a los 10 originales de catalog.js: cualquiera puede llegar
// recomendado por alguien de tu agenda, y los de respeto 0 pueden tocarte al empezar según la seed.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const C = IC.Catalog;

  const KNOW = { n: 'novato', h: 'habitual', e: 'entendido' };
  const LOC = { p: 'parque', c: 'callejon', e: 'esquina' };
  const PHASE = { m: 'manana', t: 'tarde', n: 'noche', d: 'madrugada' };

  // [id, nombre, sexo, relación, conocimiento, lugar, horario, g mín, g máx, calor, respeto mínimo]
  const ROWS = [
    // --- Barrio: pueden ser tus primeros conocidos ---
    ['toni_panadero', 'Toni "Harinas"', 'm', 'Panadero de la esquina', 'h', 'e', 'mt', 1, 2, 1, 0],
    ['lucia_patin', 'Lucía "Patines"', 'f', 'Repartidora en patinete', 'h', 'p', 'mt', 1, 3, 1, 0],
    ['abuelo_paco', 'Paco "El Abuelo"', 'm', 'Jubilado del 1ºA', 'e', 'e', 'm', 1, 2, 1, 0],
    ['ines_peluquera', 'Inés "Tijeras"', 'f', 'Peluquera del barrio', 'n', 'e', 'mt', 1, 2, 1, 0],
    ['chema_basket', 'Chema "Triple"', 'm', 'Juega en la cancha', 'h', 'p', 'tn', 1, 3, 2, 0],
    ['noe_tattoo', 'Noe "Tinta"', 'f', 'Aprendiz de tatuadora', 'e', 'c', 'tn', 1, 3, 2, 0],
    ['willy_skate', 'Willy "Ollie"', 'm', 'Skater del puente', 'h', 'p', 'tn', 1, 2, 2, 0],
    ['pili_kiosco', 'Pili (Kiosco)', 'f', 'Lleva el kiosco', 'n', 'e', 'mt', 1, 2, 1, 0],
    ['oscar_gym', 'Óscar "Proteína"', 'm', 'Monitor del gimnasio', 'n', 'c', 'mt', 1, 3, 1, 0],
    ['yoli_super', 'Yoli (Súper)', 'f', 'Cajera del súper', 'h', 'e', 'tn', 1, 3, 1, 0],
    ['tito_moto', 'Tito "Escape"', 'm', 'Siempre con la moto', 'h', 'c', 'tn', 2, 3, 2, 0],
    ['bea_vecina', 'Bea (5ºC)', 'f', 'Vecina de arriba', 'n', 'e', 'tn', 1, 2, 1, 0],
    ['rafa_guitarra', 'Rafita "Seis Cuerdas"', 'm', 'Músico callejero', 'e', 'p', 'tn', 1, 3, 2, 0],
    ['samu_insti', 'Samu "El Largo"', 'm', 'Antiguo compañero de clase', 'h', 'p', 'mtn', 1, 2, 1, 0],
    ['gema_yoga', 'Gema (Yoga)', 'f', 'Profesora de yoga', 'e', 'p', 'm', 1, 3, 1, 0],
    ['lolo_fruta', 'Lolo "Sandías"', 'm', 'Frutero del mercado', 'h', 'e', 'm', 2, 3, 1, 0],
    ['dario_pizza', 'Darío (Pizzas)', 'm', 'Repartidor nocturno', 'h', 'c', 'n', 1, 3, 2, 0],
    ['vane_bingo', 'Vane "Línea"', 'f', 'Trabaja en el bingo', 'n', 'c', 'tn', 1, 3, 2, 0],
    ['jon_becario', 'Jon "El Becario"', 'm', 'Becario explotado', 'n', 'e', 'tn', 1, 2, 1, 0],
    // --- Recomendados tempranos ---
    ['alba_uni', 'Alba (Bellas Artes)', 'f', 'Estudiante de arte', 'h', 'p', 'mt', 2, 4, 2, 2],
    ['hugo_dron', 'Hugo "Dron"', 'm', 'Friki de los drones', 'e', 'p', 'tn', 2, 4, 2, 2],
    ['maite_flores', 'Maite (Floristería)', 'f', 'Sabe mucho de plantas', 'e', 'e', 'mt', 2, 4, 1, 3],
    ['pablo_taxi', 'Pablo "Taxímetro"', 'm', 'Taxista de noche', 'h', 'c', 'n', 2, 4, 3, 3],
    ['raquel_enf', 'Raquel (Turno de noche)', 'f', 'Enfermera', 'h', 'e', 'mn', 2, 4, 2, 4],
    ['charly_dj', 'Charly "Vinilo"', 'm', 'DJ de garitos', 'e', 'c', 'tn', 3, 5, 3, 4],
    ['nuria_foto', 'Nuria "Flash"', 'f', 'Fotógrafa de bodas', 'n', 'p', 'tn', 2, 4, 2, 5],
    ['manu_obra', 'Manu "Andamio"', 'm', 'Albañil', 'h', 'e', 'mt', 3, 5, 2, 5],
    ['iker_surf', 'Iker "Olas"', 'm', 'Vive en una furgoneta', 'e', 'p', 'mt', 3, 5, 2, 6],
    ['silvia_teatro', 'Silvia (Teatro)', 'f', 'Actriz de microteatro', 'h', 'c', 'tn', 2, 5, 2, 6],
    ['fran_barbas', 'Fran "Barbas"', 'm', 'Barbero moderno', 'e', 'c', 'mt', 3, 5, 2, 7],
    ['eli_camping', 'Eli "Tienda"', 'f', 'Monitora de montaña', 'h', 'p', 'mt', 3, 6, 2, 7],
    ['santi_poker', 'Santi "Farol"', 'm', 'Monta timbas en casa', 'h', 'c', 'n', 3, 6, 3, 8],
    // --- Clientes medios ---
    ['adri_streamer', 'Adri (Streamer)', 'm', 'Directos hasta las tantas', 'n', 'e', 'nd', 3, 6, 2, 9],
    ['monica_abogada', 'Mónica (Bufete)', 'f', 'Abogada muy discreta', 'e', 'e', 'tn', 3, 6, 2, 10],
    ['curro_ganadero', 'Curro "El del Pueblo"', 'm', 'Baja los viernes', 'h', 'p', 'mt', 5, 8, 3, 10],
    ['tamara_club', 'Tamara (Guardarropa)', 'f', 'Trabaja en una sala', 'h', 'c', 'nd', 4, 7, 3, 11],
    ['beltran_pijo', 'Beltrán "Náuticos"', 'm', 'Niño bien del centro', 'n', 'p', 'tn', 4, 8, 3, 12],
    ['rosa_rastro', 'Rosa (Rastro)', 'f', 'Puesto de antigüedades', 'e', 'e', 'm', 4, 7, 2, 12],
    ['kevin_rap', 'Kevin "Barras"', 'm', 'Rapero con maqueta', 'e', 'c', 'tn', 4, 8, 3, 13],
    ['lorena_airbnb', 'Lorena (Pisos)', 'f', 'Alquila a turistas', 'n', 'e', 'mt', 5, 8, 3, 14],
    ['guille_chef', 'Guille "Cuchillo"', 'm', 'Jefe de cocina', 'e', 'c', 'tn', 5, 8, 3, 15],
    ['irene_gestora', 'Irene (Gestoría)', 'f', 'Lleva cuentas ajenas', 'h', 'e', 'mt', 4, 8, 2, 16],
    ['mauro_barco', 'Mauro "Ancla"', 'm', 'Marinero de paso', 'h', 'p', 'nd', 5, 9, 3, 17],
    ['diana_rave', 'Diana "Láser"', 'f', 'Organiza raves', 'e', 'p', 'nd', 6, 10, 4, 18],
    ['nico_futbol', 'Nico "Lateral"', 'm', 'Futbolista de Tercera', 'n', 'p', 'tn', 5, 9, 3, 19],
    // --- Clientes grandes ---
    ['ruth_galeria', 'Ruth (Galería)', 'f', 'Vende arte raro', 'e', 'c', 'tn', 6, 10, 3, 21],
    ['peque_poligono', '"El Peque"', 'm', 'Mide dos metros', 'h', 'c', 'nd', 7, 12, 5, 23],
    ['victor_hotel', 'Víctor (Recepción)', 'm', 'Conserje de hotel', 'n', 'e', 'nd', 6, 11, 4, 25],
    ['aina_festival', 'Aina "Pulsera"', 'f', 'Producción de festivales', 'h', 'p', 'tn', 8, 13, 4, 27],
    ['marcelo_moda', 'Marcelo (Pasarela)', 'm', 'Estilista de famosos', 'n', 'c', 'tn', 7, 12, 4, 29],
    ['rebeca_casino', 'Rebeca "Ruleta"', 'f', 'Crupier', 'e', 'c', 'nd', 8, 13, 4, 31],
    ['ivan_concesion', 'Iván (Coches)', 'm', 'Concesionario', 'h', 'e', 'mt', 8, 14, 4, 33],
    ['celia_podcast', 'Celia (Podcast)', 'f', 'Tertulias sin censura', 'e', 'p', 'tn', 8, 13, 3, 35],
    ['el_noruego', '"El Noruego"', 'm', 'Nadie sabe su nombre', 'e', 'p', 'nd', 10, 15, 5, 37],
    ['patri_socia', 'Patri (Club privado)', 'f', 'Socia de un club', 'e', 'c', 'tn', 10, 16, 4, 40],
    ['ramon_cazador', 'Ramón "Montería"', 'm', 'Finca en la sierra', 'h', 'p', 'm', 10, 16, 4, 43],
    ['olga_yate', 'Olga (Puerto deportivo)', 'f', 'Fiestas en barco', 'n', 'p', 'tn', 12, 18, 5, 46],
    ['los_mellizos', '"Los Mellizos"', 'm', 'Siempre vienen los dos', 'h', 'c', 'nd', 12, 20, 6, 50],
  ];

  const extra = ROWS.map((r) => ({
    id: r[0],
    name: r[1],
    female: r[2] === 'f',
    relation: r[3],
    weedKnowledge: KNOW[r[4]],
    locationId: LOC[r[5]],
    preferredPhases: r[6].split('').map((x) => PHASE[x]),
    minGrams: r[7],
    maxGrams: r[8],
    heat: r[9],
    minRespect: r[10],
    trust: 45,
    texts: [],
  }));

  // Los originales también pueden llegar como recomendados si la seed no los puso en tu agenda
  const WOMEN = ['carla_bar', 'marga_barrio', 'sofia_uni'];
  const originals = C.INITIAL_KNOWN_CONTACTS.map((c) => Object.assign({ minRespect: 0, female: WOMEN.includes(c.id) }, c));
  C.STARTER_POOL = originals.concat(extra.filter((c) => c.minRespect === 0));
  extra.concat(originals).forEach((c) => C.REFERRAL_POOL.push(c));

  const byId = {};
  C.REFERRAL_POOL.forEach((c) => {
    byId[c.id] = c;
  });
  // Cómo vive cada uno: [dinero 1-4, cobra cada X días, días que le dura una compra, hora a la que suele pillar, rutina]
  const LIFE = {
    javi_bmx: [1, 1, 0.8, 17, 'Hace recados con la bici y vive al día'],
    dani_flaco: [1, 7, 1.1, 12, 'Cobra el paro y sale poco de casa'],
    carla_bar: [2, 1, 1.2, 23, 'Vive de las propinas del bar'],
    ruben_taller: [2, 5, 1.1, 13.5, 'Cierra el taller a mediodía'],
    marga_barrio: [1, 5, 1.6, 20, 'Solo fuma al acabar el día'],
    sofia_uni: [1, 7, 2.2, 15, 'Pilla para medio piso de estudiantes'],
    el_chino: [3, 3, 1.4, 19, 'Mueve negocios que no cuenta'],
    nacho_poligono: [3, 5, 1.6, 21, 'Reparte entre los del polígono'],
    sergio_pub: [2, 5, 1.8, 22, 'Pilla antes de abrir la sala'],
    kiko_after: [4, 3, 1.7, 25, 'Abastece su propio after'],
    toni_panadero: [2, 5, 1.3, 13, 'Se levanta a las cuatro a hornear'],
    lucia_patin: [1, 1, 0.8, 16, 'Reparte por turnos y cobra al día'],
    abuelo_paco: [2, 7, 1.8, 11, 'Fuma en el banco tras el paseo'],
    ines_peluquera: [2, 5, 1.7, 14.5, 'Libra un rato al cerrar la peluquería'],
    chema_basket: [1, 3, 0.9, 19, 'Entrena todas las tardes'],
    noe_tattoo: [2, 3, 1, 20.5, 'Cobra por tatuaje'],
    willy_skate: [1, 7, 0.9, 18, 'Vive con sus padres y tira de paga'],
    pili_kiosco: [2, 1, 1.6, 13.5, 'Hace caja al mediodía'],
    oscar_gym: [2, 5, 2, 15, 'Se cuida entre semana'],
    yoli_super: [1, 7, 1.2, 21.5, 'Sale tarde del súper'],
    tito_moto: [2, 3, 1, 18.5, 'Hace chapuzas con motos'],
    bea_vecina: [2, 7, 2, 21, 'Fuma en la terraza por la noche'],
    rafa_guitarra: [1, 1, 0.8, 21, 'Gasta lo que saca tocando'],
    samu_insti: [1, 3, 1, 19, 'Enlaza trabajos de dos días'],
    gema_yoga: [3, 5, 2.2, 12, 'Fuma poco, pero bueno'],
    lolo_fruta: [2, 1, 1.3, 13, 'Recoge el puesto a la una'],
    dario_pizza: [1, 1, 0.9, 24, 'Pilla al terminar el reparto'],
    vane_bingo: [2, 5, 1.4, 22, 'Turno de tarde en el bingo'],
    jon_becario: [1, 7, 1.8, 20, 'Cobra tarde y mal'],
    alba_uni: [1, 7, 1.5, 16, 'Pinta por las tardes'],
    hugo_dron: [3, 3, 1.4, 19.5, 'Graba con drones por encargo'],
    maite_flores: [3, 5, 1.8, 14, 'Cierra la floristería a las dos'],
    pablo_taxi: [2, 1, 1.2, 23, 'Hace noches en el taxi'],
    raquel_enf: [3, 7, 2, 10, 'Pilla al salir de la guardia'],
    charly_dj: [2, 3, 1.1, 22, 'Cobra por bolo'],
    nuria_foto: [3, 7, 2.4, 18, 'Trabaja sobre todo los findes'],
    manu_obra: [2, 5, 1.1, 18.5, 'Sale de la obra a las seis'],
    iker_surf: [1, 3, 1, 12, 'Aparece y desaparece con la furgoneta'],
    silvia_teatro: [1, 3, 1.3, 23, 'Pilla después de la función'],
    fran_barbas: [3, 3, 1.3, 15, 'Come a las tres en la barbería'],
    eli_camping: [2, 5, 2.3, 13, 'Se lleva para los fines de semana'],
    santi_poker: [3, 3, 1.5, 22, 'Reparte en la timba'],
    adri_streamer: [3, 7, 1.3, 25, 'En directo hasta las tantas'],
    monica_abogada: [4, 7, 2.3, 20, 'Solo tras cerrar el bufete'],
    curro_ganadero: [3, 7, 3, 13, 'Baja del pueblo de vez en cuando'],
    tamara_club: [2, 3, 1.3, 26, 'Pilla en su descanso de la sala'],
    beltran_pijo: [4, 7, 1.8, 19, 'Vive del dinero de su familia'],
    rosa_rastro: [2, 3, 2, 12, 'Depende de lo que venda en el puesto'],
    kevin_rap: [2, 3, 1.2, 21, 'Graba con toda la cuadrilla'],
    lorena_airbnb: [3, 5, 2, 13, 'Se lo sube a sus huéspedes'],
    guille_chef: [3, 5, 1.4, 20.5, 'Pilla antes del servicio de cena'],
    irene_gestora: [3, 7, 1.8, 15, 'Sale de la gestoría a las tres'],
    mauro_barco: [3, 5, 1.9, 24, 'En tierra solo unos días'],
    diana_rave: [3, 3, 1.6, 25, 'Compra para sus fiestas'],
    nico_futbol: [3, 7, 2.2, 19, 'Pilla después de entrenar'],
    ruth_galeria: [4, 5, 2, 20, 'Invita en las inauguraciones'],
    peque_poligono: [3, 3, 1.5, 24, 'Lo reparte entre su gente'],
    victor_hotel: [3, 5, 1.7, 25, 'Consigue de todo a los clientes del hotel'],
    aina_festival: [3, 7, 2.4, 21, 'Pilla para todo el equipo'],
    marcelo_moda: [4, 3, 1.9, 20, 'Siempre entre desfiles'],
    rebeca_casino: [4, 3, 1.7, 26, 'Sale del casino de madrugada'],
    ivan_concesion: [4, 5, 2, 14, 'Aprovecha la hora de comer'],
    celia_podcast: [3, 5, 1.8, 19, 'Pilla antes de grabar'],
    el_noruego: [4, 7, 2, 25, 'Paga y no habla'],
    patri_socia: [4, 5, 1.7, 21, 'Lleva género a su club'],
    ramon_cazador: [4, 7, 3, 11, 'Sube a la finca con amigos'],
    olga_yate: [4, 7, 2.2, 20, 'Prepara sus fiestas en el barco'],
    los_mellizos: [4, 3, 1.6, 24, 'Compran a medias para revender'],
  };
  const life = {};
  Object.keys(LIFE).forEach((id) => {
    const [money, payEvery, lasts, hour, routine] = LIFE[id];
    life[id] = { money, payEvery, lasts, hour, routine };
  });
  C.getClientLife = (id) => (Object.prototype.hasOwnProperty.call(life, id) ? life[id] : null);

  C.getClientDef = (id) => (Object.prototype.hasOwnProperty.call(byId, id) ? byId[id] : null);
})(window);
