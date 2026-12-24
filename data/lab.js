// Imperio Criminal — data/lab.js
// El laboratorio de la Era II: qué se hace en él, en qué destaca cada químico, lo que te preguntan a media faena y los
// sellos de las pastillas. Las reglas están en core/lab.js, los dibujos en ui/labart.js y la pantalla en ui/lab.js.
// Aquí no hay química: un lote gasta «cajas de material» y pasa por cuatro fases con nombre de cocina.
//
// En los textos {o} se vuelve "o" o "a" según quién habla, {nombre} es su nombre y {otro}, el de otra persona.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  // =========================================================================
  // LO QUE SE PUEDE HACER
  // units: lo que sale de un lote normal; mins: minutos de trabajo; boxes: cajas de material; smell: Calor por hora;
  // lab y era: cuándo se puede; night: euros que se gasta tu barrio cada noche, y party: por cuánto se multiplica los
  // viernes y los sábados; some: lo que se lleva cada cliente; effort: lo que cuesta vender una unidad
  // =========================================================================
  const GOODS = {
    purple_drank: { units: 45, mins: 480, boxes: 2, smell: 0.12, lab: 1, era: 1, night: 240, party: 1.2, some: [1, 2], effort: 1.2, steps: ['Mezcla', 'Reposo', 'Colado', 'Embotellado'], note: 'Se vende todas las noches' },
    extasis: { units: 160, mins: 560, boxes: 2, smell: 0.16, lab: 1, era: 1, night: 160, party: 3.2, some: [2, 4], effort: 0.45, steps: ['Mezcla', 'Reposo', 'Prensado', 'Embolsado'], note: 'Vuela los viernes y los sábados' },
    mdma: { units: 42, mins: 600, boxes: 3, smell: 0.2, lab: 1, era: 1, night: 220, party: 2.2, some: [1, 1], effort: 1.5, steps: ['Mezcla', 'Reposo', 'Secado', 'Embolsado'], note: 'Se vende bien, y mejor los fines de semana' },
    cristal: { units: 26, mins: 720, boxes: 4, smell: 0.42, lab: 2, era: 1, night: 0, party: 1, some: [1, 1], effort: 2, steps: ['Mezcla', 'Reposo', 'Enfriado', 'Embolsado'], note: 'En tu barrio no se vende: solo a otros barrios o a tus proveedores' },
    cocaina: { units: 22, mins: 780, boxes: 6, smell: 0.3, lab: 3, era: 2, night: 380, party: 1.5, some: [1, 1], effort: 3, steps: ['Mezcla', 'Reposo', 'Prensado', 'Embalado'], note: 'La que más pagan en el Distrito Financiero' },
    sinteticos: { units: 22, mins: 900, boxes: 7, smell: 0.34, lab: 4, era: 2, night: 240, party: 2, some: [1, 1], effort: 3.5, steps: ['Mezcla', 'Reposo', 'Filtrado', 'Embolsado'], note: 'Poca cantidad y mucho dinero' },
  };

  // Lo que vale según cómo haya salido
  const WORTH = { mala: 0.6, neutra: 1, buena: 1.35, excelente: 1.8 };

  // Lo que gusta en cada barrio cuando lo lleva un repartidor
  const TASTE = {
    barrio_asfalto: { purple_drank: 1.15, extasis: 0.95, mdma: 0.9, cristal: 1, cocaina: 0.7, sinteticos: 0.85 },
    mercado_viejo: { purple_drank: 1.05, extasis: 0.9, mdma: 1, cristal: 0.9, cocaina: 1, sinteticos: 0.9 },
    zona_industrial: { purple_drank: 0.9, extasis: 1.25, mdma: 1.1, cristal: 1.2, cocaina: 0.9, sinteticos: 1.1 },
    muelles_sur: { purple_drank: 0.9, extasis: 0.9, mdma: 0.95, cristal: 1.25, cocaina: 1.1, sinteticos: 0.95 },
    suburbio_digital: { purple_drank: 1, extasis: 1.15, mdma: 1.15, cristal: 0.7, cocaina: 1, sinteticos: 1.25 },
    distrito_financiero: { purple_drank: 0.7, extasis: 0.9, mdma: 1.1, cristal: 0.6, cocaina: 1.3, sinteticos: 1.1 },
  };

  // n: cantidad; t: tiempo; box: material; q: calidad; risk: accidentes y olor
  const SIZES = {
    small: { label: 'Pequeño', n: 0.5, t: 0.6, box: 0.5, q: 5, risk: 0.7 },
    normal: { label: 'Normal', n: 1, t: 1, box: 1, q: 0, risk: 1 },
    big: { label: 'Grande', n: 2, t: 1.7, box: 1.9, q: -7, risk: 1.6 },
  };

  // El material lo trae Droguería Paqui en su furgoneta
  const SHOP = 'Droguería Paqui';
  const BOXES = {
    base: { label: 'Normal', price: 55, q: 0 },
    fine: { label: 'Del bueno', price: 95, q: 10 },
  };

  // Lo que se le compra a cada mesa y al laboratorio entero
  const GEAR = [
    { name: 'Lo justo para empezar', cost: 0 },
    { name: 'Mesa bien montada', cost: 260 },
    { name: 'Equipo de segunda mano', cost: 780 },
    { name: 'Equipo de hospital', cost: 1900 },
  ];
  const HOOD = [
    { name: 'Una ventana', cost: 0 },
    { name: 'Ventilador de pared', cost: 220 },
    { name: 'Extractor de cocina', cost: 650 },
    { name: 'Extractor con filtros', cost: 1600 },
  ];

  // Lo que mejor se le da a cada uno y lo que puede aprender con los días: [especialidad, la segunda]
  const SPECS = {
    crew_probeta: ['purple_drank', 'cocaina'],
    crew_farmacia: ['purple_drank', 'mdma'],
    crew_neon: ['extasis', 'sinteticos'],
    crew_pipeta: ['extasis', 'purple_drank'],
    crew_matraz: ['mdma', 'extasis'],
    crew_gotero: ['mdma', 'sinteticos'],
    crew_cristal: ['cristal', 'cocaina'],
    crew_bata: ['cristal', 'mdma'],
    crew_nieve: ['cocaina', 'purple_drank'],
    crew_prisma: ['sinteticos', 'extasis'],
  };

  // --- EL SELLO DE LAS PASTILLAS ---
  const SHAPES = { corona: 'Corona', rayo: 'Rayo', corazon: 'Corazón', estrella: 'Estrella', gato: 'Gato', luna: 'Luna', trebol: 'Trébol', ancla: 'Ancla' };
  const COLORS = { rosa: ['Rosa', '#EC6FA8'], azul: ['Azul', '#5AA9E6'], verde: ['Verde', '#6CC27A'], amarillo: ['Amarillo', '#F2C84B'], naranja: ['Naranja', '#F08A4B'], lila: ['Lila', '#A78BDA'] };
  // Lo que se dice de tu sello, según lo que hayas vendido con él
  const FAME = [[80, 'La gente pide tu sello por su nombre'], [58, 'Tu sello tiene buena fama'], [34, 'Tu sello empieza a sonar'], [15, 'Nadie conoce tu sello'], [0, 'Tu sello da mala espina']];

  const WEEK = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
  const PARTY = [4, 5]; // Viernes y sábado

  // =========================================================================
  // LO QUE TE PREGUNTAN A MEDIO LOTE
  // Van con los demás asuntos de tu gente (data/crew.js, ASKS): llegan al móvil, a su ficha y a su mesa.
  // fx: q calidad, t tiempo, n cantidad, press y firm de quien pregunta, heat, moral, other: trato con la otra persona,
  // buzz: ventas de esta noche, learn: cuánto aprende de su segunda especialidad, xp: oficio, cash: dinero, cat: el gato.
  // luck: probabilidad que depende de su oficio, no de tus habilidades. fxLose: lo que pasa si sale mal.
  // =========================================================================
  const ASKS = {
    lab_color: {
      mins: 300,
      text: {
        miedo: ['No te enfades. El color no es el que tendría que ser.'],
        any: ['El lote ha salido de otro color. Está bien, pero no es el de siempre.', 'Esto se ha puesto verdoso. Por lo demás, perfecto. Creo.'],
      },
      opts: [
        { id: 'repetir', label: 'Que lo repita', hint: 'Tarda más y sale mejor', say: 'Repítelo. No quiero líos.', win: ['Otra vez desde el principio. Vale.', 'Empiezo de cero. Hoy ceno tarde.'], loy: 0, fx: { q: 7, t: 0.25, press: 4 } },
        { id: 'igual', label: 'Se queda así', hint: 'Baja la calidad', say: 'Déjalo así. Con la luz apagada nadie mira el color.', win: ['Edición limitada, entonces.', 'Le ponemos un nombre con gancho y listo.'], loy: 0, fx: { q: -7 } },
        { id: 'mirar', label: 'Buscar qué ha pasado', hint: 'Si lo encuentras, se arregla', stat: 'astucia', base: 0.5, say: 'Vamos a mirarlo entre los dos. ¿Qué ha cambiado?', win: ['Era un bote mal cerrado. Arreglado.'], lose: ['Dos horas mirando y sigue igual de verde.'], loy: 4, loyLose: 0, fx: { q: 4 }, fxLose: { q: -5, t: 0.12 } },
      ],
      late: { text: ['He seguido adelante. Del color, mejor no hablamos.'], loy: -1, as: 'igual' },
    },
    lab_atajo: {
      mins: 240,
      text: { any: ['Si me salto un paso, acabo bastante antes. Tú dirás.', 'Puedo tenerlo antes, pero no me voy a sentir orgullos{o}.'] },
      opts: [
        { id: 'saltar', label: 'Sáltatelo', hint: 'Acaba antes y sale peor', say: 'Sáltatelo. Lo necesito ya.', win: ['Hecho. No preguntes por el acabado.', 'Va. Que conste que te he avisado.'], loy: -1, fx: { t: -0.25, q: -10 } },
        { id: 'medio', label: 'Recórtalo un poco', hint: 'Algo antes y algo peor', say: 'Recorta, pero sin pasarte.', win: ['Ni para ti ni para mí. Vale.'], loy: 0, fx: { t: -0.12, q: -4 } },
        { id: 'esperar', label: 'Con su tiempo', hint: 'Sale mejor', say: 'No. Que tarde lo que tenga que tardar.', win: ['Así da gusto.', 'Bien. Con prisas no sale ni un huevo frito.'], loy: 3, fx: { q: 3 } },
      ],
      late: { text: ['Como no decías nada, lo he hecho con calma.'], loy: 0, as: 'esperar' },
    },
    lab_idea: {
      mins: 420,
      text: {
        orgulloso: ['Se me ha ocurrido algo que no se le ha ocurrido a nadie. ¿Me dejas probarlo?'],
        any: ['Llevo días pensando en otra forma de hacer esto. ¿Me dejas probarla?', 'Tengo una idea. Puede salir muy bien. O no.'],
      },
      opts: [
        { id: 'todo', label: 'Pruébalo con todo', hint: 'O sale mucho mejor, o pierdes un trozo', luck: 0.38, say: 'Pruébalo. Con todo.', win: ['Funciona. Y mejor que lo de antes. Que alguien lo apunte.'], lose: ['No ha funcionado. Queda la mitad, y la otra mitad está en el techo.'], loy: 6, loyLose: 2, fx: { q: 13, xp: 30 }, fxLose: { n: -0.3, q: -4, xp: 14 } },
        { id: 'poco', label: 'Con un trozo pequeño', hint: 'Tarda algo más y mejora un poco', say: 'Con un poco. A ver qué sale.', win: ['Con poco también se aprende.'], loy: 3, fx: { q: 4, t: 0.08, xp: 12 } },
        { id: 'no', label: 'Lo de siempre', hint: 'No le va a gustar', say: 'Aquí se hace como siempre.', win: ['Vale. Lo de siempre.', 'Pues nada. A fichar.'], loy: -5, fx: {} },
      ],
      late: { text: ['Olvídalo. Lo he hecho como siempre.'], loy: -3, as: 'no' },
    },
    lab_estirar: {
      mins: 300,
      text: {
        codicioso: ['Con lo que hay aquí saco bastante más. Nadie se va a enterar. Bueno, alguno sí.'],
        any: ['Puedo hacer que salga más, pero más flojo. ¿Qué prefieres?', '¿Lo estiro? Sale más cantidad, pero se nota.'],
      },
      opts: [
        { id: 'mucho', label: 'Que salga más', hint: 'Mucha más cantidad, bastante peor', say: 'Más. Que no falte.', win: ['Cantidad, entonces. Marchando.'], loy: -2, fx: { n: 0.3, q: -15, moral: -2 } },
        { id: 'poco', label: 'Un poco', hint: 'Algo más de cantidad, algo peor', say: 'Un poco. Que no se note.', win: ['Un poco, dice. Vale.'], loy: 0, fx: { n: 0.12, q: -6 } },
        { id: 'nada', label: 'Ni hablar', hint: 'Lo tuyo es bueno', say: 'Ni hablar. Lo nuestro es bueno o no es.', win: ['Eso quería oír.', 'Me alegro. Lo otro me daba vergüenza.'], loy: 4, fx: { q: 2, moral: 1 } },
      ],
      late: { text: ['Lo he dejado como estaba.'], loy: 0, as: 'nada' },
    },
    lab_olor: {
      mins: 200,
      text: { any: ['Huele hasta en la calle. La vecina del segundo ha bajado a preguntar.', 'Me dicen que huele desde la parada del autobús. ¿Qué hago?'] },
      opts: [
        { id: 'abrir', label: 'Abrir las ventanas', hint: 'Se entera medio barrio', say: 'Abre todo y que corra el aire.', win: ['Abiertas. Ha pasado un perro y ha dado media vuelta.'], loy: 1, fx: { heat: 5 } },
        { id: 'cerrar', label: 'Cerrar y aguantar', hint: 'Se cansa, y el lote lo nota', say: 'Cierra bien y sigue.', win: ['Vale. Si no salgo de aquí, que sepan que fue por el olor.'], loy: -3, fx: { press: 12, q: -3 } },
        { id: 'vecina', label: 'Un detalle con la vecina', hint: 'No habrá olido nada', cost: 'n', say: 'Súbele unos bombones de mi parte.', win: ['Dice que huele a bizcocho. Me ha pedido la receta.'], loy: 2, fx: { heat: -2 } },
      ],
      late: { text: ['He abierto las ventanas. Ahora sí que huele en la calle.'], loy: -1, as: 'abrir' },
    },
    lab_bote: {
      mins: 420,
      text: { any: ['{otro} me ha cogido el bote bueno otra vez. O pones orden o lo pongo yo.', 'Dile a {otro} que mis cosas no se tocan. Ya se lo he dicho yo tres veces.'] },
      opts: [
        { id: 'razon', label: 'Darle la razón', hint: 'A {otro} no le va a gustar', say: 'Ahora hablo con {otro}.', win: ['Gracias. Ya era hora.'], loy: 6, fx: { other: -6 } },
        { id: 'solos', label: 'Que se apañen', hint: 'Trabajan peor los dos', say: 'Arregladlo entre vosotros.', win: ['Muy bien. Esta noche le escondo las cucharas.'], loy: -3, fx: { other: -3, q: -5 } },
        { id: 'otro', label: 'Comprar otro', hint: 'Contentos los dos', cost: 'n', say: 'Compro otro y se acabó.', win: ['Dos botes. El mío lleva mi nombre.'], loy: 4, fx: { other: 4 } },
      ],
      late: { text: ['Ya lo he arreglado. A gritos, pero arreglado.'], loy: -3, as: 'solos' },
    },
    lab_noche: {
      mins: 180,
      text: { any: ['Si me quedo esta noche, mañana está hecho.', 'Puedo seguir hasta tarde. O puedo irme a casa, que tengo una.'] },
      opts: [
        { id: 'queda', label: 'Que se quede', hint: 'Acaba antes y agotad{o}', say: 'Quédate. Te lo recordaré en Navidad.', win: ['Pues café. Mucho café.'], loy: -3, fx: { t: -0.22, press: 16, q: -4 } },
        { id: 'pagar', label: 'Pagarle la noche', hint: 'Acaba antes y sin malas caras', cost: 'n', say: 'Quédate y te la pago aparte.', win: ['Así sí. Que traigan pizza.'], loy: 3, fx: { t: -0.22, press: 9 } },
        { id: 'casa', label: 'A casa', hint: 'Mañana viene como una rosa', say: 'Vete a casa. Mañana más.', win: ['Te tomo la palabra. Hasta mañana.'], loy: 5, fx: { press: -14 } },
      ],
      late: { text: ['Me he ido a casa. Ya era de noche.'], loy: 0, as: 'casa' },
    },
    lab_muestra: {
      mins: 300,
      text: { any: ['El del after quiere una muestra antes de comprar. ¿Se la doy?', 'Hay un DJ que pregunta por lo nuestro. Quiere ver una muestra.'] },
      opts: [
        { id: 'dar', label: 'Dársela', hint: 'Esta noche se vende más', say: 'Que la vea. Y que lo cuente.', win: ['Se la ha llevado en el calcetín. Muy profesional.'], loy: 1, fx: { n: -0.06, buzz: 0.35 } },
        { id: 'cobrar', label: 'Que la pague', hint: 'Ganas {k} €', say: 'Aquí no se regala nada.', win: ['Ha pagado. De mala gana, pero ha pagado.'], loy: 0, fx: { n: -0.04, cash: 'k' } },
        { id: 'no', label: 'Nada de muestras', hint: 'Más disciplina', say: 'De ahí no sale nada hasta que esté todo.', win: ['Se lo digo. Con buenas palabras.'], loy: 0, fx: { firm: 4 } },
      ],
      late: { text: ['Se ha cansado de esperar y se ha ido.'], loy: 0, as: 'no' },
    },
    lab_aprender: {
      mins: 600,
      text: { any: ['Quiero aprender a hacer {cosa}. Me hace falta una tarde y estropear un poco de material.', '¿Me dejas practicar con {cosa}? Creo que se me puede dar bien.'] },
      opts: [
        { id: 'si', label: 'Adelante', hint: 'Este lote tarda más, y aprende', say: 'Aprende. Nos viene bien a todos.', win: ['Gracias. Ya verás qué bien me queda.'], loy: 7, fx: { t: 0.18, learn: 0.5 } },
        { id: 'casa', label: 'En su tiempo libre', hint: 'Aprende menos', say: 'Cuando acabes, lo que quieras.', win: ['En mi tiempo libre duermo. Pero lo intentaré.'], loy: -2, fx: { press: 6, learn: 0.25 } },
        { id: 'no', label: 'Que siga con lo suyo', hint: 'No le va a gustar', say: 'Tú, a lo tuyo.', win: ['Vale. A lo mío.'], loy: -6, fx: { firm: 3 } },
      ],
      late: { text: ['Da igual. Ya no tengo ganas.'], loy: -4, as: 'no' },
    },
    lab_llave: {
      mins: 480,
      text: {
        orgulloso: ['Alguien ha tocado mi mesa. Mi mesa. Quiero una cerradura.'],
        any: ['Alguien ha tocado mis cosas. Quiero una cerradura.', 'Esta mañana los botes estaban en otro orden. Necesito una llave.'],
      },
      opts: [
        { id: 'llave', label: 'Ponerle cerradura', hint: 'Se queda más tranquil{o}', cost: 'n', say: 'Mañana tienes tu cerradura.', win: ['Por fin alguien que respeta el trabajo ajeno.'], loy: 8, fx: {} },
        { id: 'no', label: 'Aquí no hay llaves', hint: 'Más disciplina, peor trato', say: 'Aquí todo es de todos.', win: ['Pues que todos limpien.'], loy: -6, fx: { firm: 5 } },
        { id: 'quien', label: 'Averiguar quién ha sido', hint: 'Si aciertas, te lo agradece', stat: 'labia', base: 0.5, say: 'Déjame que pregunte por ahí.', win: ['Era un gato. ¿Tenemos un gato?'], lose: ['Ahora me miran todos mal a mí. Gracias.'], loy: 5, loyLose: -3, fx: {}, fxLose: {} },
      ],
      late: { text: ['He puesto yo un candado. No pierdas el tiempo buscando la llave.'], loy: -4, as: 'no' },
    },
    lab_musica: {
      mins: 480,
      text: { any: ['¿Puedo poner música? Con tanto silencio oigo la nevera.', '¿Te importa si pongo la radio? Aquí abajo se vuelve uno raro.'] },
      opts: [
        { id: 'pon', label: 'Lo que quiera', hint: 'Está más a gusto, y más distraíd{o}', say: 'Pon lo que quieras.', win: ['Te aviso: son tres horas de boleros.', 'Gracias. Empiezo suave.'], loy: 6, fx: { firm: -5, press: -4 } },
        { id: 'baja', label: 'Bajita', say: 'Bajita, que hay vecinos.', win: ['Bajita. Casi ni la oigo yo.'], loy: 2, fx: {} },
        { id: 'no', label: 'Aquí se trabaja', hint: 'Más disciplina, peor trato', say: 'Aquí se viene a trabajar.', win: ['La nevera y yo, entonces.'], loy: -5, fx: { firm: 6, press: 4 } },
      ],
      late: { text: ['La he puesto. Si molesta, me lo dices.'], loy: 0, as: 'baja' },
    },
    lab_duda: {
      mins: 240,
      text: {
        nervioso: ['Creo que he echado una cosa dos veces. O ninguna. No me acuerdo. Perdón.'],
        miedo: ['No me grites. Puede que haya echado una cosa dos veces.'],
        any: ['No me acuerdo de si he echado una cosa dos veces.', 'Me han llamado al móvil a mitad y he perdido la cuenta.'],
      },
      opts: [
        { id: 'quitar', label: 'Apartar esa parte', hint: 'Pierdes un trozo, lo demás sale bien', say: 'Aparta lo que no tengas claro.', win: ['Apartado. Me duele más a mí.'], loy: 1, fx: { n: -0.22, q: 3 } },
        { id: 'seguir', label: 'Que siga', hint: 'Igual no ha pasado nada', luck: 0.4, say: 'Sigue. Seguro que fue solo una.', win: ['Era una. Menos mal.'], lose: ['Eran dos. Se nota.'], loy: 1, loyLose: 0, fx: {}, fxLose: { q: -16 } },
        { id: 'notas', label: 'Que lo apunte todo', hint: 'Tarda más y se vuelve más disciplinad{o}', say: 'Desde hoy lo apuntas todo.', win: ['Ya tengo libreta. Con dibujos.'], loy: -2, fx: { firm: 8, t: 0.1 } },
      ],
      late: { text: ['He seguido. Ya veremos.'], loy: 0, as: 'seguir' },
    },
    lab_visita: {
      mins: 150,
      text: { any: ['Ha venido uno con carpeta. Dice que es de Sanidad y que quiere ver la clínica.', 'Hay un inspector en la puerta. De los que miden cosas. ¿Qué le digo?'] },
      opts: [
        { id: 'pasar', label: 'Enseñarle la clínica', hint: 'Que no pase del pasillo', stat: 'labia', base: 0.5, say: 'Que pase y que vea lo limpio que está todo.', win: ['Se ha ido encantado. Le he tomado la tensión.'], lose: ['Ha hecho fotos. Muchas fotos.'], loy: 1, loyLose: 0, fx: { heat: -3 }, fxLose: { heat: 8 } },
        { id: 'sobre', label: 'Dejarle un sobre', hint: 'Le encantará el barrio', cost: 'n', say: 'En el cajón hay un sobre. Dáselo con los papeles.', win: ['Dice que todo está en orden y que da gusto venir.'], loy: 1, fx: { heat: -2 } },
        { id: 'nadie', label: 'No abrir', hint: 'Volverá con más ganas', say: 'No hay nadie. Ni respires.', win: ['Se ha ido. Ha dejado una nota.'], loy: 0, fx: { heat: 4 } },
      ],
      late: { text: ['No he abierto. Ha estado media hora llamando.'], loy: -1, as: 'nadie' },
    },
    lab_gato: {
      mins: 480,
      text: { any: ['Ha entrado un gato y se ha sentado en la báscula. Pesa cuatro kilos doscientos.'] },
      opts: [
        { id: 'queda', label: 'Que se quede', hint: 'Se queda a vivir', say: 'Que se quede. Pero fuera de la báscula.', win: ['Ya tiene caja. Y nombre: Gramo.'], loy: 8, fx: { cat: 1 } },
        { id: 'fuera', label: 'Fuera', hint: 'No le va a gustar a nadie', say: 'Fuera el gato.', win: ['Fuera. Me ha mirado con desprecio.'], loy: -4, fx: {} },
      ],
      late: { text: ['Se ha quedado dormido en una caja. Yo no lo pienso mover.'], loy: 3, as: 'queda' },
    },
    lab_frutero: {
      mins: 480,
      text: { any: ['Anoche vi al frutero en la cola del after. Al frutero. ¿No te da que pensar?'] },
      opts: [
        { id: 'mayor', label: 'Es mayorcito', say: 'Es mayorcito.', win: ['Ya. Pero mañana le compro yo las manzanas.'], loy: 0, fx: {} },
        { id: 'bien', label: 'Que esté bien hecho', hint: 'Se esmera más', say: 'Entonces que esté bien hecho.', win: ['Eso sí. Por las manzanas.'], loy: 3, fx: { q: 4 } },
        { id: 'aviso', label: 'Que a él no le vendan', hint: 'Esta noche se vende menos', say: 'Diles a los chavales que a él, nada.', win: ['Gracias. Duermo mejor.'], loy: 5, fx: { buzz: -0.15, moral: 3 } },
      ],
      late: { text: ['Nada. Cosas mías.'], loy: -1, as: 'mayor' },
    },
    lab_clinica: {
      mins: 200,
      text: { any: ['Ha entrado una señora con tos. Se ha creído lo de la clínica.', 'Hay tres personas en la sala de espera. Tenemos sala de espera, por lo visto.'] },
      opts: [
        { id: 'atender', label: 'Atender', hint: 'Se pierde un rato, y el barrio lo agradece', say: 'Dales unos caramelos y acompáñalos a la puerta.', win: ['Dicen que nunca los habían atendido tan rápido.'], loy: 3, fx: { t: 0.06, heat: -3, moral: 2 } },
        { id: 'cerrado', label: 'Decir que está cerrado', hint: 'Lo irán contando por ahí', say: 'Diles que hoy no hay médico.', win: ['Se han ido hablando de poner una reclamación.'], loy: 0, fx: { heat: 2 } },
      ],
      late: { text: ['Les he dado cita para dentro de seis meses. Les ha parecido normal.'], loy: 1, as: 'cerrado' },
    },
    lab_rival: {
      mins: 480,
      text: { any: ['Los de {zona} venden lo mismo a mitad de precio. Y es malísimo.', 'He visto lo que venden los otros. Da pena. Pero es barato.'] },
      opts: [
        { id: 'mejor', label: 'Que lo nuestro sea mejor', hint: 'Tarda algo más y sale mejor', say: 'Pues que se note la diferencia.', win: ['Se va a notar.'], loy: 3, fx: { q: 6, t: 0.1 } },
        { id: 'bajar', label: 'Más cantidad y listo', hint: 'Sale más y sale peor', say: 'Entonces saca más cantidad.', win: ['Como quieras. A mí me duele un poco.'], loy: -3, fx: { n: 0.15, q: -8 } },
        { id: 'voz', label: 'Que corra la voz', hint: 'Si sale bien, esta noche se vende más', stat: 'labia', base: 0.52, say: 'Que los chavales cuenten lo que venden esos.', win: ['Ya nadie se acerca por allí.'], lose: ['Ahora los otros cuentan cosas de nosotros.'], loy: 1, loyLose: 0, fx: { buzz: 0.3 }, fxLose: { buzz: -0.15, heat: 2 } },
      ],
      late: { text: ['He seguido como siempre.'], loy: 0, as: '' },
    },
    lab_bata: {
      mins: 600,
      text: { any: ['Necesito una bata nueva. La que tengo se queda de pie sola.', 'He lavado los guantes y han salido corriendo. ¿Hay presupuesto para otros?'] },
      opts: [
        { id: 'nueva', label: 'Comprársela', hint: 'Un detalle', cost: 'n', say: 'Compra una buena. Invita la casa.', win: ['Blanca, planchada y con mi nombre. Casi parezco de verdad.'], loy: 6, fx: {} },
        { id: 'lavar', label: 'Que la lave', say: 'Hay agua y hay jabón.', win: ['Había jabón. Ya no.'], loy: -2, fx: { firm: 3 } },
      ],
      late: { text: ['Me he hecho una con una sábana.'], loy: -1, as: '' },
    },
    // Lo cuenta quien lo vendió, no quien lo hizo
    lab_susto: {
      mins: 420,
      text: { any: ['Anoche acabaron dos en urgencias. Dicen que era cosa nuestra.', 'Un chico se puso malo con lo que le vendí. Está bien, pero la gente habla.'] },
      opts: [
        { id: 'pagar', label: 'Pagar el hospital', hint: 'Y sin nombres', cost: 'n', say: 'Paga lo que haga falta. Y sin nombres.', win: ['Pagado. Están bien. Uno ha mandado flores.'], loy: 5, fx: { moral: 4 } },
        { id: 'retirar', label: 'Retirar lo que queda', hint: 'Pierdes {g} de {cosa}', say: 'Retira lo que quede de ese lote. Todo.', win: ['Fuera. Más vale perder esto que perder el barrio.'], loy: 4, fx: { drop: 1, moral: 3, heat: -1 } },
        { id: 'callar', label: 'Que nadie hable', hint: 'La policía va a preguntar', say: 'Nosotros no sabemos nada.', win: ['Vale. No sabemos nada. Pero la gente sí.'], loy: -3, fx: { heat: 9, moral: -5, buzz: -0.35 } },
      ],
      late: { text: ['Ha venido la policía a preguntar. Yo no sabía qué decir.'], loy: -5, as: 'callar' },
    },
  };
  Object.values(ASKS).forEach((a) => (a.lab = true));
  Object.assign(IC.CrewData.ASKS, ASKS);

  // Lo que hace en un lote cómo os lleváis (los nombres están en data/staff.js, BONDS)
  const BONDS = {
    equipo: 'Sus lotes salen mejor y algo antes.',
    amigos: 'Sus lotes salen bastante mejor.',
    trabajo: 'Cumple y se va. Si os lleváis mejor, sus lotes mejorarán.',
    nuevo: 'De momento cumple. Si os lleváis bien, sus lotes mejorarán.',
    distancia: 'Tarda más y sale peor.',
    miedo: 'Va deprisa, pero sale bastante peor y no te cuenta los fallos.',
  };

  // Lo que dice quien ha hecho el lote cuando lo repasáis juntos
  const CHECKED = {
    clean: ['Ni una se te ha escapado. ¿Buscas trabajo?', 'Así da gusto. El próximo lo repasas tú.', 'Tienes ojo. Yo a tu edad veía igual.'],
    fine: ['Bien. Lo que se te ha escapado lo quito yo.', 'Se ha colado alguna, pero pasa por buena.'],
    poor: ['Casi mejor que lo mire yo.', 'Has mirado la cinta. Eso es verdad.', 'La intención era buena.'],
    waste: ['Esas que has tirado estaban bien. Estaban.', 'Más despacio, que las buenas también cuestan.'],
    miedo: ['Perfecto. Lo has hecho perfecto.', 'Muy bien visto. Todo. Siempre.'],
  };

  // --- LO QUE PUEDE SALIR MAL --- lo que se ve en la mesa y lo que se le puede echar en cara
  const SLIPS = {
    derrame: { text: ['Se ha volcado una bandeja', 'Se ha caído un bote entero'], que: 'lo de la bandeja volcada' },
    tiempo: { text: ['Se le ha pasado la hora', 'Lo ha dejado más tiempo de la cuenta'], que: 'lo de dejar pasar la hora' },
    humo: { text: ['Ha salido humo por la ventana', 'Ha saltado la alarma de incendios'], que: 'lo del humo' },
    quemadura: { text: ['Se ha quemado una mano'], que: 'lo de la quemadura' },
  };

  IC.LabData = { GOODS, WORTH, TASTE, SIZES, SHOP, BOXES, GEAR, HOOD, SPECS, SHAPES, COLORS, FAME, WEEK, PARTY, ASKS, SLIPS, BONDS, CHECKED };
})(window);
