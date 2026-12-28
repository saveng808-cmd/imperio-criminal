// Imperio Criminal — data/foe.js
// El rival de la Era II: Germán, «El Franquicias». Juega a lo mismo que tú, pero con tarjeta de cliente, uniforme y globos.
// Abre puestos en tus esquinas, tienta a tu gente, quiere comprarte el negocio y acaba inaugurando enfrente de tu local.
// Detrás hay alguien más: es la puerta a la Era III. Las reglas están en core/foe.js y la pantalla en ui/foe.js.
//
// Los momentos usan las piezas de data/jobs.js (o = con tirada, s = segura, r = resultado). La «parte» es terreno ganado.
// Los textos valen para cualquiera, sea él o ella.   {n}: dinero   {quien}: alguien de tu gente   {zona}: una esquina

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const { o, s, r } = IC.JobsData.make;

  const WHO = { id: 'franquicias', name: 'El Franquicias', tag: 'Abre puestos en tu barrio' };

  // =========================================================================
  // LA HISTORIA. respect: con cuánto llega   gap: minutos desde lo anterior   zone: dónde abre puesto al llegar
  //   from: 'crew' si te lo cuenta alguien de tu gente    goals: metas de tu camino que hacen falta
  //   Una respuesta: { id, label, hint, cost, stat, base }. Lo que hace cada una está en core/foe.js
  // =========================================================================
  const STEPS = [
    {
      kind: 'saludo', respect: 215, goals: 1, gap: 0, zone: 'esquina',
      text: [
        'Hola. Soy Germán, de Franquicias Germán. Acabamos de abrir en La Esquina y quería presentarme antes de que lo notaras en la caja.',
        'Trabajamos con tarjeta: diez compras y la undécima la pagamos nosotros. Te guardo una, si quieres.',
      ],
      opts: [
        { id: 'tarjeta', label: 'Guárdame una tarjeta', hint: 'Aprendes cómo trabaja' },
        { id: 'fuera', label: 'Esa esquina ya tiene dueño', hint: '+3 de respeto' },
        { id: 'clientes', label: '¿Y a quién le vendes?', stat: 'labia', base: 0.58 },
      ],
    },
    {
      kind: 'ficha', from: 'crew', respect: 245, goals: 1, gap: 3400, zone: 'callejon',
      text: [
        'Me ha llamado El Franquicias. Me ofrece uniforme, taquilla y el día de mi cumpleaños libre.',
        'Te lo cuento yo antes de que te lo cuente otro. ¿Qué le digo?',
      ],
      opts: [
        { id: 'sube', label: 'Que aquí se te paga mejor', cost: 'n', hint: 'Estará más a gusto contigo' },
        { id: 'topo', label: 'Dile que sí, y me lo cuentas todo', stat: 'astucia', base: 0.6 },
        { id: 'libre', label: 'Haz lo que te pida el cuerpo', hint: 'Sale bien si está a gusto contigo' },
      ],
    },
    {
      kind: 'oferta', respect: 300, goals: 2, gap: 3400, zone: 'parque',
      text: [
        'He estado mirando tus números desde fuera y me gustan. Te compro el negocio: {n} €, y sigues trabajando aquí, con nómina y taquilla.',
        'Piénsatelo. La taquilla tiene llave.',
      ],
      opts: [
        { id: 'no', label: 'No está en venta', hint: '+4 de respeto' },
        { id: 'cuentas', label: 'Antes enséñame tú las tuyas', stat: 'astucia', base: 0.55 },
        { id: 'burla', label: 'Te compro yo a ti. Diez euros', stat: 'labia', base: 0.52 },
      ],
    },
    {
      kind: 'apertura', respect: 345, goals: 3, gap: 2600,
      text: [
        'Esta semana inauguro la cuarta. He encontrado un bajo precioso, justo enfrente de tu local. Hay globos.',
        'Vente cualquier noche a partir de las siete. Me hace ilusión que lo veas.',
      ],
    },
  ];
  const MINS = 1440; // Lo que espera una respuesta

  // Lo que contestas y lo que te dice. Con tirada: { si, no }.   note: lo que ha cambiado, debajo de su mensaje
  const SAY = {
    tarjeta: { me: 'Guárdame una tarjeta. Por curiosidad.', back: 'Ya la tienes a tu nombre. Con un sello puesto, que eres de la competencia y eso merece un detalle.', note: 'Ya sabes cómo trabaja: lo tendrás más fácil contra él.' },
    fuera: { me: 'Esa esquina ya tiene dueño.', back: 'Sí, el ayuntamiento. Yo tengo la solicitud presentada. ¿Tú?', note: '+3 de respeto.' },
    clientes: {
      me: '¿Y a quién le vendes?',
      si: { back: 'A gente encantadora que pregunta por ti y se va con mi tarjeta. Uy. Eso no tenía que decirlo.', note: 'Se le ha escapado: ya sabes a quién tienta. +2 de respeto.' },
      no: { back: 'A clientes satisfechos. Tengo una encuesta, si te interesa.', note: 'No le has sacado nada.' },
    },
    callar: { back: 'Entiendo el silencio como un sí. Es política de empresa.', note: 'No le has contestado.' },
    sube: { me: 'Dile que aquí se te paga mejor.', back: 'Pues se lo digo ahora mismo. Y lo de la taquilla, tranqui, que ya guardo yo mis cosas en una bolsa.', note: '{quien} está más a gusto contigo.' },
    topo: {
      me: 'Dile que sí, y me lo cuentas todo.',
      si: { back: 'Empiezo por las mañanas. Me ha dado un polo con mi nombre mal escrito. Te cuento lo que vea.', note: '{quien} se cuela en su casa. Estará allí cuando te haga falta.' },
      no: { back: 'Me ha preguntado en la entrevista si venía de tu parte. Y me he reído. Muy fuerte.', note: 'No ha colado. {quien} se queda contigo.' },
    },
    libre: {
      me: 'Haz lo que te pida el cuerpo.',
      si: { back: 'El cuerpo me pide quedarme. Además, el polo era amarillo.', note: '{quien} agradece que no le aprietes.' },
      no: { back: 'Ya. Pensaba que ibas a decir otra cosa. Me quedo, pero lo apunto.', note: 'A {quien} le ha sentado mal.' },
    },
    callarFicha: { back: 'Bueno, no contestas. Le he dicho que no. De nada, ¿eh?', note: 'A {quien} le ha sentado mal que no contestes.' },
    no: { me: 'No está en venta.', back: 'Todo está en venta. Hay cosas que solo tienen mal puesta la etiqueta.', note: '+4 de respeto.' },
    cuentas: {
      me: 'Antes enséñame tú las tuyas.',
      si: { back: 'Claro, transparencia total. Mira, el alquiler lo paga la central, el género lo pone la central… Oye, ¿para qué quieres una foto?', note: 'No es su dinero: hay alguien por encima. Te servirá contra él.' },
      no: { back: 'Son confidenciales. Pero tengo un folleto con una curva que sube.', note: 'La curva no dice de qué es.' },
    },
    burla: {
      me: 'Te compro yo a ti. Diez euros.',
      si: { back: 'Jaja. No. Espera, ¿los diez son por puesto? Da igual. No.', note: 'Medio barrio se ha enterado. +6 de respeto.' },
      no: { back: 'Apunto tu oferta. La valoraremos en la reunión del jueves.', note: 'No le ha dolido nada.' },
    },
    callarOferta: { back: 'Sin respuesta. Lo entiendo, es mucho dinero. Seguiré abriendo mientras lo piensas.', note: 'No le has contestado.' },
  };

  // Lo que escribe cuando le cierras un puesto, y cuando manda tu gente
  const CLOSED = [
    'Me dicen que el puesto {de} ha cerrado por causas ajenas a la empresa. La causa eres tú.',
    'He perdido {zona}. Voy a poner una estrella en la reseña.',
    'Otro puesto cerrado. Tenía plantas de plástico, ¿las has tocado? Eran de alquiler.',
  ];
  const SENT = {
    si: ['Ya está. El puesto {de} es historia. Me he quedado con un globo.', 'Cerrado lo {de}. Se han ido con las tarjetas puestas.'],
    no: ['{en} había dos con uniforme y muy buena educación. No he podido con ellos.', 'Nada por aquí. Me han dado una tarjeta y todo.'],
  };
  const ALLY = 'He visto la caja: paga la central, no él. Y le tiene pánico al teléfono fijo. Cuando vayas a la inauguración, busca el polo amarillo.';
  const PIRRI = [
    'Oye, hay un puesto con toldo en La Esquina. Con toldo. Reparten tarjetas de cliente.',
    'Mientras esté ahí, los chavales venden menos en esa calle. Lo tienes en «Tu camino», por si quieres hacerle una visita.',
  ];

  // =========================================================================
  // LOS PUESTOS: uno por esquina
  // =========================================================================
  const STANDS = {
    esquina: { name: 'La Esquina', de: 'de La Esquina', en: 'En La Esquina', art: 'esquina', moment: 'foe_toldo' },
    callejon: { name: 'El Callejón', de: 'del Callejón', en: 'En El Callejón', art: 'callejon', moment: 'foe_encuesta' },
    parque: { name: 'El Puente', de: 'del Puente', en: 'En El Puente', art: 'parque', moment: 'foe_degusta' },
  };
  const MORE = ['foe_sellos', 'foe_encargado'];

  const MOMENTS = {
    foe_toldo: {
      who: 'foe_chico',
      text: 'Un toldo a rayas, dos macetas de plástico y un chico con polo amarillo que sonríe demasiado. «Le damos la bienvenida a la experiencia. ¿Tarjeta de cliente?».',
      opts: [
        o('fuerza', 'Plegar el toldo con el chico debajo', 0.56, r('Se oye una voz desde dentro: «Gracias por su visita».', 0.5, 6), r('El toldo es automático. Se vuelve a abrir solo, con música.', 0.14, 10)),
        o('labia', 'Preguntarle cuánto cobra a la hora', 0.58, r('Lo calcula en voz alta. Se quita el polo y se va a su casa.', 0.5, 0), r('«Cobro en experiencia». Y lo dice con orgullo.', 0.14, 6)),
        o('astucia', 'Ponerte a la cola y avisar de que hoy no abren', 0.6, r('La cola se deshace sola. Nadie quiere saber por qué.', 0.5, 0), r('El de detrás tiene nueve sellos. No se mueve ni con grúa.', 0.14, 6)),
        s('Soltar el freno de las macetas', r('Ruedan calle abajo. El chico corre detrás. Algo es algo.', 0.24, 2)),
      ],
    },
    foe_encuesta: {
      who: 'foe_chica',
      text: 'En El Callejón hay una mesa plegable y una chica con carpeta. «Del uno al diez, ¿cómo de satisfactoria ha sido su última compra?».',
      opts: [
        o('labia', 'Contestar la encuesta entera, muy despacio', 0.58, r('Cuarenta minutos. Cierran por hoy, y ella pide el traslado.', 0.5, 0, { mins: 15 }), r('Hay una segunda parte. Y un sorteo.', 0.14, 4, { mins: 15 })),
        o('astucia', 'Cambiarle los papeles de la carpeta', 0.58, r('El próximo informe dirá que aquí solo pasan gatos.', 0.5, 0), r('Tiene copia. En tres colores.', 0.14, 6)),
        o('fuerza', 'Llevarte la mesa bajo el brazo', 0.56, r('Sin mesa no hay puesto. Lo pone en su manual.', 0.5, 5), r('La mesa pesaba más de lo que parecía. Y pellizca.', 0.14, 9)),
        s('Poner un uno en todo y firmar', r('Se le tuerce la sonrisa. Alguien va a tener una reunión.', 0.24, 1)),
      ],
    },
    foe_degusta: {
      who: 'foe_chico',
      text: 'Debajo de El Puente han puesto sillas, una sombrilla y un cartel: «Zona de confianza». Hay gente sentada. Tu gente, para ser exactos.',
      opts: [
        o('labia', 'Saludar a tus clientes por su nombre', 0.6, r('Se levantan uno a uno, muy interesados en sus zapatos.', 0.5, 0), r('«Es que aquí hay sombrilla», dice uno. Y tiene razón.', 0.14, 4)),
        o('astucia', 'Colgar debajo del cartel otro que ponga «Fumigado hoy»', 0.6, r('Dos minutos. No queda ni la sombrilla.', 0.5, 0), r('Nadie lee los carteles. Ni el tuyo, ni el suyo.', 0.14, 5)),
        o('fuerza', 'Ir cerrando sillas, estén como estén', 0.55, r('La última la cierra un señor por su propia voluntad.', 0.5, 6), r('Una silla se defiende. Te llevas un pellizco de los que se recuerdan.', 0.14, 10, { hurt: true })),
        s('Llevarte solo la sombrilla', r('Sin sombra, la confianza se acaba enseguida.', 0.24, 2)),
      ],
    },
    foe_sellos: {
      who: 'foe_chica',
      text: 'En la caja está el sello. El sello con el que se rellenan las tarjetas. Un barrio entero depende de ese sello.',
      opts: [
        o('astucia', 'Guardártelo y dejar uno de «Urgente»', 0.58, r('Mañana habrá doscientas tarjetas urgentes. Ningún regalo.', 0.5, 0), r('Está atado con una cadenita. Como los bolis del banco.', 0.16, 5)),
        o('labia', 'Avisar en alto de que hoy ponen dos sellos', 0.58, r('Se forma una cola que da la vuelta. Se quedan sin género y sin puesto.', 0.52, 3), r('«Solo los martes», dice ella. Lo tienen todo pensado.', 0.16, 4)),
        s('Llevarte la tinta', r('Sellan en blanco hasta que alguien se da cuenta.', 0.26, 1)),
      ],
    },
    foe_encargado: {
      who: 'foe_encargado',
      text: 'Sale el encargado, con un polo de otro color y una placa: «Encargado». «¿Hay algún problema? Porque los problemas van por formulario».',
      opts: [
        o('labia', 'Pedirle el formulario', 0.57, r('No lo encuentra. Llama para preguntar. Mientras tanto, recoges tú.', 0.5, 0), r('Lo tiene. Son seis páginas y hace falta un testigo.', 0.16, 4)),
        o('fuerza', 'Quitarle la placa', 0.55, r('Sin placa no sabe qué hacer con las manos. Se sienta.', 0.5, 4), r('Lleva otra debajo.', 0.16, 9)),
        s('Decirle que ya ha hablado contigo la central', r('Se cuadra. Por si acaso, se va media hora.', 0.26, 1)),
      ],
    },
    // --- LA INAUGURACIÓN ---
    foe_globos: {
      who: 'foe_encargado',
      text: 'Un arco de globos, una alfombra que era verde y tu propio local reflejado en su escaparate. En la puerta, dos polos amarillos te cierran el paso. «¿Está en la lista?».',
      opts: [
        o('labia', '«La lista la he traído yo»', 0.55, r('Le enseñas el recibo de la luz. Lo lee entero y te deja pasar.', 0.32, 0), r('La lista tiene un solo nombre. El tuyo, tachado.', 0.08, 8)),
        o('fuerza', 'Entrar por debajo del arco, con el arco', 0.55, r('Entras con cuarenta globos encima. Nadie se atreve a pararte.', 0.32, 6), r('Un globo revienta y todo el mundo se tira al suelo. Tú también.', 0.08, 10)),
        o('astucia', 'Entrar por detrás, con el del hielo', 0.58, r('Nadie mira la cara de quien trae el hielo.', 0.32, 0), r('No era el del hielo. Era el de los extintores.', 0.08, 8)),
        s('Quedarte en la puerta saludando a tus clientes', r('Se les atraganta el canapé. Es un comienzo.', 0.12, 0)),
      ],
    },
    foe_topo: {
      who: 'foe_topo',
      text: 'Un polo amarillo se te acerca con una bandeja. Es tu topo, con el nombre mal escrito en el pecho. «Los altavoces los llevo yo. Tú dirás».',
      opts: [
        o('astucia', 'Que suene por los altavoces lo que dice la central', 0.74, r('«…y si el pelele no vende, se cierra». Se para hasta la música.', 0.32, 0), r('Suena un anuncio de colchones. Pero todos miran a Germán.', 0.14, 0)),
        o('labia', 'Que presente a quien manda de verdad en el barrio', 0.72, r('Anuncia tu nombre. Aplauden. Germán también, hasta que lo entiende.', 0.32, 0), r('Pronuncia mal tu nombre. Lo de los polos es una maldición.', 0.14, 0)),
        s('Que se quite el polo y se ponga a tu lado', r('Lo hace despacio, delante de todos. Debajo lleva una camiseta horrible.', 0.2, 0)),
      ],
    },
    foe_sorteo: {
      who: 'foe_chico',
      text: 'Empieza el sorteo. El premio es un jamón. En la sala hay cien personas y todas miran el jamón.',
      opts: [
        o('astucia', 'Cambiar las papeletas por las tuyas', 0.57, r('Sale tu nombre. Tres veces. Regalas el jamón a la gente y ya nadie es de Germán.', 0.28, 2), r('La mano inocente resulta que no lo era.', 0.04, 9)),
        o('labia', 'Subirte y sortear otra cosa', 0.55, r('«La primera ronda la pago yo, enfrente». La sala se vacía a la mitad.', 0.28, 0), r('Te bajan el micrófono. Sigues hablando, pero ya no es lo mismo.', 0.04, 7)),
        s('Llevarte el jamón', r('Por principios. Pesa ocho kilos y tiene buena pinta.', 0.12, 4)),
      ],
    },
    foe_apagon: {
      who: 'foe_encargado',
      text: 'Se va la luz. Los polos amarillos resultan ser reflectantes: ahora los ves a todos, y ellos a ti no.',
      opts: [
        o('fuerza', 'Ir sentándolos de uno en uno', 0.56, r('Cuando vuelve la luz, hay seis polos sentados y muy quietos.', 0.28, 4), r('Uno era un cono de obra. Los otros se han reído.', 0.04, 9)),
        o('astucia', 'Cruzar a oscuras hasta su despacho', 0.58, r('Cuando vuelve la luz, tú estás en su silla.', 0.28, 0), r('Cuando vuelve la luz, estás en el baño.', 0.04, 7)),
        s('Pegarte a la pared y esperar', r('Vuelve la luz. Tú has contado cuántos son. Ellos, no.', 0.1, 0)),
      ],
    },
    foe_cara: {
      who: 'franquicias',
      text: 'Germán se quita la chaqueta y la dobla. Por primera vez no sonríe. «Yo no quería tu esquina. Yo quería que alguien me dijera que lo estoy haciendo bien». Detrás de él suena un teléfono fijo. No lo coge.',
      opts: [
        o('labia', 'Decirle que lo coja', 0.52, r('Escucha. Dice «sí» once veces. Cuelga y apaga el rótulo con su propia mano.', 0.48, 0), r('«No es para mí», dice. Y vuelve a sonreír, que es peor.', 0.12, 9)),
        o('astucia', 'Leer en alto quién paga su alquiler', 0.54, r('Cuatro nombres. La sala se queda sin nadie a quien le apetezca un canapé.', 0.48, 0), r('El recibo es de la comunidad. Te informas de lo que cuesta el ascensor.', 0.12, 9)),
        o('fuerza', 'Desenchufar el rótulo de un tirón', 0.52, r('Chispazo, oscuridad y un aplauso que no sabes de dónde viene.', 0.48, 6), r('El rótulo sigue encendido. Has desenchufado la nevera de los canapés.', 0.12, 10)),
        s('Tenderle la mano', r('La mira un rato largo. Al final te da una tarjeta.', 0.22, 0)),
      ],
    },
  };
  Object.assign(IC.JobsData.MOMENTS, MOMENTS);
  Object.assign(IC.JobsData.PEOPLE, { franquicias: 'El Franquicias', foe_chico: 'Polo amarillo', foe_chica: 'La de la carpeta', foe_encargado: 'El encargado' });

  const FIGHT = {
    title: 'La gran inauguración', place: 'Enfrente de tu local', art: 'fachada', hours: [19, 27], energy: 18,
    steps: ['Entrar', 'La fiesta', 'Cara a cara'], start: 'foe_globos', ally: 'foe_topo', twists: ['foe_sorteo', 'foe_apagon'], end: 'foe_cara',
  };
  const STAND_FIGHT = { energy: 12, steps: ['El puesto', 'Cerrarlo'] };

  const ENDS = {
    win: { heading: 'El barrio es tuyo', quote: 'Yo solo era la sucursal. Arriba hay cuatro, y llevan meses preguntando por ti. Las llaves te las dejo: el alquiler ya lo pagaron ellos.' },
    lose: { heading: 'Te invitan a salir', quote: 'Gracias por venir. Llévate un globo. Volvemos a inaugurar mañana, que ha gustado mucho.' },
    left: { heading: 'Te vas a tiempo', quote: 'Se va sin probar los canapés. Eso dolerá en la encuesta.' },
    caught: { heading: 'Llega la policía a la fiesta', quote: 'Agente, este local tiene todos los papeles. Lo de esa persona ya no lo sé.' },
    puestoWin: { heading: 'Puesto cerrado', quote: '¿Cerramos para siempre, o cerramos para comer?' },
    puestoLose: { heading: 'El toldo sigue ahí', quote: 'Le agradecemos su visita. ¿Del uno al diez, volvería a intentarlo?' },
    puestoCaught: { heading: 'Os pilla la policía', quote: 'Se lo llevan. Un sello menos.' },
  };

  // Lo que haces con él cuando ya ha perdido
  const AFTER = {
    text: ['Bueno. Ya he devuelto los polos. Setenta y dos, talla única.', '¿Y ahora qué hago yo? Pregunto en serio.'],
    opts: [
      { id: 'fichar', label: 'Quédate y llévame a mí las tarjetas', hint: 'Tus chavales venderán un poco más, para siempre' },
      { id: 'nombres', label: 'Cuéntame quiénes son los cuatro', hint: 'Empezarás mejor con las bandas de la ciudad' },
      { id: 'irse', label: 'Coge el primer autobús', hint: '+8 de respeto' },
    ],
    say: {
      fichar: { me: 'Quédate y llévame a mí las tarjetas.', back: 'Lo dices en serio. Vale. Vale. Tengo ideas. ¿Color favorito? Da igual, ya he encargado los sellos.', note: 'Tarjetas de cliente: tus chavales venden un 6 % más.' },
      nombres: { me: 'Cuéntame quiénes son los cuatro.', back: 'La Capitana, en el puerto. El Notario, en las oficinas. Y dos más que no me dejaban ni mirarles. Les diré que contigo se puede hablar.', note: 'Cuando llegues a la ciudad, las cuatro bandas te recibirán algo mejor.' },
      irse: { me: 'Coge el primer autobús.', back: 'Sale uno a las siete. He mirado las reseñas y no está mal. Suerte con los de arriba. De verdad.', note: '+8 de respeto.' },
    },
    silence: 'Me voy, entonces. He dejado las llaves debajo del felpudo. El felpudo también era mío.',
  };

  const MOOD = {
    lejos: 'Acaba de llegar',
    crece: 'Quiere tus esquinas',
    final: 'Inaugura enfrente de tu local',
  };

  IC.FoeData = { WHO, STEPS, MINS, SAY, CLOSED, SENT, ALLY, PIRRI, STANDS, MORE, FIGHT, STAND_FIGHT, ENDS, AFTER, MOOD };
})(window);
