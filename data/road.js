// Imperio Criminal — data/road.js
// El camino de la Era I: las metas con sus premios, lo que dice quien manda en el barrio según creces y los
// momentos del encuentro final. Las reglas están en core/road.js y la pantalla en ui/road.js.
// Quien manda es El Tuerto; pero si se fía de ti del todo te presenta a su jefe, El Barbero, y desde entonces la
// historia es con él: te trata de maravilla y el día que vas a montar lo tuyo te la juega.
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
    barbero: 'El Barbero',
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
      id: 'cosechas', who: 'nico_growshop', name: 'Nico', title: 'Vivir de lo que plantas', need: 3,
      how: 'Recoge tres plantas de calidad Neutra o mejor. Con el equipo de secado pesan más y salen mejores.{cosechado}',
      prize: '2 semillas de las caras', opens: 'Ya sabes llevar una planta: en un local caben seis',
      say: 'Tres cosechas y ninguna a la basura. Tú con un armario sacas más que otros con una nave. Guárdate estas para cuando tengas sitio.',
    },
    {
      id: 'cartel', who: '', name: '', title: 'Tu propio cártel', need: 1800,
      how: 'Junta 1.800 € y 200 de respeto, aprende a cultivar en casa y alquila tu primer local.',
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
        s('No moverte hasta que cierre', r('Cierra la persiana. Nadie ha ganado nada, pero todos respiráis.', 0.05, 0, { mins: 4 })),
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

  // =========================================================================
  // EL BARBERO. Siempre sonríe: lo que se ve no es cómo le caes, es lo que sabe de ti
  // =========================================================================
  const B_MOODS = [
    { to: 25, id: 'bien', label: 'Te trata de maravilla', face: 'happy', text: 'Te guarda la silla y te invita a café. Todavía no te ha cobrado ninguno.' },
    { to: 50, id: 'vigila', label: 'Pregunta mucho', face: 'happy', text: 'Quiere saber cuánto llevas ahorrado y dónde lo guardas. Con una sonrisa, eso sí.' },
    { to: 72, id: 'mosca', label: 'Sonríe de más', face: 'happy', text: 'El Tuerto dice que no le mires la cara: mírale las manos.' },
    { to: 101, id: 'jurada', label: 'Algo trama', face: 'suspicious', text: 'Ha cambiado la cerradura de la trastienda. Guarda el dinero en casa.' },
  ];

  const B_ASKS = {
    planes: {
      text: ['Oye, una pregunta sin mala intención, ahora que hay confianza: ¿tú qué piensas hacer con lo que vas ahorrando?'],
      opts: [
        { id: 'verdad', label: 'Montar algo mío', hint: 'Le dices la verdad. +3 de respeto' },
        { id: 'mentira', label: 'Dárselo entero a mi casero', stat: 'labia', base: 0.55 },
        { id: 'callar', label: 'Aún no lo sé. ¿Tú qué harías?', stat: 'astucia', base: 0.6 },
      ],
      mins: 600,
    },
    aviso: {
      from: 'tuerto', fromName: 'El Tuerto', role: 'Proveedor',
      text: ['Borra esto cuando lo leas. El Barbero me ha preguntado cuánto dinero tienes y a qué hora vuelves a casa. Ese no pregunta por preguntar.'],
      opts: [
        { id: 'ayuda', label: '¿Estás conmigo o con él?', stat: 'labia', base: 0.62 },
        { id: 'avisa', label: 'Si se mueve, avísame', hint: 'Sabrás lo que prepara' },
        { id: 'nada', label: 'No me da miedo', hint: '+2 de respeto' },
      ],
      mins: 720,
    },
    llaves: {
      text: ['Me ha dicho un pajarito que andas buscando local. ¡Enhorabuena! Yo tengo uno vacío aquí detrás y te lo dejo casi regalado. Vente esta noche a las 22:00 por la puerta de atrás de la barbería y te doy las llaves.'],
      opts: [
        { id: 'ir', label: 'Voy a por las llaves', hint: 'Te espera hasta las 2:00' },
        { id: 'no', label: 'Gracias, ya me busco uno', hint: 'Dejará de venderte. El Tuerto te ayudará a encontrar otro' },
      ],
      mins: 420,
    },
  };

  const B_SAY = {
    planesVerdad: ['Algo tuyo. Y yo que pensaba que estabas a gusto conmigo. Cuando lo tengas me avisas, que te corto la cinta. Tijeras tengo.'],
    planesMentiraSi: ['Los caseros. Esos sí que son una mafia. Pues nada, a seguir vendiendo.'],
    planesMentiraNo: ['Mientes regular. No pasa nada, aquí miente todo el mundo. Yo también.'],
    planesCallarSi: ['¿Yo? Una barbería. Pero ya está cogido. Tú tranquilidad, que hay tiempo.'],
    planesCallarNo: ['Cuando alguien contesta con una pregunta, ya ha contestado.'],
    planesNada: ['Me dejas con la pregunta en la boca. Vale. Ya me enteraré.'],
    avisoAyudaSi: ['Le llevo treinta años riendo los chistes. Contigo. Pero si sale mal, yo no te conozco.'],
    avisoAyudaNo: ['Yo estoy con mi cama y con mi manta. Lo siento, chaval.'],
    avisoAvisa: ['Eso sí te lo puedo prometer. Estate pendiente del móvil.'],
    avisoNadaDices: ['Pues debería. A mí me lo da, y le conozco desde que llevaba flequillo.'],
    avisoNada: ['Bueno. Yo ya te lo he dicho.'],
    ir: ['Estupendo. Ven sin prisa y sin compañía, que el local es pequeño.'],
    no: ['Qué lástima. Con lo bien que nos llevábamos. Entonces ya nos veremos, pero no para cortarte el pelo.'],
    encerrona: ['No hay ningún local. El Mulo está detrás de la puerta y Nervios detrás de la cortina. Si vas, no te sientes en la silla.'],
    plantado: ['Una hora con las llaves en la mano. A mí no se me deja esperando. Ya nos cruzaremos.'],
    cerrado: ['Está cerrado. Para ti, siempre.', 'Aquí ya no se te corta nada. Bueno, una cosa sí, pero otro día.'],
    vencido: ['Muy bien. Tú mandas.'],
  };

  // Lo que se ve debajo de cada respuesta, para que se entienda cómo le ha sentado: [tono, frase]
  const AFTER = {
    jurarSi: ['good', 'Se lo ha creído. Está más tranquilo contigo.'],
    jurarNo: ['bad', 'No te ha creído. Se fía menos de ti.'],
    comprar: ['', 'De momento se queda tranquilo. Cómprale 5 g o más antes de dos días.'],
    comproSi: ['good', 'Has cumplido y está contento contigo.'],
    comproNo: ['bad', 'Se ha enfadado: no cumpliste lo que dijiste.'],
    precio: ['bad', 'Le ha sentado mal. +2 de respeto para ti.'],
    vistoNada: ['bad', 'Le ha molestado que no contestes.'],
    pagar: ['good', 'Está contento contigo.'],
    tratoSi: ['good', 'Le ha gustado la idea. Está más tranquilo contigo.'],
    tratoNo: ['bad', 'No le ha gustado. Está más molesto contigo.'],
    negarse: ['bad', 'Se ha enfadado bastante. +3 de respeto para ti.'],
    parteNada: ['bad', 'Se ha enfadado por no contestarle.'],
    ficharSi: ['good', 'Chispa está de tu lado.'],
    avisarSi: ['good', 'Chispa te avisará si El Tuerto prepara algo.'],
    avisarNo: ['', 'Chispa no te va a ayudar.'],
    venga: ['bad', 'Al Tuerto no le va a gustar. +2 de respeto para ti.'],
    encerrona: ['bad', 'Te está avisando: la cita es una trampa.'],
    ir: ['', 'Habéis quedado. Ve con cuidado.'],
    no: ['bad', 'Se ha enfadado del todo: ya no te vende.'],
    plantado: ['bad', 'Se ha enfadado del todo: ya no te vende.'],
    paz: ['good', 'Te respeta: te ayudará a montar lo tuyo.'],
    subida: ['bad', 'Está molesto contigo y te cobra más caro.'],
  };
  const B_AFTER = {
    planesVerdad: ['bad', 'Sonríe, pero no le ha hecho gracia: se fía menos de ti. +3 de respeto para ti.'],
    planesMentiraSi: ['good', 'Se lo ha creído. Está tranquilo contigo.'],
    planesMentiraNo: ['bad', 'Sabe que le has mentido. Se fía menos de ti.'],
    planesCallarSi: ['good', 'No sospecha nada.'],
    planesCallarNo: ['bad', 'Se ha dado cuenta de que le escondes algo.'],
    planesNada: ['bad', 'Le ha molestado que no contestes.'],
    avisoAyudaSi: ['good', 'El Tuerto está de tu lado.'],
    avisoAyudaNo: ['', 'El Tuerto no se va a meter.'],
    avisoAvisa: ['good', 'El Tuerto te avisará si El Barbero prepara algo.'],
    avisoNadaDices: ['', 'El Tuerto se queda preocupado. +2 de respeto para ti.'],
    ir: ['', 'Habéis quedado. Ve con cuidado.'],
    no: ['bad', 'Se ha enfadado, aunque lo diga sonriendo: ya no te vende.'],
    encerrona: ['bad', 'Te está avisando: la cita es una trampa.'],
    plantado: ['bad', 'Se ha enfadado del todo: ya no te vende.'],
  };
  // Cada frase con su aclaración. También valen las que ya estaban en el móvil antes de este cambio
  const NOTES = {};
  const plain = (text) => String(text || '').replace(/\{n\}|\d[\d.]*/g, '#');
  [[SAY, AFTER], [B_SAY, B_AFTER]].forEach(([say, after]) =>
    Object.keys(after).forEach((k) => (say[k] || []).forEach((text) => (NOTES[plain(text)] = { tone: after[k][0], text: after[k][1] })))
  );
  NOTES['Algo tuyo. Qué bonito. Cuando lo tengas me avisas, que te corto la cinta. Tijeras tengo.'] = { tone: B_AFTER.planesVerdad[0], text: B_AFTER.planesVerdad[1] };
  const noteOf = (text) => NOTES[plain(text)] || null;

  const B_FIGHT = {
    cita: { title: 'Las llaves del local', start: 'barbero_cita', brief: 'Te espera por detrás de la barbería. Dice que tiene las llaves.' },
    ida: { title: 'A por El Barbero', start: 'barbero_ida', brief: 'Cierra la barbería a las ocho. Esta vez llegas tú sin avisar.' },
    steps: ['Llegar', 'Aguantar', 'Cara a cara'],
    end: 'barbero_cara',
    twists: ['tuerto_navaja', 'tuerto_furgo', 'barbero_luz'],
    friend: 'barbero_amigo', // Si El Tuerto está contigo, aparece
  };

  Object.assign(IC.JobsData.MOMENTS, {
    barbero_cita: {
      who: 'barbero',
      text: 'La persiana de atrás está a medio bajar y dentro solo hay una luz, encima de la silla. «Siéntate, que las llaves están ahí». En la silla no hay ninguna llave. Detrás de ti, El Mulo termina de bajar la persiana.',
      opts: [
        o('fuerza', 'Empujar la silla contra El Mulo', 0.55, r('Treinta kilos de hierro y cuero en las espinillas. El Mulo se dobla sin hacer ruido.', 0.38, 6), r('La silla está atornillada al suelo. Claro que lo está.', 0.05, 10, { hurt: true })),
        o('labia', '«Antes enséñame el contrato»', 0.55, r('Se ríe, y al reírse mira a la cortina. Ya sabes por dónde va a salir el otro.', 0.35, -4), r('«El contrato». Lo repite despacio. A los demás les hace mucha gracia.', 0.05, 12)),
        o('astucia', 'Mirar los espejos antes que a él', 0.6, r('En el espejo se ve a Nervios detrás de la cortina. Él no sabe que le ves.', 0.38, 2), r('Miras el espejo. En el espejo te están mirando todos.', 0.05, 14)),
        s('Quedarte de pie, al lado de la puerta', r('No te sientas. Le estropeas el plan un rato, y poco más.', 0.12, 0)),
      ],
    },
    barbero_ida: {
      who: 'op_nervios',
      text: 'La barbería ha cerrado. Por la puerta de atrás sale olor a colonia y la voz del Barbero, que cuenta en alto lo que piensa hacer con lo tuyo. Nervios vigila sentado en un cubo.',
      opts: [
        o('astucia', 'Entrar por el ventanuco del baño', 0.6, r('Caes encima de las toallas. No se entera nadie.', 0.38, 2, { mins: 6 }), r('Caes encima de los botes de laca. Se entera la calle entera.', 0.05, 16)),
        o('labia', '«Nervios, ¿a ti cuánto te ha prometido?»', 0.55, r('Hace la cuenta con los dedos y no le sale. Se va a su casa a repasarla.', 0.38, -4), r('«Más que tú». Y silba hacia dentro.', 0.05, 14)),
        o('fuerza', 'Entrar con Nervios por delante', 0.55, r('Nervios abre la puerta con la espalda. Sin querer, pero la abre.', 0.38, 10), r('Llevaba una navaja en el calcetín. Quién lleva una navaja en el calcetín.', 0.05, 12, { hurt: true })),
        s('Dejarle un billete en el cubo', r('Mira el billete, mira al cielo y dice que qué noche más tonta. Algo es algo.', 0.12, 0, { cash: -40 })),
      ],
    },
    barbero_luz: {
      who: 'barbero',
      text: 'Se va la luz. Solo se oye el clic de una navaja al abrirse, muy despacio, como quien tiene toda la noche.',
      opts: [
        o('astucia', 'No moverte y contar los pasos', 0.58, r('Dos a la izquierda, uno atrás. Cuando vuelve la luz, el que está de espaldas es él.', 0.28, 0), r('Tú cuentas bien. Él cuenta mejor.', 0, 12, { hurt: true })),
        o('fuerza', 'Tirar la estantería de las colonias', 0.55, r('Cristales por todo el suelo. Ahora se oye dónde pisa cada uno.', 0.25, 8), r('La estantería cae hacia donde estás tú.', 0, 12, { hurt: true })),
        s('Pegarte a la pared hasta que vuelva', r('Vuelve. Seguís los mismos, en otro sitio.', 0.05, 2)),
      ],
    },
    barbero_amigo: {
      who: 'tuerto',
      text: 'La puerta de la calle se abre de una patada. Es El Tuerto, con el sombrero puesto y la llave inglesa más grande que has visto. «Treinta años cortándome el pelo y nunca me ha gustado cómo me lo deja».',
      opts: [
        o('labia', '«¿Alguien más quiere cambiar de barbero?»', 0.75, r('El Mulo levanta la mano. Nervios, también.', 0.32, -4), r('Nadie contesta. Pero nadie se acerca.', 0.12, 0)),
        o('fuerza', 'Ir los dos a la vez', 0.72, r('Él por la derecha, tú por la izquierda. No hace falta ni hablarlo.', 0.32, 4), r('Vais los dos por el mismo lado. Queda fatal, pero algo asusta.', 0.1, 6)),
        s('Dejar que hable él', r('Habla. Lleva treinta años guardándoselo.', 0.18, 0, { mins: 4 })),
      ],
    },
    barbero_cara: {
      who: 'barbero',
      text: 'El Barbero se limpia las manos con una toalla blanca y la dobla antes de hablar. «Te abrí mi puerta y te enseñé el negocio. ¿Y tú qué haces? Ahorrar para irte. Eso, aquí, se corta de raíz».',
      opts: [
        o('labia', '«Contadles lo que cobró el último que os ayudó»', 0.52, r('El Mulo mira a Nervios. Nervios mira la puerta. El Barbero se queda con la toalla en la mano y nadie al lado.', 0.48, 0), r('«Cobró», dice él. «A mi manera». Y da un paso.', 0.1, 12)),
        o('fuerza', 'Cogerle la muñeca de la navaja', 0.52, r('La navaja cae en el lavabo. Suena a que se ha acabado la conversación.', 0.5, 8), r('Es rápido. Cuarenta años afeitando cuellos dan mucha muñeca.', 0.1, 10, { hurt: true })),
        o('astucia', 'Echarle la espuma a los ojos', 0.55, r('Se lleva las dos manos a la cara. Tú te llevas las llaves del almacén.', 0.48, 2), r('Se aparta sin despeinarse. Ese truco lo inventó él.', 0.1, 14)),
        s('Ofrecerle una parte de lo tuyo', r('«¿Una parte?». Se lo piensa mirándose las uñas.', 0.2, 0)),
      ],
    },
  });

  const B_ENDS = {
    win: { heading: 'El barrio es tuyo', quote: 'Te abrí mi puerta y me has cambiado la cerradura. Apaga la luz cuando salgas, que ya no la pago yo.' },
    lose: { heading: 'Sales por la puerta de atrás', quote: 'El primer afeitado es gratis. El segundo se cobra.' },
    left: { heading: 'Te vas a tiempo', quote: 'Corre, corre. Ya volverás a por el corte.' },
    caught: { heading: 'Os pilla la policía', quote: 'Agente, aquí solo se corta el pelo. Y hoy estaba cerrado.' },
  };
  const CHAPTERS = {
    guerra: { title: 'La esquina ya no tiene dueño', text: 'El Tuerto te dio cinco gramos fiados y una noche te lo quiso quitar todo. Ahora las llaves de su almacén están en tu bolsillo y hay un local vacío esperando un nombre.' },
    paz: { title: 'Te vas por la puerta grande', text: 'El Tuerto te ha buscado el local, te ha dado la mano y te ha dicho que no hagas tonterías. Es lo más parecido a un abrazo que le han visto dar.' },
    ahorro: { title: 'Se acabó trabajar para otros', text: 'Billete a billete, venta a venta. Nadie te ha regalado nada. El local huele a humedad y la persiana no baja del todo, pero es tuyo.' },
    // Con El Barbero
    barbero: { title: 'No te sentaste en su silla', text: 'El Barbero te ofreció las llaves de un local y te esperaba con la luz apagada. Ahora las llaves son tuyas de verdad, El Tuerto cuenta cajas en su almacén y hay una persiana esperando un nombre.' },
    navaja: { title: 'Te vas sin darle la espalda', text: 'El Barbero quiso quedarse con todo la misma noche en que ibas a empezar. El Tuerto te ha buscado otro local. Huele a humedad y la persiana no baja del todo, pero la llave solo la tienes tú.' },
  };

  // Quien manda en el barrio en cada momento. el, al y del: para meter su nombre en una frase
  const BOSSES = {
    tuerto: { id: 'tuerto', name: 'El Tuerto', al: 'al Tuerto', del: 'del Tuerto', MOODS, ASKS, SAY, FIGHT, ENDS },
    barbero: { id: 'barbero', name: 'El Barbero', al: 'al Barbero', del: 'del Barbero', MOODS: B_MOODS, ASKS: B_ASKS, SAY: B_SAY, FIGHT: B_FIGHT, ENDS: B_ENDS },
  };

  IC.RoadData = { GOALS, BOSSES, CHAPTERS, noteOf };
})(window);
