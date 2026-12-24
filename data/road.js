// Imperio Criminal — data/road.js
// El camino de la Era I: las metas con sus premios, lo que dice El Tuerto según creces y los momentos del
// encuentro final con él. Las reglas están en core/road.js y la pantalla en ui/road.js.
//
// Los momentos usan las mismas piezas que data/jobs.js (o = con tirada, s = segura, r = resultado). Aquí la
// "parte" es cuánto terreno le ganas: con ENOUGH (core/road.js) te quedas la esquina.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const { o, s, r } = IC.JobsData.make;

  Object.assign(IC.JobsData.PEOPLE, {
    tuerto: 'El Tuerto',
    op_mulo: 'El Mulo',
    op_nervios: 'Nervios',
  });

  // =========================================================================
  // LAS METAS. who = quién te da el premio     how = cómo se consigue     say = lo que te dice al dártelo
  // La última no se cobra: es fundar tu cártel.
  // =========================================================================
  const GOALS = [
    {
      id: 'pase', who: 'tuerto', name: 'El Tuerto', title: 'Tu primer pase', need: 3,
      how: 'Recoge los 5 g que te fía El Tuerto, véndelos y págale lo que le debes.',
      prize: '20 €', opens: 'Se abren los encargos y los entrenamientos',
      say: 'Has vendido, has pagado y no te han pillado. Toma, para que cenes algo caliente.',
    },
    {
      id: 'fijo', who: '', name: 'Tu mejor cliente', title: 'Un cliente que repite', need: 3,
      how: 'Véndele tres veces a la misma persona. Si se fía de ti, empezará a pillar también para sus amigos.',
      prize: 'Te presenta a alguien', opens: 'Un contacto nuevo en tu móvil',
      say: 'Oye, le he hablado de ti a alguien de confianza. Le he dado tu número, trátalo bien.',
    },
    {
      id: 'sonia', who: 'puerto', name: 'Sonia', title: 'Que Sonia te reciba', need: 10,
      how: 'Llega a 10 de respeto. Lo dan las ventas, los encargos y pagar a tiempo.',
      prize: '5 g de hierba buena', opens: 'Los del Puerto ya te venden',
      say: 'Me han hablado de ti. Llévate esto y pruébalo con tus clientes. La próxima la pagas.',
    },
    {
      id: 'colchon', who: 'op_vecina', name: 'La vecina del segundo', title: 'Dinero a salvo', need: 150,
      how: 'Esconde 150 € en Tu Piso. Ahí no te los quitan ni la policía ni nadie.',
      prize: 'Te cuenta cuándo pasa la patrulla', opens: 'Cada semana te avisa de algunas rondas',
      say: 'Yo no duermo, cielo. Me paso la noche en la ventana y sé a qué hora pasan. Apunta.',
    },
    {
      id: 'plantar', who: 'nico_growshop', name: 'Nico', title: 'Algo tuyo creciendo', need: 1,
      how: 'Planta una de tus semillas. Antes necesitas el equipo básico del Grow Shop: {equipo}.',
      prize: '2 abonos y una semilla', opens: 'Lo que cultivas no se lo pagas a nadie',
      say: 'La primera siempre sale regular, no te agobies. Échale de esto y ve contándome.',
    },
    {
      id: 'rafa', who: 'perros', name: 'Rafa', title: 'Que Rafa te abra la puerta', need: 20,
      how: 'Llega a 20 de respeto. Rafa tiene lo mejor de la ciudad y no se lo vende a cualquiera.',
      prize: '4 g de hierba excelente', opens: 'Los Perros ya te venden',
      say: 'Así que tú eres el que anda vendiendo por la esquina. Toma, para que sepas lo que es bueno.',
    },
    {
      id: 'cosecha', who: 'nico_growshop', name: 'Nico', title: 'Tu primera cosecha decente', need: 1,
      how: 'Recoge una planta de calidad Neutra o mejor. Ayuda el abono, regar a tiempo y cortarla en su punto.',
      prize: 'Una mejora para tu cultivo', opens: 'Nico te la instala gratis',
      say: 'Oye, esto ya se puede vender. Con mejor equipo te saldría buena de verdad. Tengo una cosa en la tienda para ti.',
    },
    {
      id: 'cartel', who: '', name: '', title: 'Tu propio cártel', need: 1800,
      how: 'Junta 1.800 € y 45 de respeto y alquila tu primer local.',
      prize: 'Empieza la Era II', opens: '', say: '',
    },
  ];

  // =========================================================================
  // EL TUERTO. mood = cuánto le molestas (0 a 100)
  // =========================================================================
  const MOODS = [
    { to: 25, id: 'bien', label: 'Contento contigo', face: 'happy', text: 'Mientras le compres y le pagues, no hay problema.' },
    { to: 50, id: 'vigila', label: 'Te vigila', face: 'suspicious', text: 'Ha empezado a preguntar por ti. Comprarle a él y pagar a tiempo lo calma.' },
    { to: 72, id: 'mosca', label: 'Mosqueado', face: 'angry', text: 'Cree que le estás quitando la esquina. Te cobra más caro.' },
    { to: 101, id: 'jurada', label: 'Te la tiene jurada', face: 'angry', text: 'Algo está preparando. Guarda el dinero en casa y no te fíes de nadie.' },
  ];

  // Lo que te pregunta y lo que puedes contestar.  stat+base = con tirada     cost = lo que pagas
  // {n}: dinero
  const ASKS = {
    visto: {
      text: ['Me han dicho que vas mucho por el almacén y que no siempre es para verme a mí. ¿Ya no te gusta lo mío, chaval?'],
      opts: [
        { id: 'jurar', label: 'Tú siempre vas a ser el primero', stat: 'labia', base: 0.58 },
        { id: 'comprar', label: 'Mañana mismo te compro a ti', hint: 'Tienes dos días para comprarle algo' },
        { id: 'precio', label: 'Compro donde me sale mejor', hint: 'No le va a gustar. +2 de respeto' },
      ],
      mins: 600,
    },
    parte: {
      text: ['Esa esquina la abrí yo cuando tú ibas en triciclo. Todo el que vende ahí me da mi parte. Serían {n} €, y tan amigos.'],
      opts: [
        { id: 'pagar', label: 'Toma lo tuyo', cost: 'n', hint: 'Se queda tranquilo una temporada' },
        { id: 'trato', label: 'Mejor te compro más a ti', stat: 'astucia', base: 0.5 },
        { id: 'negarse', label: 'La calle no es de nadie', hint: 'Se lo va a tomar mal. +3 de respeto' },
      ],
      mins: 720,
    },
    chispa: {
      from: 'op_chispa', fromName: 'Chispa', role: 'Trabaja para El Tuerto',
      text: ['No me conoces. Llevo recados para El Tuerto. Lleva dos días preguntando a qué hora vuelves a casa y con quién vas. Yo no te he dicho nada.'],
      opts: [
        { id: 'fichar', label: '¿Cuánto por estar de mi lado?', cost: 'n', hint: 'Estará contigo cuando haga falta' },
        { id: 'avisar', label: 'Avísame si se mueve', stat: 'labia', base: 0.6 },
        { id: 'venga', label: 'Dile que aquí le espero', hint: '+2 de respeto, y El Tuerto se entera' },
      ],
      mins: 720,
    },
    cita: {
      text: ['Vente esta noche al Callejón, a las 22:00. Tengo algo grande y he pensado en ti. No traigas a nadie, que es delicado.'],
      opts: [
        { id: 'ir', label: 'Allí estaré', hint: 'Te esperan hasta las 2:00' },
        { id: 'no', label: 'No me fío de ti', hint: 'Dejará de venderte. Ya irás tú a por él cuando quieras' },
      ],
      mins: 420,
    },
  };

  const SAY = {
    jurarSi: ['Eso quería oír. Anda, pásate cuando quieras y te enseño lo que ha entrado.'],
    jurarNo: ['Ya. Eso mismo me dijo otro antes que tú. No vende nada desde entonces.'],
    comprar: ['Mañana, entonces. Yo tengo muy buena memoria.'],
    comproSi: ['Así me gusta. Da gusto con la gente de palabra.', 'Has cumplido. Olvidado queda.'],
    comproNo: ['Dijiste que vendrías a comprarme. Dos días llevo esperando. Tomo nota.'],
    precio: ['Donde te sale mejor. Vale. Cada uno elige a sus amigos.'],
    vistoNada: ['Me lees y no contestas. Muy bien, chaval. Muy bien.'],
    pagar: ['Ves qué fácil. Así da gusto. Si alguien te molesta en la esquina, me lo dices.'],
    tratoSi: ['Mira, eso me gusta más que un billete. Pero que lo vea yo, ¿eh?'],
    tratoNo: ['No me vengas con cuentos. Te he pedido una cosa y me sales con otra.'],
    negarse: ['Que no es de nadie. Apúntate bien esa frase, que te la voy a recordar.'],
    parteNada: ['Tampoco contestas a eso. Pues ya me lo cobraré yo.'],
    ficharSi: ['Hecho. Si pasa algo, busca a un pelirrojo temblando. Ese soy yo.'],
    avisarSi: ['Vale, vale. Si me entero de algo te escribo. Pero borra esto.'],
    avisarNo: ['¿Y qué gano yo? Que me rompan las piernas. Paso.'],
    venga: ['Madre mía. Se lo digo, pero yo ese día me pongo malo.'],
    chispaNada: ['Vale, no contestes. Yo ya he cumplido.'],
    encerrona: ['Es una encerrona. Van dos: El Mulo y otro al que llaman Nervios. El Mulo es fuerte pero lento. Suerte.'],
    ir: ['Bien. Ven sin prisas. Y sin nadie.'],
    no: ['Entonces ya está todo dicho. A partir de hoy no me compras ni el aire. Y ándate con ojo.'],
    plantado: ['Una hora esperándote bajo la lluvia. Eso no se lo hace nadie al Tuerto. Se acabó.'],
    paz: ['Llevo treinta años viendo pasar chavales por esa esquina. Casi todos se creen más listos que yo. Tú me has respetado. Cuando quieras montar lo tuyo, el local te lo consigo yo por {n} €.'],
    subida: ['Ha subido todo, chaval. Ya sabes cómo está la vida. Para ti, un poco más.'],
    cerrado: ['¿Tú aquí? Fuera de mi vista.', 'Para ti no hay ni una hebra. Fuera.', 'Te he dicho que se acabó.'],
    vencido: ['Tú mandas. ¿Qué te pongo?'],
  };

  // =========================================================================
  // EL ENCUENTRO
  // =========================================================================
  const FIGHT = {
    cita: { title: 'La cita con El Tuerto', start: 'tuerto_cita', brief: 'Te ha citado en el callejón. Dice que es para algo grande.' },
    ida: { title: 'A por El Tuerto', start: 'tuerto_ida', brief: 'Cierra el almacén por el callejón. Esta vez el que espera eres tú.' },
    steps: ['Llegar', 'Aguantar', 'Cara a cara'],
    end: 'tuerto_cara',
    twists: ['tuerto_navaja', 'tuerto_furgo', 'tuerto_ventana'],
  };

  const MOMENTS = {
    tuerto_cita: {
      who: 'op_mulo',
      text: 'El callejón está vacío, y de pronto no. Dos tipos salen de detrás de los contenedores y el más grande cierra la verja a tu espalda. «El jefe dice que te has quedado con lo que es suyo».',
      opts: [
        o('fuerza', 'Ir a por el grande antes de que acabe la frase', 0.55, r('No se lo esperaba. El Mulo se sienta en un charco con cara de no entender nada.', 0.38, 6), r('Es como pegarle a una nevera. Te devuelve el golpe sin despeinarse.', 0.05, 10, { hurt: true })),
        o('labia', '«¿Y a vosotros os paga lo que valéis?»', 0.55, r('Se miran. Nervios baja los brazos. «La verdad es que nos debe dos meses».', 0.35, -4), r('«Más que tú, seguro». Y da un paso al frente.', 0.05, 14)),
        o('astucia', 'Gritar «¡agua!» y meterte entre los contenedores', 0.6, r('Los dos se giran a mirar la calle. Cuando vuelven, ya no estás donde estabas.', 0.35, 4), r('Nadie se gira. Has gritado «agua» para las ratas.', 0.05, 16)),
        s('Tirarles la cartera y echarte atrás', r('Se agachan a contar. Ganas unos segundos y poco más.', 0.12, 0, { cash: -40 })),
      ],
    },
    tuerto_ida: {
      who: 'op_nervios',
      text: 'La puerta de atrás del almacén está abierta y sale luz. Nervios fuma en la entrada. Dentro se oye al Tuerto contando billetes en voz alta.',
      opts: [
        o('astucia', 'Esperar a que tire el cigarro y colarte detrás', 0.6, r('Entras pegado a su espalda. No te oye hasta que ya estás dentro.', 0.38, 2, { mins: 6 }), r('Se enciende otro. Y al darse la vuelta te ve de frente.', 0.05, 16)),
        o('labia', '«Vete a casa, Nervios. Esto no va contigo»', 0.55, r('Se lo piensa dos segundos. «Yo no he visto nada», dice, y se va silbando.', 0.38, -4), r('«Va conmigo si me pagan». Y silba hacia dentro.', 0.05, 14)),
        o('fuerza', 'Entrar por la puerta con él delante', 0.55, r('Nervios entra el primero, de espaldas y sin querer.', 0.38, 10), r('Es más rápido de lo que parece. Te llevas un corte en el brazo.', 0.05, 12, { hurt: true })),
        s('Dejarle un billete y que mire a otro lado', r('Mira a otro lado, pero no se va. Algo es algo.', 0.12, 0, { cash: -40 })),
      ],
    },
    tuerto_navaja: {
      who: 'op_nervios',
      text: 'Nervios saca una navaja. Le tiembla la mano, y eso es peor que si no le temblara.',
      opts: [
        o('labia', 'Hablarle bajo hasta que la guarde', 0.58, r('«No me pagan para esto», dice, y la cierra. No vuelve a levantar la vista.', 0.25, -4), r('Cuanto más hablas, más se pone. Acabas con la chaqueta rajada.', 0, 14, { hurt: true })),
        o('fuerza', 'Agarrarle la muñeca', 0.55, r('La navaja cae por la alcantarilla. Los dos la oís caer.', 0.28, 4), r('La agarras por donde no era.', 0, 10, { hurt: true })),
        s('Retroceder con las manos a la vista', r('Se queda donde está. Tú también, pero tres metros más atrás.', 0.05, 2)),
      ],
    },
    tuerto_furgo: {
      who: 'op_mulo',
      text: 'Una furgoneta entra marcha atrás en el callejón y tapa la única salida. El conductor se baja a abrir el portón.',
      opts: [
        o('conduccion', 'Subirte y mover la furgoneta tú', 0.55, r('Está en marcha y con las llaves puestas. El Mulo tiene que saltar a los contenedores.', 0.28, 6), r('Se te cala. Con todos mirando.', 0, 16)),
        o('astucia', 'Colarte por debajo y salir detrás de ellos', 0.58, r('Sales a su espalda, lleno de grasa y con ventaja.', 0.25, 2), r('Te quedas enganchado por la sudadera. Se ríen un buen rato.', 0, 14)),
        s('Dejar que se acerquen y no moverte', r('Te rodean, pero nadie se decide a empezar.', 0.05, 4)),
      ],
    },
    tuerto_ventana: {
      who: 'op_vecina',
      text: 'Se enciende una ventana. La vecina del segundo se asoma con el teléfono en la mano y os mira a todos, uno por uno.',
      opts: [
        o('labia', '«¡Señora, que me quieren robar!»', 0.6, r('«¡Sinvergüenzas! ¡Que os conozco a los dos!». El Mulo se tapa la cara con la capucha.', 0.28, 6), r('«¡A mí no me metas!». Y marca el número.', 0, 20)),
        o('astucia', 'Ponerte en la sombra y dejar que los vea a ellos', 0.6, r('A ellos les da la luz de lleno. Se ponen nerviosos y se separan.', 0.25, -2), r('La farola elige justo ese momento para encenderse encima de ti.', 0, 16)),
        s('Quedarte quieto hasta que cierre', r('Cierra la persiana. Nadie ha ganado nada, pero todos respiráis.', 0.05, 0, { mins: 4 })),
      ],
    },
    tuerto_cara: {
      who: 'tuerto',
      text: 'El Tuerto sale por fin a la luz, con las manos en los bolsillos y el sombrero calado. «Yo te di los primeros cinco gramos, chaval. Yo te los puedo quitar todos».',
      opts: [
        o('labia', 'Decirle delante de los suyos que se ha acabado', 0.52, r('«Ya no te escuchan a ti. Me escuchan a mí». Mira a los lados. Nadie se mueve. Se quita el sombrero.', 0.48, 0), r('Se ríe. Los otros se ríen después, que es lo que les pagan por hacer.', 0.1, 12)),
        o('fuerza', 'Quitarle las llaves del almacén de la mano', 0.52, r('Aprietas y él suelta. Las llaves pesan más de lo que esperabas.', 0.5, 8), r('El viejo tiene un puño como una piedra. Lo descubres con la mandíbula.', 0.1, 10, { hurt: true })),
        o('astucia', 'Enseñarle la foto de su libreta de cuentas', 0.55, r('«¿De dónde has sacado eso?». Se le va el color. «Llévate la esquina. Y borra eso».', 0.48, 0), r('«Esa libreta es de hace tres años». Pues sí que es vieja la foto.', 0.1, 14)),
        s('Proponerle que os repartáis la esquina', r('«¿Repartir?». Lo piensa más de lo que querría que notaras.', 0.2, 0)),
      ],
    },
  };
  Object.assign(IC.JobsData.MOMENTS, MOMENTS);

  // Cómo acaba el encuentro, y lo que se cuenta al cerrar la Era I
  const ENDS = {
    win: { heading: 'La esquina es tuya', quote: 'Treinta años. Y me la quita alguien a quien le fié cinco gramos. Cuídala, por lo menos.' },
    lose: { heading: 'Te echan de la esquina', quote: 'Vuelve a casa, chaval. Y dale las gracias al Tuerto por dejarte volver.' },
    left: { heading: 'Te vas a tiempo', quote: 'Corre, corre. La esquina no se mueve de aquí. Y yo tampoco.' },
    caught: { heading: 'Os pilla la policía', quote: 'Yo solo pasaba por aquí, agente. A ese no lo conozco de nada.' },
  };
  const CHAPTERS = {
    guerra: { title: 'La esquina ya no tiene dueño', text: 'El Tuerto te dio cinco gramos fiados y una noche te lo quiso quitar todo. Ahora las llaves de su almacén están en tu bolsillo y hay un local vacío esperando un nombre.' },
    paz: { title: 'Te vas por la puerta grande', text: 'El Tuerto te ha buscado el local, te ha dado la mano y te ha dicho que no hagas tonterías. Es lo más parecido a un abrazo que le han visto dar.' },
    ahorro: { title: 'Se acabó trabajar para otros', text: 'Billete a billete, venta a venta. Nadie te ha regalado nada. El local huele a humedad y la persiana no baja del todo, pero es tuyo.' },
  };

  IC.RoadData = { GOALS, MOODS, ASKS, SAY, FIGHT, ENDS, CHAPTERS };
})(window);
