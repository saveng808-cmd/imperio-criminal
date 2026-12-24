// Imperio Criminal — data/crew.js
// Tu gente: quiénes pueden trabajar para ti, qué vida llevan y qué te escriben al móvil. Las reglas están en
// core/crew.js. Para añadir un asunto: su texto y sus respuestas en ASKS y, si hace algo más que mover dinero
// y lealtad, su función en core/crew.js.
//
// En los textos: {o} se vuelve "o" o "a" según el dueño del asunto y {O} según la otra persona; {nombre} y {otro} son
// sus nombres; {n}, {m} y {k} son cantidades; {dia}, {banda}, {zona}, {g} y {cepa} salen de cada caso.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  // Sus caras están en data/faces.js con este mismo id
  const PEOPLE = [
    { id: 'crew_buitre', name: 'Mateo "El Buitre"' },
    { id: 'crew_sombra', name: 'Valeria "Sombra"', female: true },
    { id: 'crew_tuercas', name: 'Héctor "Tuercas"' },
    { id: 'crew_cifra', name: 'Nadia "Cifra"', female: true },
    { id: 'crew_maza', name: 'Bruno "Maza"' },
    { id: 'crew_faro', name: 'Greta "Faro"', female: true },
    { id: 'crew_navaja', name: 'Cosme "Navaja"' },
    { id: 'crew_pluma', name: 'Elena "Pluma"', female: true },
    { id: 'crew_valvula', name: 'Dante "Válvula"' },
    { id: 'crew_sargento', name: 'Ramiro "Sargento"' },
    { id: 'crew_codigo', name: 'Irina "Código"', female: true },
    { id: 'crew_asfalto', name: 'Rocco "Asfalto"' },
    { id: 'crew_medianoche', name: 'Samir "Medianoche"' },
    { id: 'crew_grua', name: 'Julen "Grúa"' },
    { id: 'crew_dedos', name: 'Wilson "Tres Dedos"' },
    { id: 'crew_candado', name: 'Aitor "Candado"' },
    { id: 'crew_balanza', name: 'Omar "Balanza"' },
    { id: 'crew_cuervo', name: 'Leandro "Cuervo"' },
    { id: 'crew_relampago', name: 'Yara "Relámpago"', female: true },
    { id: 'crew_nudillos', name: 'Brenda "Nudillos"', female: true },
    { id: 'crew_llaves', name: 'Triana "Llaves"', female: true },
    { id: 'crew_cerilla', name: 'Alma "Cerilla"', female: true },
  ];

  const LAWYER = { id: 'abogado_quiroga', name: 'Quiroga', role: 'Tu abogado' };

  // Lo que tiene cada uno fuera del trabajo. rest: dónde está cuando no le has dado nada que hacer.
  // tell: cómo te lo cuenta. why: lo que había detrás cuando lo notabas raro y no era nada
  const STORIES = {
    hija: {
      fact: 'Tiene una hija de seis años',
      rest: { manana: 'Llevando a su hija al cole', tarde: 'En el parque con su hija', noche: 'En casa, acostando a la niña' },
      tell: 'La niña me ha preguntado en qué trabajo. Le he dicho que reparto paquetes, que tampoco es mentira.',
      why: 'Es la niña, que lleva toda la semana mala y no duermo.',
    },
    madre: {
      fact: 'Cuida de su madre, que vive sola',
      rest: { manana: 'En el médico con su madre', tarde: 'En casa de su madre', noche: 'En casa' },
      tell: 'Mi madre pregunta siempre por ti. Se cree que mandas en un almacén.',
      why: 'Mi madre se cayó el otro día. No quería venirte con penas.',
    },
    juego: {
      fact: 'Le pierde el juego',
      rest: { manana: 'Durmiendo la mala noche', tarde: 'En la casa de apuestas', noche: 'En una timba' },
      tell: 'Ayer gané ochenta euros a la ruleta. No me preguntes por anteayer.',
      why: 'Debo dinero por ahí y me daba vergüenza que te enteraras.',
    },
    boxeo: {
      fact: 'Boxea tres días por semana',
      rest: { manana: 'Corriendo por el río', tarde: 'En el gimnasio', noche: 'En casa, con hielo en la mano' },
      tell: 'Peleo dentro de un mes. Si gano, la primera ronda la pagas tú.',
      why: 'Me dieron fuerte entrenando y llevo días con dolor de cabeza. Nada más.',
    },
    coche: {
      fact: 'Vive para su coche',
      rest: { manana: 'En el taller', tarde: 'Lavando el coche', noche: 'Dando vueltas con el coche' },
      tell: 'Le he puesto llantas nuevas al coche. No me riñas, son usadas.',
      why: 'He estado mirando una pieza para el coche y me llamaban a cada rato. Era eso.',
    },
    estudia: {
      fact: 'Estudia por las noches',
      rest: { manana: 'Durmiendo hasta tarde', tarde: 'En la biblioteca', noche: 'Estudiando' },
      tell: 'Me quedan dos asignaturas para el título. No se lo cuentes a nadie, que tengo una reputación.',
      why: 'Tengo exámenes, jefe. Por eso contesto tarde. No quería que os rierais.',
    },
    pareja: {
      fact: 'Su pareja no sabe a qué se dedica',
      rest: { manana: 'Desayunando con su pareja', tarde: 'De compras con su pareja', noche: 'Cenando con su pareja' },
      tell: 'En casa creen que soy comercial. El día que me pidan una nómina me da algo.',
      why: 'En casa sospechan y me miran el móvil. Por eso borro los mensajes.',
    },
    fiesta: {
      fact: 'No perdona un fin de semana',
      rest: { manana: 'Durmiendo la resaca', tarde: 'En una terraza', noche: 'De copas' },
      tell: 'El sábado cerré tres bares. En el cuarto ya no me dejaron entrar.',
      why: 'Me pasé el fin de semana sin dormir y no soy persona. Se me pasa.',
    },
    perros: {
      fact: 'Tiene dos perros y habla más con ellos que con la gente',
      rest: { manana: 'Paseando a los perros', tarde: 'En el descampado con los perros', noche: 'En casa con los perros' },
      tell: 'Los perros ya saben cuándo viene la policía. Ladran distinto, te lo juro.',
      why: 'Uno de los perros está malo y no tengo la cabeza en su sitio.',
    },
    bar: {
      fact: 'Ahorra para abrir un bar',
      rest: { manana: 'Mirando locales', tarde: 'En la barra de un amigo', noche: 'Echando una mano en un bar' },
      tell: 'He visto un local con terraza. Cuando lo abra, tú no pagas ni una caña.',
      why: 'Estoy mirando un local para el bar. No te lo dije por si pensabas que me iba.',
    },
  };

  // Cómo está contigo, de mejor a peor. min: lealtad desde la que vale
  const MOODS = [
    { min: 80, id: 'top', label: 'Contigo a muerte', tone: 'good', talk: ['De lujo. Contigo voy hasta donde haga falta.', 'Mejor que nunca, jefe. Así da gusto.'] },
    { min: 60, id: 'bien', label: 'A gusto', tone: 'good', talk: ['Bien. Se vende, se cobra y nadie hace preguntas.', 'Todo en orden. Si pasa algo te enteras por mí.'] },
    { min: 42, id: 'normal', label: 'Cumple y ya está', tone: 'mid', talk: ['Tirando. Ya sabes cómo está la calle.', 'Ni bien ni mal. Hago lo mío.'] },
    { min: 25, id: 'mal', label: 'Está quemad{o}', tone: 'low', talk: ['Cansad{o}. Muevo mucho y veo poco.', 'Pues mira, ya que preguntas: así así.'] },
    { min: 0, id: 'fatal', label: 'Ya no te mira a la cara', tone: 'bad', talk: ['Bien. ¿Por?', 'Todo bien. Tengo lío, luego hablamos.'] },
  ];

  // --- LO QUE TE ESCRIBEN ---
  // text: frases por historia, por carácter o para cualquiera (any). mins: cuánto espera tu respuesta
  // opts: cost = cantidad que pagas; stat y base = tirada; loy y loyLose = lealtad si sale bien o mal
  const ASKS = {
    adelanto: {
      mins: 660,
      text: {
        hija: ['Jefe, ¿me adelantas {n} €? La niña se va de excursión con el cole y voy pelad{o}.', 'El dentista de la niña son {n} € y no llego. ¿Me los adelantas?'],
        madre: ['A mi madre le han cambiado las pastillas y no las cubre el seguro. ¿Me adelantas {n} €?'],
        juego: ['¿Me dejas {n} €? Es un tema mío. El {dia} los tienes, palabra.', 'Necesito {n} € para hoy. No preguntes mucho.'],
        coche: ['Se me ha ido el embrague. Son {n} € y sin coche no te muevo nada.'],
        pareja: ['Es mi aniversario y no tengo ni para la cena. ¿Me adelantas {n} €?'],
        estudia: ['Tengo que pagar la matrícula antes del viernes. ¿Me adelantas {n} €?'],
        perros: ['El veterinario me pide {n} € por operar al perro. ¿Me los adelantas?'],
        bar: ['El dueño del local me pide {n} € de señal. ¿Me los adelantas y te los devuelvo?'],
        any: ['Jefe, este mes voy fatal. ¿Me adelantas {n} €?', 'Me han subido el alquiler y no me salen las cuentas. ¿Me adelantas {n} €?'],
      },
      opts: [
        { id: 'dar', label: 'Dárselos', hint: 'Dice que te los devuelve el {dia}', cost: 'n', say: 'Pásate y te los doy. El {dia} hacemos cuentas.', win: ['Te debo una. Y de las gordas.', 'Gracias, jefe. No se me olvida.'], loy: 12 },
        { id: 'mitad', label: 'Darle la mitad', hint: 'Le ayuda, pero no le soluciona', cost: 'm', say: 'Te puedo dejar {m} €. Con eso te apañas.', win: ['Bueno. Menos es nada.', 'Vale, ya busco yo el resto.'], loy: 4 },
        { id: 'no', label: 'No puede ser', hint: 'Le va a sentar mal', say: 'Ahora no puede ser, {nombre}.', win: ['Ya. Para otras cosas sí hay.', 'Vale. Ya me apaño.'], loy: -9 },
      ],
      late: { text: ['Déjalo, ya me he apañado.'], loy: -7 },
    },
    plazo: {
      mins: 720,
      text: { any: ['Jefe, lo de los {n} €... hoy no llego. ¿Me das un par de días?', 'Hoy tenía que devolverte los {n} € y no los tengo. No te enfades.'] },
      opts: [
        { id: 'perdonar', label: 'Quédatelos', hint: 'Pierdes {n} €, ganas a alguien', say: 'Olvídalo. Quédatelos.', win: ['¿En serio? No sé qué decir. Gracias.'], loy: 15 },
        { id: 'esperar', label: 'Dos días más', hint: 'Puede que tampoco los tenga', say: 'Dos días. Ni uno más.', win: ['Dos días. Prometido.'], loy: 2 },
        { id: 'ahora', label: 'Dame lo que tengas', hint: 'Recuperas {k} €', say: 'Dame lo que lleves encima y estamos en paz.', win: ['Toma. Me dejas sin nada, que lo sepas.'], loy: -9 },
      ],
      late: { text: ['Doy por hecho que me esperas. Gracias.'], loy: 0, as: 'esperar' },
    },
    deuda: {
      mins: 420,
      text: { any: ['La he liado, jefe. Debo {n} € en una timba y me han dado hasta esta noche.', 'Me he metido en un lío con las apuestas. Son {n} €. Si no pago hoy, me parten algo.'] },
      opts: [
        { id: 'pagar', label: 'Pagar su deuda', hint: 'Y que no se repita', cost: 'n', say: 'Lo pago yo. Pero es la última vez.', win: ['La última. Te lo juro por lo que quieras.'], loy: 18 },
        { id: 'hablar', label: 'Hablar con esa gente', hint: 'Si no cuela, le pegan', stat: 'labia', base: 0.5, say: 'Dame el número. Hablo yo con ellos.', win: ['No sé qué les has dicho, pero me han perdonado la mitad y el resto a plazos.'], lose: ['No les ha gustado que llamaras. Estoy en urgencias.'], loy: 14, loyLose: 2 },
        { id: 'nada', label: 'Es cosa tuya', hint: 'Lo más seguro es que le peguen', say: 'Eso lo arreglas tú.', win: ['Ya. Pues nada.'], loy: -12 },
      ],
      late: { text: ['Da igual, ya me han encontrado ellos.'], loy: -14, as: 'nada' },
    },
    pelea: {
      mins: 540,
      text: {
        impulsivo: ['Como no hables tú con {otro}, le parto la cara yo.', 'Te aviso: la próxima vez que {otro} me levante la voz, no respondo.'],
        any: ['Habla con {otro}, jefe. Me ha quitado una esquina que era mía y se ríe.', '{otro} va diciendo que yo me quedo con dinero. O le paras los pies o se los paro yo.', 'Con {otro} no trabajo más. Me ha dejado tirad{o} con la bolsa encima.'],
      },
      // Lo que cuenta la otra parte, en su propio chat
      back: ['Te habrá escrito {nombre}. No te creas ni la mitad.', 'Lo de {nombre} no es como te lo ha contado. Yo solo hacía mi trabajo.', 'Si {nombre} te va llorando, que te cuente también lo que me dijo.'],
      opts: [
        { id: 'uno', label: 'Darle la razón', hint: 'A {otro} no le va a gustar', say: 'Tienes razón. Hablo yo con {otro}.', win: ['Sabía que lo ibas a ver.'], loy: 9 },
        { id: 'otro', label: 'Ponerte de parte de {otro}', hint: 'A {nombre} no le va a gustar', say: 'Me fío de lo que dice {otro}. Déjalo estar.', win: ['Muy bien. Ya sé dónde estoy.'], loy: -13 },
        { id: 'juntos', label: 'Sentarlos a los dos', hint: 'Si sale bien, se acaba el problema', stat: 'labia', base: 0.52, say: 'Os quiero a los dos aquí en una hora.', win: ['Hemos hablado. Está arreglado, jefe.'], lose: ['Peor todavía. Casi llegamos a las manos delante de todos.'], loy: 7, loyLose: -4 },
      ],
      late: { text: ['Ya lo hemos arreglado a nuestra manera.'], loy: -5, as: 'golpes' },
    },
    parte: {
      mins: 900,
      text: {
        codicioso: ['Hagamos cuentas: llevo movidos {g} y me quedo el {p} %. Quiero el {q} %.'],
        any: ['Jefe, llevo movidos {g} y me quedo las migas. ¿Me subes al {q} %?', 'No me gusta pedir, pero he vendido {g} para ti. Creo que me toca un {q} %.'],
      },
      opts: [
        { id: 'subir', label: 'Subirle al {q} %', hint: 'De todo lo que venda desde ahora', say: 'Te lo has ganado. El {q} % es tuyo.', win: ['Así se trata a la gente. Vas a ver qué semana.'], loy: 17 },
        { id: 'extra', label: 'Darle un extra', hint: 'Una vez y se queda como está', cost: 'n', say: 'El porcentaje no lo toco, pero toma {n} €.', win: ['Me vale. Por ahora.'], loy: 7 },
        { id: 'no', label: 'Cobras lo que cobras', hint: 'Se lo va a guardar', say: 'Es lo que hablamos. No hay más.', win: ['Claro. Lo que tú digas.'], loy: -13 },
      ],
      late: { text: ['Vale, ya me has contestado sin contestar.'], loy: -10 },
    },
    libre: {
      mins: 600,
      text: {
        hija: ['Mañana es el cumple de la niña. ¿Me das el día?'],
        madre: ['Mañana operan a mi madre. ¿Puedo faltar?'],
        boxeo: ['Mañana peleo. ¿Me das el día libre?'],
        estudia: ['Mañana tengo examen. ¿Me das el día?'],
        fiesta: ['Se casa un colega y me han liado. ¿Me das el día?'],
        any: ['Se casa mi hermana mañana. ¿Me das el día?', 'Llevo sin parar no sé cuánto. ¿Me das un día?'],
      },
      opts: [
        { id: 'si', label: 'Tómate el día', hint: 'Hoy ya no trabaja. Vuelve mañana por la noche', say: 'Vete tranquil{o}. Ya nos apañamos.', win: ['Eres grande. Mañana por la noche me tienes aquí.'], loy: 11 },
        { id: 'no', label: 'Te necesito aquí', hint: 'Puede que se vaya igual', say: 'Imposible. Te necesito aquí.', win: ['Vale. Lo que tú digas.'], loy: -10 },
      ],
      late: { text: ['Como no has dicho que no, me lo cojo.'], loy: -2, as: 'si' },
    },
    miedo: {
      mins: 540,
      text: { any: ['Llevo dos días viendo el mismo coche aparcado en mi calle. No me gusta.', 'Un tío con gorra ha preguntado por mí en el bar. No lo conozco de nada.', 'Creo que me siguen, jefe. No estoy loc{o}.'] },
      opts: [
        { id: 'casa', label: 'Quédate en casa', hint: 'No trabaja hasta pasado mañana', say: 'Quítate de la calle hasta pasado mañana.', win: ['Hecho. Bajo persianas y a dormir.'], loy: 6 },
        { id: 'mirar', label: 'Averiguar quién es', stat: 'astucia', base: 0.5, say: 'No hagas nada raro. Voy a enterarme de quién es.', win: ['Tenías razón, era un cobrador de morosos. Ya respiro.'], lose: ['Pues sigue ahí. Y ahora encima me ha hecho una foto.'], loy: 7, loyLose: -4 },
        { id: 'sigue', label: 'Tú sigue a lo tuyo', hint: 'Si es verdad, lo van a coger', say: 'No es nadie. Sigue como si nada.', win: ['Si tú lo dices...'], loy: -4 },
      ],
      late: { text: ['Bueno, si me pasa algo ya sabes por qué.'], loy: -6 },
    },
    oferta: {
      mins: 720,
      text: { any: ['Me ha llamado uno de {banda}. Me dan {n} € si me voy con ellos. Prefiero contártelo yo.', 'Te lo digo a la cara: en {banda} me dan {n} € por cambiarme. ¿Tú qué dices?'] },
      opts: [
        { id: 'igualar', label: 'Darle lo mismo', cost: 'n', hint: 'Se queda contento', say: 'Lo mismo te doy yo, y aquí sabes con quién estás.', win: ['Eso quería oír. Que se busquen a otro.'], loy: 16 },
        { id: 'convencer', label: 'Aquí eres de los míos', hint: 'Si no le convence, se lo queda pensando', stat: 'labia', base: 0.55, say: 'Allí vas a ser un número. Aquí eres de los míos.', win: ['Tienes razón. Les he dicho que no.'], lose: ['Muy bonito. Déjame que lo piense.'], loy: 11, loyLose: -10 },
        { id: 'fuera', label: 'Pues vete', hint: 'Deja la banda y te devuelve lo tuyo', say: 'La puerta está abierta.', win: ['Pues ya está. Sin rencores.'], loy: 0 },
      ],
      late: { text: ['Ya he visto que te da igual.'], loy: -12 },
    },
    chivatazo: {
      mins: 480,
      text: { any: ['Un primo mío limpia en comisaría. Esta semana van a por nosotros en {zona}. Por {n} € nos cuenta más.', 'Conozco a uno que conoce a un agente. Dice que nos tienen en una pizarra. Por {n} € nos borra.'] },
      opts: [
        { id: 'pagar', label: 'Pagarle al contacto', hint: 'Baja mucho el Calor', cost: 'n', say: 'Dáselos y que cante.', win: ['Hecho. Nos quitan de la lista y me ha dicho por dónde pasan esta semana.'], loy: 5 },
        { id: 'avisar', label: 'Avisar a la gente y ya', hint: 'Baja un poco el Calor', say: 'Con saberlo me vale. Que todo el mundo vaya con cuidado.', win: ['Corro la voz.'], loy: 2 },
      ],
      late: { text: ['Me he callado, como no decías nada.'], loy: -2 },
    },
    negocio: {
      mins: 360,
      text: { any: ['Uno se quita de en medio y suelta {g} de {cepa} por {n} €. ¿Se lo compro?', 'Tengo a un tío con prisa: {g} de {cepa} por {n} €. Es media vida más barato.'] },
      opts: [
        { id: 'comprar', label: 'Comprarlo', hint: 'Va directo al almacén', cost: 'n', say: 'Píllalo antes de que se arrepienta.', win: ['Ya está en el almacén. Huele que alimenta.'], lose: ['Me la han colado, jefe. Esto es césped.'], loy: 5 },
        { id: 'no', label: 'No me fío', say: 'Demasiado barato. Pasa.', win: ['Tú mandas.'], loy: 0 },
      ],
      late: { text: ['Ya se lo ha llevado otro.'], loy: -1 },
    },
    // Cada oficio trae lo suyo
    moroso: {
      mins: 480,
      text: { any: ['Hay uno que debe {n} € y se pasea por delante del local como si nada. ¿Qué hago?', 'He encontrado al que nos dejó a deber {n} €. Está en un bar, tan tranquilo.'] },
      opts: [
        { id: 'apretar', label: 'Ir los dos y apretarle', hint: 'Si se tuerce, hay ruido y golpes', stat: 'fuerza', base: 0.55, say: 'Espérame en la puerta. Vamos los dos.', win: ['Cómo ha sacado la cartera. Ahí tienes tus {n} €.'], lose: ['Tenía a tres amigos dentro. Me han dejado la cara guapa.'], loy: 5, loyLose: -3 },
        { id: 'hablar', label: 'Que pague a plazos', hint: 'Sacas {k} €', stat: 'labia', base: 0.62, say: 'Dile que con {k} € hoy se queda tranquilo.', win: ['Ha pagado {k} € y casi me da las gracias.'], lose: ['Dice que mañana. Ya sabes lo que quiere decir mañana.'], loy: 2, loyLose: 0 },
        { id: 'dejar', label: 'Déjalo', say: 'Déjalo, no merece la pena.', win: ['Como quieras. Luego no te quejes de que nos torean.'], loy: -3 },
      ],
      late: { text: ['Se ha ido. Otra vez será.'], loy: -2 },
    },
    viaje: {
      mins: 420,
      text: { any: ['Un transportista me da {n} € por llevar una caja a la costa. No he preguntado qué hay dentro. ¿Cojo el coche?', 'Me ofrecen {n} € por una noche de volante. Sin preguntas. ¿Voy?'] },
      opts: [
        { id: 'ir', label: 'Adelante', hint: 'Fuera unas ocho horas. Los {n} € son para la caja', say: 'Ve. Y no corras.', win: ['Salgo ya. Te aviso a la vuelta.'], loy: 4 },
        { id: 'no', label: 'No sin saber qué llevas', say: 'Si no sabes lo que llevas, no lo llevas.', win: ['También es verdad.'], loy: 1 },
      ],
      late: { text: ['Ya han buscado a otro.'], loy: -1 },
    },
    inversion: {
      mins: 600,
      text: { any: ['He mirado las cuentas. Si metes {n} € en una partida de móviles, en un día tienes {k} €.', 'Conozco a uno que liquida una tienda. Pones {n} € y mañana recoges {k} €, limpios.'] },
      opts: [
        { id: 'meter', label: 'Poner el dinero', hint: 'Mañana sabes si ha salido', cost: 'n', say: 'Venga. Que no me arrepienta.', win: ['Hecho. Mañana hacemos números.'], loy: 5 },
        { id: 'no', label: 'Paso', say: 'Ahora no. Prefiero tenerlo a mano.', win: ['Prudente. Lo respeto.'], loy: 0 },
      ],
      late: { text: ['Se ha cerrado sin nosotros.'], loy: -1 },
    },
    lista: {
      mins: 600,
      text: { any: ['Me venden los turnos de la policía de esta semana por {n} €. Son buenos, los he comprobado.', 'He encontrado una puerta en el sistema de comisaría. Con {n} € para el equipo, la abro.'] },
      opts: [
        { id: 'si', label: 'Comprarlo', hint: 'Baja el Calor y apuntas por dónde pasan', cost: 'n', say: 'Hazlo. Y que no quede rastro.', win: ['Dentro. Te he pasado los turnos y he borrado un par de cosas.'], loy: 6 },
        { id: 'no', label: 'Demasiado riesgo', say: 'No juguemos con eso.', win: ['Vale. Me aburriré de otra manera.'], loy: -2 },
      ],
      late: { text: ['Han cambiado las claves. Tarde.'], loy: -2 },
    },
    // Avisos y líos gordos
    aviso: {
      mins: 720,
      text: { any: ['No me gusta ser chivat{o}, pero {otro} anda rar{O}. Cuelga el teléfono cuando llego.', '¿Tú te fías de {otro}? Yo ayer vi algo que no me gustó.', 'Ojo con {otro}. Pregunta demasiado y siempre lo mismo.'] },
      opts: [
        { id: 'vigilar', label: 'Que vigile a {otro}', hint: 'En dos días sabes la verdad', say: 'No digas nada. Pégate y cuéntame lo que veas.', win: ['Ni se va a enterar.'], loy: 4 },
        { id: 'gracias', label: 'Ya me ocupo yo', say: 'Gracias por decírmelo. Ya me ocupo yo.', win: ['Tú verás. Yo ya he avisado.'], loy: 1 },
        { id: 'cuentos', label: 'No me vengas con cuentos', hint: 'La próxima vez no te avisa', say: 'Aquí no quiero cuentos de unos y otros.', win: ['Muy bien. La próxima me callo.'], loy: -9 },
      ],
      late: { text: ['Luego no digas que no te avisé.'], loy: -2 },
    },
    detenido: {
      from: 'lawyer',
      mins: 480,
      text: {
        any: ['Han detenido a {nombre} en {zona} con {g} encima. La fianza son {n} €. Usted dirá.', 'Le llamo por {nombre}. Está en el calabozo, le han cogido {g}. Con {n} € duerme en casa.'],
        nada: ['Han detenido a {nombre} en {zona}. No llevaba nada, pero l{o} tienen fichad{o}. La fianza son {n} €.'],
      },
      opts: [
        { id: 'fianza', label: 'Pagar la fianza', hint: 'Sale en tres horas y no lo olvida', cost: 'n', say: 'Pague y sáquel{o} de ahí.', win: ['Hecho. En un rato l{o} tiene en la calle.'], loy: 19 },
        { id: 'sargento', label: 'Llamar a tu sargento', hint: 'Lo tienes en nómina: sale en una hora', say: 'No haga nada. Hago yo una llamada.', win: ['No sé a quién ha llamado, pero ya le están devolviendo los cordones.'], loy: 15, when: 'sargento' },
        { id: 'oficio', label: 'Abogado de oficio', hint: 'Sale mañana o en tres días, según el juez', cost: 'm', say: 'Póngale a alguien de oficio y ya veremos.', win: ['El juez estaba de buenas. Mañana a las diez, en la calle.'], lose: ['El juez no ha querido escuchar. Tres días dentro.'], loy: 1 },
        { id: 'dentro', label: 'Dejarl{o} dentro', hint: 'Cuatro días. Y puede que hable', say: 'Que se busque la vida.', win: ['Entendido. Espero que sepa estar callad{o}.'], loy: -26 },
      ],
      late: { text: ['Como no me ha dicho nada, se queda dentro.'], loy: -26, as: 'dentro' },
    },
    confiesa: {
      mins: 360,
      text: {
        robo: ['Vale. Sí. Pensaba coger el dinero e irme. No lo he hecho.'],
        chivato: ['Me cogieron hace unos días y me ofrecieron un trato. Todavía no he firmado nada.'],
        rival: ['Me esperan esta semana en {banda}. Iba a irme sin decir nada.'],
      },
      opts: [
        { id: 'perdonar', label: 'Darle otra oportunidad', hint: 'Se queda y te lo va a deber', say: 'Lo olvido. Una vez.', win: ['No te vas a arrepentir. Te lo juro.'], loy: 0 },
        { id: 'escarmiento', label: 'Darle un escarmiento', hint: 'Dos días de baja. Los demás toman nota', say: 'Esto se va a saber. Y se va a recordar.', win: ['...'], loy: 0 },
        { id: 'echar', label: 'Que se vaya', hint: 'Deja la banda y te devuelve lo tuyo', say: 'Recoge tus cosas.', win: ['Entendido.'], loy: 0 },
      ],
      late: { text: ['No me has dicho nada, así que me voy.'], loy: 0, as: 'echar' },
    },
    encontrado: {
      mins: 300,
      text: { any: ['He visto a {otro} en la estación, con una maleta. Lleva tu dinero. ¿Qué hago?', 'Sé dónde duerme {otro}. En una pensión del puerto. Tú dirás.'] },
      opts: [
        { id: 'ir', label: 'Ir a por lo tuyo', hint: 'Recuperas {k} € si sale bien', stat: 'fuerza', base: 0.55, say: 'Que no se mueva. Voy para allá.', win: ['Lloraba y todo. Aquí tienes {k} €.'], lose: ['Se nos ha escapado por la ventana. Y los vecinos han llamado a la policía.'], loy: 4, loyLose: -1 },
        { id: 'dejar', label: 'Déjalo ir', say: 'Déjalo. Que se vaya lejos.', win: ['Tienes más paciencia que yo.'], loy: 0 },
      ],
      late: { text: ['Ya ha cogido un autobús.'], loy: 0 },
    },
  };

  // --- LO QUE SE NOTA ---
  // Las del primer grupo también las da gente que no trama nada: por eso conviene preguntar antes de acusar
  const SIGNS = {
    any: ['Contesta tarde y con una palabra.', 'Se calla cuando entras.', 'Sale a la calle para hablar por teléfono.', 'Ha borrado los mensajes del móvil.', 'Lleva dos días sin mirarte a la cara.', 'Se va antes de tiempo sin avisar.', 'Trae zapatillas nuevas y no dice de dónde han salido.'],
    robo: ['Faltan {n} € en lo que te ha entregado.', 'Le han pillado mirando dónde guardas la caja.'],
    chivato: ['La policía le paró con todo encima y le soltó a los cinco minutos.', 'Pregunta nombres y direcciones que no le hacen falta.'],
    rival: ['Le han visto dos noches en un bar de {banda}.', 'Tiene en el móvil el número de uno de {banda}.'],
  };

  // Mensajes sueltos: vida, sin nada que contestar
  const NOTES = {
    hija: ['La niña ha sacado un nueve en mates. Algo estaré haciendo bien.', 'He ido a la función del cole. Hacía de árbol. El mejor árbol.'],
    madre: ['Mi madre ha hecho croquetas para todos. Están en la nevera del local. Tocáis a tres.'],
    juego: ['Hoy no he apostado nada. Llevo dos días. Lo digo por si alguien pregunta.'],
    boxeo: ['He ganado por puntos. Tengo un ojo cerrado, pero he ganado.'],
    coche: ['Me han rayado el coche. Estoy bien. No, no estoy bien.'],
    estudia: ['Aprobad{o}. Con un cinco, pero aprobad{o}.'],
    pareja: ['Mi suegro me ha preguntado qué vendo exactamente. Le he dicho que soluciones.'],
    fiesta: ['Si alguien pregunta, anoche estuve en casa. Y vosotros también.'],
    perros: ['Los perros se han comido una de las bolsas. Están tumbados mirando al techo. Muy tranquilos.'],
    bar: ['Ya tengo nombre para el bar. "La Coartada". ¿Qué te parece?'],
    any: [
      '¿Quién se ha comido mi bocadillo de la nevera del local? Pregunto sin acritud.',
      'Hay un gato viviendo en el garaje. Ya le he puesto nombre.',
      'Un turista me ha pedido que le haga una foto. Con 40 g en el bolsillo se la he hecho.',
      'En la esquina preguntan por ti. Para bien, de momento.',
      'Hoy ha pasado una patrulla y me han dado los buenos días. Qué educados.',
      'Se ha fundido la luz de la escalera. Casi me mato, pero mola más así.',
    ],
  };

  const SAY = {
    hola: ['Ya tengo tu número, jefe. Cuando quieras empezamos.', 'Aquí {nombre}. Guárdate este número. Lo que haga falta.', 'Soy {nombre}. Gracias por la oportunidad, no te vas a arrepentir.'],
    ask: ['¿Qué tal vas?', '¿Cómo lo llevas?', '¿Todo bien por ahí?'],
    askOff: { jail: 'Aquí no me dejan el móvil más de un minuto. Sácame.', hurt: 'En cama. Me duele hasta escribir.', libre: 'De descanso. Mañana te cuento.', casa: 'Encerrad{o} en casa. Ya he visto la tele entera.', viaje: 'Conduciendo. Luego hablamos.' },
    face: { calma: 'Tú y yo tenemos que hablar. ¿Qué te pasa?', apretar: 'Dime ahora mismo en qué andas metid{o}.', trampa: 'Mañana dejo la caja sola en el local. Solo lo sabes tú.' },
    clean: { apretar: ['¿Me estás llamando traidor{a}? ¿A mí?', 'Después de todo lo que he hecho. Increíble.'], trampa: ['Vale. ¿Quieres que me quede a vigilarla?', '¿Y por qué me lo cuentas a mí? Bueno, me la apunto.'] },
    deny: ['No sé de qué me hablas.', '¿De dónde sacas eso? Estoy perfectamente.', 'Estás viendo cosas raras, jefe.'],
    dayoff: 'Tómate el día. Te lo has ganado.',
    dayoffBack: ['¿En serio? Pues no me lo pienso. Gracias.', 'Me vienes a salvar la vida.'],
    bonus: 'Esto es para ti. Buen trabajo.',
    bonusBack: ['Así da gusto trabajar.', 'Se agradece, jefe. De verdad.', 'No hacía falta. Pero trae.'],
    repaid: ['Te he dejado los {n} € en la caja. Gracias por esperar.', 'Los {n} € que te debía están en el local. En paz.'],
    back: {
      fianza: ['Ya estoy fuera. Esto no se me olvida.'], sargento: ['Me han pedido perdón y todo. ¿A quién has llamado?'], oficio: ['En la calle. Qué mal huele ahí dentro.'],
      dentro: ['Ya he salido. Cuatro días. Gracias por las visitas.'], hurt: ['Ya puedo andar. ¿Qué hay para hoy?', 'De vuelta. Me ha quedado una cicatriz con mucha clase.'],
      quemado: ['Ya estoy mejor. Necesitaba parar un poco.', 'He dormido catorce horas. Vuelvo con ganas.', 'De vuelta. Pero afloja un poco, que no soy una máquina.'],
      libre: ['De vuelta. Me hacía falta.'], casa: ['El coche ya no está. Vuelvo al trabajo.'], escarmiento: ['Ya estoy de pie. He aprendido la lección.'],
    },
    tripOk: ['Caja entregada. {n} € para la caja y ni una pregunta.'],
    investOk: ['Ha salido bien. {k} € en la caja, como te dije.'],
    investKo: ['Malas noticias: el tío ha desaparecido con la partida. Hemos perdido los {n} €.'],
    watchGuilty: { robo: ['L{O} he seguido dos días. {otro} ha comprado un billete de ida y ha preguntado cuánto hay en la caja.'], chivato: ['L{O} he seguido dos días. {otro} se ha visto con un policía de paisano en un aparcamiento.'], rival: ['L{O} he seguido dos días. {otro} ha entrado tres veces en el local de {banda}.'] },
    watchClean: ['Dos días detrás de {otro} y nada. Va de casa al trabajo. Estaba equivocad{o}.'],
    sang: ['{nombre} ha hablado con la policía. No ha dado tu nombre, pero casi. Cuidado estos días.'],
    deed: { robo: ['No me busques.'], rival: ['Me voy con {banda}. Aquí ya no pintaba nada.'], chivato: ['Lo siento. Me ofrecieron salir limpi{o}.'] },
    calm: ['Nada, jefe, una mala racha. Ya está.'],
  };

  const FACTION_SAY = { perros: 'Los Perros', puerto: 'Los del Puerto', firma: 'La Firma', fantasmas: 'Los Fantasmas' };

  IC.CrewData = { PEOPLE, LAWYER, STORIES, MOODS, ASKS, SIGNS, NOTES, SAY, FACTION_SAY };
  IC.Catalog.HENCHMAN_NAMES = PEOPLE.map((p) => p.name);
})(window);
