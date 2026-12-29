// Imperio Criminal — data/talk.js
// Lo que os decís quienes jugáis juntos: lo que cada uno cuenta sin tener que escribirlo, lo que te sale contestar y los
// emoticonos. Quién lo manda y cuándo está en core/tell.js.
//
//   {who}      un hueco que se rellena
//   [ ... ]    solo sale si todos sus huecos tienen algo
//   <a|b>      «a» si se lo dices a varios, «b» si solo es otra persona

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const SAYS = {
    // --- CLIENTES ---
    trato: [
      'He quedado con {who} a las {hm} en {place}: {g} de {strain} por {money}.',
      '{who} me compra {g} de {strain} por {money}. Hemos quedado a las {hm} en {place}.',
      'Trato cerrado con {who}: {g} de {strain} por {money}, a las {hm} en {place}.',
    ],
    bolsa: [
      'He preparado la bolsa de {who}: {g} de {strain}.[ {rest}]',
      'Ya tengo lista la bolsa de {who}, {g} de {strain}.[ {rest}]',
      'Bolsa de {who} hecha: {g} de {strain}.[ {rest}]',
    ],
    para: [
      '{mate}, ya tienes hecha la bolsa de {who}: {g} de {strain}.[ {pick}]',
      'Bolsa de {who} lista, {mate}. Son {g} de {strain}.[ {pick}]',
    ],
    cojo: ['Ya tengo la bolsa de {who}. ¡Gracias, {mate}!', 'Cojo la bolsa de {who} que me has dejado hecha. ¡Gracias, {mate}!'],
    paso: ['<{mate}, te|Te> he pasado {g} de {strain}[ para {who}].', '<{mate}, ahí|Ahí> tienes {g} de {strain}[ para {who}].'],
    chivatos: ['He embolsado {strain}: {item}.', 'He hecho bolsas de {strain}: {item}.'],
    tiro: ['He tirado a la basura {item}.', 'A la basura: {item}. Ocupaba sitio.'],
    junto: ['He juntado la {strain} en bolsas grandes.'],
    venta: [
      'He vendido {g} de {strain} a {who} por {money}.[ {rest}]',
      'Hecho: {who} se lleva {g} de {strain} por {money}.[ {rest}]',
      'Ya está lo de {who}: {g} de {strain}, {money}.[ {rest}]',
    ],
    cambiazo: [
      'A {who} le he colado {g} de {strain} como si fuera {other}. {money}.[ {rest}]',
      '{who} quería {other} y se ha llevado {g} de {strain} sin enterarse. {money}.[ {rest}]',
    ],
    pillado: ['He querido colarle otra a {who} en vez de {strain} y me ha pillado. Se ha ido sin comprar.', '{who} ha visto que no era {strain}. Me quedo con las bolsas y con la bronca.'],
    debe: [
      'He vendido {g} de {strain} a {who}. Me ha dado {money} y nos debe {owe}.[ {rest}]',
      '{who} se lleva {g} de {strain}. Paga {money} ahora y {owe} más adelante.[ {rest}]',
    ],
    sinfiar: ['{who} no traía bastante y no le he fiado. Me guardo la bolsa.', 'A {who} no le llegaba y le he dicho que no. Sigo con la bolsa.'],
    trampa: ['¡Lo de {who} era una trampa! <Id|Ve> con cuidado.', 'Me la han jugado: lo de {who} era una trampa.'],
    dudoso: ['He preguntado por {who} y es una trampa. Si <os|te> escribe, ni caso.'],
    fiable: ['He preguntado por {who} y es de fiar.'],
    calle: ['He vendido {g} de {strain} en {place} por {money}.[ {rest}]', 'Venta rápida en {place}: {g} de {strain} por {money}.[ {rest}]'],
    cambio: ['He cambiado {g} de {strain} por lo mismo de {other}.'],
    cobro: ['{who} me ha pagado los {money} que nos debía.', 'Cobrado: {who} ya no nos debe nada. Eran {money}.'],
    devuelvo: ['{who} se quejaba de la última bolsa y le he devuelto {money}.'],
    llevo: ['Le he llevado {g} a {who}[ y me ha dado {money}].'],

    // --- MISIONES ---
    mision: ['He cerrado «{item}».[ Nos llevamos {money}.]', '«{item}», hecho.[ Nos dan {money}.]'],
    pongo: ['He puesto {money} para «{item}».'],
    pista: ['He hablado con {item}. Quien buscamos {place}.', 'Pista: {item} dice que {place}.'],
    quienfue: ['¡Ha sido {item}! Caso cerrado.', 'Ya sé quién ha sido: {item}.'],
    noera: ['He acusado a {item} y no era. Nos queda un intento.', 'No era {item}. Nos queda un intento.'],
    sinsaber: ['Tampoco era {item}. Nos quedamos sin saber quién fue.'],

    // --- PROVEEDORES ---
    compra: [
      'He comprado {g} de {strain} a {dealer} por {money}.[ Calidad {quality}.][ {now}]',
      'Le he cogido {g} de {strain} a {dealer} por {money}.[ Calidad {quality}.][ {now}]',
      'Compra hecha: {g} de {strain} de {dealer} por {money}.[ Calidad {quality}.][ {now}]',
    ],
    medias: ['He comprado {g} de {strain} a {dealer}: {money} ahora y {owe} que le debemos. El plazo acaba {when}.'],
    fiado: [
      '{dealer} nos fía {g} de {strain}. Le debemos {owe} y el plazo acaba {when}.',
      'Me llevo {g} de {strain} de {dealer} sin pagar todavía. Le debemos {owe} y el plazo acaba {when}.',
    ],
    pago: ['Le he pagado a {dealer} los {money} que le debíamos. Estamos en paz.', 'Deuda con {dealer} pagada: {money}.'],
    acuenta: ['Le he dado {money} a {dealer}. Todavía le debemos {owe}.'],
    roto: ['{dealer} se ha hartado de regatear conmigo. Hoy no hay trato.', 'He apretado demasiado a {dealer} y nos quedamos sin trato.'],
    apano: ['Un apaño con {who}: {item}.[ Entran {money}.]', 'Cosas con {who}: {item}.[ {money} para la caja.]'],
    coloco: ['Le he vendido {item} a {dealer} por {money}.'],
    // Correr la voz en El Patio de que algo va a faltar
    voz: ['He corrido la voz de que va a faltar {strain} y ha colado: mañana se paga mejor. Hoy no la vendamos.', 'Mañana la {strain} se paga mejor. El rumor es mío, así que guardemos la que tengamos.'],
    vozno: ['He intentado correr la voz con la {strain} y se han reído de mí. Se queda como está.', 'Lo de que va a faltar {strain} no se lo ha creído nadie.'],
    // Lo que os aclara un proveedor de lo que se dice en El Patio
    sube: ['{dealer} dice que es verdad: la {strain} sube mañana. Si vamos a comprar, que sea hoy.', 'Me lo confirma {dealer}: mañana la {strain} vale más. Mejor guardarla.'],
    baja: ['{dealer} dice que es verdad: la {strain} baja mañana. Si nos queda, a venderla hoy.', 'Me lo confirma {dealer}: mañana la {strain} vale menos. Hoy no compramos de esa.'],
    bulo: ['Lo de la {strain} es mentira. Me lo ha dicho {dealer}.', '{dealer} dice que lo de la {strain} es un cuento. El precio no se mueve.'],

    // --- GROW SHOP Y PLANTAS ---
    semillas: ['He comprado {seeds} de {strain} en el Grow Shop por {money}.', 'Traigo {seeds} de {strain} del Grow Shop. Han sido {money}.'],
    grow: ['Compra en el Grow Shop: {item}. Han sido {money}.', 'He pasado por el Grow Shop: {item}, {money}.'],
    equipo: ['Compra para {place}: {item}. Han sido {money}.', 'Mejora en {place}: {item}, {money}.'],
    sala: ['He montado {place} con todo lo que hace falta para plantar. Han sido {money}.'],
    planto: ['He plantado {strain} en {place}.', 'Ya está plantada la {strain} en {place}.'],
    abono: ['Le he echado {item} a {strains}.'],
    cura: ['La {strain} tenía {item}. Ya está curada.'],
    riego: ['He regado {strains}.', 'Ya he regado {strains}.'],
    poda: ['Le he podado la punta a {strains}.'],
    guiado: ['Le he guiado las ramas a {strains}.'],
    pronto: ['Corto ya la {strain}, sin esperar más.'],
    corto: ['He cortado la {strain} y la he puesto a secar.', 'La {strain} ya está cortada y secándose.'],
    cosecha: ['Ya tenemos la cosecha de {strain}: {g}[, calidad {quality}].[ {now}]', 'He recogido la {strain}: {g}[, calidad {quality}].[ {now}]'],
    cruce: ['He cruzado {strain} con {other}. En {n} horas veremos qué sale.'],
    copias: ['He puesto a sacar {seeds} de {strain}. Son {money}.'],
    nueva: ['¡Tenemos variedad nueva! Se llama {strain} y sale de cruzar {item} con {other}.'],
    nombre: ['La {item} ahora se llama {strain}.'],

    // --- CASA, POLICÍA Y ENCARGOS ---
    guardo: ['He guardado {money} bajo el colchón.', 'Dejo {money} bajo el colchón.'],
    saco: ['He cogido {money} del colchón.', 'Saco {money} del colchón.'],
    duermo: ['Me voy a dormir. En cuanto <os acostéis todos|te acuestes>, amanece.', 'Me acuesto ya. ¿<Venís|Vienes>?'],
    libre: ['Me ha parado la policía en {place}, pero me he librado.', 'Control en {place}. He salido bien.'],
    pillan: ['Me ha pillado la policía en {place}.[ Me han quitado {g}.][ {money} de multa.][ Estoy en el calabozo hasta las {hm}.]'],
    lio: ['Me la han liado en {place}: he perdido {item}.'],
    voy: ['Voy a hacer un encargo: {item}.', 'Me pongo con un encargo: {item}.'],
    hecho: ['Encargo hecho: {item}.[ Traigo {money}.]', 'Ya está el encargo: {item}.[ Son {money}.]'],
    dejo: ['He dejado un encargo a medias: {item}. No lo veía claro.'],
    juntos: ['<Encargo hecho con {mate}|Encargo hecho>: {item}.[ Son {money}.]', '<{mate} y yo hemos|Hemos> hecho el encargo: {item}.[ Traemos {money}.]'],
    dejamos: ['<{mate} y yo dejamos|Dejamos> un encargo a medias: {item}. Otro día será.'],
    'pillan-dos': ['Nos ha pillado la policía en mitad de un encargo<, a {mate} y a mí|>.[ {money} de multa.][ Estamos en el calabozo hasta las {hm}.]'],

    // --- DESDE LA ERA II ---
    cartel: ['¡Ya tenemos local propio! Desde hoy somos {item}.'],
    compro: ['He comprado {item}. Han sido {money}.'],
    obra: ['Empieza la obra: {item} pasa a nivel {n}. Cuesta {money}.'],
    caja: ['He vaciado la caja de la tapadera: {money}.'],
    // Lo que haces tú en vez de mandarlo (core/own.js)
    'viaje-voy': ['Me llevo yo la carga: {item}.', 'Salgo de viaje con {item}. Luego os cuento.'],
    viaje: ['He vuelto del viaje. Entran {money}.', 'Carga entregada. {money} para la caja.'],
    deuda: ['{who} ya no nos debe nada: {money} cobrados.', 'He ido a ver a {who} y he cobrado {money}.'],
    ronda: ['He hecho la ronda con los chavales. Hoy no se les acerca nadie.', 'Acabo de dar una vuelta con los chavales, que se note que estamos.'],
    cuadro: ['He cuadrado la caja: {money}.', 'Caja cuadrada. Había {money}.'],
    // El robo y la pistola (core/gun.js)
    atraco: ['Me han robado en la nave del polígono. Se han llevado {item}. Estoy bien.', 'Lo de Chema era una trampa: me han quitado {item}. Ya estoy en casa.'],
    arma: ['Le he comprado a Salud su pistola vieja por {money}. Se queda en el cajón.'],
    'arma-fuera': ['Me han parado con la pistola encima y me la han quitado.'],
    // Tu mesa y las clases (core/brew.js)
    clase: ['He ido a clase con El Profesor. Ya sé hacer {item}.', 'Domingo de clase. Hoy tocaba {item}.'],
    'clase-repaso': ['He ido a clase con El Profesor. Hoy tocaba repasar.'],
    'lote-voy': ['He dejado un lote de {item} reposando en mi mesa.', 'Me pongo con un lote de {item}. Ahora toca esperar.'],
    lote: ['Sale un lote de mi mesa: {item}.', 'Lote acabado: {item}. Ya está en el almacén.'],
    // Los golpes en equipo (core/team.js)
    'equipo-voy': ['Yo me encargo de {item}.', 'Lo de {item} me lo pido yo.'],
    'equipo-va': ['Empezamos el golpe: {item}.', 'Equipo completo. Empieza lo de {item}.'],
    'equipo-hecho': ['Lo mío ya está: {item}.[ Te toca, {mate}.]', 'He acabado de {item}.[ {mate}, ahora tú.]'],
    // El Franquicias (core/foe.js)
    'rival-dije': ['Le he contestado a El Franquicias: «{item}».', 'Me ha tocado hablar con El Franquicias. Le he dicho: «{item}».'],
    'rival-subo': ['El Franquicias tentaba a {who}. Le subo la paga: {money}.'],
    'rival-mando': ['He mandado a {who} al puesto {item}.', '{who} va a cerrar el puesto {item}.'],
    'rival-puesto': ['He cerrado el puesto {item}. En la caja había {money}.', 'Un puesto menos: el {item}. Me llevo {money}.'],
    'rival-gana': ['¡Le hemos ganado a {item}! El barrio es nuestro. Entran {money}.', '{item} cierra para siempre. {money} para la caja.'],
    'rival-mal': ['No he podido con {item}. Mañana más.', 'Me vuelvo sin ganarle a {item}.'],
    'golpe-fin': ['Golpe en equipo acabado: {item}.[ Son {money}.]', 'Ya está el golpe: {item}.[ Entran {money}.]'],
    'equipo-mal': ['El golpe se ha ido al traste: {item}. Ha aparecido la policía.'],
    oficio: ['Desde hoy me encargo de {item}.', 'Lo mío va a ser {item}.'],
    'oficio-pide': ['{mate}, ¿te encargas tú de {item}?', '{mate}, ¿qué te parece encargarte de {item}?'],
    ficho: ['{who} entra en la banda. Me ha pedido {money}.', 'He fichado a {who} por {money}.'],
    echo: ['{who} ya no está en la banda.'],
    prima: ['Le he dado una prima a {who}: {money}.'],
    cobros: ['He cobrado lo de {who}: {money}.'],
    recojo: ['He recogido lo de toda la banda: {money}.'],
    consulta: ['Le he contestado a {who}: «{item}».', '{who} tenía una duda. Le he dicho: «{item}».', 'A {who} le he dicho «{item}».'],
    'consulta-voy': ['He ido a {place} a echarle una mano a {who}. Arreglado.', 'Lo de {who} en {place} está arreglado. He ido yo.'],
    'consulta-mal': ['He ido a {place} a ayudar a {who} y no ha salido muy bien.'],
    ayudo: ['He estado vendiendo con {who} en {place}: {g} de {strain}, {money}.', '{who} y yo hemos vendido {g} de {strain} en {place}. Son {money}.'],
    encargo: ['Le he encargado a {who} que venda {item}.', '{who} se encarga de vender {item}.'],
    'encargo-fijo': ['A partir de ahora {who} vende {item} siempre que haya.'],
    'encargo-fin': ['{who} ha terminado lo que tenía que vender: {item}.[ Son {money}.]'],
    'encargo-seco': ['{who} se ha quedado sin {item}.'],
    mando: ['He mandado a {who} a {place}.', '{who} se va a vender a {place}.'],
    patio: ['He subido una cosa a El Patio. Pasaos a darle, que no quede triste.', 'Mirad El Patio, que he puesto algo.', 'Publicado en El Patio. Quien no le dé a me gusta, friega.'],
    norma: ['Norma nueva en el corcho: {item}.', 'He clavado una norma: {item}.'],
    sinnorma: ['He quitado una norma del corcho: {item}.'],
    preguntan: ['He dicho a la gente que nos pregunte {item}.'],
    sienta: ['He sentado a hablar a {item}. Han hecho las paces.', '{item} ya se hablan. He tenido que ponerme en medio.'],
    sientamal: ['He sentado a hablar a {item} y siguen igual.', 'He intentado que {item} hagan las paces. No ha habido manera.'],
    comida: ['He invitado a comer a {item}. Han sido {money}.', '{item} comen hoy de nuestro bolsillo: {money}.'],
    barrios: ['He cobrado lo de nuestros barrios: {money}.'],
    soborno: ['El {item} ya está de nuestra parte. Han sido {money}.'],
    terreno: ['Ganamos terreno en {place}: ya tenemos un {n} %.[ Y {money} de su caja.]'],
    nada: ['Lo de {place} no ha salido. Me voy sin nada.'],
    coche: ['He comprado un coche para la empresa: {item}, {money}.'],
    vendo: ['He vendido un coche de la empresa: {item}, {money}.'],
    lab: ['En el laboratorio nos ponemos con {item}.'],
    toneladas: ['He comprado {item} al por mayor por {money}.'],
    envio: ['Sale un envío: {item} hacia {place}.'],
  };

  // Lo que se junta en un solo mensaje si haces varias seguidas
  const JOIN = ['paso', 'chivatos', 'compra', 'semillas', 'grow', 'abono', 'riego', 'poda', 'guiado', 'guardo', 'saco'];

  // --- LO QUE TE SALE DECIR SEGÚN CÓMO TE VA ---
  const ASKS = {
    'pide-bolsa': '¿<Alguien puede prepararme|Me preparas> la bolsa de {who}? Son {g} de {strain}.',
    'pide-compra': '¿<Podéis|Puedes> comprar {strain}? Me faltan {g} para lo de {who}.',
    'pide-genero': 'No nos queda nada para vender. ¿<Quién va|Vas tú> a comprar?',
    'pide-riego': '¿<Alguien puede|Puedes> regar {strains}?',
    corta: 'La {strain} ya está para cortar.',
    seca: 'La {strain} ya está seca. Hay que recogerla.',
    deuda: 'Ojo, que le debemos {owe} a {dealer} y el plazo acaba {when}.',
    poli: 'Hay una patrulla en {place}. <Tened|Ten> cuidado.',
    calor: 'La policía está muy encima. Mejor parar un rato.',
    queda: 'Nos quedan {item}.',
    'voy-bolsa': '{mate}, te preparo yo la bolsa de {who}.',
    estoy: 'Estoy en {place}.',
    donde: '¿Por dónde <andáis|andas>?',
    falta: 'Voy al Grow Shop. ¿Hace falta algo?',
  };

  // --- LO QUE CONTESTAS A LO ÚLTIMO QUE TE HAN DICHO ---
  const ANSWERS = {
    'pide-bolsa': ['Te la preparo yo.', 'Ahora no puedo.'],
    'sin-bolsa': ['No nos queda en casa.', 'Ahora no puedo.'], // Le prepararías la bolsa, pero no hay con qué
    'pide-compra': ['Voy yo a comprar.', 'Ahora no puedo.'],
    'pide-genero': ['Voy yo a comprar.', 'Ahora no puedo.'],
    'pide-riego': ['Voy yo.', 'Ahora no puedo.'],
    trato: ['Te preparo la bolsa.'],
    para: ['Voy a por ella.', '¡Gracias!'],
    paso: ['¡Gracias!', 'Me viene de lujo.', '👍'],
    reto: ['Acepto.', 'Hoy no.'],
    junto: ['Voy contigo.', 'Ahora no puedo.'],
    acepto: ['¡A por ello!', 'Te voy a ganar.', '😎'],
    suerte: ['¡Suerte!', 'Traed algo 😏'], // Dos se van a un encargo y tú no
    'otro-dia': ['Vale, otro día.', '👍'],
    thanks: ['¡Gracias!', '👍'],
    good: ['¡Bien!', '💸💸', '¡Qué máquina!', '👏'],
    buy: ['Perfecto.', '👍', 'Buena compra.'],
    care: ['Genial.', '👍', '¡Gracias!'],
    bad: ['¿Estás bien?', 'Vaya...', 'Ten cuidado.'],
    sleep: ['Voy.', 'Espera, que acabo una cosa.'],
    ask: ['Sí.', 'No.', 'Ahora te digo.'],
    talk: ['Vale.', 'Voy.', '👍'],
  };
  // Cómo sienta cada cosa que se cuenta sola
  const MOOD = {
    good: ['trato', 'venta', 'debe', 'calle', 'cobro', 'llevo', 'coloco', 'apano', 'viaje', 'deuda', 'ronda', 'cuadro', 'lote', 'clase', 'equipo-hecho', 'golpe-fin', 'rival-puesto', 'rival-gana', 'cosecha', 'nueva', 'hecho', 'juntos', 'libre', 'cartel', 'caja', 'cobros', 'recojo', 'barrios', 'vendo', 'terreno', 'ayudo', 'encargo-fin', 'consulta-voy', 'sienta', 'mision', 'pista', 'quienfue', 'sube', 'voz'],
    buy: ['compra', 'medias', 'fiado', 'semillas', 'grow', 'equipo', 'sala', 'compro', 'obra', 'coche', 'ficho', 'toneladas'],
    bad: ['trampa', 'pillan', 'pillan-dos', 'equipo-mal', 'lio', 'roto', 'sinfiar', 'nada', 'noera', 'sinsaber', 'consulta-mal', 'sientamal', 'baja', 'rival-mal'],
    sleep: ['duermo'],
  };

  // --- LOS RETOS (core/day.js) ---
  // name: cómo se llama. label: en su botón. ask: lo que dices al lanzarlo
  const DARES = {
    pasta: { name: 'quién saca más dinero', label: 'Quién saca más dinero', ask: '¿Un reto? A ver quién saca más dinero hoy. Quien pierda, {chore}.' },
    gramos: { name: 'quién vende más gramos', label: 'Quién vende más gramos', ask: '¿Un reto? A ver quién vende más gramos hoy. Quien pierda, {chore}.' },
    gente: { name: 'quién atiende a más clientes', label: 'Quién atiende a más clientes', ask: '¿Un reto? A ver quién atiende a más clientes hoy. Quien pierda, {chore}.' },
    encargos: { name: 'quién hace más encargos', label: 'Quién hace más encargos', ask: '¿Un reto? A ver quién hace más encargos hoy. Quien pierda, {chore}.' },
  };
  // Lo que le toca a quien pierda. ask: al lanzarlo. due: a la mañana siguiente. mine: si te toca a ti
  const CHORES = {
    riego: { ask: 'riega mañana', due: 'Hoy le toca regar a {who}.', mine: 'Hoy te toca regar.' },
    bar: { ask: 'paga las cañas', due: 'Las cañas las paga {who}.', mine: 'Te toca pagar las cañas.' },
  };
  // A la mañana siguiente, para quien ha perdido y para quien ha ganado
  const REMATCH = { lost: 'Quiero la revancha: a ver {name} hoy.', won: '¿Otra ronda? A ver {name} hoy.' };

  // Cómo se nombran al hablar los sitios que no van con su nombre tal cual
  const SPOTS = { trastero: 'Proveedores', growshop: 'el Grow Shop', gimnasio: 'el gimnasio', comisaria: 'la comisaría' };
  const FLEET = { lancha: 'una lancha rápida', avioneta: 'una avioneta', contenedor: 'un contenedor en un buque', submarino: 'un narcosubmarino' };
  const PROPER = /^Brutus/; // Encargos que empiezan por un nombre propio

  const EMOJIS = '😀 😂 😅 😉 😎 😍 🤔 😴 😬 😱 😡 🤯 🥳 🙏 👍 👎 👌 💪 👏 🤝 👀 🔥 💯 ❤️ 💸 💰 🌿 🍃 💨 🚬 🚨 🚔 🏠 📦 🛒 ⏰ ✅ ❌ ⚠️ 🎉'.split(' ');

  const REACTIONS = ['👍', '❤️', '😂', '😮', '🔥', '💸']; // Las que salen al tocar un mensaje

  const WELCOME = 'Cada uno tiene su móvil. La pasta, el género y las plantas son de todos, y lo importante que hagáis se avisa solo por el chat. Si uno le está vendiendo a un contacto, los demás esperan. Los clientes nuevos son de quien los consigue.';

  IC.TalkData = { SAYS, JOIN, ASKS, ANSWERS, MOOD, SPOTS, FLEET, PROPER, EMOJIS, REACTIONS, DARES, CHORES, REMATCH, WELCOME };
})(window);
