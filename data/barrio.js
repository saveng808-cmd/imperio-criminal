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
//
// En los textos: {g} gramos, {h} variedad, {p} y {p2} precios, {c} un cliente tuyo, {prov} un proveedor,
//                {r} el rival, {otra} otra zona, {hasta} una hora.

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
      say: ['Hello! Tú… ¿vendes? {g} g, please. ¿How much?', 'Amigo, mi hotel is very boring. ¿{g} g?'],
      opts: [
        { id: 'normal', label: 'Cobrarle {p} €, lo normal', win: { sell: 'p', say: ['Oh, very cheap! Gracias, gracias.', '¡Olé! Best city.'] } },
        {
          id: 'doble', label: 'Cobrarle {p2} €', stat: 'labia', base: 0.55,
          win: { sell: 'p2', say: ['OK, OK. Is the same in my country.', '¿{p2}? Perfect.'] },
          lose: { say: ['No, no. My friend paid the half. Bye!'] },
        },
        { id: 'no', label: 'Hacer como que no entiendes', win: { say: ['Ah… sorry. Churros?'] } },
      ],
    },
    grupo: {
      w: 4, sale: true, big: true, hours: [20, 27], who: ['nuevo', 'ba_obrero', 'ba_enfermera'],
      say: ['Somos cinco y mañana no trabaja nadie. {g} g de {h} por {p} €. ¿Hay trato?', 'Me mandan a mí porque he perdido la apuesta. {g} g, {p} €, y no regateo.'],
      opts: [
        { id: 'vender', label: 'Dárselo todo aquí', win: { sell: 'p', heat: 3, say: ['¡Eres un sol! ¡Chicos, que sí que tiene!'] } },
        { id: 'partes', label: 'En dos veces y sin gritar', mins: 15, win: { sell: 'p', say: ['Vale, vale, como en las películas. Hecho.'] } },
        { id: 'no', label: 'Decirle que no', win: { say: ['Pues vaya. Ahora me toca volver con las manos vacías.'] } },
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
        { id: 'no', label: 'No sabes de qué te habla', win: { say: ['Ah. Vale. Perdona, ¿eh? Perdona.'] } },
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
        { id: 'vender', label: 'Vendérselo', win: { sting: true, say: ['Muy bien. Quédate donde estás. Policía.'] } },
        {
          id: 'preguntar', label: 'Preguntarle quién le manda', stat: 'astucia', base: 0.6,
          win: { respect: 1, heat: -2, say: ['Eh… un amigo. De toda la vida. Bueno, se me hace tarde.', 'Se toca la oreja, mira a la acera de enfrente y se va. Era de la secreta.'], tell: [false, true] },
          lose: { stay: true, say: ['Un amigo. ¿Tienes o no tienes?', 'Nadie. ¿Me lo das o no?'] },
        },
        { id: 'no', label: 'No sabes de qué te habla', win: { say: ['Ya. Claro. Pues nos veremos por aquí.'] } },
      ],
    },
    conocido_compra: {
      w: 4, sale: true, hours: [9, 28], who: 'contacto',
      say: ['¡Mira quién está aquí! Te iba a escribir. ¿Llevas {g} g encima? Toma, {p} €.', 'Qué casualidad. ¿Me pasas {g} g de {h} y me ahorro el mensaje? {p} €.'],
      opts: [
        { id: 'vender', label: 'Dárselo', win: { sell: 'p', bond: 2, say: ['Así da gusto. Nos vemos.', 'De lujo. Te escribo cuando se me acabe.'] } },
        { id: 'rebaja', label: 'Dejárselo en {p2} €', win: { sell: 'p2', bond: 6, say: ['¿En serio? Se lo voy a contar a todo el mundo.', 'Eso son detalles. Gracias, de verdad.'] } },
        { id: 'no', label: 'Mejor por el móvil', win: { say: ['Vale, vale, luego te escribo.'] } },
      ],
    },
    trueque: {
      w: 3, hours: [11, 27], who: 'ba_trueque',
      say: ['Dinero no llevo. Pero tengo {g} g de {h2} que no me entra. ¿Me la cambias por {g} g de {h}?', '¿Cambias cromos? Te doy {g} g de {h2} por {g} g de tu {h}. A pelo.'],
      opts: [
        { id: 'cambiar', label: 'Cambiar {g} g por {g} g', win: { swap: true, say: ['Trato hecho. Si algún día abres una tienda, avisa.'] } },
        { id: 'mirar', label: 'Olerla antes', stat: 'astucia', base: 0.62, win: { stay: true, reveal: true, say: ['Abres la bolsa y la hueles. Es {q}.'], tell: true }, lose: { stay: true, say: ['La hueles y ni idea. Huele a bolso.'], tell: true } },
        { id: 'no', label: 'No te interesa', win: { say: ['Tú te lo pierdes. Bueno, y yo.'] } },
      ],
    },

    // --- TE CUENTAN ALGO ---
    soplo_patrulla: {
      w: 4, hours: [7, 28], who: ['ba_taxista', 'ba_repartidor'],
      say: ['Me paso el día en la calle y sé por dónde pasa el coche patrulla. {p} € y te digo una hora.', 'Los he visto salir de comisaría. Sé a dónde van y cuándo. {p} € y te lo cuento.'],
      opts: [
        { id: 'pagar', label: 'Pagarle', cost: 'p', win: { patrol: true, say: ['Apunta. Y a mí no me has visto.'] } },
        { id: 'gramo', label: 'Darle 1 g y quedáis en paz', give: 1, win: { patrol: true, say: ['Hombre, así sí. Apunta.'] } },
        { id: 'no', label: 'Pasar', win: { say: ['Luego no digas que no te avisé.'] } },
      ],
    },
    soplo_cliente: {
      w: 4, hours: [10, 26], who: ['ba_camarero', 'ba_repartidor', 'ba_enfermera'],
      say: ['Acabo de ver a {c}. Dice que no le queda nada y que ha perdido tu número. ¿Se lo doy?', '¿Tú conoces a {c}? Anda preguntando por ahí. Le digo algo de tu parte si quieres.'],
      opts: [
        { id: 'si', label: 'Que me escriba', win: { call: true, say: ['Hecho. Ya tiene el móvil en la mano.'] } },
        { id: 'no', label: 'Ahora no puedo', win: { say: ['Vale. Pues que se busque la vida.'] } },
      ],
    },
    soplo_mesa: {
      w: 3, hours: [9, 24], who: 'ba_mozo',
      say: ['Descargo para {prov}. Hay {h2} en la mesa y vuela. Por {p} € le digo que te la aparte hasta mañana.', 'Tú le compras a {prov}, ¿no? Le queda {h2} y no va a durar. {p} € y no se la vende a nadie más hoy.'],
      opts: [
        { id: 'pagar', label: 'Que te la aparte', cost: 'p', win: { hold: true, say: ['Hecho. Pásate antes de mañana, que luego me lío.'] } },
        { id: 'no', label: 'Pasar', win: { say: ['Como quieras. Luego no llores.'] } },
      ],
    },
    pipas: {
      w: 3, hours: [10, 24], who: 'ba_pipas',
      say: ['Yo de este banco no me muevo. Por {p} € silbo en cuanto vea el coche.', 'Treinta años aquí sentado. Conozco a los de la patrulla por los andares. {p} € y te aviso.'],
      opts: [
        { id: 'pagar', label: 'Que vigile por ti', cost: 'p', win: { watch: 240, say: ['Tú a lo tuyo. Si oyes silbar, a correr.'] } },
        { id: 'pipas', label: 'Bajar a por una bolsa de pipas', cost: 1, mins: 10, win: { watch: 120, say: ['Con sal. Qué bien me conoces.'] } },
        { id: 'no', label: 'Dejarle con lo suyo', win: { say: ['Tú mismo. El banco es gratis.'] } },
      ],
    },
    conocido: {
      w: 4, hours: [9, 27], who: 'contacto',
      say: ['¡Hombre! ¿Qué haces por aquí? Yo iba para casa.', '¡Ey! Justo hablaba de ti. Bien, ¿eh? Bien.', 'Anda, qué sorpresa. ¿Tienes cinco minutos?'],
      opts: [
        { id: 'charlar', label: 'Charlar un rato', mins: 15, win: { bond: 3, facts: true, say: ['Qué falta me hacía. Me voy, que me esperan.', 'Pues eso, que a ver si cobro ya. ¡Nos vemos!'] } },
        { id: 'invitar', label: 'Invitar: 1 g', give: 1, win: { bond: 8, say: ['¿Para mí? Esto no se olvida.', 'Eres de lo que no hay. Te debo una.'] } },
        { id: 'prisa', label: 'Vas con prisa', win: { say: ['Vale, vale. Pues ya hablamos.'] } },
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
        { id: 'repartir', label: 'Invitar a algo y repartiros la acera', cost: 'p', win: { share: true, say: ['Eso es hablar con educación. Tú ese lado, yo este.'] } },
        { id: 'dejar', label: 'Dejarle el sitio por hoy', win: { stays: true, say: ['Así me gusta. Hasta las {hasta} esto es mío.'] } },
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

    // --- COSAS QUE PASAN ---
    corredor: {
      w: 2, hours: [12, 28], who: 'ba_corredor', tell: true,
      say: ['Uno pasa corriendo, suelta una bolsa a tus pies y sigue sin mirar atrás. Detrás no viene nadie. De momento.'],
      opts: [
        { id: 'coger', label: 'Quedarte la bolsa', win: { get: true, heat: 3, later: 'dueno', say: ['{g} g de {h}. Y nadie te ha visto. Crees.'], tell: true } },
        { id: 'devolver', label: 'Correr detrás y dársela', energy: 8, win: { cash: 'p', respect: 1, say: ['¡Buf! Pensaba que la había perdido. Toma, por las molestias.'] } },
        { id: 'dejar', label: 'Ni mirarla', win: { say: ['Al rato pasa alguien, la recoge y se va silbando.'], tell: true } },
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
      w: 2, hours: [9, 21], who: 'ba_paquita', zones: ['esquina', 'callejon'],
      say: ['Ay, qué bien que estás aquí. ¿Me subes la compra? Es un tercero sin ascensor.', 'Tú que estás siempre ahí de pie, ¿me echas una mano con las bolsas?'],
      opts: [
        { id: 'subir', label: 'Subírsela', mins: 12, energy: 6, win: { train: 'fuerza', heat: -4, tip: true, say: ['Qué joya. Si preguntan por ti, yo no sé nada.', 'Toma, unas croquetas. Y ojo, que desde el balcón se ve todo.'] } },
        { id: 'no', label: 'Ahora no puedes', win: { heat: 1, say: ['Ya. Mucho trabajo, se ve. De pie. En la acera.'] } },
      ],
    },
    vinos: {
      w: 2, hours: [18, 28], who: 'ba_vinos',
      say: ['¡Atención, barrio! ¡Aquí! ¡Aquí hay de la buena! ¡Que lo sepa todo el mundo!'],
      opts: [
        { id: 'callar', label: 'Calmarle con buenas palabras', stat: 'labia', base: 0.55, win: { heat: -1, say: ['Perdona. Es que me emociono. Te quiero mucho.'] }, lose: { heat: 5, say: ['¿Que me calle? ¡Que me calle, dice! ¡EH! ¡DICE QUE ME CALLE!'] } },
        { id: 'cafe', label: 'Invitarle a un café', cost: 2, win: { say: ['Con leche. Y un bollo. Eres mejor persona que mi cuñado.'] } },
        { id: 'cruzar', label: 'Cruzar la calle y esperar', mins: 12, win: { heat: 1, say: ['Canta dos canciones, saluda a una farola y se va.'], tell: true } },
      ],
    },
    pelea: {
      w: 2, hours: [17, 28], who: ['ba_obrero', 'ba_vinos'], tell: true,
      say: ['Dos se empujan en mitad de la acera por un sitio para aparcar. La gente empieza a sacar el móvil. Como sigan, viene la policía.'],
      opts: [
        { id: 'separar', label: 'Meterte a separarlos', stat: 'fuerza', base: 0.5, win: { respect: 2, heat: -1, say: ['Vale, vale. Si el sitio era para motos.'] }, lose: { energy: -12, heat: 2, say: ['Te llevas un codo en la ceja que no era para ti.'], tell: true } },
        { id: 'irte', label: 'Quitarte de en medio', mins: 10, win: { say: ['Das una vuelta a la manzana. Cuando vuelves están abrazados.'], tell: true } },
        { id: 'mirar', label: 'Quedarte a mirar', win: { heat: 3, say: ['Sales de fondo en catorce vídeos.'], tell: true } },
      ],
    },
  };

  // Lo que pregunta quien se queda contento y aún no está en tu agenda
  const NUMBER = {
    say: ['Oye, esto está muy bien. Soy {n}. ¿Te apunto mi número?', 'Me llamo {n}. ¿Te puedo escribir cuando se me acabe?'],
    opts: [
      { id: 'si', label: 'Guardar su número', win: { friend: true, say: ['Estupendo. Te escribo pronto.'] } },
      { id: 'no', label: 'Mejor no', win: { say: ['Lo entiendo. Pues ya nos veremos por aquí.'] } },
    ],
  };

  IC.BarrioData = { PEOPLE, RIVALS, SLOTS, OCCASIONS, EVENTS, NUMBER };
})(window);
