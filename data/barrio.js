// Imperio Criminal — data/barrio.js
// Lo que pasa en la calle aunque tú no hagas nada: quién se te acerca, qué te dice y qué puedes contestar.
// Las reglas están en core/barrio.js y lo que se ve en ui/barrio.js.
//
//   w     = cuánto sale (más, más a menudo)      hours = de qué hora a qué hora (26 = las 2 de la madrugada)
//   who   = quién: un id de PEOPLE, una lista de ids, 'nuevo' (alguien del barrio que aún no conoces),
//           'contacto' (alguien de tu agenda) o 'rival'
//   tell  = lo que se lee no lo dice nadie: lo estás viendo
//   opts  = las respuestas. win es lo que pasa; con stat y base puede salir mal y entonces pasa lose
//           cost = euros (número o dato)   give = gramos que das   mins = lo que tardas   energy = lo que cansa
//           test = sale bien o mal según lo que lleves, sin suerte de por medio   note = un aviso debajo
//   every = días que tardan en repetirlo (1 si no se dice; lo de vender, cuando toque)   once = solo una vez
//   if / not = solo si antes pasó eso o si no ha pasado (mark lo apunta)   again = lo que dice cuando ya os conocéis
//   later = lo que viene después: { id, in: [de, a] en minutos, p: con qué suerte, else: qué pasa si no hay suerte }
//   gone  = lo que se lee si no contestas a tiempo   name = para lo que no es una persona (who vacío)
//   w: 0  = no sale por sí solo: es la continuación de otra cosa
//   Quien llama a tu puerta está en data/door.js y usa estas mismas palabras
//
// En los textos: {g} gramos, {h} variedad, {p} y {p2} precios, {c} un cliente tuyo, {prov} un proveedor,
//                {r} el rival, {otra} otra zona, {hasta} una hora, {q1} cómo es la que llevas, {cambio} la vuelta.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  // =========================================================================
  // LA GENTE. Sus caras están en data/faces.js
  // =========================================================================
  const PEOPLE = {
    ba_repartidor: 'Un repartidor',
    ba_enfermera: 'Una enfermera',
    ba_obrero: 'Un albañil',
    ba_camarero: 'El camarero del bar',
    ba_taxista: 'Un taxista',
    ba_mozo: 'Un mozo de almacén',
    ba_guiri: 'Un turista',
    ba_guiri2: 'Una turista',
    ba_majo: 'Un tipo muy majo',
    ba_simpatica: 'Una chica muy simpática',
    ba_deportivas: 'Uno con deportivas nuevas',
    ba_pipas: 'El Pipas',
    ba_paquita: 'Doña Paquita',
    ba_vinos: 'Uno que va fino',
    ba_corredor: 'Uno que corre',
    ba_bolsa: 'El de la bolsa',
    ba_trueque: 'La del trueque',
    ba_toni: 'Toni',
    ba_yoli: 'La Yoli',
    ba_cuco: 'Cuco',
    ba_sibarita: 'Una que entiende',
    ba_orquesta: 'El trompeta',
    ba_musico: 'El de la guitarra',
    ba_mudanza: 'El de las mudanzas',
    ba_ajedrez: 'El maestro',
    ba_forzudo: 'Uno del bar',
    ba_tecnica: 'La del ayuntamiento',
    ba_perro: 'El dueño de Sargento',
    ba_agente: 'Una agente sin uniforme',
    ba_video: 'Uno que está en directo',
    ba_vocal: 'La de las fiestas',
    ba_saldo: 'Uno que lo deja',
    ba_saldo2: 'Una que se muda',
    ba_ciclista: 'La de la bici',
    ba_portal: 'El del segundo B',
    ba_grafitera: 'La de los botes',
    ba_fotografa: 'La fotógrafa de bodas',
    ba_encuesta: 'La de las encuestas',
    ba_tuno: 'Uno de la tuna',
    ba_grua: 'La de la grúa',
    ba_mago: 'Un mago',
    ba_lorero: 'El dueño del loro',
  };

  // Los que quieren tu sitio. De uno en uno, y se acuerdan de lo que pasó
  const RIVALS = ['ba_toni', 'ba_yoli', 'ba_cuco'];

  // =========================================================================
  // DÓNDE HAY AMBIENTE. Se lee detrás de «hay…». Cada día cambia: con gente alrededor se te acercan más y pagan algo mejor
  // =========================================================================
  const SLOTS = [
    { id: 'mediodia', from: 12, to: 15 },
    { id: 'tarde', from: 17.5, to: 20.5 },
    { id: 'noche', from: 22, to: 25.5 },
  ];
  const OCCASIONS = {
    esquina: {
      mediodia: ['terrazas llenas', 'menú del día y mucha cola'],
      tarde: ['partido en el bar', 'cola en la parada'],
      noche: ['un cumpleaños en el bar', 'partido y prórroga'],
    },
    callejon: {
      mediodia: ['camiones descargando', 'comida de empresa'],
      tarde: ['prueba de sonido', 'cañas a mitad de precio'],
      noche: ['concierto en la sala', 'fiesta en el after'],
    },
    parque: {
      mediodia: ['mercadillo', 'paella popular'],
      tarde: ['campeonato de petanca', 'batalla de gallos'],
      noche: ['hoguera bajo el puente', 'cine al aire libre'],
    },
  };

  // =========================================================================
  // LO QUE PASA
  // =========================================================================
  const EVENTS = {
    // --- QUIEREN COMPRAR ---
    comprador: {
      w: 10, sale: true, hours: [9, 28], who: ['nuevo', 'nuevo', 'ba_repartidor', 'ba_enfermera', 'ba_obrero'],
      say: [
        'Perdona, ¿eres tú quien lleva? Me hacen falta {g} g. ¿Te cuadran {p} €?',
        'Me han dicho que pregunte por aquí. {g} g, {p} € y me voy.',
        'Voy con prisa. ¿Me das {g} g de {h}? Llevo {p} € sueltos.',
        'Hoy ha sido un día larguísimo. ¿Tienes {g} g de algo? Pago {p} €.',
      ],
      opts: [
        { id: 'vender', label: 'Vendérselo', win: { sell: 'p', say: ['Perfecto. Yo no te he visto.', 'Gracias, me salvas la noche.', 'Rápido y sin charla. Así da gusto.'] } },
        {
          id: 'subir', label: 'Pedirle {p2} €', stat: 'labia', base: 0.48,
          win: { sell: 'p2', say: ['Vale, vale. Pero que sea buena.', 'Qué morro. Toma, anda.'] },
          lose: { say: ['¿A ese precio? Ni que fuera azafrán. Adiós.', 'Quita, quita. Ya encontraré a otro.'] },
        },
        { id: 'no', label: 'Decirle que no', win: { say: ['Pues nada. Otro día será.', 'Vale. Me habré equivocado de sitio.'] } },
      ],
    },
    turista: {
      w: 3, sale: true, hours: [11, 26], zones: ['esquina', 'parque'], who: ['ba_guiri', 'ba_guiri2'],
      say: ['Hello! Tú… ¿vendes? {g} g, please. ¿How much?', 'Hello! Mi hotel is very boring. ¿{g} g?'],
      opts: [
        { id: 'normal', label: 'Cobrarle {p} €, lo normal', win: { sell: 'p', say: ['Oh, very cheap! Gracias, gracias.', '¡Olé! Best city.'] } },
        {
          id: 'doble', label: 'Cobrarle {p2} €', stat: 'labia', base: 0.55,
          win: { sell: 'p2', say: ['OK, OK. Is the same in my country.', '¿{p2}? Perfect.'] },
          lose: { say: ['No, no. My friend paid the half. Bye!', 'Uf, too much. I buy a souvenir.'] },
        },
        { id: 'no', label: 'Hacer como que no entiendes', win: { say: ['Ah… sorry. Churros?', 'No? OK. Perdón. ¿Dónde está la playa?'] } },
      ],
    },
    grupo: {
      w: 4, sale: true, big: true, hours: [20, 27], who: ['nuevo', 'ba_obrero', 'ba_enfermera'],
      say: ['Somos cinco y mañana no trabaja nadie. {g} g de {h} por {p} €. ¿Hay trato?', 'Me mandan a mí porque he perdido la apuesta. {g} g, {p} €, y no regateo.'],
      opts: [
        { id: 'vender', label: 'Dárselo todo aquí', win: { sell: 'p', heat: 3, say: ['¡Eres un sol! ¡Chicos, que sí que tiene!', '¡Que sí, que sí! ¡Id sacando el altavoz!'] } },
        { id: 'partes', label: 'En dos veces y sin gritar', mins: 15, win: { sell: 'p', say: ['Vale, vale, como en las películas. Hecho.', 'Qué nivel. Ya verás cuando se lo cuente a los demás.'] } },
        { id: 'no', label: 'Decirle que no', win: { say: ['Pues vaya. Ahora me toca volver con las manos vacías.', 'Vale. Les diré que estaba cerrado.'] } },
      ],
    },
    // Alguien que tiembla y alguien que disimula se parecen mucho. Fíjate en lo que preguntan
    nervioso: {
      w: 3, sale: true, hours: [11, 27], who: 'nuevo', twin: true,
      say: [
        'Esto… es la primera vez que hago esto. ¿Se pide así? Quería {g} g. Tengo {p} €, los he contado.',
        'No mires, pero… ¿{g} g? Llevo {p} € en monedas. Perdona, es que vivo aquí al lado.',
        '¿Se nota mucho que estoy temblando? {g} g y me voy a casa. {p} €.',
      ],
      opts: [
        { id: 'vender', label: 'Vendérselo', win: { sell: 'p', say: ['Gracias. ¿Ya está? Creía que era más difícil.', 'Uf. Vale. Gracias. Adiós.'] } },
        {
          id: 'preguntar', label: 'Preguntarle quién le manda', stat: 'astucia', base: 0.6,
          win: { sell: 'p', say: ['Me lo dijo la del estanco. ¿He dicho algo malo? Toma, {p} €.', 'Nadie. Te veo desde la ventana. Eso ha sonado fatal. Toma, {p} €.'] },
          lose: { stay: true, say: ['Un amigo. ¿Tienes o no tienes?', 'Nadie. ¿Me lo das o no?'] },
        },
        { id: 'no', label: 'No sabes de qué te habla', win: { say: ['Ah. Vale. Perdona, ¿eh? Perdona.', 'Uy. Perdón. Me he equivocado de… de calle.'] } },
      ],
    },
    secreta: {
      w: 3, sale: true, hours: [11, 26], who: ['ba_majo', 'ba_simpatica', 'ba_deportivas'], twin: true, hint: 'Algo no te cuadra.',
      say: [
        'Muy buenas. {g} g. Bueno, ¿y cuánto llevas en total? Por si me lo quedo todo.',
        'Me han hablado muy bien de ti. {g} g por {p} €. ¿Lo hacemos en mi coche, que hay más luz?',
        '¿Qué tal, colega? {g} g de esa droga, por favor. ¿Y tú para quién trabajas?',
      ],
      opts: [
        { id: 'vender', label: 'Vendérselo', win: { sting: true, say: ['Muy bien. Quédate donde estás. Policía.', 'Gracias. Y ahora, las manos donde yo las vea.'] } },
        {
          id: 'preguntar', label: 'Preguntarle quién le manda', stat: 'astucia', base: 0.6,
          win: { respect: 1, heat: -2, say: ['Eh… un amigo. De toda la vida. Bueno, se me hace tarde.', 'Se toca la oreja, mira a la acera de enfrente y se va. Era de la secreta.'], tell: [false, true] },
          lose: { stay: true, say: ['Un amigo. ¿Tienes o no tienes?', 'Nadie. ¿Me lo das o no?'] },
        },
        { id: 'no', label: 'No sabes de qué te habla', win: { say: ['Ya. Claro. Pues nos veremos por aquí.', 'Vaya. Me habían dicho que aquí… Nada, nada.'] } },
      ],
    },
    conocido_compra: {
      w: 4, sale: true, hours: [9, 28], who: 'contacto',
      say: ['¡Mira quién está aquí! Te iba a escribir. ¿Llevas {g} g encima? Toma, {p} €.', 'Qué casualidad. ¿Me pasas {g} g de {h} y me ahorro el mensaje? {p} €.'],
      opts: [
        { id: 'vender', label: 'Dárselo', win: { sell: 'p', bond: 2, say: ['Así da gusto. Nos vemos.', 'De lujo. Te escribo cuando se me acabe.'] } },
        { id: 'rebaja', label: 'Dejárselo en {p2} €', win: { sell: 'p2', bond: 6, say: ['¿En serio? Se lo voy a contar a todo el mundo.', 'Eso son detalles. Gracias, de verdad.'] } },
        { id: 'no', label: 'Mejor por el móvil', win: { say: ['Vale, vale, luego te escribo.', 'Hecho, te doy un toque luego.'] } },
      ],
    },
    // Quiere verla antes de pagar: solo le vale si es buena de verdad
    exigente: {
      w: 5, sale: true, hours: [12, 27], who: ['ba_sibarita', 'ba_sibarita', 'nuevo'],
      say: [
        'Yo no compro a ciegas. Enséñame esos {g} g de {h} y te digo lo que valen.',
        'Llevo dos semanas sin encontrar nada decente. Abre la bolsa, anda. Me llevaría {g} g.',
        'Me han hablado de ti, pero la gente habla mucho. ¿Puedo olerla? Serían {g} g.',
      ],
      opts: [
        {
          id: 'oler', label: 'Dejar que la huela', note: 'La tuya es {q1}', test: 'good',
          win: { sell: 'p2', say: ['Esto sí. Toma, {p2} €, y la próxima me la guardas.', 'Vale. Retiro lo de que la gente habla mucho. {p2} €.'] },
          lose: { say: ['Esto se lo echo yo al pollo. Que te vaya bien.', 'Mmm. No. Pero gracias por dejarme mirar.'] },
        },
        {
          id: 'precio', label: 'Cobrarle {p} € sin abrir nada', stat: 'labia', base: 0.5,
          win: { sell: 'p', say: ['Qué morro. Venga, me has hecho gracia.', 'A ciegas, entonces. Como mis últimas tres citas.'] },
          lose: { say: ['Sin oler no compro ni un melón.', 'Pues me quedo con la duda. Y con el dinero.'] },
        },
        { id: 'no', label: 'Esto no es una cata', win: { say: ['Todo es una cata, si te fijas.', 'Lástima. Hoy traía buena nariz.'] } },
      ],
    },
    // Se lo lleva hoy y paga mañana. O no
    fiado: {
      w: 4, every: 2, sale: true, hours: [10, 26], who: ['ba_obrero', 'ba_camarero', 'ba_repartidor'],
      say: [
        'Cobro mañana. ¿Me dejas {g} g de {h} y te traigo los {p} € en cuanto los tenga? Te lo juro por mi moto.',
        'Me he dejado la cartera en casa. {g} g ahora y mañana te doy los {p} €. Palabra.',
        'Este mes voy justo. ¿Me fías {g} g? Son {p} €, los tengo apuntados aquí. En la mano.',
      ],
      opts: [
        { id: 'fiar', label: 'Fiárselo', note: 'Te deberá {p} €', win: { lend: true, later: { id: 'paga', p: 0.72, else: 'esquiva', in: [900, 1900] }, say: ['Eres de ley. Mañana aquí, como un clavo.', 'No sabes el favor que me haces. Mañana nos vemos.'] } },
        {
          id: 'prenda', label: 'Que te deje algo en prenda', stat: 'astucia', base: 0.55,
          win: { lend: true, later: { id: 'paga', in: [900, 1900] }, say: ['Toma, el reloj. Era de mi abuelo. Bueno, de un bazar. Mañana lo recojo.', 'Las llaves del trastero. Sin ellas no puedo ni coger la bici, así que volveré.'] },
          lose: { stay: true, say: ['No llevo nada encima. Ni para el bus.', '¿En prenda? ¿El qué, los cordones?'] },
        },
        { id: 'no', label: 'Mañana, con el dinero', win: { say: ['Vale. Es justo.', 'Ya. Yo tampoco me fiaría.'] } },
      ],
    },
    paga: {
      w: 0, hours: [9, 27], who: 'ba_repartidor',
      say: ['Lo prometido: {p} €. Y perdona la espera.', '¡Aquí estás! Llevo un rato buscándote. Toma, tus {p} €.'],
      opts: [
        { id: 'coger', label: 'Cogerlos', win: { cash: 'p', say: ['En paz. Hasta la próxima.', 'Qué a gusto se queda uno sin deber nada.'] } },
        { id: 'gramo', label: 'Cogerlos y darle 1 g', give: 1, win: { cash: 'p', respect: 2, say: ['¿Encima? Se lo voy a contar a todo el mundo.', 'Así da gusto pagar.'] } },
      ],
    },
    esquiva: {
      w: 0, hours: [9, 27], who: 'ba_repartidor', tell: true, gone: 'Dobla la esquina. Tus {p} € doblan con él.',
      say: ['Ahí va quien te debe {p} €. Te ha visto, ha saludado a una farola y ha cambiado de acera.', 'Al fondo de la calle va quien te debe {p} €. De pronto le interesa muchísimo un escaparate de colchones.'],
      opts: [
        { id: 'gritar', label: 'Saludarle bien alto', stat: 'labia', base: 0.52, win: { cash: 'p', say: ['Toma, toma, pero baja la voz, que está mi jefe.'] }, lose: { heat: 2, say: ['Saluda él también, más alto todavía, y se sube a un bus que ni siquiera era el suyo.'], tell: true } },
        { id: 'correr', label: 'Ir detrás', stat: 'conduccion', base: 0.5, energy: 6, win: { cash: 'p', respect: 1, say: ['Justo iba a buscarte. En serio. Qué casualidad.'] }, lose: { say: ['Corre más que tú. Corre más que nadie. Lo tenía ensayado.'], tell: true } },
        { id: 'dejar', label: 'Darlo por perdido', win: { say: ['Pierdes {p} € y te quitas un cliente de encima. Tampoco sale tan caro.', 'Se pierde entre la gente con tus {p} €. Al menos ya sabes de quién no fiarte.'], tell: true } },
      ],
    },
    // Dos billetes de 50 iguales a simple vista: uno vale 50 y el otro, nada
    billete: {
      w: 2, every: 2, sale: true, hours: [11, 27], who: ['ba_deportivas', 'ba_simpatica', 'nuevo'], twin: true,
      say: ['{g} g de {h}. Son {p} €, ¿no? Vengo del cajero y solo me ha dado uno de 50. ¿Tienes cambio?', 'Quería {g} g. Perdona, es que solo llevo este billete de 50. ¿Me puedes dar la vuelta?'],
      opts: [
        { id: 'cobrar', label: 'Cobrarle y darle {cambio} € de vuelta', change: true, win: { sell: 'p', say: ['Gracias. Qué bien, alguien con cambio.', 'Perfecto. Con billetes de cinco, encima. Un detalle.'] } },
        {
          id: 'mirar', label: 'Mirar el billete a contraluz', stat: 'astucia', base: 0.62,
          win: { sell: 'p', say: ['Es bueno. «Normal», te dice, «si acaba de salir del cajero».'], tell: true },
          lose: { stay: true, say: ['Lo miras por un lado y por el otro. Tiene un puente. Hasta ahí llegas.'], tell: true },
        },
        { id: 'no', label: 'Sin cambio, no hay trato', win: { say: ['Vaya. Pues voy a comprar un chicle y vuelvo. O no.', 'Nada, nada. Otro día.'] } },
      ],
    },
    billete_malo: {
      w: 2, every: 3, sale: true, hours: [11, 27], who: ['ba_deportivas', 'ba_simpatica', 'ba_majo'], twin: true, hint: 'Ese billete tiene un color raro.',
      say: ['{g} g de {h}. Toma, uno de 50. Quédate los {p} € y dame la vuelta rapidito, que me esperan.', 'Quería {g} g. Este de 50 está nuevecito, no lo dobles. ¿Me das el cambio? Con prisa, si puede ser.'],
      opts: [
        { id: 'cobrar', label: 'Cobrarle y darle {cambio} € de vuelta', change: true, win: { lend: true, show: 'p', pay: 'change', say: ['Se va silbando. Miras el billete otra vez: el puente está del revés.', 'Dobla la esquina muy deprisa. El billete mancha los dedos de azul.'], tell: true } },
        {
          id: 'mirar', label: 'Mirar el billete a contraluz', stat: 'astucia', base: 0.62,
          win: { respect: 1, say: ['El puente está del revés. Cuando levantas la vista, ya va por la otra acera.'], tell: true },
          lose: { stay: true, say: ['Lo miras por un lado y por el otro. Tiene un puente. Hasta ahí llegas.'], tell: true },
        },
        { id: 'no', label: 'Sin cambio, no hay trato', win: { say: ['Bueno, bueno. Ya se lo coloco a otro. Digo, ya compro en otro sitio.', 'Nada, nada. Otro día.'] } },
      ],
    },
    lote: {
      w: 2, every: 2, sale: true, big: true, hours: [11, 26], who: ['ba_orquesta', 'ba_mudanza'],
      say: ['Somos nueve en la furgoneta y quedan seis horas de carretera. {g} g de {h} por {p} €, y así no paramos más.', 'Me los llevo todos de golpe: {g} g por {p} €. Sale un poco más barato, pero no tienes que ver a doce personas.'],
      opts: [
        { id: 'vender', label: 'Dárselo todo', win: { sell: 'p', heat: 2, say: ['Eres un ángel. Con mochila, pero un ángel.', 'Listo. Aquí no ha pasado nada y nosotros tampoco.'] } },
        {
          id: 'subir', label: 'Pedirle {p2} €', stat: 'labia', base: 0.44,
          win: { sell: 'p2', heat: 2, say: ['Ay. Vale. Pero esta noche no cenamos.', 'Me has pillado con prisa y lo sabes.'] },
          lose: { say: ['Ni hablar. Preguntamos en la próxima ciudad.', 'Uf. Con eso nos compramos otra furgoneta.'] },
        },
        { id: 'no', label: 'Es demasiado de una vez', win: { say: ['Cuidado sí que tienes, sí.', 'Pues nada, a cantar para no dormirnos.'] } },
      ],
    },
    // Tu cliente viene con alguien
    trae: {
      w: 2.5, every: 3, sale: true, hours: [11, 27], who: 'contacto',
      say: ['Mira, te presento a {n}. Es de fiar, respondo yo. Quería {g} g, lleva {p} €.', '¡Aquí está! ¿Ves, {n}? Te dije que existía. Dale {g} g, que tiene los {p} € contados.'],
      opts: [
        { id: 'numero', label: 'Vendérselo y guardar su número', win: { sell: 'p', friend: true, bond: 2, say: ['Ya sois dos los que me debéis una.', 'Me encanta juntar a la gente.'] } },
        { id: 'vender', label: 'Vendérselo y ya está', win: { sell: 'p', say: ['Rápido y sin fotos. Lo que te decía.', 'Eso, eso. Los negocios primero.'] } },
        { id: 'no', label: 'No conozco a tu amistad', win: { bond: -2, say: ['Uf, qué frío. Vale, vale. Lo entiendo.', 'Bueno, pues nada. Hemos venido dando un paseo.'] } },
      ],
    },
    trueque: {
      w: 3, every: 2, hours: [11, 27], who: 'ba_trueque',
      say: ['Dinero no llevo. Pero tengo {g} g de {h2} que no me entra. ¿Me la cambias por {g} g de {h}?', '¿Cambias cromos? Te doy {g} g de {h2} por {g} g de tu {h}. A pelo.', 'He leído que el dinero se va a acabar. ¿{g} g de {h2} por {g} g de {h}?'],
      opts: [
        { id: 'cambiar', label: 'Cambiar {g} g por {g} g', win: { swap: true, say: ['Trato hecho. Si algún día abres una tienda, avisa.', 'Encantada. Así tendría que funcionar todo.'] } },
        { id: 'mirar', label: 'Olerla antes', stat: 'astucia', base: 0.62, win: { stay: true, reveal: true, say: ['Abres la bolsa y la hueles. Es {q}.'], tell: true }, lose: { stay: true, say: ['La hueles y ni idea. Huele a bolso.'], tell: true } },
        { id: 'no', label: 'No te interesa', win: { say: ['Tú te lo pierdes. Bueno, y yo.', 'Pues seguiré buscando. Llevo desde el martes.'] } },
      ],
    },

    // --- TE CUENTAN ALGO ---
    soplo_patrulla: {
      w: 4, every: 1.5, hours: [7, 28], who: ['ba_taxista', 'ba_repartidor'],
      say: ['Me paso el día en la calle y sé por dónde pasa el coche patrulla. {p} € y te digo una hora.', 'Los he visto salir de comisaría. Sé a dónde van y cuándo. {p} € y te lo cuento.', 'He tenido el coche patrulla delante toda la mañana, así que me sé la ruta. {p} € y te la digo.', 'Hoy me han parado a mí. A mí, que llevo la furgoneta como un quirófano. {p} € y te digo por dónde andan.'],
      opts: [
        { id: 'pagar', label: 'Pagarle', cost: 'p', win: { patrol: true, say: ['Apunta. Y a mí no me has visto.', 'Te lo digo una vez y sin repetir, que luego todo se sabe.', 'Ahí va. Si te sirve, acuérdate de mí en Navidad.', 'Toma nota. Yo hoy no he pasado por aquí.'] } },
        { id: 'gramo', label: 'Darle 1 g y quedáis en paz', give: 1, win: { patrol: true, say: ['Hombre, así sí. Apunta.', 'Trato hecho. Esto es mejor que el billete.', 'Con esto se me suelta la lengua. Apunta.'] } },
        { id: 'no', label: 'Pasar', win: { say: ['Luego no digas que no te avisé.', 'Pues a la aventura. Suerte.', 'Vale. Ya te enterarás por la sirena.'] } },
      ],
    },
    soplo_cliente: {
      w: 4, every: 1.5, hours: [10, 26], who: ['ba_camarero', 'ba_repartidor', 'ba_enfermera'],
      say: ['Acabo de ver a {c}. Dice que no le queda nada y que ha perdido tu número. ¿Se lo doy?', '¿Tú conoces a {c}? Anda preguntando por ahí. Le digo algo de tu parte si quieres.', '{c} está en el bar de al lado, contando que se ha quedado a dos velas. ¿Le digo que estás aquí?', 'Vengo de ver a {c}. Tenía cara de domingo por la tarde. ¿Le digo que te escriba?'],
      opts: [
        { id: 'si', label: 'Que me escriba', win: { call: true, say: ['Hecho. Ya tiene el móvil en la mano.', 'Le acabo de pasar tu número. Ha contestado con tres corazones.', 'Voy. Se va a poner a dar saltos.', 'Dicho y hecho. Mira el móvil, que no va a tardar.'] } },
        { id: 'no', label: 'Ahora no puedo', win: { say: ['Vale. Pues que se busque la vida.', 'Como veas. Le digo que estás en una reunión.', 'Pues le cuento que andas con lío. Que es verdad, ¿no?'] } },
      ],
    },
    soplo_mesa: {
      w: 3, every: 2, hours: [9, 24], who: 'ba_mozo',
      say: ['Descargo para {prov}. Hay {h2} en la mesa y vuela. Por {p} € le digo que te la aparte hasta mañana.', 'Tú le compras a {prov}, ¿no? Le queda {h2} y no va a durar. {p} € y no se la vende a nadie más hoy.', 'Acabo de colocar la mesa de {prov} y hay {h2}. Ha preguntado ya media ciudad. {p} € y pone tu nombre encima.'],
      opts: [
        { id: 'pagar', label: 'Que te la aparte', cost: 'p', win: { hold: true, say: ['Hecho. Pásate antes de mañana, que luego me lío.', 'Apartada. Le he puesto encima una caja de acelgas, que no la mira nadie.', 'Ya está. Si alguien pregunta, es para un bautizo.'] } },
        { id: 'no', label: 'Pasar', win: { say: ['Como quieras. Luego no llores.', 'Pues para quien madrugue.', 'Vale. Yo ya he cumplido.'] } },
      ],
    },
    pipas: {
      w: 3, every: 1.5, hours: [10, 24], who: 'ba_pipas',
      say: ['Yo de este banco no me muevo. Por {p} € silbo en cuanto vea el coche.', 'Treinta años aquí sentado. Conozco a los de la patrulla por los andares. {p} € y te aviso.', 'Hoy no hay fútbol, así que tengo los dos ojos libres. {p} € y los pongo en la calle.', 'Me han dicho que me siente en otro banco. ¡A mí! {p} € y te vigilo desde este.'],
      opts: [
        { id: 'pagar', label: 'Que vigile por ti', cost: 'p', win: { watch: 240, say: ['Tú a lo tuyo. Si oyes silbar, a correr.', 'Un silbido, patrulla. Dos, que se me ha caído la bolsa.', 'Hecho. De aquí a la rotonda no se mueve una paloma sin que me entere.', 'Trabaja sin prisa, que hoy llevo las gafas buenas.'] } },
        { id: 'pipas', label: 'Bajar a por una bolsa de pipas', cost: 1, mins: 10, win: { watch: 120, say: ['Con sal. Qué bien me conoces.', 'Tostadas. Esto no es un soborno, es una amistad.', 'Un rato te vigilo. Lo que dure la bolsa.'] } },
        { id: 'no', label: 'Dejarle con lo suyo', win: { say: ['Como veas. El banco es gratis.', 'Pues miro palomas, que también dan conversación.', 'Vale. Yo no he dicho nada y tú no has oído nada.'] } },
      ],
    },
    conocido: {
      w: 4, hours: [9, 27], who: 'contacto',
      say: ['¡Hombre! ¿Qué haces por aquí? Yo iba para casa.', '¡Ey! Justo hablaba de ti. Bien, ¿eh? Bien.', 'Anda, qué sorpresa. ¿Tienes cinco minutos?', 'Vengo de comprar el pan y he acabado dando un rodeo de una hora. ¿Tú qué tal?', '¡Hombre! Tienes mejor cara que por mensaje.', 'Menos mal que te veo. Necesito contarle esto a alguien que no sea de mi familia.'],
      opts: [
        { id: 'charlar', label: 'Charlar un rato', mins: 15, win: { bond: 3, facts: true, say: ['Qué falta me hacía. Me voy, que me esperan.', 'Pues eso, que a ver si cobro ya. ¡Nos vemos!', 'Da gusto hablar contigo. Y sale más barato que el psicólogo.', 'Uy, qué hora es. Me voy, me voy. ¡Me voy!'] } },
        { id: 'invitar', label: 'Invitar: 1 g', give: 1, win: { bond: 8, say: ['¿Para mí? Esto no se olvida.', 'Eres de lo que no hay. Te debo una.'] } },
        { id: 'prisa', label: 'Vas con prisa', win: { say: ['Vale, vale. Pues ya hablamos.', 'Corre, corre. Luego me cuentas a dónde.', 'Siempre con prisas. ¡Cuídate!'] } },
      ],
    },

    musico: {
      w: 3, every: 1.5, hours: [11, 26], who: 'ba_musico',
      say: ['Toco una hora aquí mismo si me pagas la primera canción. {p} €. Cuando canto, la gente se para. A veces hasta para bien.', 'Esta acera tiene muy buena acústica y muy poco público. Por {p} € arreglo lo segundo.'],
      opts: [
        { id: 'pagar', label: 'Pagarle la primera', cost: 'p', win: { crowd: 90, soon: true, say: ['Pues va por ti. Do, sol y lo que salga.', 'Hecho. Tú pon cara de que te gusta.'] } },
        { id: 'cantar', label: 'Pedirle que empiece y ya veremos', stat: 'labia', base: 0.45, win: { crowd: 75, soon: true, say: ['Un reto. Me gustan los retos. ¡Buenas tardes, barrio!'] }, lose: { stay: true, say: ['El «ya veremos» no lo aceptan en el supermercado. Lo he intentado.'] } },
        { id: 'no', label: 'Ahora no', win: { say: ['Otro crítico.', 'Tú te lo pierdes. Tenía una nueva.'] } },
      ],
    },
    // Trabajó ocho años en la aduana y nadie le ha dicho que se ha jubilado
    sargento: {
      w: 3, every: 3, not: 'sargento', hours: [9, 24], who: 'ba_perro',
      say: ['Sargento, siéntate. Perdona, es que trabajó ocho años en la aduana. Se jubiló, pero él no lo sabe.', 'No muerde. Solo señala. Sargento, por favor, deja en paz esa mochila.'],
      opts: [
        { id: 'comida', label: 'Darle tu bocadillo', energy: 8, win: { mark: 'sargento', say: ['¡Mira cómo mueve el rabo! Ya está, ya sois amigos. No se olvida de nadie que le dé jamón.'] } },
        { id: 'jugar', label: 'Tirarle un palo bien lejos', stat: 'fuerza', base: 0.6, win: { say: ['Sale disparado. Hacía años que no corría así. Tienes diez minutos.'] }, lose: { heat: 6, say: ['Mira el palo, te mira a ti, ladra una vez y se sienta. Es lo que hacía en la aduana.'], tell: true } },
        { id: 'irte', label: 'Irte despacio', mins: 10, win: { heat: 1, say: ['Te sigue cuatro calles. Luego ve una paloma.'], tell: true } },
      ],
    },
    sargento2: {
      w: 2.5, every: 3, if: 'sargento', hours: [9, 24], who: 'ba_perro',
      say: ['Lleva todo el paseo tirando hacia aquí. Creo que eres su persona favorita. Yo soy la que le compra el pienso.', 'Sargento, saluda. Mira, si es que se pone tonto.'],
      opts: [
        { id: 'jugar', label: 'Jugar un rato con él', mins: 12, win: { energy: 6, heat: -2, say: ['Nadie sospecha de alguien que juega con un perro. Es un truco viejísimo.', 'Te ha llenado de pelos. Eso es que te quiere.'] } },
        { id: 'oler', label: 'Preguntar qué ha olido hoy', win: { patrol: true, say: ['Se ha pasado la mañana sentado al lado de un coche blanco. Dentro había dos desayunando.', 'Ha ladrado a dos señores que leían el mismo periódico. El mismo ejemplar.'] } },
        { id: 'no', label: 'Hoy vas con prisa', win: { say: ['Venga, Sargento, dile adiós. No, eso no es decir adiós.', 'Otra vez será, Sargento. A mí no me mires, que no he sido yo.'] } },
      ],
    },
    agente: {
      w: 2.5, every: 4, hours: [10, 23], who: 'ba_agente',
      say: ['Hoy libro. Mañana no. Y mañana me gustaría encontrarme esta acera vacía, ¿me explico?', 'Tranquilidad, que vengo a por el pan. Pero tengo ojos hasta cuando voy a por el pan.'],
      opts: [
        { id: 'vale', label: 'Mañana aquí no habrá nadie', win: { heat: -3, patrol: true, say: ['Así da gusto. Pasamos a la hora de siempre, por si te sirve.', 'Muy amable. Pasaremos igual, pero con más calma. Apunta la hora.'] } },
        { id: 'cafe', label: 'Invitarla a un café', cost: 'p', stat: 'labia', base: 0.5, win: { heat: -9, say: ['Con leche. Hacía años que nadie de esta acera me invitaba a nada.', 'Un café sin papeles de por medio. Esto es vida.'] }, lose: { heat: 5, say: ['Eso ha sonado a soborno. De un café. Qué tristeza.'] } },
        { id: 'no', label: 'No sabes de qué te habla', win: { heat: 3, say: ['Ya. Y esa mochila es de un amigo.', 'Claro. Estás aquí por la arquitectura.'] } },
      ],
    },
    colecta: {
      w: 2, every: 7, hours: [10, 21], who: 'ba_vocal',
      say: ['Estamos recogiendo para las fiestas. El año pasado no hubo orquesta y tocó mi sobrino. Tres horas. Por favor.', 'Para las fiestas del barrio, lo que puedas. Con {p} € hay guirnaldas. Con {p2} € hay orquesta.'],
      opts: [
        { id: 'poco', label: 'Poner {p} €', cost: 'p', win: { trustAll: 2, heat: -3, say: ['Muchas gracias. ¿Te ponemos en el cartel? Mejor no, ¿verdad?', 'Con esto llegan las guirnaldas hasta la farola del fondo. Gracias.'] } },
        { id: 'mucho', label: 'Poner {p2} €, y que haya orquesta', cost: 'p2', win: { trustAll: 5, respect: 4, heat: -5, say: ['¡Orquesta! ¡Va a haber orquesta! Mi sobrino lo va a superar, tranquilidad.', 'Voy a llamar al trompeta ahora mismo. ¡Orquesta! Ay, qué disgusto para mi sobrino.'] } },
        { id: 'no', label: 'Ahora no puedes', win: { heat: 1, say: ['Pues mi sobrino ya está ensayando. Tú sabrás.', 'Bueno. Pues las guirnaldas del año pasado, que aún están en el árbol.'] } },
      ],
    },

    // --- QUIEREN TU SITIO ---
    rival: {
      w: 5, hours: [11, 26], who: 'rival', era: 0,
      say: {
        ba_toni: ['Esta acera la trabajo yo desde hace años. ¿Tú quién eres?', 'Muy bonita tu mochila. Llévatela a otra parte.'],
        ba_yoli: ['Cariño, este sitio está cogido. Busca otro.', 'Me quitas tres clientes al día. Llevo la cuenta.'],
        ba_cuco: ['Aquí vendo yo. Bueno, desde hoy. Pero vendo yo.', 'Te lo digo una vez y a las buenas: aire.'],
      },
      opts: [
        {
          id: 'hablar', label: 'Convencer a {r} de que se vaya', stat: 'labia', base: 0.42,
          win: { gone: 3, respect: 1, say: ['Vale, vale. Me voy a {otra}. Hasta que me aburra.', 'Tienes labia, no te lo niego. Hoy ganas tú.'] },
          lose: { stays: true, say: ['Ja. Muy bueno. Me quedo hasta las {hasta}.', 'Bla, bla, bla. No me muevo de aquí.'] },
        },
        {
          id: 'echar', label: 'Sacar a {r} de ahí', stat: 'fuerza', base: 0.42, energy: 10,
          win: { gone: 5, respect: 2, heat: 4, later: 'revancha', say: ['¡Vale! ¡Suelta! Esto no se queda así.', 'Me voy porque quiero, ¿eh? Porque quiero.'] },
          lose: { stays: true, energy: -12, respect: -1, say: ['¿Eso es todo? Anda, siéntate un rato, que te has hecho daño.'] },
        },
        { id: 'repartir', label: 'Invitar a algo y repartiros la acera', cost: 'p', win: { share: true, say: ['Eso es hablar con educación. Tú ese lado, yo este.', 'Así se entiende la gente. La farola es la frontera.'] } },
        { id: 'dejar', label: 'Dejarle el sitio por hoy', win: { stays: true, say: ['Así me gusta. Hasta las {hasta} esto es mío.', 'Qué educación. Hasta las {hasta}, ni te acerques.'] } },
      ],
    },
    revancha: {
      w: 0, hours: [9, 28], who: 'rival', tell: true, era: 0,
      say: ['{r} vuelve a por ti, y no viene en solitario. Detrás hay dos que no sonríen.'],
      opts: [
        { id: 'paz', label: 'Hacer las paces', cost: 'p', win: { peace: true, say: ['Con {p} € se me olvidan las cosas. La acera, para ti.'] } },
        {
          id: 'plantar', label: 'No moverte ni un paso', stat: 'fuerza', base: 0.36, energy: 12,
          win: { peace: true, respect: 4, heat: 4, say: ['Vámonos, que está como una cabra. ¡Tú ganas!'] },
          lose: { energy: -20, lost: 0.12, respect: -1, stays: true, say: ['Ya está. Ahora estamos en paz. Y esto me lo quedo.'] },
        },
        {
          id: 'correr', label: 'Salir corriendo', stat: 'conduccion', base: 0.62,
          win: { say: ['Doblas dos esquinas y los pierdes. Te sabes el barrio mejor que ellos.'], tell: true },
          lose: { energy: -14, respect: -2, say: ['Te alcanzan en el semáforo. Risas, un empujón y poco más.'], tell: true },
        },
      ],
    },

    // --- TE PROPONEN ALGO ---
    // Alguien vende barato lo que le queda. Unas veces es verdad y otras es orégano
    saldo: {
      w: 2, every: 3, hours: [11, 26], who: ['ba_saldo', 'ba_saldo2'], twin: true,
      say: ['Me ha salido un trabajo con horario y todo, así que lo dejo. Me quedan {g} g de {h}: {p} € y es tuya.', 'Me mudo mañana y esto no me lo puedo llevar en el avión. {g} g de {h} por {p} €. Me da hasta pena.'],
      opts: [
        { id: 'comprar', label: 'Comprársela', cost: 'p', win: { get: true, say: ['Toda tuya. Trátala bien.', 'Gracias. Un peso menos en la maleta.'] } },
        { id: 'mirar', label: 'Abrir la bolsa antes de pagar', stat: 'astucia', base: 0.58, win: { stay: true, say: ['La abres. Es {h} de verdad, y es {q1}. Ni te mete prisa.'], tell: true }, lose: { stay: true, say: ['La abres y huele a bolsa de plástico. No sacas nada en claro.'], tell: true } },
        { id: 'no', label: 'No te interesa', win: { say: ['Pues a la primera papelera que vea.', 'Bueno. Se la dejo a mi primo, que no pregunta.'] } },
      ],
    },
    oregano: {
      w: 2, every: 3, hours: [11, 26], who: ['ba_saldo', 'ba_saldo2'], twin: true, hint: 'Habla demasiado deprisa.',
      say: ['{g} g de {h} por {p} €. Es que me sobra, ¿sabes? Pero no la abras aquí, que huele mucho. Muchísimo.', 'Te dejo {g} g de {h} en {p} € porque me caes genial. ¿Que cómo te llamas?'],
      opts: [
        { id: 'comprar', label: 'Comprársela', cost: 'p', win: { mark: 'oregano', say: ['La abres a la vuelta de la esquina. Es orégano. Del bueno, eso sí.', 'Un poco de césped, un poco de orégano y un tique del supermercado.'], tell: true } },
        { id: 'mirar', label: 'Abrir la bolsa antes de pagar', stat: 'astucia', base: 0.58, win: { respect: 1, say: ['«Esto es orégano». «¿Ah, sí?». Os miráis. Os reís. Se va muy deprisa.'], tell: true }, lose: { stay: true, say: ['La abres y huele a bolsa de plástico. No sacas nada en claro.'], tell: true } },
        { id: 'no', label: 'No te interesa', win: { say: ['Tú verás. Me la quitan de las manos. Mira, ¿ves? Bueno, ahora no hay nadie.', 'Pues nada, a hacer pizzas. Digo, a venderla.'] } },
      ],
    },
    carga: {
      w: 2.5, every: 2, hours: [8, 20], who: 'ba_mudanza',
      say: ['Se me ha ido el compañero a media mudanza. Tengo doce cajas, un sofá y un cuarto sin ascensor. {p} € si me ayudas.', 'Es un piano. Pequeño. Bueno, es un piano. ¿{p} € por echarme una mano?'],
      opts: [
        { id: 'ayudar', label: 'Ayudarle con todo', mins: 25, energy: 14, win: { cash: 'p', train: 'fuerza', say: ['Te has ganado hasta la propina. Toma. Bebe agua.', 'Contigo subo yo hasta un armario empotrado. Toma, lo hablado.', 'Listo. Si te duele la espalda mañana, es que lo has hecho bien.'] } },
        { id: 'solo', label: 'Subirlo en un viaje, sin descansar', stat: 'fuerza', base: 0.45, mins: 8, energy: 9, win: { cash: 'p', respect: 1, say: ['Eso no es normal. ¿Te das cuenta de que eso no es normal? Toma.'] }, lose: { energy: -6, say: ['Se ha quedado atascado en el segundo. Ahora la vecina del segundo tiene un mueble nuevo.', 'Has llegado al primero. El mueble ha vuelto al portal por su cuenta.'] } },
        { id: 'no', label: 'Hoy no puedes', win: { say: ['Pues nada, yo y el sofá. Como siempre.', 'Vale. Si oyes un golpe, he sido yo.', 'Nada, ya le pido ayuda al ascensor. Ah, no, que no hay.'] } },
      ],
    },
    moto: {
      w: 2, every: 3, hours: [12, 25], who: 'ba_repartidor',
      say: ['No arranca y llevo cuatro pizzas. Cuatro. Se están enfriando mientras te lo cuento.', 'Hace «clac, clac» y se calla. ¿Tú entiendes de motos? Es que me descuentan los minutos.'],
      opts: [
        { id: 'arreglar', label: 'Mirarle el motor', stat: 'conduccion', base: 0.52, win: { energy: 18, say: ['¡Un cable suelto! Toma, quédate una pizza. Diré que la pidió un fantasma.', '¡Suena! ¡Suena como el primer día! Toma, una cuatro quesos. Diré que eran tres.'] }, lose: { say: ['Ahora hace «clac, clac, clac». Has añadido uno.', 'Vale, ahora además echa humo. Pero poco.'] } },
        { id: 'empujar', label: 'Empujarla calle abajo', energy: 7, win: { respect: 1, train: 'conduccion', say: ['Arranca en la cuesta. Te da las gracias a gritos desde el semáforo.', 'Tose dos veces, arranca y desaparece. La calle entera huele a pizza.'], tell: true } },
        { id: 'no', label: 'No tienes ni idea de motos', win: { say: ['Ni yo. Y reparto con una.', 'Pues ya somos dos. Voy a llamar a mi madre.', 'Tranquilidad. Le voy a dar una patada, que a veces lo entiende.'] } },
      ],
    },
    taxi: {
      w: 2, every: 4, hours: [9, 26], who: 'ba_taxista',
      say: ['Me ha encajonado una furgoneta y llevo a una señora dentro con el contador en marcha. {p} € si me lo sacas de aquí.', 'Yo aparco de oído. Y hoy no oigo. ¿Me sacas el taxi de ese hueco por {p} €?'],
      opts: [
        { id: 'sacar', label: 'Sacarlo tú', stat: 'conduccion', base: 0.5, win: { cash: 'p', respect: 1, say: ['Ni un roce. La señora ha aplaudido.', 'Ni con cámara lo saco yo así. Toma, te lo has ganado.'] }, lose: { pay: 'p2', say: ['Eso era un retrovisor. Era. Vamos a medias, que son {p2} €.', 'Ese ruido costaba el doble. A medias, {p2} €.'] } },
        { id: 'guiar', label: 'Guiarle desde la acera', mins: 10, win: { train: 'conduccion', say: ['Dale, dale, dale… ¡para! Ha salido. La señora ya se había ido en metro, pero ha salido.'], tell: true } },
        { id: 'no', label: 'Que espere a la furgoneta', win: { say: ['La señora dice que ella también espera. Va por los doce euros.', 'Pues aquí nos quedamos, la señora, el contador y yo.'] } },
      ],
    },
    ajedrez: {
      w: 2.5, every: 2, zones: ['parque', 'esquina'], hours: [10, 21], who: 'ba_ajedrez',
      say: ['Treinta años en esta mesa y no me ha ganado nadie. {p} € la partida. Los hay que pagan solo por sentarse.', 'Juegas de pie, te lo noto. Siéntate. {p} €, y te dejo las blancas.'],
      again: { mate: ['Desde el otro día no duermo. He repasado la partida cuarenta veces. Siéntate. {p} €.', 'Tú. Aquí. Ahora. {p} €. He estudiado.'] },
      opts: [
        { id: 'jugar', label: 'Jugarte {p} €', stat: 'astucia', base: 0.4, mins: 20, win: { cash: 'p', respect: 2, mark: 'mate', say: ['Mate. Mate. Que no se entere nadie. ¿Me oyes? Nadie.', 'Otra vez. Voy a tener que cambiar de parque.'] }, lose: { pay: 'p', say: ['Mate en siete. Lo has visto en el seis, que no está mal.', 'Has sacado la dama muy pronto. Todos la sacáis muy pronto.'] } },
        { id: 'mirar', label: 'Sentarte a mirar una partida', mins: 20, win: { train: 'astucia', say: ['Fíjate en las manos, no en las piezas. Las manos siempre avisan.', 'Ese alfil lleva tres jugadas pidiendo auxilio, y nadie le escucha.', 'Quien mira el reloj, pierde. Aquí y en todas partes.'] } },
        { id: 'no', label: 'Otro día', win: { say: ['Eso dijo el campeón de la provincia. Lo dijo tres años.', 'Aquí estaré. El alfil no se mueve solo.', 'Otro día, otro día. Así me he quedado yo sin rivales.'] } },
      ],
    },
    pulso: {
      w: 2, every: 3, zones: ['esquina', 'callejon'], hours: [17, 28], who: 'ba_forzudo',
      say: ['Dicen en el bar que no aguantas un pulso ni con el camarero. {p} €. Yo no digo nada, ¿eh? Lo dicen ellos.', 'Tengo la mesa, tengo el codo y tengo {p} €. Me falta alguien que pierda.'],
      opts: [
        { id: 'echar', label: 'Echarle el pulso', stat: 'fuerza', base: 0.44, energy: 6, win: { cash: 'p', respect: 2, say: ['¡Trampa! ¿No? Pues no. Toma. Que no se entere mi mujer.', 'Me has pillado frío. Y templado. Y caliente. Toma, anda.'] }, lose: { pay: 'p', say: ['Tienes buena muñeca. Para escribir.', 'Eso te pasa por desayunar poco. Vuelve cuando comas legumbres.'] } },
        { id: 'camarero', label: 'Convencerle de que rete al camarero', stat: 'labia', base: 0.55, win: { respect: 1, say: ['Ha ganado el camarero. Nadie se lo esperaba, y el camarero menos.'], tell: true }, lose: { respect: -1, say: ['Ya, ya. Que tienes miedo. Se lo digo a los del bar.'] } },
        { id: 'no', label: 'Tienes la muñeca mal', win: { say: ['Todos tenéis la muñeca mal. Es una epidemia.', 'Ya. Y mañana será el codo.', 'Pues me vuelvo a la barra, a ver si el camarero se anima.'] } },
      ],
    },
    rifa: {
      w: 2, every: 6, hours: [10, 20], who: 'ba_paquita',
      say: ['Vendo papeletas para el jamón. {p} € una, {p2} € las tres. Es para arreglar la campana, que da las doce a las once y cuarto.', '¿Una papeleta para la rifa? Es un jamón de nueve kilos. Lo tengo en casa y ya le hablo.'],
      opts: [
        { id: 'una', label: 'Una, por {p} €', cost: 'p', win: { heat: -1, later: { id: 'jamon', p: 0.3, else: 'jamon_no', in: [1100, 1900] }, say: ['El veintidós. Los dos patitos. Suerte.', 'El siete. A ese le tengo yo mucha fe.', 'El trece. No me mires así, alguien tiene que llevarlo.'] } },
        { id: 'tres', label: 'Tres, por {p2} €', cost: 'p2', win: { heat: -2, later: { id: 'jamon', p: 0.6, else: 'jamon_no', in: [1100, 1900] }, say: ['Así se arregla una campana. Mañana es el sorteo.', 'Tres. Eso es querer jamón de verdad. Mañana lo sabremos.'] } },
        { id: 'no', label: 'No comes jamón', win: { say: ['Pues tú te lo pierdes. Y la campana, también.', 'Pues para un sobrino. Todo el mundo tiene un sobrino.'] } },
      ],
    },
    jamon: {
      w: 0, hours: [9, 22], who: 'ba_paquita',
      say: ['¡El jamón! ¡Te ha tocado a ti! Nueve kilos. Baja con las dos manos.'],
      opts: [
        { id: 'comer', label: 'Llevártelo a casa', win: { energy: 45, say: ['Que te aproveche, corazón. El hueso, para mi caldo.'] } },
        { id: 'repartir', label: 'Abrirlo aquí mismo y que coma todo el mundo', mins: 20, win: { trustAll: 5, respect: 4, crowd: 60, say: ['Ha venido gente de tres calles más allá. Uno ha traído pan. Nadie pregunta de dónde sale.'], tell: true } },
        { id: 'vender', label: 'Vendérselo al del bar', win: { cash: 'p3', say: ['¿Venderlo? ¿Un jamón de la campana? Ay. En fin. Toma, {p3} €.'] } },
      ],
    },
    jamon_no: {
      w: 0, hours: [9, 22], who: 'ba_paquita',
      say: ['El jamón le ha tocado al del cuarto B. Otra vez. Ya van tres años.'],
      opts: [
        { id: 'quien', label: 'Preguntar quién organiza la rifa', win: { respect: 1, say: ['Mi cuñado. El del cuarto B. Ay. Ay, espera.'] } },
        { id: 'nada', label: 'Qué se le va a hacer', win: { heat: -2, say: ['Qué buen perder tienes. Toma, unas croquetas.'] } },
      ],
    },
    // Un cliente tuyo que va justo
    prestamo: {
      w: 2, every: 5, hours: [10, 23], who: 'contacto',
      say: ['Me da mucha vergüenza pedírtelo. ¿Me dejas {p} € unos días? Es por la luz. Me la cortan el jueves.', '¿Tú me dejarías {p} €? Te los devuelvo, de verdad. Es para el dentista, que ya mastico por un solo lado.'],
      opts: [
        { id: 'dejar', label: 'Dejarle {p} €', cost: 'p', win: { bond: 9, later: { id: 'devuelve', p: 0.85, in: [2200, 4200] }, say: ['Gracias. Gracias de verdad. No se lo he pedido a nadie más.', 'Me has salvado la semana. Te lo devuelvo, te lo prometo.'] } },
        { id: 'mitad', label: 'Darle {p2} € y que no te deba nada', cost: 'p2', win: { bond: 5, say: ['¿Y ya está? Pues me has quitado un peso. Bueno, medio.', 'No sé qué decir. Bueno, sí: gracias.'] } },
        { id: 'no', label: 'Ahora no puedes', win: { bond: -3, say: ['Claro, claro. No pasa nada. No tenía que haber dicho nada.', 'Vale. Haz como que no te lo he pedido, por favor.'] } },
      ],
    },
    devuelve: {
      w: 0, hours: [9, 27], who: 'contacto',
      say: ['Tus {p} €. Y unos tomates de mi padre, que dice que gracias, aunque no sabe por qué.'],
      opts: [
        { id: 'coger', label: 'Cogerlo todo', win: { cash: 'p', energy: 8, say: ['Con un poco de sal. Ya me contarás.'] } },
        { id: 'quedar', label: 'Que se quede el dinero', win: { bond: 10, respect: 2, say: ['¿Lo dices en serio? No sé qué decir. Los tomates sí te los quedas.'] } },
      ],
    },

    // --- COSAS QUE PASAN ---
    movil: {
      w: 1.5, every: 6, hours: [10, 26], who: '', name: 'Un móvil en un banco', tell: true, gone: 'Deja de sonar. Al rato pasa alguien y se lo lleva.',
      say: ['Suena un móvil en el banco de al lado. No hay nadie. En la pantalla pone «MAMÁ».', 'Algo vibra encima de una papelera. Es un móvil. Lleva nueve llamadas perdidas de «MAMÁ».'],
      opts: [
        { id: 'coger', label: 'Contestar', mins: 15, win: { cash: 'p', respect: 1, say: ['«¿Y mi hijo?». El hijo, que tiene cuarenta y dos años, llega corriendo a los diez minutos. Te da {p} € y un abrazo.'], tell: true } },
        { id: 'vender', label: 'Venderlo en el bazar', mins: 10, win: { cash: 'p2', heat: 3, moral: -4, say: ['Te dan {p2} €. Sigue sonando mientras los cuentan.'], tell: true } },
        { id: 'no', label: 'Dejarlo sonar', win: { say: ['Suena cuatro veces más. Luego, un mensaje: «No pasa nada, hijo».', 'Se calla. A los dos minutos empieza otra vez. Las madres no se rinden.'], tell: true } },
      ],
    },
    lluvia: {
      w: 1.5, every: 3, hours: [9, 27], who: '', name: 'Se pone a llover', not: ['calor'], tell: true, gone: 'Escampa antes de que te decidas.',
      say: ['Cae un cubo de agua de golpe y la calle se vacía en diez segundos. Quedáis una paloma y tú.', 'Primero cae una gota. Luego, todas las demás. En medio minuto no queda nadie.', 'Se pone a llover de lado. Un paraguas pasa volando sin nadie debajo.'],
      opts: [
        { id: 'portal', label: 'Meterte en un portal', mins: 20, win: { heat: -3, say: ['Compartes portal con un señor que te cuenta otras lluvias. Mejores, dice.', 'El portal está lleno. Una señora reparte caramelos como si fuera un refugio.', 'Veinte minutos mirando buzones. Te aprendes los apellidos de media escalera.'], tell: true } },
        { id: 'quedar', label: 'Quedarte: quien salga, saldrá a por ti', energy: 9, win: { crowd: 60, soon: true, say: ['A los cinco minutos asoma una capucha. Luego otra. Con esta lluvia no hay ni patrullas.', 'Te calas hasta los huesos. Pero quien sale con este tiempo sabe muy bien a qué sale.', 'Un paraguas cruza la calle directo hacia ti. Detrás viene otro.'], tell: true } },
      ],
    },
    camara: {
      w: 1.5, every: 7, hours: [9, 18], who: 'ba_tecnica',
      say: ['Vengo a poner una cámara en esa farola. Orden del ayuntamiento. ¿Le importa apartarse un poco? Un poco más. Más.', 'Me mandan instalar una cámara aquí. Dicen que es una zona «con mucha vida». ¿Me sujeta la escalera?'],
      opts: [
        { id: 'sol', label: 'Decirle que ahí le va a dar el sol', stat: 'labia', base: 0.52, win: { heat: -4, say: ['Pues es verdad. La pongo mirando al contenedor, que también es del ayuntamiento.', 'Ahora que lo dice… La pongo hacia la fuente. Las palomas no protestan.'] }, lose: { heat: 6, say: ['El sol no molesta. Y usted sale estupendamente.', 'Lleva visera. Lo han pensado todo.'] } },
        { id: 'pagar', label: 'Invitarla a comer', cost: 'p', win: { heat: -4, say: ['Con el estómago lleno se ve todo más claro. Lo claro es que aquí no hace falta ninguna cámara.', 'Menudo postre. Voy a poner en el informe que la farola está torcida.'] } },
        { id: 'no', label: 'Apartarte', win: { heat: 4, say: ['Queda instalada. La lucecita roja te sigue cuando andas.', 'La prueba dos veces. Las dos veces sales tú.'], tell: true } },
      ],
    },
    directo: {
      w: 1.5, every: 4, hours: [12, 26], who: 'ba_video',
      say: ['¡Estamos en directo desde la calle más auténtica de la ciudad! ¡Saluda! ¡Hay cuatro mil personas viéndote!', '¡Gente, gente! ¡Personaje local! Cuéntanos, ¿tú qué haces aquí todo el día?'],
      opts: [
        { id: 'saludar', label: 'Saludar', win: { respect: 3, heat: 6, say: ['¡Qué carisma! Te están pidiendo que salgas mañana. ¿Vas a estar mañana? ¿A qué hora?', '¡Ha saludado! ¡Suben los corazones! ¡Esto hay que repetirlo!'] } },
        { id: 'borrar', label: 'Pedirle que te tape la cara', stat: 'labia', base: 0.52, win: { heat: -1, say: ['Vale, vale. Te pongo una sandía encima. Queda hasta mejor.', 'Hecho. Ahora eres una berenjena con zapatos. No preguntes.'] }, lose: { heat: 4, say: ['Lo he preguntado en los comentarios y dicen que no.'] } },
        { id: 'girar', label: 'Darte la vuelta con disimulo', stat: 'astucia', base: 0.6, win: { say: ['Solo sale tu espalda. Tiene muy buenos comentarios.'], tell: true }, lose: { heat: 4, say: ['Detrás había un escaparate. Sales dos veces.'], tell: true } },
      ],
    },
    caida: {
      w: 1.5, once: true, hours: [9, 22], who: 'ba_ciclista',
      say: ['Ay. No, no, estoy bien. Una pregunta: ¿la rodilla tiene que doblarse para ese lado?'],
      opts: [
        { id: 'llevar', label: 'Acompañarla al ambulatorio', mins: 35, energy: 6, win: { respect: 3, heat: -3, later: { id: 'ciclista', in: [2600, 4600] }, say: ['Tres puntos y una pegatina. Me la han dado a mí, pero te la mereces tú.'] } },
        { id: 'llamar', label: 'Llamar a urgencias y esperar con ella', mins: 12, win: { respect: 1, heat: 3, later: { id: 'ciclista', p: 0.5, in: [2600, 4600] }, say: ['Viene la ambulancia. Y detrás, por si acaso, una patrulla. Gracias, de verdad.'] } },
        { id: 'no', label: 'Hacer como que no lo has visto', win: { respect: -1, say: ['Se va a la pata coja, con la bici a cuestas. Lo ha visto toda la terraza.'], tell: true } },
      ],
    },
    ciclista: {
      w: 0, hours: [9, 23], who: 'ba_ciclista',
      say: ['¡Eres tú! La rodilla dobla ya para el lado bueno. Trabajo en un vivero y te he traído una cosa.'],
      opts: [
        { id: 'abono', label: 'Coger el abono', win: { supply: ['fert_green', 2], say: ['Es del que usamos con las orquídeas. Para tus tomates. Porque son tomates, ¿no?'] } },
        { id: 'semilla', label: 'Preguntarle por semillas raras', win: { seed: 'cara', say: ['Alguna entra mezclada con las petunias y nadie la reclama. Toma.'] } },
      ],
    },
    portal: {
      w: 2, every: 4, zones: ['esquina', 'callejon'], hours: [10, 24], who: 'ba_portal',
      say: ['Llevas tres tardes en mi portal. Mi suegra cree que eres el portero y te ha sacado la basura.', 'Perdona, vivo aquí. Es que cada vez que salgo te digo buenas tardes y empieza a ser una relación.'],
      opts: [
        { id: 'basura', label: 'Bajar tú la basura', mins: 6, energy: 3, win: { heat: -4, say: ['Dice mi suegra que eres lo mejor que le ha pasado a esta escalera.', 'Te ha guardado un trozo de bizcocho. Eso no lo hace ni conmigo.'] } },
        { id: 'charla', label: 'Decirle que esperas a alguien', stat: 'labia', base: 0.58, win: { heat: -1, say: ['¿Tres días? Eso es amor. Suerte.', 'Pues que llegue pronto, que te vas a resfriar.'] }, lose: { heat: 3, say: ['Ya. Pues lo comento en la reunión de vecinos, a ver qué opinan.'] } },
        { id: 'no', label: 'La calle es de todo el mundo', win: { heat: 3, say: ['El portal no.', 'Eso díselo a mi suegra, que ya viene bajando.'] } },
      ],
    },
    mural: {
      w: 1.5, once: true, hours: [10, 21], who: 'ba_grafitera',
      say: ['Esa pared pide algo grande. Por {p} € te pinto lo que quieras. Menos delfines. Estoy harta de delfines.'],
      opts: [
        { id: 'cara', label: 'Tu cara, de tres metros', cost: 'p', win: { respect: 6, heat: 6, say: ['Te he puesto las cejas un poco más mafiosas. De nada.'] } },
        { id: 'barrio', label: 'Algo bonito para el barrio', cost: 'p', win: { trustAll: 4, heat: -3, crowd: 120, say: ['He pintado a doña Paquita con alas. Ha llorado media calle. Paquita la primera.'] } },
        { id: 'no', label: 'La pared está bien así', win: { say: ['Pues delfín.'] } },
      ],
    },
    corredor: {
      w: 2, every: 4, hours: [12, 28], who: 'ba_corredor', tell: true, gone: 'Alguien ha barrido la acera. La bolsa ya no está.',
      say: ['Uno pasa corriendo, suelta una bolsa a tus pies y sigue sin mirar atrás. Detrás no viene nadie. De momento.', 'Un bulto cae rodando hasta tus zapatos. Quien lo llevaba ya va por el semáforo, y no parece que piense volver.'],
      opts: [
        { id: 'coger', label: 'Quedarte la bolsa', win: { get: true, heat: 3, later: 'dueno', say: ['{g} g de {h}. Y nadie te ha visto. Crees.', 'Pesa lo suyo: {g} g de {h}. Miras a los lados. Nada. Demasiado nada.'], tell: true } },
        { id: 'devolver', label: 'Correr detrás y dársela', energy: 8, win: { cash: 'p', respect: 1, say: ['¡Buf! Pensaba que la había perdido. Toma, por las molestias.', 'Me has dado un susto y una alegría, en ese orden. Toma, para un café. O para varios.'] } },
        { id: 'dejar', label: 'Ni mirarla', win: { say: ['Al rato pasa alguien, la recoge y se va silbando.', 'Un perro la olisquea, estornuda y sigue su camino. Cuando vuelves a mirar, ya no está.'], tell: true } },
      ],
    },
    dueno: {
      w: 0, hours: [9, 28], who: 'ba_bolsa',
      say: ['El otro día se me cayó algo justo aquí. Una bolsa. {g} g. ¿Te suena?'],
      opts: [
        { id: 'pagar', label: 'Pagarle lo que había', cost: 'p', win: { respect: 2, say: ['Así se arreglan las cosas. Me acordaré de ti, para bien.'] } },
        {
          id: 'mentir', label: 'No has visto ninguna bolsa', stat: 'labia', base: 0.45,
          win: { say: ['Mmm. Vale. Si te enteras de algo, me lo dices.'] },
          lose: { lost: 0.15, energy: -10, respect: -1, say: ['Mientes fatal. Esto me lo cobro yo.'] },
        },
        { id: 'devolver', label: 'Darle {g} g de lo que llevas', giveAll: true, win: { respect: 3, say: ['No es la mía, pero me vale. Hay que tener valor para reconocerlo.'] } },
      ],
    },
    vecina: {
      w: 2, every: 2, hours: [9, 21], who: 'ba_paquita', zones: ['esquina', 'callejon'],
      say: ['Ay, qué bien que estás aquí. ¿Me subes la compra? Es un tercero sin ascensor.', 'Tú que estás siempre ahí de pie, ¿me echas una mano con las bolsas?', 'He comprado patatas para todo el mes y el ascensor es un cartel que pone «próximamente». ¿Me ayudas?', 'Cuatro garrafas de agua y yo con esta cadera. ¿Tienes un momento?'],
      opts: [
        { id: 'subir', label: 'Subírsela', mins: 12, energy: 6, win: { train: 'fuerza', heat: -4, tip: true, say: ['Qué joya. Si preguntan por ti, yo no sé nada.', 'Toma, unas croquetas. Y ojo, que desde el balcón se ve todo.', 'Déjalo ahí mismo. ¿Quieres un vaso de agua? ¿Un flan? ¿Las zapatillas de mi difunto?', 'Gracias, corazón. A este piso ya no sube ni el cartero.'] } },
        { id: 'no', label: 'Ahora no puedes', win: { heat: 1, say: ['Ya. Mucho trabajo, se ve. De pie. En la acera.', 'Pues despacito, como siempre. Un escalón y un santo.', 'No pasa nada. Ya le contaré a la del quinto lo bien que estás ahí de pie.'] } },
      ],
    },
    vinos: {
      w: 2, every: 2, hours: [18, 28], who: 'ba_vinos',
      say: ['¡Atención, barrio! ¡Aquí! ¡Aquí hay de la buena! ¡Que lo sepa todo el mundo!', '¡Esta persona! ¡Esta persona es lo mejor de esta calle! ¡Y vende!', '¡Señora! ¡Señora, no compre pan! ¡Compre aquí!'],
      opts: [
        { id: 'callar', label: 'Calmarle con buenas palabras', stat: 'labia', base: 0.55, win: { heat: -1, say: ['Perdona. Es que me emociono. Te quiero mucho.', 'Chis. Vale. Nuestro secreto. ¡NUESTRO SECRETO! Perdón.'] }, lose: { heat: 5, say: ['¿Que me calle? ¡Que me calle, dice! ¡EH! ¡DICE QUE ME CALLE!', '¡Más bajo no sé hablar! ¡Pregúntale a mi mujer! ¡CARMEN, QUE DICE QUE HABLE MÁS BAJO!'] } },
        { id: 'cafe', label: 'Invitarle a un café', cost: 2, win: { say: ['Con leche. Y un bollo. Eres mejor persona que mi cuñado.', 'Un café. Pues mira, igual sí que me hacía falta.', '¡Un brindis! Con café. Bueno, un brindis triste.'] } },
        { id: 'cruzar', label: 'Cruzar la calle y esperar', mins: 12, win: { heat: 1, say: ['Canta dos canciones, saluda a una farola y se va.', 'Le da la enhorabuena a un buzón y sigue calle abajo.'], tell: true } },
      ],
    },
    boda: {
      w: 2, every: 6, hours: [11, 20], who: 'ba_fotografa',
      say: ['Perdona. En el lado del novio falta gente y en la foto se nota muchísimo. ¿Tú tienes diez minutos y cara de primo?', 'Se me ha ido medio lado de la novia al bar. ¿Te pones? Solo hay que sonreír y no parpadear.'],
      opts: [
        { id: 'posar', label: 'Ponerte en la foto', mins: 12, win: { respect: 1, trustAll: 1, crowd: 90, say: ['¡Precioso! La abuela te ha llamado Alberto. Ya eres de la familia.', 'Has salido con los ojos abiertos. El único. Te mando una copia.'] } },
        { id: 'discurso', label: 'Ponerte y, de paso, dar un discurso', stat: 'labia', base: 0.5, mins: 20, win: { cash: 'p', respect: 3, crowd: 120, say: ['Ha llorado hasta el camarero. El padrino te ha metido {p} € en el bolsillo.', 'Nadie sabe quién eres y todos te quieren. Toma, {p} €, de parte de los novios.'] }, lose: { heat: 2, crowd: 60, say: ['Has dicho otro nombre. El de otra novia. La que estaba allí se llama Raquel.'] } },
        { id: 'no', label: 'Hoy no tienes cara de primo', win: { say: ['Pues pongo al del kiosco. Otra vez. Ya sale en nueve bodas.', 'Lástima. Tenías la altura perfecta para tapar al cuñado.'] } },
      ],
    },
    loro: {
      w: 2, every: 9, not: 'loro', hours: [9, 21], who: '', name: 'Un loro en una farola', tell: true, gone: 'El loro se va volando. Sigue gritando precios tres calles más allá.',
      say: ['Hay un loro verde en la farola. Lleva un rato mirándote. «¡A ocho el gramo!», grita. «¡A ocho! ¡A ocho!». Es tu voz. Clavada.', 'En la farola hay un loro. Se aclara la garganta y dice, con tu voz: «Esto no lo has visto». Se ríe la calle entera.'],
      opts: [
        { id: 'pipas', label: 'Subir a por él con unas pipas', stat: 'fuerza', base: 0.55, energy: 5, win: { mark: 'loro', heat: -2, later: { id: 'loro2', in: [240, 900] }, say: ['Se te sube al hombro y se calla. En la pata lleva una placa con un teléfono. Llamas.'], tell: true }, lose: { heat: 5, say: ['Se cambia de farola. Ahora grita tu precio y tu talla de zapatos.'], tell: true } },
        { id: 'ensenar', label: 'Enseñarle otra frase', stat: 'astucia', base: 0.52, mins: 15, win: { heat: -4, say: ['A los quince minutos ya solo grita «¡Pan de pueblo! ¡Recién hecho!». Tres personas preguntan dónde.'], tell: true }, lose: { heat: 4, say: ['Aprende la frase nueva. La dice detrás de la otra: «¡A ocho el gramo! ¡Pan de pueblo!».'], tell: true } },
        { id: 'irte', label: 'Disimular y cambiar de acera', mins: 10, win: { heat: 3, say: ['Disimulas muy bien. El loro también cambia de acera.'], tell: true } },
      ],
    },
    loro2: {
      w: 0, hours: [9, 23], who: 'ba_lorero',
      say: ['¿Fuiste tú quien encontró a Don Pío? El loro, sí. Se escapa siempre, y vuelve con frases nuevas. Desde ayer dice «esto se deja oler». No sé de dónde lo saca.', '¡Gracias por lo del loro! Llevaba tres días fuera. Ha vuelto diciendo unas cosas que mi mujer lo ha apuntado a clases de música.'],
      opts: [
        { id: 'premio', label: 'Aceptar la recompensa', win: { cash: 'p', say: ['Toma, {p} €. Y si lo oyes por la calle, tú no contestes, que se anima.'] } },
        { id: 'cafe', label: 'No hace falta. Cuéntame qué ve desde la farola', win: { patrol: true, trustAll: 1, say: ['Imita la sirena siempre a la misma hora. Al principio pensé que era cosa suya. Apunta.'] } },
      ],
    },
    encuesta: {
      w: 2.5, every: 4, hours: [10, 20], who: 'ba_encuesta',
      say: ['Una encuesta rapidísima. ¿A qué se dedica usted? Es para el ayuntamiento. Bueno, para la empresa que le hace las encuestas al ayuntamiento.', '¿Tiene dos minutos? Son catorce. Primera pregunta: del uno al diez, ¿qué tal duerme?'],
      opts: [
        { id: 'comercio', label: '«Comercio de proximidad»', stat: 'labia', base: 0.55, win: { heat: -3, say: ['«Producto local, trato directo». Es usted lo que el ayuntamiento quiere oír. Le pongo un diez.', 'Qué bonito. Por cuenta propia, entonces. Le acompaño en el sentimiento.'] }, lose: { heat: 3, say: ['«Proximidad». ¿Y qué vende, exactamente? Hay un hueco para ponerlo. Es un hueco muy grande.'] } },
        { id: 'todas', label: 'Contestar las catorce', mins: 14, win: { patrol: true, say: ['¡Es la primera persona que llega al final! Llevo aquí desde las ocho y solo me han hecho caso los de la patrulla. Le cuento a qué hora pasan.', 'Catorce de catorce. Me ha alegrado el día. Tenga un bolígrafo y un consejo: esos de azul vuelven siempre a la misma hora.'] } },
        { id: 'no', label: 'No tienes dos minutos', win: { say: ['Le pongo «no sabe, no contesta». Somos ya once mil.', 'Lo entiendo. Yo tampoco me pararía.'] } },
      ],
    },
    tuna: {
      w: 2, every: 6, hours: [18, 27], who: 'ba_tuno',
      say: ['¡Buenas noches, corazón! ¿Le cantamos algo a esa cara tan triste? Somos nueve, y dos afinamos.', 'La tuna no se elige, la tuna te encuentra. ¡Compañeros! ¡Aquí hay alguien sin serenata!'],
      opts: [
        { id: 'pagar', label: 'Pagarles para que canten en otra acera', cost: 'p', win: { heat: -4, say: ['¡Oído! ¡Compañeros, a molestar a la comisaría! No sabes lo bien que suena ese portal.'] } },
        { id: 'aqui', label: 'Que se queden y hagan ruido', win: { crowd: 150, heat: 2, say: ['¡Clavelitoooos! Se para media calle. La otra media cierra las ventanas.', 'Nueve capas, seis guitarras y una pandereta que va por su cuenta. Ya hay corro.'] } },
        { id: 'correr', label: 'Correr', stat: 'fuerza', base: 0.5, energy: 6, win: { respect: 1, say: ['Te siguen dos calles, pero con capa se corre fatal.'], tell: true }, lose: { heat: 3, energy: -4, say: ['Te alcanzan. Te cantan. Te sabes la segunda estrofa, y eso es lo peor.'], tell: true } },
      ],
    },
    grua: {
      w: 2.5, every: 5, zones: ['esquina', 'callejon'], hours: [9, 24], who: 'ba_grua',
      say: ['Este coche está en un vado. Si es suyo, corra. Si no, apártese, que esto sube solo. Dentro hay unas gafas de {c}.', 'Me llevo este. Pone «vuelvo en cinco minutos, {c}» en un papel, pero eso lo pone todo el mundo.'],
      opts: [
        { id: 'hablar', label: 'Convencerla de que espere', stat: 'labia', base: 0.5, win: { bond: 10, say: ['Dos minutos. Que tengo a uno en doble fila desde el lunes. Uy, mire, ahí viene corriendo.', 'Venga, por ser usted. Dígale a {c} que un vado es un vado.'] }, lose: { bond: 2, say: ['Ya está arriba. Si quiere saludarlo, son noventa euros y está en las afueras.'] } },
        { id: 'mover', label: 'Moverlo tú, que está abierto', stat: 'conduccion', base: 0.52, win: { bond: 12, respect: 1, say: ['Lo sacas del gancho a pulso de embrague. La de la grúa aplaude. {c} te debe una.'], tell: true }, lose: { bond: 3, heat: 3, say: ['Lo mueves. Hacia la grúa. Le ahorras trabajo.'], tell: true } },
        { id: 'pagar', label: 'Pagar tú la multa', cost: 'p', win: { bond: 14, say: ['Pagado y bajado. Qué amistades, oiga. A mí nadie me ha pagado nunca ni un café.'] } },
        { id: 'no', label: 'No es asunto tuyo', win: { bond: -2, say: ['Pues arriba. Bonitas gafas.', 'Luego vienen todos con la misma cara. La de «eran cinco minutos».'] } },
      ],
    },
    mago: {
      w: 2, every: 5, zones: ['esquina', 'parque'], hours: [12, 25], who: 'ba_mago',
      say: ['Usted. Sí, usted, que lleva cara de tener algo en el bolsillo. Voy a adivinar cuántas cosas. Silencio, por favor.', 'Damas y caballeros, necesito a alguien que no se ponga nervioso. No, usted no, que se ha puesto nervioso. Usted.'],
      opts: [
        { id: 'pillar', label: 'Fijarte en la otra mano', stat: 'astucia', base: 0.5, win: { cash: 'p', respect: 2, say: ['Le has visto la paloma. Te paga {p} € para que no digas dónde la lleva. No vas a poder olvidarlo.'], tell: true }, lose: { lost: 0.06, say: ['Miras la otra mano. Era la otra. Cuando se va, te falta algo de dinero. Y un botón.'], tell: true } },
        { id: 'seguir', label: 'Seguirle la corriente', mins: 10, win: { crowd: 120, heat: 1, say: ['Te saca del bolsillo un pañuelo, otro pañuelo y doce metros de pañuelo. De lo tuyo, ni palabra. Es un profesional.', 'Adivina el número, el color y a quién le debes dinero. Aplauso enorme. Hay corro para rato.'], tell: true } },
        { id: 'no', label: 'Vas con las manos quietas y la boca cerrada', win: { say: ['Una persona difícil. Me gusta. Tenga su reloj.', 'No pasa nada. El truco ya estaba hecho. Mire en el zapato.'] } },
      ],
    },
    pelea: {
      w: 2, every: 3, hours: [17, 28], who: ['ba_obrero', 'ba_vinos'], tell: true, gone: 'Se cansan de gritar y se van cada uno por su lado.',
      say: ['Dos se empujan en mitad de la acera por un sitio para aparcar. La gente empieza a sacar el móvil. Como sigan, viene la policía.', 'Hay dos gritándose por una plaza de aparcamiento. Ninguno de los dos lleva coche. Alguien ya está llamando.'],
      opts: [
        { id: 'separar', label: 'Meterte a separarlos', stat: 'fuerza', base: 0.5, win: { respect: 2, heat: -1, say: ['Vale, vale. Si el sitio era para motos.', 'Que sí, que ya está. Si es que llevamos así desde primaria.'] }, lose: { energy: -12, heat: 2, say: ['Te llevas un codo en la ceja que no era para ti.', 'Los dos te piden perdón a la vez. Tus costillas no lo aceptan.'], tell: true } },
        { id: 'irte', label: 'Quitarte de en medio', mins: 10, win: { say: ['Das una vuelta a la manzana. Cuando vuelves están abrazados.', 'Cuando vuelves, otro ha aparcado en el sitio. Los dos lo miran en silencio.'], tell: true } },
        { id: 'mirar', label: 'Quedarte a mirar', win: { heat: 3, say: ['Sales de fondo en catorce vídeos.', 'Te piden que hagas de árbitro. Cuatro móviles te enfocan.'], tell: true } },
      ],
    },
  };

  // Lo que pregunta quien se queda contento y aún no está en tu agenda
  const NUMBER = {
    say: ['Oye, esto está muy bien. Soy {n}. ¿Te apunto mi número?', 'Me llamo {n}. ¿Te puedo escribir cuando se me acabe?'],
    opts: [
      { id: 'si', label: 'Guardar su número', win: { friend: true, say: ['Estupendo. Te escribo pronto.', '¡Genial! Te mando un hola para que lo guardes.', 'Apuntado. Prometo escribir a horas normales.'] } },
      { id: 'no', label: 'Mejor no', win: { say: ['Lo entiendo. Pues ya nos veremos por aquí.', 'Vale, vale. A la antigua, entonces.'] } },
    ],
  };

  // Lo que se lee en la escena mientras dura el corro
  const CROWDS = { boda: 'una boda haciéndose fotos', tuna: 'la tuna, tocando', mago: 'corro con un mago', musico: 'corro con guitarra', jamon: 'cola para el jamón', lluvia: 'gente con capucha', mural: 'gente mirando la pared' };

  IC.BarrioData = { PEOPLE, RIVALS, SLOTS, OCCASIONS, EVENTS, NUMBER, CROWDS };
})(window);
