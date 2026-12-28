// Imperio Criminal — data/team.js
// Los golpes en equipo: tres puestos y tres personas. Quién los trae, qué hace cada una y lo que pasa. Reglas en core/team.js.
//
// Los momentos usan las piezas de data/jobs.js (o = con tirada, s = segura, r = resultado). La «parte» es de lo que se paga
// por ese puesto. Los textos valen para cualquiera, sea él o ella.
//   {quien} quién acaba de terminar    {que} lo que toca hacer    {n} lo que se cobra

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const { o, s, r } = IC.JobsData.make;

  // =========================================================================
  // LOS GOLPES. posts: siempre tres y en orden. roles: los oficios a los que se les da bien
  // =========================================================================
  const JOBS = {
    helados: {
      who: 'ms_renata', name: 'Renata', tag: 'Heladera', title: 'La furgoneta de los helados', art: 'carretera', pay: 460,
      hola: ['Soy Renata, la de los helados. Este año el verano no llega y las facturas sí.', 'Unas cajas de tabaco sin sello tienen que cruzar la ciudad debajo de la vainilla. Son tres trabajos distintos y yo solo sé hacer helados.'],
      posts: [
        { kind: 'prepara', name: 'Cargar', que: 'cargar la furgoneta', icon: 'maletin', roles: ['jardinero', 'quimico'], place: 'El almacén de Renata', art: 'trastero', moment: 'eq_vainilla' },
        { kind: 'conduce', name: 'Conducir', que: 'llevar la furgoneta', icon: 'volante', roles: ['conductor'], place: 'De camino a la playa', art: 'carretera', moment: 'eq_musiquilla' },
        { kind: 'cara', name: 'Dar la cara', que: 'hablar con el del chiringuito', icon: 'charla', roles: ['chaval', 'jefe'], place: 'El chiringuito', art: 'muelles', moment: 'eq_chiringuito' },
      ],
    },
    entierro: {
      who: 'ms_amparo', name: 'Amparo', tag: 'Funeraria El Descanso', title: 'El último viaje de don Hilario', art: 'fachada', pay: 520,
      hola: ['Funeraria El Descanso, Amparo al habla. No se asuste, no llamo por usted.', 'Don Hilario dejó una caja fuerte y tres sobrinos. La viuda quiere que la caja salga de casa en el coche fúnebre, sin que los sobrinos pregunten.'],
      posts: [
        { kind: 'prepara', name: 'Las flores', que: 'esconder la caja entre las coronas', icon: 'regadera', roles: ['jardinero', 'maton'], place: 'El patio de la funeraria', art: 'trastero', moment: 'eq_coronas' },
        { kind: 'conduce', name: 'El coche', que: 'llevar el coche fúnebre', icon: 'volante', roles: ['conductor'], place: 'El cortejo', art: 'fachada', moment: 'eq_cortejo' },
        { kind: 'cara', name: 'El pésame', que: 'entretener a los sobrinos', icon: 'charla', roles: ['jefe', 'maton'], place: 'La sala de espera', art: 'mesa', moment: 'eq_sobrinos' },
      ],
    },
    cuadro: {
      who: 'ms_nieves', name: 'Nieves', tag: 'La copistería', title: 'Una copia muy buena', art: 'mesa', pay: 580,
      hola: ['Soy Nieves, la de la copistería. He copiado muchas cosas, pero nunca un cuadro.', 'Un hotel ha pagado por un original y lo que tiene es un póster. Quieren cambiarlo antes de que venga la prensa. Que nadie note nada, claro.'],
      posts: [
        { kind: 'prepara', name: 'La copia', que: 'envejecer la copia', icon: 'matraz', roles: ['quimico', 'contable'], place: 'La trastienda de Nieves', art: 'trastero', moment: 'eq_copia' },
        { kind: 'conduce', name: 'El traslado', que: 'llevar el cuadro sin una arruga', icon: 'volante', roles: ['conductor'], place: 'De camino al hotel', art: 'carretera', moment: 'eq_marco' },
        { kind: 'cara', name: 'El experto', que: 'hacer de experto en arte', icon: 'charla', roles: ['jefe', 'contable'], place: 'El salón del hotel', art: 'mesa', moment: 'eq_experto' },
      ],
    },
    timba: {
      who: 'ms_lola', name: 'Lola Vargas', tag: 'El gimnasio del Callejón', title: 'Mover la timba', art: 'callejon', pay: 500,
      hola: ['Lola, del gimnasio. En el almacén de las colchonetas hay una timba. Había, si te das prisa.', 'A las doce viene una inspección. Hay que sacar tres mesas, la ruleta y a un señor que se niega a irse.'],
      posts: [
        { kind: 'prepara', name: 'Desmontar', que: 'desmontar las mesas', icon: 'puno', roles: ['maton', 'jardinero'], place: 'El almacén del gimnasio', art: 'callejon', moment: 'eq_ruleta' },
        { kind: 'conduce', name: 'La mudanza', que: 'llevar las mesas a otro sitio', icon: 'volante', roles: ['conductor'], place: 'La furgoneta de Lola', art: 'carretera', moment: 'eq_mudanza' },
        { kind: 'cara', name: 'La inspección', que: 'recibir a la inspección', icon: 'charla', roles: ['jefe', 'chaval'], place: 'La puerta del gimnasio', art: 'puerta', moment: 'eq_inspeccion' },
      ],
    },
    contenedor: {
      who: 'ms_baltasar', name: 'Baltasar', tag: 'Capitán sin barco', title: 'El contenedor 1147', art: 'muelles', pay: 540,
      hola: ['Aquí Baltasar. Capitán. El barco se lo quedó el banco, el título no.', 'Hay un contenedor de colonia de imitación que nadie reclama. Yo sé cuál es. Me faltan papeles, ruedas y alguien que sepa cobrar.'],
      posts: [
        { kind: 'prepara', name: 'Los papeles', que: 'arreglar los papeles del muelle', icon: 'libro', roles: ['contable', 'quimico'], place: 'La oficina del muelle', art: 'despacho', moment: 'eq_albaran' },
        { kind: 'conduce', name: 'El camión', que: 'sacar el contenedor del puerto', icon: 'volante', roles: ['conductor'], place: 'La salida del puerto', art: 'muelles', moment: 'eq_barrera' },
        { kind: 'cara', name: 'El cobro', que: 'cobrar al mayorista', icon: 'puno', roles: ['maton', 'chaval'], place: 'La nave del mayorista', art: 'nave', moment: 'eq_mayorista' },
      ],
    },
  };

  // =========================================================================
  // LO DE CADA GOLPE
  // =========================================================================
  const MOMENTS = {
    // --- PREPARAR ---
    eq_vainilla: {
      who: 'ms_renata',
      text: '«Las cajas van abajo y los cubos encima. Y rápido, que la vainilla no espera a nadie».',
      opts: [
        o('fuerza', 'Cargar los cubos de dos en dos', 0.6, r('En diez minutos no se ve ni una caja. Tampoco te notas los dedos.', 0.5, 2, { energy: -4 }), r('Se te vuelca el de fresa. Ahora hay huellas rosas por todas partes.', 0.22, 10)),
        o('astucia', 'Hacer un falso suelo con las bandejas', 0.58, r('Queda tan bien que Renata pregunta dónde has metido las cajas.', 0.52, -3), r('Suena a hueco cada vez que alguien pisa.', 0.24, 9)),
        s('Taparlo todo con una lona', r('Se nota que hay algo. Pero hay algo en todas las furgonetas.', 0.36, 5)),
      ],
    },
    eq_coronas: {
      who: 'ms_amparo',
      text: 'La caja fuerte pesa como don Hilario. Amparo señala una montaña de coronas. «Que parezca que lo quería mucha gente».',
      opts: [
        o('astucia', 'Montar las flores alrededor de la caja', 0.6, r('Parece un altar. Una señora se para y se santigua.', 0.52, -3), r('La cinta tapa la cerradura, pero pone «Feliz jubilación».', 0.24, 8)),
        o('fuerza', 'Meter la caja debajo del asiento, a pulso', 0.56, r('Entra justa. La espalda ya se quejará mañana.', 0.5, 0, { energy: -5 }), r('Se te escapa y suena como una campana. Muy apropiado, eso sí.', 0.2, 13)),
        s('Echarle encima todas las coronas que haya', r('Amparo cuenta catorce. «Ni al alcalde le pusieron tantas».', 0.35, 4)),
      ],
    },
    eq_copia: {
      who: 'ms_nieves',
      text: 'La copia brilla como un plátano. El original tiene ciento veinte años y un golpe en una esquina.',
      opts: [
        o('astucia', 'Darle años con té y un secador', 0.6, r('Sale un tono de siglo pasado precioso. Nieves quiere otro para su casa.', 0.52, 0), r('Demasiado té. Ahora parece del siglo catorce.', 0.23, 6)),
        o('conduccion', 'Imitar el golpe de la esquina con buen pulso', 0.56, r('Un toque y queda idéntico. Ni el original se distinguiría.', 0.51, 0), r('El golpe sale más grande que el de verdad. Bastante más.', 0.22, 5)),
        s('Ahumarlo un poco junto a la estufa', r('Huele a chuletas, pero de lejos cuela.', 0.36, 4)),
      ],
    },
    eq_ruleta: {
      who: 'ms_lola',
      text: 'La ruleta está atornillada al suelo. Sentado a la mesa, un señor de setenta años dice que él no se levanta hasta recuperar lo suyo.',
      opts: [
        o('fuerza', 'Levantar la mesa con el señor agarrado', 0.56, r('Sale por la puerta sentado, como un rey. Está encantado.', 0.52, 5), r('Pesa más de lo que parecía. Los dos. Os caéis los tres.', 0.2, 12, { hurt: true })),
        o('labia', 'Convencerle de que hoy la suerte está en otra mesa', 0.6, r('Se lo piensa, se santigua y hasta te ayuda con los tornillos.', 0.5, -3), r('Te cuenta toda la partida, mano por mano. Desde el martes.', 0.25, 4, { mins: 20 })),
        s('Desmontarlo todo a su alrededor', r('Queda él, con una silla y dos cartas. Alguien se lo lleva luego.', 0.36, 4)),
      ],
    },
    eq_albaran: {
      who: 'op_estibadora',
      text: 'La jefa de turno mira el albarán, te mira y vuelve a mirar el albarán. «Aquí pone que son juguetes».',
      opts: [
        o('labia', 'Decirle que hay juguetes que huelen muy bien', 0.58, r('Se le escapa la risa. Sello, firma y a otra cosa.', 0.52, 0), r('No se ríe. Pide otro papel, el azul.', 0.23, 10)),
        o('astucia', 'Colar el papel en mitad de un montón', 0.6, r('Firma veinte seguidos sin levantar la vista. El tuyo era el once.', 0.51, -3), r('Justo el tuyo es el que se para a leer.', 0.22, 9)),
        s('Decir que alguien se equivocó de casilla', r('Lo corrige a mano. Queda un tachón enorme, pero vale.', 0.36, 5)),
      ],
    },

    // --- CONDUCIR ---
    eq_musiquilla: {
      text: 'La musiquilla de la furgoneta no se apaga. Tres calles después llevas detrás a once niños y a dos padres con monedas en la mano.',
      opts: [
        o('conduccion', 'Perderlos en la cuesta', 0.58, r('La furgoneta sube como puede. Ellos, peor.', 0.52, 0), r('Te cala el motor a media cuesta. La musiquilla sigue.', 0.24, 10)),
        o('labia', 'Parar, repartir polos y decir que era lo último', 0.6, r('Todo el mundo contento. Una abuela te apunta su teléfono.', 0.5, -4, { mins: 10 }), r('Corre la voz. Ahora son treinta.', 0.24, 9, { mins: 15 })),
        s('Arrancar el altavoz de un tirón', r('Silencio. Renata te lo va a descontar.', 0.36, 3)),
      ],
    },
    eq_cortejo: {
      text: 'Un coche fúnebre no puede correr. Detrás se te ha ido formando un cortejo de doce coches que no conocían a don Hilario.',
      opts: [
        o('conduccion', 'Seguir despacio y desviarte en el último cruce', 0.6, r('El cortejo sigue recto. Alguien acabará en otro entierro.', 0.52, -3), r('Se desvían contigo. Uno toca el claxon, con mucho respeto.', 0.25, 8)),
        o('astucia', 'Pararte y dejar pasar a todos con gesto serio', 0.6, r('Uno a uno te dan el pésame por la ventanilla. Y se van.', 0.5, -2, { mins: 10 }), r('Se paran todos. Y se bajan.', 0.23, 9)),
        s('Llevarlos de paseo hasta que se cansen', r('El último aguanta cuarenta minutos. Lloraba y todo.', 0.36, 3, { mins: 30 })),
      ],
    },
    eq_marco: {
      text: 'El cuadro no cabe tumbado. Va de pie, atado con dos cinturones, y en cada curva intenta mirar por la ventanilla.',
      opts: [
        o('conduccion', 'Tomar las curvas como si llevaras una tarta', 0.6, r('Llega recto, sin una marca. Casi te da pena soltarlo.', 0.52, 0), r('Un frenazo. El marco dice «crac».', 0.22, 5)),
        o('fuerza', 'Sujetarlo con un brazo y conducir con el otro', 0.55, r('Llegas con el brazo dormido y el cuadro perfecto.', 0.51, 3, { energy: -4 }), r('A la tercera rotonda te da con la esquina en la oreja.', 0.24, 6, { energy: -4 })),
        s('Ir a veinte por hora con las luces puestas', r('Te adelanta un señor con andador.', 0.37, 6, { mins: 20 })),
      ],
    },
    eq_mudanza: {
      text: 'La ruleta va suelta atrás y gira en cada curva. En el semáforo de al lado, un coche patrulla escucha el ruido de la bolita.',
      opts: [
        o('astucia', 'Subir la radio y ponerte a cantar', 0.6, r('Cantas tan mal que suben la ventanilla ellos.', 0.51, -2), r('Uno conoce la canción. Quiere cantarla entera.', 0.25, 10)),
        o('conduccion', 'Salir tan suave que la bola no se mueva', 0.56, r('Ni un clic. Te sale una salida de examen.', 0.52, 0), r('La bola cae en el diecisiete. Se oye hasta en la acera.', 0.23, 12)),
        s('Decir que son platos', r('«Pues lleva usted muchos platos». Pero el semáforo se pone verde.', 0.36, 6)),
      ],
    },
    eq_barrera: {
      text: 'La barrera del puerto baja justo cuando llegas. El de la garita sale con un bocadillo en una mano y una linterna en la otra.',
      opts: [
        o('conduccion', 'Dejar el camión tan pegado que solo quepa abrir', 0.56, r('No tiene sitio ni para bajar el brazo. Abre y te despide con el bocadillo.', 0.52, 3), r('Le pisas el cono. Le tenía cariño a ese cono.', 0.23, 11)),
        o('labia', 'Preguntarle de qué es el bocadillo', 0.6, r('De calamares. Diez minutos de calamares y barrera arriba.', 0.5, -3, { mins: 10 }), r('Se lo acaba con mucha calma y después saca la carpeta.', 0.24, 9, { mins: 15 })),
        s('Enseñar el papel y no decir nada', r('Mira el sello, bosteza y abre.', 0.36, 5)),
      ],
    },

    // --- DAR LA CARA ---
    eq_chiringuito: {
      who: 'eq_chiringo',
      text: 'El del chiringuito abre un cubo, prueba la vainilla con el dedo y dice: «Esto está derretido. Y lo otro, a saber».',
      opts: [
        o('labia', 'Decirle que ahora se sirve así', 0.58, r('Lo escribe en la pizarra como «crema de autor». Y paga.', 0.52, 0), r('Te pide que se lo repitas delante de su cuñado. El cuñado es heladero.', 0.22, 5)),
        o('astucia', 'Abrir una caja y dejar que cuente él', 0.6, r('Está todo. Se calla, cuenta los billetes y también están.', 0.51, 0), r('Cuenta dos veces y le salen números distintos. Los dos más bajos.', 0.24, 4)),
        s('Rebajarle los helados', r('Se queda contento con la vainilla y con tu parte.', 0.35, 0)),
      ],
    },
    eq_sobrinos: {
      who: 'ms_sobrino',
      text: 'Los tres sobrinos te rodean. «¿Y usted de qué conocía al tío?». Huelen a colonia y a herencia.',
      opts: [
        o('labia', 'Contar una historia muy larga de la mili', 0.6, r('A la media hora hay uno llorando. El coche ya está lejos.', 0.52, -2, { mins: 15 }), r('Don Hilario se libró de la mili. Por los pies.', 0.22, 10)),
        o('fuerza', 'Dar un abrazo a cada uno y no soltarlo', 0.56, r('Se dejan. Nadie sale corriendo de un abrazo así.', 0.5, 2, { energy: -3 }), r('El tercero mira por encima de tu hombro y ve una rueda.', 0.23, 11)),
        s('Decir que eras del banco', r('Se apartan todos a la vez.', 0.36, 5)),
      ],
    },
    eq_experto: {
      who: 'eq_lupa',
      text: 'El director del hotel ha llamado a otro experto. Está delante del cuadro, con una lupa, y te pregunta qué opinas del trazo.',
      opts: [
        o('labia', 'Hablar del silencio que hay en el azul', 0.58, r('Asiente despacio. Tampoco sabía qué decir.', 0.52, 0), r('No hay ningún azul en el cuadro.', 0.2, 9)),
        o('astucia', 'Preguntarle primero a él', 0.6, r('Habla veinte minutos y acaba felicitándote por escuchar.', 0.51, -3, { mins: 10 }), r('Te devuelve la pregunta. Y luego otra vez.', 0.24, 6)),
        s('Mirar el cuadro, suspirar e irte', r('Queda elegantísimo. Y un poco sospechoso.', 0.37, 5)),
      ],
    },
    eq_inspeccion: {
      who: 'ms_quesada',
      text: 'Quesada, inspección municipal. Trae carpeta, metro y mala noche. «Me han dicho que aquí se juega».',
      opts: [
        o('labia', 'Apuntarle a una clase de prueba', 0.57, r('Aguanta dos vueltas a la cuerda. Firma sentado.', 0.52, -2), r('Dice que fue campeón de su instituto. Y lo demuestra.', 0.24, 5, { mins: 20 })),
        o('astucia', 'Enseñarle el almacén tú antes de que pregunte', 0.6, r('Colchonetas, polvo y nada más. Lo mide todo y se va.', 0.51, 0), r('Se agacha y recoge una ficha de cien.', 0.2, 14)),
        s('Decir que sí: al parchís, los jueves', r('Lo apunta. Con tres signos de interrogación.', 0.36, 6)),
      ],
    },
    eq_mayorista: {
      who: 'eq_mayor',
      text: 'El mayorista se echa la colonia en la muñeca y arruga la nariz. «Esto huele a taxi. Te doy la mitad».',
      opts: [
        o('fuerza', 'Apoyarte en la mesa y no moverte', 0.56, r('Cuenta los billetes mirando a otro lado. Están todos.', 0.52, 5, { moral: -1 }), r('Sus dos primos también saben apoyarse en las mesas.', 0.2, 10)),
        o('labia', 'Decirle que ese taxi se vende muchísimo', 0.59, r('Se vuelve a oler la muñeca. «Bueno. Algo tiene».', 0.51, 0), r('Llama a su mujer para que huela. Peor.', 0.23, 4)),
        s('Partir la diferencia', r('Apretón de manos. La tuya va a oler tres días.', 0.36, 0)),
      ],
    },

    // =========================================================================
    // LO QUE PUEDE PASAR EN CUALQUIERA
    // =========================================================================
    eq_reloj: {
      text: 'Llaman: hay que salir antes de lo hablado. Falta la mitad y el reloj de la pared va atrasado.',
      opts: [
        o('fuerza', 'Acabarlo a la carrera', 0.58, r('Terminas con la lengua fuera, pero terminas.', 0.5, 3, { energy: -5 }), r('Con las prisas, algo se queda en la mesa.', 0.24, 7, { energy: -5 })),
        o('astucia', 'Dejar para el final lo que nadie va a mirar', 0.6, r('Lo que se ve está perfecto. Lo otro, entre tú y yo.', 0.5, 0), r('Es justo lo primero que mira todo el mundo.', 0.24, 8)),
        s('Pedir cinco minutos y tardar quince', r('Sale bien. Quien espera fuera no opina lo mismo.', 0.37, 5, { mins: 15 })),
      ],
    },
    eq_curioso: {
      who: 'op_vecina',
      text: 'Una vecina con bata se asoma. Lleva un rato mirando. «¿Y eso qué es, si se puede saber?».',
      opts: [
        o('labia', 'Pedirle consejo', 0.62, r('Tiene muchos y uno es buenísimo. Le haces caso.', 0.51, -4), r('Tiene muchos y quiere quedarse a ver cómo los usas.', 0.26, 7, { mins: 10 })),
        o('astucia', 'Decirle que es una sorpresa para el barrio', 0.6, r('Se lleva un dedo a los labios. Es una tumba, dice.', 0.5, -2), r('En cinco minutos lo sabe el barrio.', 0.23, 11)),
        s('Bajar la persiana', r('Trabajas a oscuras, pero tranquilamente.', 0.36, 3)),
      ],
    },
    eq_ultima: {
      text: 'Ya está todo hablado. Entonces alguien dice la frase: «Una cosita más».',
      opts: [
        o('labia', 'Contestar antes de que la diga', 0.58, r('No esperaba eso. Se le olvida la cosita.', 0.5, 0), r('La cosita era cortesía. Ahora ya no.', 0.24, 5)),
        o('astucia', 'Mirar la hora y ponerte el abrigo', 0.6, r('La cosita puede esperar. El trato, no.', 0.5, 0), r('Te acompañan hasta la puerta. Con la cosita.', 0.25, 5)),
        s('Decir que sí a la cosita', r('Era pequeña. Pequeña y cara.', 0.36, 0)),
      ],
    },
    eq_testigo: {
      who: 'op_portero',
      text: 'Un portero te corta el paso con un brazo como una barrera. «Yo a ti te he visto en otro sitio».',
      opts: [
        o('labia', 'Decirle que sí, en su boda', 0.57, r('Duda. Se emociona. Te enseña fotos.', 0.51, -2), r('No está casado. Y es un tema delicado.', 0.22, 9)),
        o('fuerza', 'Aguantarle la mirada', 0.55, r('Parpadea antes que tú. Baja el brazo.', 0.5, 3), r('Lleva quince años aguantando miradas. Cobra por ello.', 0.22, 9)),
        s('Decir que tienes una cara muy común', r('Te mira otra vez. «Eso será». Pasas.', 0.36, 4)),
      ],
    },
  };

  Object.assign(IC.JobsData.MOMENTS, MOMENTS);
  Object.assign(IC.JobsData.PEOPLE, { ms_nieves: 'Nieves', eq_chiringo: 'El del chiringuito', eq_lupa: 'El otro experto', eq_mayor: 'El mayorista' });

  IC.TeamData = {
    JOBS,
    // Lo que se añade en cada puesto. Al conducir tocan los sustos de la carretera (data/own.js)
    MORE: { prepara: ['eq_reloj', 'eq_curioso'], cara: ['eq_ultima', 'eq_testigo'] },
    ASK: ['Hacen falta tres personas y las tres importan. ¿Me montas el equipo?', 'Con una persona no basta: tres, y cada una a lo suyo. ¿Cuento con vosotros?'],
    PASS: ['Vale. Ya buscaré a otra gente.', 'Sin problema. Hago como que no he llamado.'],
    LATE: ['He tenido que buscar a otra gente. Otra vez será.'],
    // Te toca: lo escribe quien trae el golpe
    TURN: ['Te toca: {que}. Te están esperando.', 'Ahora te toca {que}. Date prisa, que esto no se guarda.'],
    AFTER: { bien: ['{quien} lo ha dejado perfecto.', 'Lo de {quien} ha salido redondo.'], medio: ['{quien} ya ha terminado.', 'Lo de {quien} está. Más o menos.'], mal: ['{quien} ha hecho lo que ha podido. No mires mucho.', 'Lo de {quien} no ha ido bien. Habrá que arreglarlo sobre la marcha.'] },
    // Cómo acaba, de quien lo trajo
    END: {
      bien: ['Tres personas y ni un fallo. Aquí tenéis {n}.', 'Esto lo cuento y no me creen. {n}, y bien ganados.'],
      medio: ['Ha salido. No me preguntes cómo. Son {n}.', 'Podría haber ido peor. {n} para vosotros.'],
      mal: ['Bueno. Algo se ha salvado: {n}.', 'De esto mejor no hablamos. {n} y lo olvidamos.'],
      pillado: ['Se ha enterado la policía. Yo no os conozco y vosotros a mí tampoco.'],
    },
    WORD: { bien: 'Perfecto', medio: 'Bien', mal: 'Regular' },
  };
})(window);
