// Imperio Criminal — data/quests.js
// Las misiones: gente del barrio que te escribe con un problema. Cada historia va por pasos, con decisiones que se
// recuerdan, y acaba de una manera o de otra. Las reglas están en core/quests.js y la pantalla en ui/quests.js.
//
// Una historia: { id, era: en qué eras puede llegar, respect: con cuánto, when: qué más hace falta, who, title,
//                 hola: lo primero que te escribe, opts: lo que puedes contestarle, steps, ends }
// Un paso (do): go    ir a un sitio y hablar            { zone, hours, label }
//               bring entregar hierba                   { g, tier: calidad mínima, lineage, not, strain, own, zone, hours, unit: cuánto paga }
//               sell  vender gramos                     { g, night: solo de noche }        clients  hacer pases { n }
//               crop  recoger cosechas                  { n, tier, strain, miss: lo que dice si sale peor }
//               own   tener una variedad creada por ti   jobs  acabar encargos { n }        lab  sacar lotes { n }
//               heat  bajar el calor { max }             tons  tener toneladas listas { n }
//               wait  esperar { mins }                   ask   decidir { opts }
//               scene una escena por momentos            { path, art, place, zone, hours, energy, pass, win, lose: lo que dice si sale mal }
// say = lo que te escribe al llegar a ese paso     task = lo que tienes que hacer     next = el paso que sigue ('fin:x' es un final)
// Una respuesta: { id, label, hint, cost, stat, base, go: a dónde lleva, say: lo que contesta si no lleva a ningún sitio,
//                  bad: lo que contesta si falla la tirada, mark: lo que se recuerda, moral, if: solo si antes pasó eso }
// Un final: { say, note: cómo se cuenta después, prize: [[qué, cuánto]], mood }
//
// Los momentos de las escenas usan las mismas piezas que data/jobs.js. Aquí la "parte" es lo bien que va saliendo.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const { o, s, r } = IC.JobsData.make;

  // =========================================================================
  // QUIÉN TE ESCRIBE (sus caras están en data/faces.js)
  // =========================================================================
  const PEOPLE = {
    ms_abel: { name: 'Abel', tag: 'Conduce el bus de noche' },
    ms_remedios: { name: 'Remedios', tag: 'La modista del bajo' },
    ms_candela: { name: 'Candela', tag: 'Periodista' },
    ms_ramiro: { name: 'Ramiro', tag: 'Jardinero jubilado' },
    ms_tomas: { name: 'Tomás', tag: 'El del billar' },
    ms_gines: { name: 'Don Ginés', tag: 'Presta dinero' },
    ms_noa: { name: 'Noa', tag: 'Radio Escalera' },
    ms_fermin: { name: 'Fermín', tag: 'El del estanco' },
    ms_encarna: { name: 'Encarna', tag: 'Setenta y ocho años y un bombo' },
    ms_ivan: { name: 'Iván', tag: 'Tu vecino nuevo' },
    ms_elvira: { name: 'Elvira', tag: 'Organiza la Copa' },
    ms_amparo: { name: 'Amparo', tag: 'Funeraria El Descanso' },
    ms_quesada: { name: 'Quesada', tag: 'Inspección municipal' },
    ms_basilio: { name: 'Basilio', tag: 'Perfumista' },
    ms_paloma: { name: 'Paloma', tag: 'Productora de televisión' },
    ms_macarena: { name: 'Macarena', tag: 'Portavoz de tu gente' },
    ms_visita: { name: 'Visitación', tag: 'Alcaldesa de Villaseca' },
    ms_estrella: { name: 'Estrella', tag: 'Se casa el sábado' },
    ms_aurora: { name: 'Aurora Lamas', tag: 'Jueza' },
    ms_baltasar: { name: 'Baltasar', tag: 'Capitán sin barco' },
    // Quien te pide un favor corto
    op_vecina: { name: 'La vecina del segundo', tag: 'No duerme nunca' },
    ba_paquita: { name: 'Doña Paquita', tag: 'Manda en la calle' },
    nico_growshop: { name: 'Nico', tag: 'Grow Shop' },
    beto_desguace: { name: 'Beto', tag: 'El desguace' },
    vero_quimica: { name: 'Vero', tag: 'La química' },
    sandro_guante: { name: 'Sandro', tag: 'El de los reservados' },
    op_rubia: { name: 'La que reparte', tag: 'La timba de la trastienda' },
    op_portero: { name: 'El portero', tag: 'La puerta del garito' },
    op_estibadora: { name: 'La jefa de turno', tag: 'Los muelles' },
  };
  Object.assign(IC.JobsData.PEOPLE, {
    ms_gines: 'Don Ginés', ms_sobrino: 'Uno de los sobrinos', ms_noa: 'Noa', ms_lino: 'Lino', ms_quesada: 'Quesada', ms_amparo: 'Amparo',
    ms_ivan: 'Iván', ms_estrella: 'Estrella', ms_eladio: 'Eladio', ms_baltasar: 'Baltasar',
  });

  // =========================================================================
  // LO QUE SE TE QUEDA PARA SIEMPRE cuando alguien te debe una
  // =========================================================================
  const PERKS = {
    bus: { who: 'ms_abel', title: 'El bus de Abel', text: 'De 21:00 a 6:00, moverte por la calle no te cuesta energía.' },
    forro: { who: 'ms_remedios', title: 'El forro de Remedios', text: 'Si te pillan, los 10 g que van en el forro no te los quitan.' },
    aviso: { who: 'ms_candela', title: 'Candela mira a otro lado', text: 'En el periódico hablan menos de ti: el calor baja 1 % más cada hora.' },
    semillas: { who: 'ms_ramiro', title: 'La lata de Ramiro', text: 'Cada semana te deja una semilla en el buzón.' },
    billar: { who: 'ms_tomas', title: 'Medio billar', text: 'Cada mañana te toca tu parte de la caja.', daily: [15, 60, 90, 120] },
    mostrador: { who: 'ms_fermin', title: 'El mostrador de Fermín', text: 'Desde el estanco se ve media calle. Cada mañana te apunta a qué hora pasa una patrulla.' },
    ventanas: { who: 'ms_encarna', title: 'Cinco ventanas', text: 'Encarna y sus amigas avisan si alguien pregunta por ti: el calor baja 1 % más cada hora.' },
    placa: { who: 'ms_ivan', title: 'Tu vecino, en comisaría', text: 'Si acabas en el calabozo, sales en tres horas y no al día siguiente.' },
    cenas: { who: 'ms_macarena', title: 'La cena de los viernes', text: 'Cada mañana tu gente está un poco más contenta.' },
    campo: { who: 'ms_visita', title: 'El campo de Villaseca', text: 'Cada semana llega a tu almacén un saco del pueblo, envuelto en papel de pepinos.', weekly: [0, 150, 300, 500] },
    cortejo: { who: 'ms_amparo', title: 'El coche de Amparo', text: 'Va delante en tus viajes: el peligro del camino baja un 15 %.' },
    licencia: { who: 'ms_quesada', title: 'Almacén de sillas, con licencia', text: 'Tu local tiene los papeles en regla: el calor baja 2 % más cada hora.' },
    cuentas: { who: 'ms_gines', title: 'Las cuentas de Don Ginés', text: 'Cobra por ti lo que nadie quería pagarte. Cada mañana, algo cae.', daily: [40, 80, 120, 160] },
    perfume: { who: 'ms_basilio', title: 'Un perfume con tu nombre', text: 'Se vende en sitios donde no te dejarían entrar. Cada mañana llega tu parte.', daily: [40, 90, 140, 180] },
    toga: { who: 'ms_aurora', title: 'Una jueza que te debe una', text: 'Hay papeles que tardan más en llegar: el calor baja 2 % más cada hora.' },
  };

  const yes = (label) => ({ id: 'si', label });
  const more = (label, say) => ({ id: 'mas', label, say });
  const no = (label, say) => ({ id: 'no', label, say: [].concat(say) });

  // =========================================================================
  // LAS HISTORIAS, en el orden en que suelen llegar
  // =========================================================================
  const STORIES = [
    // --- ERA I ---
    {
      id: 'mochila', era: [0], respect: 2, who: 'ms_abel', title: 'La mochila del último asiento',
      hola: ['Buenas. Soy Abel, llevo el bus de noche, la línea N7.', 'Alguien se ha dejado una mochila en el último asiento. Dentro hay una libreta, y en la primera página pone este número y «preguntar por hierba».'],
      opts: [
        yes('Me suena. ¿Dónde te veo?'),
        more('¿Qué más hay dentro?', ['Ropa de obra, una tartera con lentejas y un sobre cerrado. El sobre abulta.', 'No lo he abierto. Bueno, un poquito.']),
        no('Te has equivocado de número', 'Pues aquí se queda. Si te lo piensas, yo paro todas las noches en El Puente.'),
      ],
      steps: {
        start: {
          do: 'go', zone: 'parque', hours: [21, 29], label: 'Subir al bus', next: 'sobre',
          say: ['Paro en El Puente entre las nueve de la noche y las cinco. Es el único bus con alguien cantando dentro. Soy yo.'],
          task: 'Ve a El Puente de noche: el bus de Abel para allí.',
        },
        sobre: {
          do: 'ask', task: 'Decide qué haces con la mochila.',
          say: ['Aquí la tienes. En el sobre hay una nómina entera: 260 € en billetes pequeños.', 'Tú verás lo que haces. Yo solo conduzco.'],
          opts: [
            { id: 'buscar', label: 'Voy a buscar a quien la ha perdido', go: 'buscar', moral: 5 },
            { id: 'quedar', label: 'Esto no lo ha visto nadie', hint: 'Te quedas el sobre', go: 'fin:sobre', mark: 'sobre', moral: -8 },
          ],
        },
        buscar: {
          do: 'clients', n: 3, next: 'marcial', task: 'Pregunta por el dueño mientras vendes: haz 3 pases.',
          say: ['En la tartera pone «M. C.» con rotulador. Alguien del barrio tiene que conocerle.', 'Tú que hablas con todo el mundo, pregunta.'],
        },
        marcial: {
          do: 'go', zone: 'esquina', hours: [7, 12], label: 'Darle la mochila', next: 'fin:devuelta',
          say: ['Se ha subido alguien que te compra a ti y hemos atado cabos. Es Marcial, el de la obra. Desayuna en La Esquina antes de las doce.', 'Lleva tres días comiendo pan con pan.'],
          task: 'Devuélvele la mochila a Marcial: desayuna en La Esquina.',
        },
      },
      ends: {
        devuelta: {
          note: 'Devolviste la mochila con todo dentro.', mood: 'happy',
          say: ['Marcial se ha subido al bus a contárselo a todo el mundo. A todo el mundo, uno por uno.', 'Dice que no sabe cómo pagártelo, así que le ha dado tu número a media obra.', 'Y conmigo vas gratis. De noche te llevo a donde quieras.'],
          prize: [['respect', 6], ['contact', 1], ['perk', 'bus']],
        },
        sobre: {
          note: 'Te quedaste con el sobre.', mood: 'angry',
          say: ['Ya. Pues nada.', 'A quien pregunte le diré que no ha aparecido. Pero a mí no me pidas fuego.'],
          prize: [['cash', 260]],
        },
      },
    },
    {
      id: 'forro', era: [0], respect: 10, who: 'ms_remedios', title: 'Un forro con secreto',
      hola: ['Soy Remedios, la modista del bajo. Te veo pasar todos los días con esa chaqueta.', 'Se te nota el bulto del bolsillo desde mi ventana, y eso que tengo cataratas.'],
      opts: [
        yes('¿Y eso tiene arreglo?'),
        more('No sé de qué bulto me habla', ['Del que huele a monte.', 'Que no voy a decir nada, criatura. Yo lo que quiero es ayudarte. Y dormir, que llevo desde agosto sin pegar ojo.']),
        no('Ahora no puedo, Remedios', 'Cuando quieras. Yo de aquí no me muevo, que no me dejan las rodillas.'),
      ],
      steps: {
        start: {
          do: 'bring', g: 3, tier: 1, lineage: 'indica', zone: 'piso', label: 'Dárselo a Remedios', next: 'maquina',
          say: ['Todo se arregla con un buen forro. Pero primero, lo mío.', 'Tráeme algo de lo que da sueño. Del que tumba, no del que hace hablar, que para hablar ya estoy yo.'],
          task: 'Llévale a Remedios 3 g de una índica que no sea mala. Vive en tu portal.',
        },
        maquina: {
          do: 'scene', path: ['taller_1', 'dentro', 'taller_2'], art: 'fachada', place: 'El taller cerrado', zone: 'callejon', hours: [21, 30], energy: 14, next: 'coser',
          say: ['He dormido nueve horas. He soñado con mi Anselmo y hasta me ha caído bien.', 'Ahora, el forro. Mi máquina se quedó en el taller donde cosí cuarenta años. Cerraron de un día para otro y la dejaron dentro.', 'La ventana de atrás nunca cerró bien. Eso no te lo he dicho yo.'],
          task: 'Recupera la máquina de coser de Remedios. El taller está en El Callejón y de noche no hay nadie.',
          label: 'Entrar por la ventana', lose: ['¿Estás bien? La máquina lleva ahí seis años, puede esperar otra noche.'],
        },
        coser: {
          do: 'wait', mins: 480, next: 'fin:cosido', task: 'Remedios está cosiendo tu chaqueta.',
          say: ['¡Mi máquina! ¡Si tiene hasta el hilo puesto!', 'Deja la chaqueta en el pomo de la puerta. Unas horitas y la tienes.'],
        },
      },
      ends: {
        cosido: {
          note: 'Remedios recuperó su máquina y tú tienes una chaqueta con secreto.', mood: 'happy',
          say: ['Ya está. No lo encuentra ni tu madre.', 'Si un día te paran, lo que vaya en el forro vuelve contigo. Y si en invierno me traes otra bolsita, te hago un abrigo.'],
          prize: [['respect', 5], ['perk', 'forro']],
        },
      },
    },
    {
      id: 'semilla', era: [0, 1], respect: 12, who: 'ms_ramiro', title: 'La lata de galletas',
      when: (state) => IC.Rooms.level(state, 'lights', 'indoor') > 0 && IC.Rooms.level(state, 'pots', 'indoor') > 0,
      hola: ['Soy Ramiro. He cuidado los parques de esta ciudad cuarenta y un años, hasta que me jubilaron con un reloj que atrasa.', 'En el Grow Shop me han dicho que plantas. Tengo tres semillas que llevan medio siglo en una lata de galletas. Y no tengo armario.'],
      opts: [
        yes('Yo sí tengo armario. ¿Qué hago?'),
        more('¿Medio siglo? ¿Y siguen vivas?', ['Yo tengo setenta y seis y aquí me tienes.', 'Las trajo mi padre en un barco. Es Afghan de la de antes, la que olía a gasoil y a pan.']),
        no('Ahora no puedo ponerme con eso', 'No corren prisa. Llevan cincuenta años esperando, y yo casi.'),
      ],
      steps: {
        start: {
          do: 'crop', n: 1, tier: 2, strain: 'afghan', give: [['seed', 'afghan', 3]], next: 'catar',
          say: ['Te las he dejado en el buzón, envueltas en un pañuelo. El pañuelo lo quiero de vuelta.', 'No la riegues por aburrimiento. Mira la tierra antes de mirar el reloj.'],
          task: 'Planta la Afghan de Ramiro y saca una cosecha buena o mejor.',
          miss: ['Esa ha salido regular. No pasa nada, a mí se me murió un parque entero.', 'Te dejo otra semilla. Menos agua y más paciencia.'],
        },
        catar: {
          do: 'bring', g: 5, tier: 2, strain: 'afghan', zone: 'parque', hours: [9, 21], label: 'Dárselo a Ramiro', next: 'futuro',
          say: ['¿Buena, dices? Eso lo digo yo.', 'Estoy en el banco de El Puente todo el día, de nueve a nueve. Tráeme un poco. Un poco de jubilado, que es bastante.'],
          task: 'Llévale a Ramiro 5 g de esa Afghan a El Puente.',
        },
        futuro: {
          do: 'ask', task: 'Decide qué pasa con las semillas de Ramiro.',
          say: ['Es ella. Huele a gasoil y a la cocina de mi madre.', 'Me ha escrito una empresa. Dan 400 € por las semillas que quedan. Quieren ponerles un nombre en inglés.', '¿Tú qué harías?'],
          opts: [
            { id: 'barrio', label: 'Que se queden aquí. Yo las cuido', go: 'fin:barrio', moral: 5 },
            { id: 'vender', label: 'Vendérselas, y vamos a medias', hint: '200 € para cada uno', go: 'fin:empresa', mark: 'empresa', moral: -3 },
          ],
        },
      },
      ends: {
        barrio: {
          note: 'La Afghan de Ramiro se quedó en el barrio.', mood: 'happy',
          say: ['Mi padre habría dicho algo bonito. Yo solo te digo gracias.', 'Cada semana te dejo una semilla en el buzón. De estas o de las que vaya encontrando, que tengo más latas.'],
          prize: [['respect', 6], ['seed', 'afghan', 2], ['fert', 2], ['perk', 'semillas']],
        },
        empresa: {
          note: 'Vendisteis las semillas y ahora tienen nombre en inglés.', mood: 'neutral',
          say: ['Toma tus 200. Se llama «Grandpa’s Garage Kush» y cuesta un ojo de la cara.', 'Yo ni tengo garaje.'],
          prize: [['cash', 200], ['seed', 'afghan', 1]],
        },
      },
    },
    {
      id: 'gato', era: [0], respect: 18, who: 'ms_fermin', title: 'Se busca a Ministro',
      hola: ['Soy Fermín, el del estanco. Se me ha escapado Ministro.', 'Ministro es mi gato. Naranja, gordo y con mal carácter. El nombre se lo puso mi mujer.'],
      opts: [
        yes('¿Dónde se le vio por última vez?'),
        more('¿Y por qué me escribe a mí?', ['Porque estás siempre en la calle. Tú y el gato.', 'He puesto carteles, pero la foto es de cuando era delgado.']),
        no('No he visto ningún gato', 'Si ves uno que te mira como si le debieras dinero, es él.'),
      ],
      steps: {
        start: {
          do: 'clients', n: 3, next: 'rastro', task: 'Pregunta por Ministro mientras vendes: haz 3 pases.',
          say: ['Se fue el martes por la ventana del almacén. Dejó el pienso, así que iba en serio.', 'Pregunta a los tuyos. Un gato así no pasa desapercibido.'],
        },
        rastro: {
          do: 'go', zone: 'callejon', hours: [20, 29], label: 'Abrir la lata de atún', next: 'casa',
          say: ['¿En El Callejón, de noche, y entrando en un portal como si pagara el alquiler? Es él.', 'Te he dejado una lata de atún en el buzón. Ábrela allí y espera.'],
          task: 'Busca a Ministro en El Callejón por la noche. Llevas una lata de atún.',
        },
        casa: {
          do: 'ask', task: 'Decide qué le aconsejas a Fermín.',
          say: ['¿Que vive con una señora del segundo? ¿Y que le llama Paco? ¿Y que duerme en la cama?', 'Conmigo dormía en una caja de puros. Grande, pero de puros.', '¿Qué hago?'],
          opts: [
            { id: 'traer', label: 'Vaya a por él, que es suyo', hint: 'Te paga la recompensa del cartel', go: 'fin:vuelve' },
            { id: 'dejar', label: 'Déjelo, que allí está bien', go: 'fin:paco', moral: 4 },
            { id: 'medias', label: 'Repártanselo por semanas', stat: 'labia', base: 0.5, go: 'fin:medias', bad: ['¿Por semanas? ¿Como un piso en la playa? Con Ministro no se juega.', 'Dime otra cosa.'] },
          ],
        },
      },
      ends: {
        vuelve: { note: 'Ministro volvió al estanco, de mala gana.', mood: 'neutral', say: ['Ha vuelto. No me habla, pero ha vuelto.', 'Aquí tienes lo del cartel. Y si ves a la señora del segundo, dile que lo siento.'], prize: [['cash', 90], ['respect', 3]] },
        paco: { note: 'Ministro ahora se llama Paco y duerme en una cama.', mood: 'happy', say: ['He ido a verle. Estaba boca arriba. Conmigo nunca se puso boca arriba.', 'La señora me ha invitado a café. Y a cenar. Igual perder el gato no ha sido lo peor.', 'Le he hablado de ti a todo el que entra a por tabaco.'], prize: [['respect', 6], ['contact', 1], ['clients', 4]] },
        medias: { note: 'Ministro y Paco son el mismo gato, según la semana.', mood: 'happy', say: ['Semanas pares, Ministro. Impares, Paco. Hemos firmado un papel y él ha puesto la pata.', 'Desde mi mostrador se ve media calle. Cuando vea pasar un coche patrulla, te lo apunto.'], prize: [['respect', 6], ['perk', 'mostrador']] },
      },
    },
    {
      id: 'foto', era: [0], respect: 30, who: 'ms_candela', title: 'Sales en la foto',
      hola: (q) => [
        'Soy Candela, periodista. Bueno, trabajo en un periódico que solo se lee en las peluquerías.',
        'Ayer hice una foto de La Esquina para un reportaje de baches. Sales tú. Y no estabas mirando el bache.',
        ...(q.marks.sobre ? ['También sé lo de la mochila del N7. En esta ciudad los buses hablan.'] : []),
      ],
      opts: [
        yes('¿Qué quieres por ella?'),
        more('¿Y tú de dónde sacas mi número?', ['Lo tiene media peluquería.', 'La otra media me lo ha pedido a mí.']),
        no('Publica lo que quieras', 'Qué aplomo. Te la guardo unos días, por si cambias de idea.'),
      ],
      steps: {
        start: {
          do: 'ask', task: 'Decide qué haces con la foto de Candela.',
          say: ['Quedártela te cuesta 120 €, que es lo que me debe el periódico.', 'O me ayudas con algo de verdad. Hay un tal Don Ginés que presta dinero en el barrio y lo cobra tres veces. Lo apunta todo en una libreta. Quiero esa libreta.'],
          opts: [
            { id: 'ayudar', label: 'Vamos a por la libreta', go: 'mirar', moral: 4 },
            { id: 'pagar', label: 'Toma los 120 €', cost: 120, go: 'fin:pagada' },
            { id: 'bache', label: 'Es que yo estaba midiendo el bache', stat: 'labia', base: 0.42, go: 'fin:bache', bad: ['Buen intento. Lo mides con la mano metida en un bolsillo ajeno, entonces.', 'Son 120 €. O la libreta.'] },
          ],
        },
        mirar: {
          do: 'go', zone: 'callejon', hours: [19, 27], label: 'Fijarte en Don Ginés', next: 'libreta',
          say: ['Ginés cena todos los días en el bar del Callejón. Mesa del fondo, sopa y silencio.', 'Pásate y fíjate en dónde la guarda. Sin hacer nada raro.'],
          task: 'Averigua dónde guarda la libreta: cena en El Callejón.',
        },
        libreta: {
          do: 'scene', path: ['libreta_1', 'dentro', 'libreta_2'], art: 'puerta', place: 'La trastienda del bar', zone: 'callejon', hours: [23, 30], energy: 15, next: 'decidir',
          say: ['¿En una caja de puros, en la trastienda? Veinte años prestando dinero y la guarda como mi abuela.', 'Cierran a las once.'],
          task: 'Coge la libreta de Don Ginés cuando cierre el bar.', label: 'Entrar en la trastienda',
          lose: ['Me han dicho que hubo jaleo. ¿La tienes? ¿No? Pues a respirar, y otro día.'],
        },
        decidir: {
          do: 'ask', task: 'Decide qué hacéis con la libreta.',
          say: ['La tengo delante y no me lo creo. Aquí hay cuarenta familias.', 'Tú has hecho lo difícil, así que decides tú.'],
          opts: [
            { id: 'publicar', label: 'Publícalo todo', go: 'fin:portada', mark: 'portada', moral: 4 },
            { id: 'quemar', label: 'Quémala, y que nadie deba nada', go: 'fin:ceniza', mark: 'ceniza', moral: 8 },
            { id: 'guardar', label: 'Me la quedo yo', hint: 'Esas deudas ahora son tuyas', go: 'fin:libreta', mark: 'libreta', moral: -10 },
          ],
        },
      },
      ends: {
        pagada: { note: 'Compraste la foto y no se supo nada.', mood: 'neutral', say: ['Trato hecho. Te mando la única copia.', 'El bache sigue ahí, por si te interesa.'], prize: [['heat', -5]] },
        bache: { note: 'La convenciste de que mirabas un bache.', mood: 'happy', say: ['Me has hecho reír, y hoy no era fácil. Quédate la foto.', 'La publico con otro pie: «El vecindario, preocupado por el asfalto».'], prize: [['respect', 4], ['heat', -5]] },
        portada: {
          note: 'Las cuentas de Don Ginés salieron en portada.', mood: 'happy',
          say: ['Portada. ¡Portada! Se han acabado los periódicos en tres peluquerías.', 'Ginés ha echado el cierre con él dentro. Y en comisaría ya tienen algo mejor que mirar que tu esquina.'],
          prize: [['respect', 10], ['heat', -25], ['perk', 'aviso']],
        },
        ceniza: {
          note: 'Quemasteis la libreta debajo del puente.', mood: 'happy',
          say: ['La hemos quemado debajo del puente. Han venido quince personas y nadie ha preguntado por qué.', 'Me quedo sin portada. Pero no veas cómo te miran ahora en la panadería.'],
          prize: [['respect', 14], ['clients', 8]],
        },
        libreta: {
          note: 'Te quedaste con la libreta y cobraste unas cuantas deudas.', mood: 'angry',
          say: ['Ya. Pues tú sabrás.', 'Pensaba que no te parecías a él.'],
          prize: [['cash', 380], ['heat', 6]],
        },
      },
    },
    {
      id: 'bingo', era: [0], respect: 45, who: 'ms_encarna', title: 'Línea, bingo y venganza',
      hola: ['Soy Encarna. Tengo setenta y ocho años y llevo once perdiendo en el bingo del barrio.', 'Esta semana voy a ganar. Necesito a alguien con buenas piernas y poca vergüenza.'],
      opts: [
        yes('La escucho'),
        more('¿Quiere hacer trampas?', ['Trampas, no. Justicia.', 'El que canta los números es cuñado del que gana siempre. Echa cuentas.']),
        no('Yo al bingo no juego', 'Yo tampoco. Yo voy a la guerra.'),
      ],
      steps: {
        start: {
          do: 'bring', g: 4, tier: 1, zone: 'piso', label: 'Dárselo a Encarna', next: 'sala',
          say: ['Primero, mis amigas. Somos cinco y sumamos cuatrocientos años y doce operaciones de rodilla.', 'Con algo para las manos marcamos más deprisa. Tráeme un poco, que no sea del malo. Paso por tu portal, que me pilla de camino.'],
          task: 'Dale a Encarna 4 g que no sean de los malos. Pasa por tu portal.',
        },
        sala: {
          do: 'scene', path: ['bingo_1', 'bingo_2', 'bingo_3'], art: 'mesa', place: 'El salón del barrio', zone: 'esquina', hours: [17, 24], energy: 14, next: 'bote',
          say: ['Las chicas van finas. Carmen ha enhebrado una aguja a la primera. Ha llorado.', 'Empieza a las cinco. Tú te sientas detrás de mí y haces lo que haga falta.'],
          task: 'Ve al bingo con Encarna. El salón está en La Esquina.', label: 'Entrar en el bingo',
          lose: ['Nos han echado por murmurar. Mañana hay otro, que esta semana son fiestas.'],
        },
        bote: {
          do: 'ask', task: 'Decide qué hacéis con el bote.',
          say: ['¡BINGO! ¡He gritado tanto que se me ha movido un diente!', 'Son 360 €. El cuñado está mirando la pared. ¿Qué hacemos con el bote?'],
          opts: [
            { id: 'medias', label: 'A medias, que somos socios', hint: '180 € para ti', go: 'fin:medias' },
            { id: 'playa', label: 'Llévese a sus amigas a la playa', hint: 'De esto se va a hablar', go: 'fin:playa', moral: 6 },
          ],
        },
      },
      ends: {
        medias: { note: 'Encarna cantó bingo y fuisteis a medias.', mood: 'happy', say: ['Toma lo tuyo. Yo me voy a comprar un carrito con motor.', 'La próxima vez pongo yo los nervios y tú el diente.'], prize: [['cash', 180], ['respect', 7]] },
        playa: { note: 'Encarna cantó bingo y se fue a la playa con sus amigas.', mood: 'happy', say: ['Estamos las cinco metidas en el agua hasta las rodillas. Las nuevas y las viejas.', 'Y otra cosa. Desde nuestras cinco ventanas se ve el barrio entero. A partir de hoy, también miran por ti.'], prize: [['respect', 9], ['clients', 5], ['perk', 'ventanas']] },
      },
    },
    {
      id: 'billar', era: [0], respect: 60, who: 'ms_tomas', title: 'El viernes vienen al billar',
      hola: (q) => [
        'Soy Tomás, el del billar del Callejón. Tres mesas, una máquina de tabaco rota y yo.',
        q.marks.portada || q.marks.ceniza
          ? 'Lo de la libreta de Don Ginés fue un día precioso. Lo malo es que tiene memoria. Y dos sobrinos.'
          : q.marks.libreta
          ? 'Me han dicho que la libreta de Don Ginés la tienes tú. Pues él sigue cobrando igual, de memoria. Y con dos sobrinos.'
          : 'Le debo dinero a un tal Don Ginés, que presta poco y cobra mucho. Y manda a dos sobrinos.',
        'Vienen el viernes, y lo que quieren no es el dinero. Quieren el billar.',
      ],
      opts: [
        yes('¿Cuánto les debes?'),
        more('¿Y por qué me escribes a mí?', ['Porque en la barra dicen que contigo se puede hablar.', 'Y porque a los demás ya les he escrito.']),
        no('Ahora no puedo ayudarte', 'Lo entiendo. Si cambias de idea, soy el que está debajo de la mesa tres.'),
      ],
      steps: {
        start: {
          do: 'ask', task: 'Decide cómo ayudar a Tomás.',
          say: ['Pedí 300 € y ya van 900. Yo de números sé poco, pero tanto no.', '¿Tú qué harías?'],
          opts: [
            { id: 'gente', label: 'Que el viernes esté lleno', hint: 'Corres la voz. Con testigos, todo es más fácil', go: 'gente' },
            { id: 'esperar', label: 'Les espero contigo', hint: 'Sin preparar nada', go: 'viernes' },
            { id: 'pagar', label: 'Pago la mitad y se acabó', cost: 450, go: 'fin:pagado' },
          ],
        },
        gente: {
          do: 'clients', n: 4, next: 'lleno', task: 'Corre la voz: haz 4 pases y diles que el viernes hay partida.',
          say: ['¿Lleno? No está lleno desde el Mundial.', 'Tú díselo a los tuyos. Yo pongo cacahuetes.'],
        },
        lleno: {
          do: 'scene', path: ['billar_1', 'cobro', 'billar_2'], help: 0.12, helpText: 'El billar está lleno y todos miran', art: 'mesa', place: 'El billar de Tomás', zone: 'callejon', hours: [20, 28], energy: 14, next: 'despues',
          say: ['¡Hay cola! ¡En mi billar! He tenido que sacar las sillas de la terraza, y no tengo terraza.', 'Vienen a partir de las ocho.'],
          task: 'Planta cara a los sobrinos de Don Ginés en el billar, en El Callejón.', label: 'Entrar en el billar',
          lose: ['Se han llevado dos tacos y la bola ocho. Han dicho que mañana vuelven. ¿Tú vuelves?'],
        },
        viernes: {
          do: 'scene', path: ['billar_1', 'cobro', 'billar_2'], art: 'mesa', place: 'El billar de Tomás', zone: 'callejon', hours: [20, 28], energy: 14, next: 'despues',
          say: ['Vale. Tú y yo. Dos contra dos.', 'Bueno, uno y medio contra dos. Vienen a partir de las ocho.'],
          task: 'Planta cara a los sobrinos de Don Ginés en el billar, en El Callejón.', label: 'Entrar en el billar',
          lose: ['Se han llevado dos tacos y la bola ocho. Han dicho que mañana vuelven. ¿Tú vuelves?'],
        },
        despues: {
          do: 'ask', task: 'Decide qué le pides a Tomás.',
          say: ['Se han ido. Uno se ha dejado la chaqueta y no creo que vuelva a por ella.', 'El billar sigue siendo mío, pero sin ti no lo sería. ¿Qué te doy?'],
          opts: [
            { id: 'medias', label: 'Vamos a medias', hint: 'Tu parte, cada mañana', go: 'fin:medias' },
            { id: 'nada', label: 'Nada. Invítame a una partida', hint: 'De esto se va a hablar', go: 'fin:partida', moral: 8 },
          ],
        },
      },
      ends: {
        pagado: { note: 'Pagaste la mitad de la deuda y te quedaste con media caja.', mood: 'neutral', say: ['Han contado los billetes tres veces y se han ido. Uno me ha dado la mano.', 'Con 450 € me has comprado media mesa, así que a medias. Cada mañana, lo tuyo.'], prize: [['respect', 2], ['perk', 'billar']] },
        medias: { note: 'Echasteis a los sobrinos y el billar es de los dos.', mood: 'happy', say: ['Hecho. He puesto tu nombre en la mesa tres. Con tiza, pero lo he puesto.', 'Cada mañana te paso tu parte de la caja.'], prize: [['respect', 8], ['perk', 'billar']] },
        partida: { note: 'Echasteis a los sobrinos y no quisiste nada a cambio.', mood: 'happy', say: ['¿Nada? ¿Nada de nada?', 'Se lo he contado a todo el mundo. Hay gente que ha venido solo a ver la silla donde te sentaste.'], prize: [['respect', 18], ['clients', 5], ['contact', 1]] },
      },
    },
    {
      id: 'vecino', era: [0], respect: 80, who: 'ms_ivan', title: 'El vecino que estudia',
      hola: ['¡Hola! Soy Iván, acabo de mudarme al piso de al lado. Qué bien huele siempre en el rellano.', 'Estudio para policía. El examen es esta semana y no conozco a nadie. ¿Me ayudas a repasar?'],
      opts: [
        yes('Claro. ¿Qué entra?'),
        more('¿Policía, policía?', ['Policía, policía. De los de la gorra.', 'De pequeño quería ser panadero, pero madrugan mucho.']),
        no('Estos días no paro en casa', 'Ya, si te oigo entrar a las cinco. Qué vida más sana. Cuando puedas, toca.'),
      ],
      steps: {
        start: {
          do: 'heat', max: 20, next: 'repaso', task: 'Que el portal esté tranquilo para la cena de Iván: baja el calor al 20 % o menos.',
          say: ['Antes viene a cenar mi preparador. Es inspector jubilado y huele los problemas. Lo dice él.', 'Me da apuro pedírtelo, pero ¿puede estar el portal tranquilo? Sin coches patrulla y eso.'],
        },
        repaso: {
          do: 'scene', path: ['examen_1', 'examen_2'], art: 'puerta', place: 'El piso de Iván', zone: 'piso', hours: [16, 24], energy: 10, next: 'noche',
          say: ['Se ha ido encantado. Dice que es el portal más tranquilo de la ciudad, y que eso le mosquea.', 'Ahora, el repaso. Tú preguntas y yo contesto. O al revés, que parece que te lo sabes.'],
          task: 'Ayuda a Iván a repasar. Vive al lado de tu piso y está por las tardes.', label: 'Llamar a su puerta',
          lose: ['Me he liado más todavía. ¿Seguimos mañana?'],
        },
        noche: {
          do: 'ask', task: 'Iván se examina mañana. Decide qué le dices.',
          say: ['Mañana es el examen. Estoy entre dormir y vomitar.', 'Dime la verdad. ¿Tú me ves de policía?'],
          opts: [
            { id: 'si', label: 'Vas a ser un gran policía', hint: 'Tendrás a alguien dentro', go: 'fin:placa' },
            { id: 'pan', label: 'Yo te veo de panadero', stat: 'labia', base: 0.46, go: 'fin:pan', moral: 3, bad: ['¿De panadero? No, no. Lo de madrugar lo llevo fatal.', 'Tú dime si me ves de policía.'] },
            { id: 'tarde', label: 'Duerme, que yo te pongo el despertador', hint: 'Una hora más tarde de lo que toca', go: 'fin:tarde', mark: 'despertador', moral: -7 },
          ],
        },
      },
      ends: {
        placa: { note: 'Iván es policía y vive a dos metros de tu armario.', mood: 'happy', say: ['¡APROBADO! Cayó la pregunta del registro, la que me explicaste tan bien. Con ejemplos.', 'Si un día tienes un problema en comisaría, pregunta por mí. A los vecinos se les trata bien.'], prize: [['respect', 6], ['perk', 'placa']] },
        pan: { note: 'Iván cambió la placa por una panadería.', mood: 'happy', say: ['No me he presentado. He entrado en la panadería de la plaza y les he hecho una barra. Se han callado todos.', 'Empiezo el lunes. Se madruga, pero huele mejor que tu rellano. A todo el que compra le digo quién me lo dijo.'], prize: [['respect', 11], ['clients', 6], ['contact', 1]] },
        tarde: { note: 'Iván llegó tarde al examen y nunca supo por qué.', mood: 'neutral', say: ['He llegado con el examen acabado. No sé qué le pasa al despertador. Ayer iba bien.', 'Me vuelvo con mis padres. Te dejo las cortinas. Gracias por intentarlo.'], prize: [['heat', -15], ['respect', 1]] },
      },
    },
    {
      id: 'radio', era: [0], respect: 100, who: 'ms_noa', title: 'Radio Escalera',
      hola: ['Aquí Noa, de Radio Escalera. Emitimos desde una azotea que no te voy a decir cuál es.', 'Montamos una fiesta debajo del puente. Doscientas personas y un generador que echa humo. Nos falta alguien de confianza para lo tuyo.'],
      opts: [
        yes('Cuenta conmigo'),
        more('¿Y si viene la policía?', ['Vendrá. Siempre viene. A veces hasta baila.', 'Por eso quiero a alguien que no se ponga a correr en cuanto vea una luz azul.']),
        no('Las fiestas no son lo mío', 'Eso dice todo el mundo hasta la segunda canción. Te guardo sitio.'),
      ],
      steps: {
        start: {
          do: 'bring', g: 10, tier: 1, not: 'indica', zone: 'parque', unit: 1.25, label: 'Dejárselo a Noa', next: 'fiesta',
          say: ['Necesito 10 g antes, para el equipo. De la que da ganas de bailar, no de la que da ganas de pensar.', 'Estoy en El Puente, desenredando cables. Te los pago mejor que nadie.'],
          task: 'Llévale a Noa 10 g de algo que no sea índica, a El Puente.',
        },
        fiesta: {
          do: 'scene', path: ['fiesta_1', 'fiesta_2', 'fiesta_3'], art: 'parque', place: 'Debajo del puente', zone: 'parque', hours: [22, 30], energy: 18, pass: 0.95, next: 'cinta',
          say: ['El equipo dice que eres de la familia. Eso lo dicen de todo el mundo, pero a ti te lo han dicho dos veces.', 'Esto empieza a las diez. Ven sin nada encima que no te quieras quedar sin ello.'],
          task: 'Ve a la fiesta de Radio Escalera, en El Puente.', label: 'Entrar en la fiesta',
          lose: ['La fiesta ha durado dos canciones y media. Un récord, pero al revés.', 'La repetimos. Mañana, a las diez.'],
        },
        cinta: {
          do: 'ask', task: 'Decide si Noa emite la cinta.',
          say: ['Menuda noche. Todavía me pitan los oídos, y es buena señal.', 'Oye, se quedó un micro abierto. Hay cuatro minutos en los que hablas tú. Son buenísimos. ¿Los emito?'],
          opts: [
            { id: 'emitir', label: 'Emítelos', hint: 'Más respeto y más calor', go: 'fin:emitida' },
            { id: 'borrar', label: 'Bórralos delante de mí', hint: 'Menos ruido', go: 'fin:borrada' },
          ],
        },
      },
      ends: {
        emitida: { note: 'Tu voz sonó en toda la ciudad.', mood: 'happy', say: ['Lo hemos puesto tres veces. La gente llama para pedirlo, como si fuera una canción.', 'Y ha llamado gente preguntando por ti. Les he dado tu número a los que tenían buena voz.'], prize: [['respect', 20], ['contact', 2], ['heat', 10]] },
        borrada: { note: 'La cinta de aquella noche ya no existe.', mood: 'neutral', say: ['Borrado. Me duele, que conste.', 'He dicho por antena que esa noche no pasó nada. Hasta la policía se lo ha creído. Y dos personas me han pedido tu número.'], prize: [['respect', 9], ['contact', 2], ['heat', -15]] },
      },
    },

    // --- ERA II ---
    {
      id: 'copa', era: [1, 2, 3], respect: 0, who: 'ms_elvira', title: 'La Copa del Barrio',
      hola: ['Soy Elvira. Organizo la Copa del Barrio: un concurso que no existe, en un sitio que no digo, con un jurado que nunca ha venido.', 'Me dicen que en tu local se hacen cosas finas. ¿Te apuntas?'],
      opts: [
        yes('Me apunto'),
        more('¿Qué se gana?', ['Dinero, una cuchara de plata y que durante un año todo el mundo pida lo tuyo por su nombre.', 'La cuchara hay que devolverla.']),
        no('Este año no', 'Pues otro año. Mientras tanto, ve practicando con los nombres, que también puntúan.'),
      ],
      steps: {
        start: {
          do: 'own', next: 'muestra', task: 'Crea una variedad tuya en el semillero del Grow Shop, cruzando dos.',
          say: ['Solo hay una regla: la variedad tiene que ser tuya. Cruzada por ti y con el nombre puesto por ti.', 'Con las de la tienda no se gana ni la tómbola.'],
        },
        muestra: {
          do: 'bring', g: 10, tier: 2, own: true, label: 'Mandarle la muestra', next: 'jurado', task: 'Prepara 10 g de una variedad tuya, de calidad buena o mejor.',
          say: ['Bonito nombre. He visto cosas peores ganar.', 'Ahora necesito diez gramos de los buenos. El jurado son tres y catan como seis.'],
        },
        jurado: {
          do: 'scene', path: ['copa_1', 'copa_2'], art: 'mesa', place: 'Un sótano con alfombras', hours: [17, 28], energy: 12, label: 'Presentarte ante el jurado', task: 'Preséntate ante el jurado de la Copa.',
          say: ['Ya la han olido. Uno ha pedido un vaso de agua, y eso es buenísimo.', 'La final es esta noche, a partir de las cinco. Ven con ropa sin agujeros.'],
          grades: [[0.95, 'fin:oro'], [0.5, 'fin:plata'], [0, 'fin:madera']],
        },
      },
      ends: {
        oro: { note: 'Tu variedad ganó la Copa del Barrio.', mood: 'happy', say: ['¡Has ganado! El jurado ha votado por unanimidad, y eso que uno estaba dormido.', 'Desde hoy la van a pedir por su nombre. Y la cuchara es tuya hasta el año que viene.'], prize: [['cash', 1500], ['respect', 14], ['fame', 30]] },
        plata: { note: 'Segundo puesto en la Copa del Barrio.', mood: 'happy', say: ['Segundo puesto. Ha faltado un suspiro, literalmente: el de la tercera jueza.', 'De la tuya se ha hablado más que de la que ha ganado.'], prize: [['cash', 700], ['respect', 7], ['fame', 16]] },
        madera: { note: 'Cuchara de madera en la Copa del Barrio.', mood: 'neutral', say: ['Cuchara de madera. No pongas esa cara, que yo también empecé así.', 'Te mando dos semillas de las que usan los que ganan.'], prize: [['respect', 3], ['fame', 6], ['seed', 'cara', 2]] },
      },
    },
    {
      id: 'tele', era: [1, 2], respect: 205, who: 'ms_paloma', title: 'Locales con encanto',
      hola: ['Soy Paloma, de la tele. Hacemos «Locales con encanto»: entramos, movemos un sofá y la gente llora.', 'El jurado ha elegido el suyo. No se han presentado, pero eso nos gusta más.'],
      opts: [
        yes('¿Qué hay que hacer?'),
        more('¿Con cámaras?', ['Cuatro. Y una que vuela.', 'Tranquilidad, que las caras se tapan. Las plantas no, que dan mucha vida.']),
        no('Nosotros no salimos en la tele', 'Eso dijo el de la mercería y ahora firma autógrafos. Les guardo el hueco.'),
      ],
      steps: {
        start: {
          do: 'heat', max: 25, next: 'rodaje', task: 'Baja el calor al 25 % o menos para que puedan rodar en tu calle.',
          say: ['Una cosa de producción: el seguro no nos deja grabar si hay coches patrulla en la puerta.', 'Cuando la calle esté tranquila, vamos.'],
        },
        rodaje: {
          do: 'scene', path: ['tele_1', 'tele_2', 'tele_3'], art: 'puerta', place: 'Tu local, con cuatro cámaras', hours: [9, 20], energy: 14, label: 'Abrir a las cámaras', next: 'corte',
          task: 'Enseña tu local a las cámaras sin enseñar nada. Graban de 9:00 a 20:00.',
          say: ['Estamos en la puerta. Somos once, contando al del sofá.', 'Ustedes, con naturalidad. Como si no escondieran nada.'],
          lose: ['Se nos ha fundido un foco y el presentador necesita una tila. Mañana repetimos.'],
        },
        corte: {
          do: 'ask', task: 'Decide cómo sale tu local en la tele.',
          say: ['Tengo el programa montado. Sale su gente tapando una puerta durante veinte minutos. Es televisión de la buena.', 'Lo emito así, o corto la puerta y dejo el sofá. Ustedes dirán.'],
          opts: [
            { id: 'puerta', label: 'Que salga la puerta', hint: 'Más respeto y más calor', go: 'fin:puerta' },
            { id: 'sofa', label: 'Solo el sofá', hint: 'Menos ruido', go: 'fin:sofa' },
            { id: 'cobrar', label: 'Que salga, pero cobrando', stat: 'labia', base: 0.48, go: 'fin:cobrar', bad: ['¿Cobrar? Si el sofá lo ponemos nosotros.', 'Elijan: con puerta o sin puerta.'] },
          ],
        },
      },
      ends: {
        puerta: { note: 'Media ciudad vio a tu gente tapando una puerta.', mood: 'happy', say: ['Nos ha visto media ciudad. Hay apuestas sobre lo que hay detrás. Va ganando «un caballo».', 'Les dejamos el sofá.'], prize: [['respect', 16], ['crew', 4], ['heat', 10]] },
        sofa: { note: 'Tu local salió en la tele y solo se vio un sofá.', mood: 'neutral', say: ['Ha quedado precioso. No se entiende nada, pero precioso.', 'Han llamado del ayuntamiento para felicitarles. Dicen que así da gusto.'], prize: [['respect', 7], ['heat', -18], ['crew', 4]] },
        cobrar: { note: 'Cobraste por enseñar una puerta cerrada.', mood: 'happy', say: ['Me ha costado una comida con el director. Con dos postres.', 'Aquí tienen lo suyo. El sofá me lo llevo, que por algún sitio hay que recortar.'], prize: [['cash', [0, 1100, 2600]], ['respect', 11], ['heat', 6]] },
      },
    },
    {
      id: 'funeraria', era: [1, 2], respect: 215, who: 'ms_amparo', title: 'Un coche muy respetuoso',
      hola: ['Soy Amparo, de la funeraria El Descanso. No se asuste, no llamo por nadie.', 'Tengo un coche largo, negro y con cortinas. En treinta años no me ha parado ni un control. Y tengo una hipoteca.'],
      opts: [
        yes('¿Qué ha pensado?'),
        more('¿Y no le da reparo?', ['A mis clientes no les molesta la compañía.', 'Y alguno, si le hubiera conocido usted en vida, le habría pedido descuento.']),
        no('Déjeme pensarlo', 'Piénselo. En mi trabajo sobra tiempo.'),
      ],
      steps: {
        start: {
          do: 'bring', g: 100, tier: 1, unit: 1.15, label: 'Cargar el coche', next: 'viaje', task: 'Prepara 100 g que no sean de los malos para el viaje de Amparo.',
          say: ['Un viaje de prueba. Cien gramos, al pueblo de al lado. Van debajo de las coronas.', 'Quien los espera paga por adelantado y por encima de lo normal, por la presentación.'],
        },
        viaje: {
          do: 'scene', path: ['coche_1', 'coche_2'], art: 'parque', place: 'La carretera del cementerio', hours: [8, 20], energy: 12, label: 'Subir al coche', next: 'socias',
          task: 'Acompaña a Amparo en el viaje. Sale de día, entre las 8:00 y las 20:00.',
          say: ['Todo cargado. Huele a crisantemos y a otra cosa.', 'Yo conduzco despacio y usted pone cara de pena. Salimos de día, que de noche un coche así da miedo.'],
          lose: ['Hemos dado la vuelta a tiempo. La mercancía está bien y yo he envejecido.', 'Mañana lo intentamos por otro camino.'],
        },
        socias: {
          do: 'ask', task: 'Decide si sigues con Amparo.',
          say: ['Ni uno nos ha mirado. Uno hasta se ha quitado la gorra.', 'Puedo ir delante en sus viajes siempre que quiera. Pero necesito quitarme de encima al banco. Son 900 €.'],
          opts: [
            { id: 'pagar', label: 'Los pongo yo', cost: 900, go: 'fin:cortejo' },
            { id: 'uno', label: 'Con un viaje me basta', go: 'fin:uno' },
          ],
        },
      },
      ends: {
        cortejo: { note: 'Amparo va delante en tus viajes.', mood: 'happy', say: ['Acabo de salir del banco. He llorado y me han dado una calculadora.', 'Cuando su gente salga a la carretera, yo voy delante. Nadie adelanta a una comitiva.'], prize: [['respect', 8], ['perk', 'cortejo']] },
        uno: { note: 'Hiciste un viaje en coche fúnebre y no te vio nadie.', mood: 'neutral', say: ['Como quiera. Ha sido un placer, y mire que en mi trabajo eso no se dice.', 'Le he hablado de usted a una prima. No se preocupe, está viva.'], prize: [['respect', 5], ['cash', 300], ['contact', 1]] },
      },
    },
    {
      id: 'plante', era: [1, 2], respect: 225, who: 'ms_macarena', title: 'Tu gente quiere hablar',
      when: (state) => (state.henchmen || []).length >= 3,
      hola: ['Hola. Soy Macarena, la hermana de uno de los tuyos. Me han elegido portavoz porque fui a la universidad. Una tarde.', 'Tu gente quiere hablar contigo. Han hecho una lista. Está plastificada.'],
      opts: [
        yes('A ver esa lista'),
        more('¿Y por qué no me lo dicen ellos?', ['Lo han intentado. Dicen que pones una cara y se les olvida.', 'Por eso la han plastificado.']),
        no('Ahora no es buen momento', 'Eso es el punto tres de la lista. Os espero.'),
      ],
      steps: {
        start: {
          do: 'ask', task: 'Decide qué le contestas a tu gente.',
          say: ['Punto uno, un microondas. Punto dos, un día libre que se llame «día libre». Punto tres, que escuches.', 'Y hay un punto cuatro, escrito a mano: que quien manda baile en la cena.'],
          opts: [
            { id: 'todo', label: 'Que sí a todo', cost: 600, go: 'cena', moral: 5 },
            { id: 'negociar', label: 'Microondas sí. Lo demás, ya veremos', stat: 'labia', base: 0.5, go: 'cena', bad: ['Han votado y ha salido que no. Han votado con los pies.', 'Queda el sí a todo o el no a todo.'] },
            { id: 'nada', label: 'Aquí no se negocia', go: 'plante', moral: -5 },
          ],
        },
        cena: {
          do: 'scene', path: ['cena_1', 'cena_2'], art: 'mesa', place: 'La cena de tu gente', hours: [20, 27], energy: 12, label: 'Sentarte a la mesa', next: 'fin:banda',
          task: 'Ve a la cena de tu gente, a partir de las 20:00.',
          say: ['Han llorado con el microondas. Lo han puesto donde estaba el santo.', 'Esta noche hay cena, a partir de las ocho. Y hay baile. Punto cuatro.'],
          lose: ['La cena se ha acabado antes del postre. Mañana repetimos, que ha sobrado de todo.'],
        },
        plante: {
          do: 'wait', mins: 720, next: 'vuelta', task: 'Tu gente está de brazos cruzados. A ver quién cede.',
          say: ['Pues se han sentado. Todos. En el suelo, en fila y con los brazos cruzados.', 'Trabajan igual, pero mirándote.'],
        },
        vuelta: {
          do: 'ask', task: 'Tu gente sigue sentada. Decide si cedes.',
          say: ['Siguen ahí. Uno ha hecho una pancarta con tu cara. Está bastante lograda.', 'Última oferta: solo el microondas.'],
          opts: [
            { id: 'micro', label: 'Venga, el microondas', cost: 150, go: 'fin:micro' },
            { id: 'firme', label: 'Ni microondas ni nada', hint: 'No les va a gustar', go: 'fin:firme', moral: -4 },
          ],
        },
      },
      ends: {
        banda: { note: 'Hubo cena, hubo baile y tu gente todavía lo cuenta.', mood: 'happy', say: ['Nadie se acuerda de la lista. Han enmarcado una foto tuya bailando y la han puesto encima del microondas.', 'Dicen que contigo van a donde haga falta. Y que no vuelvas a bailar.'], prize: [['crew', 15], ['respect', 10], ['perk', 'cenas']] },
        micro: { note: 'Todo se arregló con un microondas.', mood: 'neutral', say: ['Microondas aceptado. Se han levantado todos a la vez y uno se ha mareado.', 'Es un principio.'], prize: [['crew', 5], ['respect', 4]] },
        firme: { note: 'Tu gente se levantó del suelo sin decir nada.', mood: 'angry', say: ['Han vuelto al trabajo. Nadie ha dicho nada, y eso es lo malo.', 'Yo que tú dormiría con un ojo abierto. Es broma. Casi.'], prize: [['crew', -8], ['respect', 8]] },
      },
    },
    {
      id: 'inspector', era: [1, 2], respect: 240, who: 'ms_quesada', title: 'Cuatro sillas',
      hola: ['Inspección municipal. Me llamo Quesada.', 'Su local figura como «almacén de sillas». He mirado por la ventana y he contado cuatro. Le haré una visita.'],
      opts: [
        yes('Aquí le esperamos'),
        more('¿Cuántas sillas hacen falta?', ['Para un almacén de sillas, más de cuatro.']),
        no('Se ha equivocado de puerta', 'No suelo. Volveré a llamar.'),
      ],
      steps: {
        start: {
          do: 'heat', max: 25, next: 'visita', task: 'Que en comisaría no se hable de ti: baja el calor al 25 % o menos.',
          say: ['Antes de una visita llamo siempre a comisaría, por si les suena la dirección. Es una costumbre.', 'Si no les suena, voy yo solo y con un bolígrafo.'],
        },
        visita: {
          do: 'scene', path: ['silla_1', 'silla_2'], art: 'puerta', place: 'Tu local, con cuarenta sillas', hours: [9, 20], energy: 10, label: 'Abrirle la puerta', next: 'sello',
          task: 'Recibe a Quesada en tu local, entre las 9:00 y las 20:00.',
          say: ['He llamado a comisaría. No les suena. Me extraña, pero lo apunto.', 'Paso hoy, en horario de oficina.'],
          lose: ['He tenido que irme con muchas preguntas y pocas sillas. Son 600 € de sanción, y mañana vuelvo.'], fine: 600,
        },
        sello: {
          do: 'ask', task: 'Decide qué le propones a Quesada.',
          say: ['He visto sillas. Muchas. Y una puerta que usted no ha mencionado.', 'Llevo treinta años poniendo sellos y mi jefe se va a jubilar con el mérito. ¿Usted qué me propone?'],
          opts: [
            { id: 'soplo', label: 'Que el mérito sea suyo: hay un almacén de Los Perros', hint: 'A Los Perros no les va a gustar', go: 'fin:ascenso' },
            { id: 'sobre', label: 'Una silla con un sobre debajo', cost: 800, go: 'fin:sobre' },
            { id: 'nada', label: 'Que ponga el sello y se vaya a casa', stat: 'labia', base: 0.42, go: 'fin:sello', bad: ['Me iría encantado. Pero es que la puerta zumba.', 'Piense otra cosa.'] },
          ],
        },
      },
      ends: {
        ascenso: { note: 'Quesada ascendió a costa de Los Perros.', mood: 'happy', say: ['Me han hecho una foto con un trofeo que no era mío. Soy jefe de servicio.', 'Su almacén de sillas queda registrado, sellado y olvidado. Buenas tardes.'], prize: [['respect', 8], ['faction', 'perros', -10], ['perk', 'licencia']] },
        sobre: { note: 'Tu almacén de sillas tiene licencia.', mood: 'neutral', say: ['Muy cómoda, la silla.', 'Licencia concedida. Si alguien pregunta, venden ustedes al por mayor.'], prize: [['respect', 3], ['perk', 'licencia']] },
        sello: { note: 'Le sacaste el sello a Quesada hablando.', mood: 'neutral', say: ['Treinta años, y es la primera vez que alguien me manda a casa y le hago caso.', 'Sellado. He cenado a las ocho. No recordaba lo que era.'], prize: [['respect', 12], ['perk', 'licencia']] },
      },
    },
    {
      id: 'perfume', era: [1, 2, 3], respect: 250, who: 'ms_basilio', title: 'Huele a problema',
      when: (state) => IC.Lab.isOpen(state),
      hola: ['Basilio, perfumista. Tres premios, dos divorcios y ninguna idea desde 2019.', 'Quiero un perfume que huela a verano y a problema. Me han dicho que lo segundo lo tiene usted.'],
      opts: [
        yes('Hablemos de negocios'),
        more('¿Un perfume? ¿Legal?', ['Completamente. Eso es lo que lo hace tan raro.', 'Usted pone el olor y yo pongo un frasco que cuesta más que lo de dentro.']),
        no('No es lo mío', 'Eso me dijo mi segunda mujer. Le dejo mi número.'),
      ],
      steps: {
        start: {
          do: 'lab', n: 2, next: 'flor', task: 'Que tu laboratorio saque 2 lotes, de lo que sea: Basilio quiere ver cómo trabajáis.',
          say: ['Primero necesito saber si su laboratorio es serio. Dos lotes, de lo que quieran.', 'No me cuenten qué es. Yo solo miro si alguien lleva la bata abrochada.'],
        },
        flor: {
          do: 'bring', g: 50, tier: 2, unit: 1.2, label: 'Mandarle la flor', next: 'nombre', task: 'Mándale a Basilio 50 g de hierba buena o mejor.',
          say: ['Batas abrochadas y nadie sin cejas. Impecable.', 'Ahora, cincuenta gramos de la buena. La mala huele a tristeza, y de eso ya tengo una línea entera.'],
        },
        nombre: {
          do: 'ask', task: 'Decide el trato con Basilio.',
          say: ['He llorado dos veces. Es el mejor olor que he hecho en mi vida.', 'Solo falta cerrar las cuentas. Y ponerle nombre.'],
          opts: [
            { id: 'parte', label: 'Una parte de cada frasco, y que lleve mi nombre', hint: 'Dinero cada mañana', go: 'fin:nombre' },
            { id: 'golpe', label: 'Todo ahora y sin nombres', hint: '2.200 € de una vez', go: 'fin:golpe' },
          ],
        },
      },
      ends: {
        nombre: { note: 'Hay un perfume con tu nombre en los escaparates.', mood: 'happy', say: ['Lo ha pedido una actriz. No sabe qué es, solo que le ha entrado hambre.', 'Cada mañana recibirá su parte. En un sobre perfumado, faltaría más.'], prize: [['respect', 6], ['perk', 'perfume']] },
        golpe: { note: 'Vendiste el olor de tu local.', mood: 'neutral', say: ['Aquí tiene. No es romántico, pero se gasta igual.', 'Lo he llamado «Trastero». Se está vendiendo muy bien.'], prize: [['cash', 2200], ['respect', 3]] },
      },
    },
    {
      id: 'pueblo', era: [1, 2, 3], respect: 270, who: 'ms_visita', title: 'Un pueblo con sitio',
      hola: ['Soy Visitación, alcaldesa de Villaseca de Arriba. Somos treinta y uno. Treinta y dos si baja el pastor.', 'Nos han quitado el bus, el médico y la cobertura. Le escribo desde lo alto de un depósito de agua. Pero nos sobra una cosa: sitio donde no mira nadie.'],
      opts: [
        yes('Siga, siga'),
        more('¿Y cómo ha dado conmigo?', ['Un sobrino mío trabaja en la ciudad y dice que usted entiende de plantas. Aquí también cultivamos, pero pepinos.', 'Y el pepino está a veinte céntimos.']),
        no('Eso queda muy lejos', 'Eso mismo dijo el médico.'),
      ],
      steps: {
        start: {
          do: 'bring', g: 120, tier: 1, unit: 1.1, label: 'Mandárselo a Visitación', next: 'cosecha', task: 'Prepara 120 g que no sean de los malos para Villaseca.',
          say: ['Aquí todo se vota. Mande una muestra para treinta y uno, que lo queremos pensar bien.', 'Se la pagamos, que en este pueblo no se debe nada a nadie.'],
        },
        cosecha: {
          do: 'crop', n: 2, tier: 2, next: 'fiestas', task: 'Saca 2 cosechas buenas o mejores: en el pueblo toman nota.',
          say: ['Treinta votos a favor y uno que se durmió con la mano levantada. Cuenta como sí.', 'Ahora, enséñenos. Saque dos cosechas buenas y mi sobrino toma apuntes.'],
        },
        fiestas: {
          do: 'scene', path: ['pueblo_1', 'pueblo_2'], art: 'parque', place: 'Las fiestas de Villaseca', hours: [11, 26], energy: 14, label: 'Subir al pueblo', next: 'trato',
          task: 'Sube a las fiestas de Villaseca y que nadie mire detrás del cementerio.',
          say: ['Ya está plantado, detrás del cementerio. Da al sur y esos vecinos no protestan.', 'Pero son las fiestas y nos han mandado dos agentes de la capital. Venga, que nosotros mentimos fatal.'],
          lose: ['Los agentes se han quedado a dormir. Mañana sigue la fiesta. Suba otra vez.'],
        },
        trato: {
          do: 'ask', task: 'Decide cómo os repartís el campo.',
          say: ['Se han ido con dos quesos y sin mirar nada.', 'Hagamos cuentas. El pueblo pone el campo y las manos. ¿Cómo lo repartimos?'],
          opts: [
            { id: 'bus', label: 'A medias, y el bus vuelve al pueblo', cost: 700, go: 'fin:bus', moral: 7 },
            { id: 'campo', label: 'Yo vendo la primera cosecha y os paso lo vuestro', go: 'fin:campo' },
          ],
        },
      },
      ends: {
        bus: { note: 'Villaseca vuelve a tener bus y tú tienes un campo.', mood: 'happy', say: ['Ha venido el bus. Se ha bajado un médico y lo hemos abrazado entre todos. Estaba asustadísimo.', 'Le hemos puesto su nombre a la fuente. Cada semana le mandamos lo suyo.'], prize: [['respect', 16], ['perk', 'campo']] },
        campo: { note: 'Tienes un campo detrás de un cementerio.', mood: 'neutral', say: ['Trato hecho. Aquí tiene lo de la primera cosecha.', 'Cada semana le mandamos lo suyo. Los pepinos van de regalo, que no los quiere nadie.'], prize: [['cash', [0, 600, 1300, 2200]], ['respect', 5], ['perk', 'campo']] },
      },
    },
    {
      id: 'gines', era: [1, 2], respect: 290, who: 'ms_gines', title: 'La deuda del local',
      hola: (q) => [
        q.marks.libreta ? 'Tienes algo mío: una libreta con tapas negras. No la quiero de vuelta. Te la voy a cobrar.' : q.marks.portada || q.marks.ceniza ? 'Por tu culpa pasé un invierno muy largo. He tenido tiempo de pensar en ti.' : 'No nos conocemos. Me llamo Ginés y presto dinero. A veces, sin que me lo pidan.',
        'Le he comprado a tu casero lo que le debían. El local donde riegas tus macetas ahora me lo debes a mí. Son 3.000 €.',
      ],
      opts: [
        yes('Hablemos'),
        more('¿Y eso está escrito en algún sitio?', ['En tres papeles. Y tengo dos sobrinos que saben leer.', 'Bueno, uno.']),
        no('Ponte a la cola', 'Me gusta la cola. Siempre avanza.'),
      ],
      steps: {
        start: {
          do: 'ask', task: 'Decide qué haces con la deuda de Don Ginés.',
          say: ['No tengo prisa. Pero cada día que pasa miro tu cerradura y pienso en cambiarla.'],
          opts: [
            { id: 'papeles', label: 'Quiero ver esos papeles', hint: 'Los guarda una gestoría', go: 'papeles' },
            { id: 'gente', label: 'Que lo decida el barrio', hint: 'Mucha gente se acuerda de ti y de él', go: 'barrio', if: ['ceniza', 'portada'] },
            { id: 'pagar', label: 'Toma los 3.000 € y no vuelvas', cost: 3000, go: 'fin:pagado' },
          ],
        },
        papeles: {
          do: 'scene', path: ['gestoria_1', 'dentro', 'gestoria_2'], art: 'fachada', place: 'Gestoría Morales e Hijos', hours: [20, 30], energy: 16, label: 'Entrar en la gestoría', next: 'cara',
          task: 'Busca los papeles del local en la gestoría, de noche.',
          say: ['¿Los papeles? Están donde tienen que estar, en la gestoría Morales. Abren de nueve a dos.'],
          lose: ['Me ha llamado Morales. Dice que anoche hubo ratas. Ratas grandes.', 'Los papeles siguen allí. Mi paciencia, menos.'],
        },
        barrio: {
          do: 'sell', g: 150, next: 'todos', task: 'Que tu gente corra la voz mientras vende: 150 g.',
          say: ['¿El barrio? El barrio firma donde yo le digo.', 'Pregunta, pregunta. Ya me contarás.'],
        },
        todos: {
          do: 'scene', path: ['gines_1', 'gines_2'], help: 0.15, helpText: 'Hay treinta vecinos en la puerta', art: 'puerta', place: 'Tu local', hours: [10, 24], energy: 12, label: 'Abrirle la puerta', next: 'final',
          task: 'Recibe a Don Ginés en tu local, con medio barrio en la puerta.',
          say: ['¿Qué hace la panadera delante de mi coche? ¿Y toda esa gente?', 'Voy para allá. Esto lo arreglo yo en cinco minutos.'],
          lose: ['Hoy has tenido suerte de que me doliera la espalda. Mañana traigo dos sobrinos y una faja.'],
        },
        cara: {
          do: 'scene', path: ['gines_1', 'gines_2'], art: 'puerta', place: 'Tu local', hours: [10, 24], energy: 12, label: 'Abrirle la puerta', next: 'final',
          task: 'Recibe a Don Ginés en tu local, con el papel falso en la mano.',
          say: ['Me dicen que tienes una copia de algo. No me gusta la gente que lee.', 'Voy a verte. Y voy con la familia.'],
          lose: ['Hoy has tenido suerte de que me doliera la espalda. Mañana traigo dos sobrinos y una faja.'],
        },
        final: {
          do: 'ask', task: 'Decide qué pasa con Don Ginés.',
          say: ['Me has dejado sin papeles, sin bar y sin sobrinos. El pequeño se ha apuntado a pastelería.', '¿Y ahora qué?'],
          opts: [
            { id: 'fuera', label: 'Ahora te vas con lo puesto', hint: 'El barrio lo va a celebrar', go: 'fin:fuera' },
            { id: 'cuentas', label: 'Ahora trabajas para mí', hint: 'Cobra mejor que nadie. No caerá bien', go: 'fin:cuentas', moral: -6 },
          ],
        },
      },
      ends: {
        pagado: { note: 'Le pagaste a Don Ginés y se fue.', mood: 'neutral', say: ['Un placer. Toma, los tres papeles. Uno es la receta de las lentejas, me he equivocado de carpeta.', 'No volverás a verme. A no ser que necesites dinero.'], prize: [['respect', 2]] },
        fuera: { note: 'Don Ginés se fue del barrio con lo puesto.', mood: 'angry', say: ['Muy bien. He dejado las llaves del bar en la barra.', 'Han aplaudido cuando me subía al bus. Al conductor le ha hecho muchísima gracia.'], prize: [['respect', 24], ['clients', 6], ['crew', 5]] },
        cuentas: { note: 'Don Ginés ahora cobra para ti.', mood: 'neutral', say: ['Cuarenta años siendo jefe para acabar con nómina. Y con vacaciones, que no sé ni qué se hace.', 'Mañana empiezo. Sé quién te debe y dónde desayuna.'], prize: [['respect', 6], ['perk', 'cuentas']] },
      },
    },

    // --- ERA III ---
    {
      id: 'boda', era: [2, 3], respect: 0, who: 'ms_estrella', title: 'Trescientos invitados',
      hola: ['Soy Estrella. Mi madre manda en el puerto y mi novio es de Los Perros. Nos casamos este sábado.', 'Hay trescientos invitados que no se soportan. Necesito a alguien que no sea de nadie.'],
      opts: [
        yes('Enhorabuena. ¿Qué necesitas?'),
        more('¿No sería más fácil fugarse?', ['Lo pensamos. Pero mi madre controla los barcos y su padre, las carreteras.', 'Y ya hemos pagado la tarta.']),
        no('Yo a las bodas no voy', 'Es de noche, hay barra libre y puede acabar en guerra. Piénsatelo.'),
      ],
      steps: {
        start: {
          do: 'bring', g: 250, tier: 2, unit: 1.3, label: 'Mandarlo a la finca', next: 'fiesta', task: 'Manda 250 g de hierba buena o mejor para los invitados de Estrella.',
          say: ['Primero, que se relajen antes del aperitivo. Todos. Los trescientos.', 'Doscientos cincuenta gramos de la buena. Paga mi madre, así que no regatees a la baja.'],
        },
        fiesta: {
          do: 'scene', path: ['boda_1', 'boda_2', 'boda_3'], art: 'mesa', place: 'Una finca con vistas a dos bandas', hours: [18, 30], energy: 20, pass: 0.95, label: 'Entrar en la boda', next: 'tarta',
          task: 'Que la boda de Estrella no acabe en guerra. Empieza a las 18:00.',
          say: ['Mi tío lleva una hora riéndose con un salero. Funciona.', 'Empieza a las seis. Ponte algo bonito y lleva zapatos con los que se pueda correr.'],
          lose: ['Hemos parado la boda en el segundo plato. El tercero volaba.', 'Repetimos mañana. El cura dice que es la primera vez que hace dos partes.'],
        },
        tarta: {
          do: 'ask', task: 'Decide a quién le das el primer trozo.',
          say: ['Nos hemos casado. Estoy llorando y no es por la cebolla.', 'Queda la tarta. El primer trozo lo reparte quien no es de ninguna familia. Te están mirando los trescientos.'],
          opts: [
            { id: 'puerto', label: 'Para tu madre', hint: 'Los del Puerto te lo agradecen', go: 'fin:puerto' },
            { id: 'perros', label: 'Para su padre', hint: 'Los Perros te lo agradecen', go: 'fin:perros' },
            { id: 'novia', label: 'Para ti, que te casas tú', stat: 'labia', base: 0.45, go: 'fin:novia', bad: ['Bonito. Pero siguen mirando el cuchillo. Elige a alguien, por favor.'] },
          ],
        },
      },
      ends: {
        puerto: { note: 'El primer trozo fue para la jefa del Puerto.', mood: 'happy', say: ['Mi madre ha sonreído. La última vez fue en 2011.', 'Dice que en el puerto tienes sitio. Los de enfrente han dicho otra cosa.'], prize: [['cash', 3000], ['respect', 12], ['faction', 'puerto', 20], ['faction', 'perros', -8]] },
        perros: { note: 'El primer trozo fue para el padre del novio.', mood: 'happy', say: ['Mi suegro se lo ha comido con las manos y te ha guiñado un ojo. Eso, en su familia, es un contrato.', 'A mi madre se le pasará. En unos años.'], prize: [['cash', 3000], ['respect', 12], ['faction', 'perros', 20], ['faction', 'puerto', -8]] },
        novia: { note: 'El primer trozo fue para la novia y nadie pudo enfadarse.', mood: 'happy', say: ['Silencio. Tres segundos. Y luego han aplaudido los dos lados a la vez, que no lo había visto nadie.', 'Si tenemos perro, le ponemos tu nombre.'], prize: [['cash', 3000], ['respect', 20], ['faction', 'puerto', 10], ['faction', 'perros', 10]] },
      },
    },
    {
      id: 'jueza', era: [2, 3], respect: 0, after: 'boda', who: 'ms_aurora', title: 'El testigo del canario',
      hola: ['Soy Aurora Lamas, jueza. No cuelgue, que no es una trampa. Aunque es justo lo que diría si lo fuera.', 'Tengo un caso contra La Firma y un testigo que no llega vivo al juzgado si lo llevan los de siempre.'],
      opts: [
        yes('¿Y por qué yo?'),
        more('¿Cómo sé que no es una trampa?', ['No lo sabe. Yo tampoco sé si usted va a venderme al testigo.', 'En eso se basa la confianza, creo.']),
        no('Con jueces no trato', 'Es lo más sensato que he oído hoy. Le dejo unos días para arrepentirse.'),
      ],
      steps: {
        start: {
          do: 'heat', max: 30, next: 'viaje', task: 'Baja el calor al 30 % o menos: nadie puede ir detrás de ti ese día.',
          say: ['Porque La Firma vigila a los policías, a los fiscales y a mi peluquera. A usted todavía no.', 'Pero necesito que tampoco le siga la policía. Enfríe un poco las cosas y le digo la hora.'],
        },
        viaje: {
          do: 'scene', path: ['testigo_1', 'coche', 'testigo_2'], art: 'parque', place: 'De la estación al juzgado', hours: [5, 13], energy: 18, label: 'Recoger al testigo', next: 'oferta',
          task: 'Lleva al testigo de la estación al juzgado, por la mañana.',
          say: ['Bien. Se llama Eladio y llega en el tren de primera hora.', 'Lleva un canario. No pregunte. O pregunte, da igual, no lo sabe nadie.'],
          lose: ['Eladio se ha vuelto a la estación. Dice que el canario no canta y que es mala señal.', 'Mañana hay otro tren.'],
        },
        oferta: {
          do: 'ask', task: 'Decide si Eladio llega a declarar.',
          say: ['Está en mi despacho, tomando chocolate. El canario ha cantado.', 'Me consta que La Firma le ha ofrecido a usted 6.000 € por que mañana Eladio se quede dormido. Le agradecería que me dijera qué va a hacer.'],
          opts: [
            { id: 'declara', label: 'Que declare', hint: 'La Firma no lo va a olvidar', go: 'fin:declara', moral: 10 },
            { id: 'duerme', label: 'Mañana se va a quedar dormido', hint: '6.000 €', go: 'fin:duerme', moral: -15 },
          ],
        },
      },
      ends: {
        declara: { note: 'Eladio declaró, con canario y todo.', mood: 'happy', say: ['Ha declarado tres horas. El canario ha constado en acta.', 'No le voy a dar las gracias por escrito. Pero en este juzgado hay papeles que se traspapelan, y los suyos van a ser de esos.'], prize: [['respect', 22], ['heat', -30], ['faction', 'firma', -18], ['perk', 'toga']] },
        duerme: { note: 'Eladio se quedó dormido el día del juicio.', mood: 'angry', say: ['El testigo no se ha presentado. Usted sabrá.', 'Me he quedado con el canario.'], prize: [['cash', 6000], ['faction', 'firma', 18]] },
      },
    },

    // --- ERA IV ---
    {
      id: 'faro', era: [3], respect: 0, who: 'ms_baltasar', title: 'El barco que no existe',
      hola: ['Capitán Baltasar. Capitán de nada, desde que mi barco se hundió en los papeles.', 'En los papeles, digo. El barco está perfectamente. Flota, tiene cocina y no existe para nadie.'],
      opts: [
        yes('Siga hablando'),
        more('¿Cómo se hunde un barco en los papeles?', ['Con un sello, dos testigos y un primo en el seguro.', 'Lo difícil fue llorar en la oficina.']),
        no('No me gusta el mar', 'A mí tampoco. Por eso quiero volver a tierra con dinero.'),
      ],
      steps: {
        start: {
          do: 'tons', n: 2, next: 'noche', task: 'Ten 2 toneladas listas para exportar.',
          say: ['Un barco así solo se puede usar una vez al año, y hay que llenarlo bien.', 'Dos toneladas. Cuando las tenga, yo pongo la luna nueva.'],
        },
        noche: {
          do: 'scene', path: ['faro_1', 'faro_2', 'faro_3'], art: 'muelles', place: 'El muelle viejo', hours: [21, 30], energy: 22, pass: 0.95, label: 'Subir a bordo', next: 'faro',
          task: 'Carga el barco de Baltasar en el muelle viejo, de noche.',
          say: ['Luna nueva. No se ve ni la gorra.', 'Muelle viejo, después de las nueve. Traiga calzado que no resbale y a nadie que cante.'],
          lose: ['Hemos vuelto con la carga intacta y el orgullo mojado.', 'Mañana tampoco hay luna. Bueno, un poquito.'],
        },
        faro: {
          do: 'ask', task: 'Decide qué hacéis con el barco.',
          say: ['Entregado. Ni una luz, ni una radio, ni un delfín.', 'El barco es suyo si lo quiere. O lo hundimos de verdad, cobramos el seguro otra vez y aquí paz.'],
          opts: [
            { id: 'quedar', label: 'Me lo quedo', hint: 'Más toneladas para tus envíos', go: 'fin:quedar' },
            { id: 'hundir', label: 'Húndalo', hint: '15.000 € de una vez', go: 'fin:hundir' },
          ],
        },
      },
      ends: {
        quedar: { note: 'Tienes un barco que no existe.', mood: 'happy', say: ['Bien. No le ponga nombre, que da mala suerte y deja rastro.', 'Lleva dentro tres toneladas de un amigo que ya no las necesita. Son suyas.'], prize: [['cash', 6000], ['tons', 3], ['respect', 20]] },
        hundir: { note: 'El barco que no existía ahora no existe de verdad.', mood: 'neutral', say: ['Glup. Tres minutos ha tardado. He llorado, y esta vez sin ensayar.', 'Aquí tiene su parte del seguro. El primo le manda recuerdos.'], prize: [['cash', 15000], ['respect', 12]] },
      },
    },
  ];

  // =========================================================================
  // LOS FAVORES: cortos, con prisa y que se repiten con otra gente y otras cantidades
  // {n}, {g}, {sitio} y {pago} salen de core/quests.js.   days = cuánto tiempo tienes
  // =========================================================================
  const FAVORS = [
    {
      id: 'racha', era: [0], giver: 'proveedor', title: 'Una buena racha', days: 1.5, n: [8, 12, 16], step: { do: 'sell', task: 'Vende {n} g antes de que se acabe el plazo.' },
      hola: ['Me ha llegado género y necesito saber si contigo se mueve o se queda durmiendo.', 'Véndeme {n} g entre hoy y mañana, de lo que sea y a quien sea, y me acuerdo de ti.'],
      si: 'Dalo por hecho', no: 'Ahora no puedo prometerte nada', vale: 'Así me gusta. Cuento los gramos, ¿eh?', pasa: 'Tranquilidad. Se lo digo a otra persona.',
      fin: ['Lo has movido. Y sin llamar la atención, que es lo difícil.', 'Toma, para que pruebes lo bueno.'], tarde: ['Se ha pasado el plazo. No pasa nada, pero me lo apunto.'],
      prize: [['gift', 'buena', 3], ['dealer', 7], ['respect', 2]],
    },
    {
      id: 'ruido', era: [0, 1, 2, 3], giver: 'op_vecina', title: 'Menos ruido', days: 2, when: (state) => state.heat >= 22, max: (state) => (state.era > 0 ? 15 : 8), step: { do: 'heat', task: 'Baja el calor al {max} % o menos.' },
      hola: ['Ha pasado un coche azul tres veces por la calle y no buscaba aparcamiento.', 'Baja un poco el ruido estos días, que me vas a llenar el portal de uniformes.'],
      si: 'Me quedo en casa y punto', no: 'Tengo mucho que hacer', vale: 'Eso es. Una siesta y un caldo.', pasa: 'Pues luego no me digas que no te avisé.',
      fin: ['Hoy no ha pasado ni uno. He dormido diez minutos seguidos.', 'Mientras tanto he ido apuntando a qué horas pasan. Toma.'], tarde: ['Siguen pasando. Ahora hasta me saludan.'],
      prize: [['rounds', 3], ['respect', 2]],
    },
    {
      id: 'cumple', era: [0], giver: 'cliente', title: 'Un regalo de cumpleaños', days: 2, n: [2, 3], step: { do: 'bring', tier: 2, unit: 1.5, zone: 'cliente', task: 'Llévale {n} g de algo bueno o mejor a {sitio}.', label: 'Dárselo' },
      hola: ['Oye, es el cumpleaños de mi hermana y quiero quedar bien. Pero bien de verdad.', '¿Me consigues {n} g de algo bueno? Te lo pago mejor que nunca.'],
      si: 'Te lo consigo', no: 'Ahora no tengo nada así', vale: 'Eres lo más. Estaré por {sitio} estos dos días.', pasa: 'Bueno, le regalo unos calcetines.',
      fin: ['Le ha encantado. Dice que es el mejor regalo desde la bici.', 'Te debo una. Y ella también.'], tarde: ['Ya ha pasado el cumpleaños. Le regalé unos calcetines.'],
      prize: [['giver', 12], ['respect', 2]],
    },
    {
      id: 'manos', era: [0, 1], giver: 'op_rubia', title: 'Hacen falta manos', days: 2.5, n: [2], step: { do: 'jobs', task: 'Acaba {n} encargos del móvil, los que quieras.' },
      hola: ['Me han preguntado por ti en la mesa. No sé qué contestar.', 'Hazme {n} encargos bien hechos estos días, del tablón que quieras, y contesto que sí.'],
      si: 'Hecho', no: 'Ahora no me da la vida', vale: 'Reparto y miro.', pasa: 'Pues contesto que no.',
      fin: ['He contestado que sí. Y ha caído algo de la mesa para ti.'], tarde: ['He contestado que ya veremos.'],
      prize: [['cash', [70, 260, 0, 0]], ['respect', 3]],
    },
    {
      id: 'planta', era: [0, 1, 2], giver: 'nico_growshop', title: 'Una para el escaparate', days: 6, when: (state) => IC.Rooms.level(state, 'lights', 'indoor') > 0 && IC.Rooms.level(state, 'pots', 'indoor') > 0, step: { do: 'crop', n: 1, tier: 2, task: 'Saca una cosecha buena o mejor.' },
      hola: ['Tengo un cliente que dice que en esta ciudad no se cultiva nada decente.', 'Sácame una cosecha buena y le enseño la foto. Con marco.'],
      si: 'Dile que vaya buscando pared', no: 'Ahora tengo el armario parado', vale: 'Se la va a comer. La foto, digo.', pasa: 'Le enseño una mía, entonces. De hace años.',
      fin: ['Se ha quedado mirando la foto diez minutos. Me ha comprado cuatro macetas.', 'Pásate, que te he guardado una cosa.'], tarde: ['El cliente se ha ido a otra tienda. A la de enfrente. Que vende peces.'],
      prize: [['fert', 2], ['seed', 'cara', 1], ['respect', 2]],
    },
    {
      id: 'madrugada', era: [0], giver: 'ms_abel', title: 'La última vuelta', days: 2, when: (state, q) => !!q.perks.bus, n: [6, 8], step: { do: 'sell', night: true, task: 'Vende {n} g de noche, entre las 21:00 y las 6:00.' },
      hola: ['Llevo el bus lleno de gente que sale tarde y me preguntan a mí. ¡A mí!', '¿Puedes moverte tú por la noche? Con {n} g se quedan contentos y yo conduzco tranquilo.'],
      si: 'Esta noche salgo', no: 'Esta semana duermo', vale: 'Te llevo yo. Pero no canto por encargo.', pasa: 'Qué envidia.',
      fin: ['Vuelta entera sin una pregunta. He podido oír la radio.', 'Los de la última fila han hecho una colecta. Toma.'], tarde: ['Nada, que me han vuelto a preguntar a mí.'],
      prize: [['cash', [45, 0, 0, 0]], ['respect', 2]],
    },
    {
      id: 'insomnio', era: [0], giver: 'op_vecina', title: 'Cuatro noches sin dormir', days: 2, n: [2, 3], step: { do: 'bring', tier: 1, lineage: 'indica', unit: 1.2, zone: 'piso', task: 'Llévale a la vecina {n} g de una índica que no sea mala. Vive en tu portal.', label: 'Dárselo' },
      hola: ['Cuatro noches sin dormir. He contado ovejas, coches y las veces que sales.', '¿Tienes {n} g de lo que da sueño? Te lo pago, que una tiene su pensión.'],
      si: 'Se lo subo', no: 'Ahora no me queda', vale: 'Déjalo en el felpudo y toca dos veces.', pasa: 'Pues nada. A contar coches.',
      fin: ['Once horas. Once. Me ha despertado el camión de la basura y le he dado las gracias.', 'Te he apuntado lo que vi antes de dormirme.'], tarde: ['Déjalo. Me he puesto un documental de cangrejos.'],
      prize: [['rounds', 2], ['respect', 2]],
    },
    {
      id: 'papeletas', era: [0], giver: 'ba_paquita', title: 'Papeletas para la campana', days: 2, n: [4, 5, 6], step: { do: 'clients', task: 'Haz {n} pases y reparte de paso las papeletas de doña Paquita.' },
      hola: ['Corazón, me quedan papeletas del jamón y ya me esquivan por la calle.', 'Tú que ves a tanta gente, ¿me las repartes? Con {n} personas arreglo la campana.'],
      si: 'Deme el taco', no: 'Esta semana no puedo', vale: 'Toma. Y sonríe, que se venden mejor.', pasa: 'Pues las vendo en la farmacia, que ahí no se escapan.',
      fin: ['¡Todas! Hasta el del banco ha comprado. Te he hecho croquetas.', 'Y he hablado bien de ti donde tenía que hablar.'], tarde: ['Ya ha sido el sorteo. Me ha tocado a mí, que tenía todas las que sobraban.'],
      prize: [['heat', -8], ['respect', 3]],
    },
    {
      id: 'sofa', era: [0], giver: 'cliente', title: 'Un sofá y un cuarto piso', days: 2, step: { do: 'go', zone: 'cliente', hours: [10, 21], task: 'Ayuda a subir el sofá: está en {sitio}, de 10:00 a 21:00.', label: 'Echar una mano' },
      hola: ['Oye, esto no es de lo tuyo. Me han regalado un sofá y el ascensor no quiere saber nada.', '¿Me echas una mano? Yo pongo el sofá, los refrescos y la culpa.'],
      si: 'Voy', no: 'Tengo la espalda fatal', vale: 'Estoy en {sitio} hasta las nueve. Es verde. No tiene pérdida.', pasa: 'Pues lo subo por la ventana. Ya te contaré.',
      fin: ['Cuatro pisos, dos rodillas y una lámpara. Pero está arriba.', 'Alguien del tercero te ha visto en la escalera y me ha pedido tu número. Para lo tuyo, ¿eh?'], tarde: ['Ya está. Se ha quedado a vivir en el rellano del segundo.'],
      prize: [['giver', 12], ['contact', 1]],
    },
    {
      id: 'torneo', era: [0], giver: 'ms_tomas', title: 'Torneo en el billar', days: 2, when: (state, q) => !!q.perks.billar, n: [10, 14], step: { do: 'sell', task: 'Vende {n} g mientras dura el torneo.' },
      hola: ['Hay torneo y viene gente de tres barrios. Preguntan más por ti que por las mesas.', 'Si estos días mueves {n} g, los tengo contentos y jugando hasta tarde.'],
      si: 'Ahí estaré', no: 'Esta semana no llego', vale: 'He comprado tiza. De la cara.', pasa: 'Pues les pongo la radio.',
      fin: ['Lleno tres noches. He vendido hasta la tiza.', 'Esto es lo tuyo.'], tarde: ['Se han ido a los bolos. A los bolos.'],
      prize: [['cash', [80, 0, 0, 0]], ['respect', 3]],
    },
    {
      id: 'club', era: [1, 2, 3], giver: 'ms_ramiro', title: 'El club de los que entienden', days: 6, when: (state, q) => !!q.perks.semillas, n: [2], step: { do: 'crop', tier: 2, task: 'Saca {n} cosechas buenas o mejores.' },
      hola: ['He abierto un club de jubilados que entienden de esto. Somos cuatro y discutimos mucho.', 'Necesito {n} cosechas buenas de tu casa para que se callen un rato.'],
      si: 'Que vayan sacando las gafas', no: 'Ahora no me comprometo', vale: 'Uno ya ha dicho que en su época era mejor. En su época no había.', pasa: 'Entonces seguimos con el dominó.',
      fin: ['Se han callado. Uno ha llorado, pero ese llora con todo.', 'Te hemos guardado en la lata unas que no están a la venta.'], tarde: ['Han vuelto a discutir. Uno se ha ido al club de enfrente, que es de petanca.'],
      prize: [['seed', 'cara', 2], ['fert', 2], ['respect', 3]],
    },
    {
      id: 'modelico', era: [1, 2, 3], giver: 'ms_quesada', title: 'Un local modélico', days: 2.5, when: (state, q) => !!q.perks.licencia && state.heat >= 25, max: () => 18, step: { do: 'heat', task: 'Baja el calor al {max} % o menos.' },
      hola: ['Mi jefe quiere visitar un local modélico y he dicho el suyo. No sé por qué. Se me ha escapado.', 'Necesito la calle tranquila: que el calor no pase del {max} %.'],
      si: 'Cuente con ello', no: 'Dígale que estamos de obras', vale: 'Gracias. Y las sillas, bien rectas.', pasa: 'Le llevaré a una ferretería. También tiene sillas.',
      fin: ['Ha dicho «así da gusto» y ha pedido la marca de las sillas.', 'Le he puesto a usted la nota más alta del distrito.'], tarde: ['Le he enseñado una ferretería. Le ha encantado.'],
      prize: [['heat', -10], ['cash', [0, 200, 400, 700]], ['respect', 3]],
    },
    {
      id: 'cata', era: [1, 2, 3], giver: 'ms_elvira', title: 'Una cata sin nombres', days: 4, when: (state, q) => q.done.some((x) => x.id === 'copa') && IC.Breed.list(state).length > 0, n: [20, 30, 40], big: true, step: { do: 'bring', tier: 1, own: true, unit: 1.6, task: 'Mándale a Elvira {g} de una variedad tuya que no sea mala.', label: 'Mandárselo' },
      hola: ['Tengo una cata con gente que paga por no decir cómo se llama.', 'Quieren {g} de una variedad que no esté en ninguna tienda. O sea, de las tuyas.'],
      si: 'Te la preparo', no: 'Ahora no tengo de las mías', vale: 'Perfecto. Yo pongo las servilletas.', pasa: 'Les daré té. Alguno no lo notará.',
      fin: ['Han pedido el nombre por escrito y lo han enmarcado. El de la hierba, no el suyo.'], tarde: ['Les di té. Dos no lo han notado.'],
      prize: [['fame', 8], ['respect', 4]],
    },
    {
      id: 'pepino', era: [1, 2, 3], giver: 'ms_visita', title: 'La feria del pepino', days: 3, when: (state, q) => !!q.perks.campo, n: [50, 80, 110], big: true, step: { do: 'bring', tier: 1, unit: 1.25, task: 'Manda a Villaseca {g} que no sean de los malos.', label: 'Mandarlo' },
      hola: ['Es la feria del pepino y este año vienen de otros pueblos. Por el pepino, no, claro.', 'Lo de nuestro campo ya se lo hemos mandado a usted. ¿Nos presta {g}?'],
      si: 'Van para allá', no: 'Este año no puedo', vale: 'Le guardo sitio en la mesa de los pepinos.', pasa: 'Pues que se coman el pepino.',
      fin: ['Cuatrocientas personas. No sabíamos que cabían.', 'Ha ganado el pepino del pastor. Nadie se acuerda de por qué.'], tarde: ['Ya ha pasado la feria. Han sobrado todos los pepinos.'],
      prize: [['respect', 5]],
    },
    {
      id: 'desguace', era: [1, 2, 3], giver: 'beto_desguace', title: 'Turno doble en el desguace', days: 2.5, n: [40, 60, 80], big: true, step: { do: 'bring', tier: 1, unit: 1.15, task: 'Mándale a Beto {g} que no sean de los malos.', label: 'Mandárselo' },
      hola: ['Tengo a doce personas a turno doble y la máquina de café rota.', 'Mándame {g} de algo decente y te los pago bien. Es eso o arreglar la máquina.'],
      si: 'Te los mando', no: 'Ahora me haría falta aquí', vale: 'Oído. Que toquen el claxon dos veces.', pasa: 'Pues arreglo la máquina.',
      fin: ['Ha llegado todo. Han desmontado un camión en una tarde y se han reído todo el rato.'], tarde: ['Déjalo. Al final arreglé la máquina de café.'],
      prize: [['cash', [0, 150, 300, 500]], ['respect', 3]],
    },
    {
      id: 'reservado', era: [1, 2, 3], giver: 'sandro_guante', title: 'Un reservado exigente', days: 2.5, n: [30, 50, 70], big: true, step: { do: 'bring', tier: 2, unit: 1.3, task: 'Mándale a Sandro {g} de hierba buena o mejor.', label: 'Mandárselo' },
      hola: ['Esta semana tengo un reservado con gente que huele la copa antes de beber.', '{g}, de la buena. Si se nota que no lo es, me lo notan a mí.'],
      si: 'La tendrás', no: 'De la buena no me sobra', vale: 'Perfecto. Con guantes, a ser posible.', pasa: 'Lástima. Les pondré música.',
      fin: ['Han preguntado de dónde sale. He dicho que de un sitio con mucha luz.'], tarde: ['El reservado fue anoche. Les puse música.'],
      prize: [['respect', 4]],
    },
    {
      id: 'calle', era: [1, 2, 3], giver: 'op_portero', title: 'Que se note que estáis', days: 2, n: [150, 200, 250], big: true, step: { do: 'sell', task: 'Que tu gente venda {g} antes de que se acabe el plazo.' },
      hola: ['Hay gente nueva mirando la calle. De las que miran para quedarse.', 'Que los tuyos vendan {g} estos dos días. Si os ven trabajar, se van solos.'],
      si: 'Nos van a ver', no: 'No quiero llamar la atención', vale: 'Yo me pongo en la puerta y cuento.', pasa: 'Tú mandas. Yo solo miro.',
      fin: ['Se han ido. Uno me preguntó si hacía falta gente.', 'Los del bar han puesto algo para tu caja.'], tarde: ['Siguen ahí. Han pedido la carta.'],
      prize: [['cash', [0, 300, 500, 800]], ['crew', 3], ['respect', 3]],
    },
    {
      id: 'lotes', era: [1, 2, 3], giver: 'vero_quimica', title: 'Dos lotes seguidos', days: 4, when: (state) => IC.Lab.isOpen(state) && state.henchmen.some((h) => h.role === 'quimico'), n: [2], step: { do: 'lab', task: 'Que tu laboratorio saque {n} lotes.' },
      hola: ['He apostado con un colega a que tu laboratorio no se para ni un día.', '{n} lotes seguidos. Si gano, te mando la mitad de lo apostado.'],
      si: 'Aquí no se para nadie', no: 'Lo tenemos parado', vale: 'Bien. Cronometro.', pasa: 'Entonces no apuesto.',
      fin: ['He ganado. Eran cajas de material, no dinero. Mejor para ti.'], tarde: ['He perdido. Me debes una disculpa y cuatro cajas.'],
      prize: [['mat', 6], ['respect', 3]],
    },
    {
      id: 'muelles', era: [2, 3], giver: 'op_estibadora', title: 'Para los del turno de noche', days: 3, n: [100, 150, 200], big: true, step: { do: 'bring', tier: 1, unit: 1.2, task: 'Manda a los muelles {g} que no sean de los malos.', label: 'Mandarlo' },
      hola: ['Cuarenta personas descargando de noche y el puerto les da una manta por cabeza.', 'Manda {g} de algo decente. Aquí nos acordamos de quién manda cosas y de quién manda mantas.'],
      si: 'Va para allá', no: 'Este mes no puedo', vale: 'Muelle tres. Pregunta por mí.', pasa: 'Pues mantas.',
      fin: ['Han descargado un barco entero cantando. Mal, pero cantando.', 'En el puerto se habla bien de ti.'], tarde: ['Ya está descargado. Con mantas.'],
      prize: [['faction', 'puerto', 6], ['respect', 4]],
    },
  ];

  // =========================================================================
  // LAS ESCENAS (se juegan con core/jobs.js)
  // =========================================================================
  const MOMENTS = {
    // --- El taller de Remedios ---
    taller_1: {
      text: 'La ventana cede con un suspiro. Dentro hay veinte mesas tapadas con sábanas y un maniquí que te mira.',
      opts: [
        o('astucia', 'Buscar la mesa por el color del hilo', 0.6, r('Mesa siete, hilo granate. Debajo pone «Reme» con tiza.', 0.5, -3), r('Todas tienen hilo granate. Era el color de la casa.', 0.2, 10, { mins: 12 })),
        o('fuerza', 'Apartar mesas hasta dar con ella', 0.57, r('La séptima. Pesa como un piano, pero es la séptima.', 0.5, 6, { energy: -5 }), r('Vuelcas el maniquí. El maniquí vuelca todo lo demás.', 0.2, 22)),
        s('Ir mesa por mesa con la luz del móvil', r('Polvo, alfileres y, al final, la suya.', 0.28, 8, { mins: 20 })),
      ],
    },
    taller_2: {
      text: 'La tienes en brazos: hierro macizo de hace sesenta años. Por la persiana entra la luz de un coche que acaba de parar.',
      opts: [
        o('astucia', 'Taparte con una sábana y hacer de mesa', 0.57, r('El de la linterna cuenta veintiuna mesas. Se encoge de hombros.', 0.55, -6), r('Las mesas no estornudan.', 0.2, 26)),
        o('fuerza', 'Sacarla por la ventana de un tirón', 0.52, r('Sale ella y sales tú. En ese orden.', 0.6, 5, { energy: -6 }), r('Se queda atascada. Tú también, un rato.', 0.25, 22, { energy: -6 })),
        s('Dejarla en el patio y volver a por ella', r('Falta el pedal. Ya aparecerá.', 0.3, 5, { mins: 25 })),
      ],
    },
    // --- La libreta de Don Ginés ---
    libreta_1: {
      text: 'La trastienda huele a sopa y a puros. En el estante de arriba hay tres cajas iguales.',
      opts: [
        o('astucia', 'Mirar cuál no tiene polvo', 0.62, r('La del medio está como nueva. Alguien la abre todos los días.', 0.5, -3), r('No tiene polvo ninguna. Es un bar limpísimo.', 0.2, 10, { mins: 8 })),
        o('fuerza', 'Subirte al barril y bajar las tres', 0.56, r('Las tres debajo del brazo, como quien compra churros.', 0.5, 5), r('El barril estaba vacío y rueda. Tú también.', 0.2, 24)),
        s('Abrirlas una a una', r('Puros, más puros y una goma roja.', 0.28, 8, { mins: 15 })),
      ],
    },
    libreta_2: {
      who: 'ms_gines',
      text: 'La tienes: tapas negras, goma roja. Y alguien se está limpiando los zapatos en el felpudo.',
      opts: [
        o('labia', 'Decirle que vienes a pedir un préstamo', 0.52, r('Te ofrece silla, café y un veinte por ciento. Dices que te lo piensas y sales con la libreta en la cintura.', 0.6, -5), r('«A estas horas no presto. A estas horas cobro».', 0.2, 24)),
        o('astucia', 'Salir por el ventanuco del baño', 0.56, r('Cabes. Por poco, pero cabes.', 0.55, 4), r('No cabes. Casi, pero no.', 0.2, 26)),
        s('Esconderla en la olla y volver al alba', r('Huele a puerro para siempre, pero se lee.', 0.3, 5, { mins: 40 })),
      ],
    },
    // --- El bingo de Encarna ---
    bingo_1: {
      text: 'Sesenta personas, un bombo de los años setenta y nadie respira. El cuñado canta el doce. En la bola pone veintiuno.',
      opts: [
        o('astucia', 'Fijarte en qué manga se guarda las bolas', 0.6, r('La izquierda. Siempre la izquierda. Se lo dices a Encarna al oído bueno.', 0.45, -3), r('En las dos. Es un profesional.', 0.2, 10)),
        o('labia', 'Pedirle que enseñe cada bola', 0.6, r('Sesenta personas dicen «eso, eso». Ahora las enseña una a una.', 0.45, 0, { respect: 1 }), r('Las enseña. Muy deprisa y muy lejos.', 0.2, 12)),
        s('Marcar tú tres cartones a la vez', r('Te bailan los números, pero vas al día.', 0.28, 3)),
      ],
    },
    bingo_2: {
      text: 'A Encarna le falta uno, el setenta y siete. El cuñado lo ha visto, y el setenta y siete no sale. Carmen te da con el bastón.',
      opts: [
        o('fuerza', 'Tropezar con el bombo', 0.55, r('Ruedan noventa bolas. La primera que se para es el setenta y siete.', 0.55, 5), r('Ruedan noventa bolas y tú encima.', 0.2, 20)),
        o('astucia', 'Mirar debajo de su silla', 0.57, r('Ahí está, pegado con un chicle. Lo levantas para que lo vea todo el mundo.', 0.55, 0, { respect: 1 }), r('Hay un chicle. Solo un chicle.', 0.2, 12)),
        s('Pedir un descanso', r('Van cuarenta personas al baño. Cuando vuelven, el cuñado ha perdido el hilo.', 0.3, 0, { mins: 15 })),
      ],
    },
    bingo_3: {
      text: 'La del bar se para en mitad del salón. «Aquí huele raro», dice, y mira a cinco señoras que se ríen de una servilleta.',
      opts: [
        o('labia', 'Echarle la culpa al ambientador', 0.57, r('Huele el ambientador, asiente y lo tira a la basura.', 0.55, -4), r('El ambientador lo compra ella. Se ofende muchísimo.', 0.2, 22)),
        o('astucia', 'Repartir caramelos de menta', 0.6, r('Sesenta personas con un caramelo en la boca. Ya solo huele a menta.', 0.55, 0), r('Eran del año pasado. Ahora huele raro y sabe raro.', 0.2, 14)),
        s('Señalar el techo', r('Miran todos. Había una gotera. La arreglan mañana.', 0.3, 0)),
      ],
    },
    // --- El repaso de Iván ---
    examen_1: {
      who: 'ms_ivan',
      text: '«Pregunta uno. ¿Cuándo se puede registrar una bolsa?». Iván te mira. Tú miras tu bolsa.',
      opts: [
        o('astucia', 'Contestar con un ejemplo inventado', 0.6, r('«Imagina que alguien, que no soy yo…». Lo apunta todo. Dice que así sí se entiende.', 0.5, -3), r('Demasiados detalles. Iván ha dejado de escribir.', 0.2, 14)),
        o('labia', 'Pedirle que te lo explique a ti', 0.6, r('Lo explica de maravilla. No se había dado cuenta de que se lo sabía.', 0.5, 0), r('Lo explica al revés. Tú lo sabes, y se te nota.', 0.2, 10)),
        s('Mirar las respuestas del final', r('Es la be. Siempre es la be.', 0.28, 0)),
      ],
    },
    examen_2: {
      who: 'ms_ivan',
      text: 'Al otro lado de la pared zumba tu armario. Iván levanta la cabeza. «¿Eso no es en tu casa?».',
      opts: [
        o('labia', '«Es la nevera, que es de segunda mano»', 0.57, r('Te cuenta que la de sus padres sonaba igual. Igual, igual.', 0.55, -4), r('«La mía también, y no suena». Os quedáis escuchando las dos.', 0.2, 20)),
        o('astucia', 'Convertirlo en una pregunta del examen', 0.56, r('«Ruido sospechoso. ¿Qué haces?». «Pedir permiso al vecino». «Permiso denegado». Se parte de risa.', 0.6, 0), r('«Llamar a la puerta», dice. Y se levanta.', 0.2, 22)),
        s('Subir la música', r('Pasodobles. Se los sabe todos. Se os va media hora.', 0.3, 0, { mins: 30 })),
      ],
    },
    // --- El billar de Tomás ---
    billar_1: {
      who: 'ms_sobrino',
      text: 'Son dos, con la misma chaqueta y la misma cara. «El viernes era ayer», dice uno. No era ayer.',
      opts: [
        o('labia', 'Jugárselo todo a una partida', 0.55, r('No saben jugar, pero son orgullosos. Aceptan delante de todos.', 0.5, 0), r('Aceptan. Traían su propio taco, en un estuche.', 0.2, 14)),
        o('fuerza', 'Ponerte delante de la caja', 0.55, r('No te mueves ni un centímetro. Ellos sí.', 0.5, 6, { respect: 1 }), r('Te mueven entre los dos, como a un armario.', 0.2, 20)),
        s('Dejar que cuenten lo que hay', r('Once euros y un botón. Cuentan dos veces.', 0.25, 4, { mins: 10 })),
      ],
    },
    billar_2: {
      who: 'ms_sobrino',
      text: 'El más alto coge un taco y lo parte con la rodilla. Tomás se pone blanco: era el bueno.',
      opts: [
        o('fuerza', 'Partir tú otro, y mejor', 0.53, r('Con una mano. El de la chaqueta mira a su hermano y su hermano mira la puerta.', 0.65, 6, { respect: 1 }), r('No se parte. Te duele la rodilla y se te nota.', 0.2, 16, { hurt: true })),
        o('astucia', 'Apagar la luz: tú conoces el sitio', 0.57, r('Dos golpes, un «ay» y la puerta. Cuando enciendes, solo queda una chaqueta.', 0.6, 3), r('Tú también te has dado con la mesa dos.', 0.25, 18)),
        s('Darles lo de la máquina de tabaco', r('Se llevan veinte euros y un paquete vacío. De momento.', 0.3, 0, { cash: -20 })),
      ],
    },
    // --- La fiesta de Radio Escalera ---
    fiesta_1: {
      text: 'Doscientas personas, un generador y dos altavoces que eran de una iglesia. Todo el mundo te busca a la vez.',
      opts: [
        o('labia', 'Poner orden: una fila, como en la pescadería', 0.6, r('Hay quien coge número. Nadie sabe de dónde lo ha sacado.', 0.45, -3), r('Ahora hay cuatro filas y ninguna es la tuya.', 0.2, 14)),
        o('astucia', 'Moverte y no estar nunca en el mismo sitio', 0.6, r('Quien te necesita te encuentra. Quien te busca, no.', 0.45, -5), r('Te has perdido tú. Hay mucho humo.', 0.2, 10, { mins: 10 })),
        s('Atender solo a quien conoces', r('Pocos, pero contentos.', 0.28, 4)),
      ],
    },
    fiesta_2: {
      text: 'El generador tose. Si se para la música, doscientas personas se van a acordar de que hace frío.',
      opts: [
        o('fuerza', 'Arrancarlo a mano', 0.56, r('A la tercera ruge. Te aplaude hasta el humo.', 0.5, 0, { energy: -5 }), r('Te quedas con la cuerda en la mano. Solo la cuerda.', 0.2, 12, { energy: -5 })),
        o('conduccion', 'Enchufarlo todo a una furgoneta', 0.56, r('Mientras no pares el motor, hay fiesta. No lo paras.', 0.5, 3), r('Era la furgoneta de los helados. Suena otra música.', 0.25, 14)),
        s('Pedirle a Noa que hable', r('Habla once minutos sin respirar. Nadie se va, nadie baila.', 0.28, 0, { mins: 11 })),
      ],
    },
    fiesta_3: {
      who: 'ms_noa',
      text: 'Luces azules al otro lado del río. «Tienes lo que tarda un coche en dar la vuelta», dice Noa, y te pasa el micro.',
      opts: [
        o('labia', 'Pedir que salgan andando y en silencio', 0.55, r('Doscientas personas de puntillas. Es lo más raro que has visto nunca.', 0.6, -10, { respect: 1 }), r('Alguien grita «¡silencio!» y todos gritan «¡chist!».', 0.25, 26)),
        o('astucia', 'Dejar la música puesta y vaciar por detrás', 0.58, r('Cuando llegan, los altavoces bailan solos.', 0.6, -5), r('Por detrás hay un río. Nadie se acordaba.', 0.25, 22)),
        s('Que cada cual corra', r('Corren todos. Alguno todavía corre.', 0.3, 12)),
      ],
    },
    // --- La Copa del Barrio ---
    copa_1: {
      text: 'Tres jurados, tres sillas y un silencio de examen. La primera huele, la segunda apunta y el tercero se ha dormido.',
      opts: [
        o('labia', 'Contarles de dónde sale', 0.57, r('Les hablas de los padres, de los nombres y de las noches sin dormir. La segunda deja el boli y escucha.', 0.5, 0), r('Se te mezclan los abuelos con los primos. El árbol acaba en un cactus.', 0.2, 6)),
        o('astucia', 'Abrir el frasco cuando se abra la puerta', 0.57, r('La corriente hace el resto. El que dormía sonríe sin abrir los ojos.', 0.5, 0), r('La corriente se la lleva entera. Huele muy bien el pasillo.', 0.2, 6)),
        s('Dejar que hable la planta', r('Habla bajito, pero la entienden.', 0.32, 0)),
      ],
    },
    copa_2: {
      who: 'ms_lino',
      text: 'Lino ha ganado los tres últimos años. Pasa junto a la mesa, sonríe y, cuando se aparta, las etiquetas ya no están donde estaban.',
      opts: [
        o('astucia', 'Reconocer la tuya con los ojos cerrados', 0.56, r('A la primera. Lino deja de sonreír.', 0.55, 0, { respect: 2 }), r('Señalas un frasco con seguridad. Era orégano, de adorno.', 0.15, 10)),
        o('labia', 'Pedir que lo caten todo otra vez, a ciegas', 0.54, r('«Me parece justo», dice la primera. A Lino le parece fatal.', 0.55, 0), r('«¿Está diciendo que no sabemos?». Estabas diciendo eso.', 0.2, 10)),
        s('Cambiarlas tú delante de todos', r('Se ríen. Punto para ti y medio para él.', 0.32, 4)),
      ],
    },
    // --- La tele en tu local ---
    tele_1: {
      text: 'El presentador entra de espaldas, hablando a la cámara. A la derecha, el sofá. A la izquierda, la puerta de los focos, que brilla por debajo.',
      opts: [
        o('astucia', 'Poner la alfombra contra la puerta', 0.59, r('La luz desaparece. El presentador elogia la alfombra.', 0.45, -4), r('La alfombra se ilumina por abajo. «¡Qué idea!», dice el presentador.', 0.2, 16)),
        o('labia', 'Llevarlo del brazo hasta el sofá', 0.59, r('Se sienta, llora un poco y ya no se levanta.', 0.45, 0), r('Es de los que hablan andando. Anda hacia la izquierda.', 0.2, 16)),
        s('Poner a toda tu gente delante', r('Todos en fila, sonriendo. Parece la foto de una boda.', 0.28, 4)),
      ],
    },
    tele_2: {
      text: 'La cámara que vuela se mete sola por el pasillo. Quien la maneja se está comiendo un bocadillo.',
      opts: [
        o('fuerza', 'Cazarla con un cojín', 0.55, r('Un golpe limpio. Cae en blando y sigue grabando el techo.', 0.5, 4), r('Fallas. El cojín sale en todos los planos.', 0.2, 20)),
        o('conduccion', 'Coger el mando y sacarla tú', 0.56, r('Pasillo, giro en la cocina y la aparcas en la mesa. Te aplauden.', 0.5, 0, { respect: 2 }), r('Giras a la derecha. Era la otra derecha.', 0.2, 22)),
        s('Apagar la luz del pasillo', r('Graba cuatro minutos de negro. Lo llaman «atmósfera».', 0.3, 3)),
      ],
    },
    tele_3: {
      text: '«¿Y a qué se dedican ustedes?», pregunta el presentador. Hay once personas, cuatro cámaras y tu gente mirando al suelo.',
      opts: [
        o('labia', '«A la restauración»', 0.57, r('«¿De muebles?». «De ánimos». Se lo quedan de título.', 0.6, 0, { respect: 2 }), r('«¿Y la cocina?». Buena pregunta.', 0.25, 20)),
        o('astucia', '«¿Y usted? ¿Es feliz?»', 0.57, r('Silencio. Llora el presentador y llora el del sofá. Nadie repite la pregunta.', 0.6, -3), r('«Sí», dice. Y espera.', 0.25, 16)),
        s('Señalar el sofá y emocionarte', r('Funciona. A quien llora no se le pregunta nada.', 0.32, 0)),
      ],
    },
    // --- La cena de tu gente ---
    cena_1: {
      text: 'Una mesa larga, ensaladilla para un regimiento y tu gente sin saber si puede empezar. Te miran a ti. Tú miras la ensaladilla.',
      opts: [
        o('labia', 'Brindar por cada uno, de memoria', 0.6, r('Te sabes el nombre de todos y el de sus madres. Alguien se suena con el mantel.', 0.5, 0, { respect: 2 }), r('Te has dejado a uno. Era el de la pancarta.', 0.2, 12)),
        o('fuerza', 'Abrir el melón de un golpe', 0.58, r('En dos mitades perfectas. Se rompe el hielo y se rompe el melón.', 0.5, 0), r('El melón rueda por toda la mesa. Termina en la ensaladilla.', 0.2, 10)),
        s('Servirles tú', r('Nadie sabe dónde mirar. Repiten todos.', 0.3, 0, { mins: 15 })),
      ],
    },
    cena_2: {
      text: 'Alguien sube la música y se hace un corro. Punto cuatro. Te toca bailar.',
      opts: [
        o('conduccion', 'Dejarte llevar por los pies', 0.57, r('No se sabe qué has bailado, pero ha sido contigo hasta el final.', 0.6, 0, { respect: 3 }), r('Tus pies y tú habéis ido a sitios distintos.', 0.25, 12)),
        o('astucia', 'Sacar a bailar al más tímido', 0.59, r('Resulta que baila como nadie. Tú solo tienes que girar.', 0.6, 0), r('Resulta que no era timidez, era criterio. Os caéis los dos.', 0.25, 12)),
        s('Hacer la conga', r('Da tres vueltas al local y sale a la calle. Vuelve con más gente.', 0.32, 4)),
      ],
    },
    // --- El coche de Amparo ---
    coche_1: {
      text: 'El coche no pasa de sesenta. Detrás se ha formado una cola de doce coches, todos muy respetuosos.',
      opts: [
        o('conduccion', 'Indicarle el camino viejo', 0.6, r('Tres curvas, un olivar y nadie detrás.', 0.45, -5, { mins: 8 }), r('El camino viejo ahora es un campo de girasoles.', 0.2, 14, { mins: 20 })),
        o('labia', 'Saludar a todos con la cabeza', 0.6, r('Os adelantan de uno en uno, quitándose la gorra.', 0.45, -3), r('Uno se emociona y os sigue. Quiere dar el pésame.', 0.2, 12)),
        s('Seguir a cuarenta, como manda la tradición', r('Se hace largo. Para todos.', 0.25, 4, { mins: 25 })),
      ],
    },
    coche_2: {
      who: 'op_patrulla',
      text: 'Un control. El agente se quita la gorra y se acerca a la ventanilla. «Lo siento mucho. ¿Quién era?».',
      opts: [
        o('labia', '«Mi tía Angustias. Noventa y seis años»', 0.57, r('Se santigua, corta el tráfico y os escolta hasta el cruce.', 0.6, -10), r('«¿Angustias la del estanco? ¡Si la he visto esta mañana!».', 0.15, 28)),
        o('astucia', 'No contestar y mirar al infinito', 0.58, r('Te pone la mano en el hombro. «Pasen, pasen».', 0.55, -5), r('Mira hacia donde miras tú. Hacia las coronas.', 0.2, 22)),
        s('Dejar que hable Amparo', r('Le explica los precios de este año. El agente os deja ir enseguida.', 0.3, 4)),
      ],
    },
    // --- El inspector y las sillas ---
    silla_1: {
      who: 'ms_quesada',
      text: 'Quesada saca un metro y mide una silla. La apunta. Mide otra. A tres pasos hay una puerta, y la puerta zumba.',
      opts: [
        o('astucia', 'Poner la cafetera a la vez que el extractor', 0.6, r('Zumba todo. Acepta el café y pide dos de azúcar.', 0.5, -4), r('Saltan los plomos. En la oscuridad, la puerta sigue zumbando.', 0.2, 18)),
        o('labia', 'Preguntarle por el metro', 0.58, r('Era de su padre. Te cuenta la vida de los dos, del padre y del metro.', 0.5, -3), r('«Es un metro». Sigue midiendo.', 0.2, 10)),
        s('Enseñarle las cuarenta, de una en una', r('En la veintiocho mira el reloj.', 0.28, 0, { mins: 30 })),
      ],
    },
    silla_2: {
      who: 'ms_quesada',
      text: '«¿Y ahí?». Señala la puerta con el boli. Detrás hay focos, macetas y alguien conteniendo la respiración.',
      opts: [
        o('labia', '«La caldera. ¿Trae usted mascarilla?»', 0.56, r('Da un paso atrás. Apunta «caldera» y lo subraya.', 0.5, -5), r('Trae mascarilla. Siempre lleva una.', 0.15, 24)),
        o('fuerza', 'Dejar caer una pila de sillas', 0.58, r('Doce sillas y un estruendo. Cuando acabáis de recogerlas, ya son las ocho.', 0.5, 4), r('Doce sillas y su zapato.', 0.2, 18)),
        s('Decir que la llave la tiene el casero', r('Apunta el teléfono del casero. Le falta un número.', 0.28, 6)),
      ],
    },
    // --- La gestoría ---
    gestoria_1: {
      text: 'Gestoría Morales e Hijos. Los expedientes llegan hasta el techo y el índice es una servilleta.',
      opts: [
        o('astucia', 'Buscar por fecha y no por nombre', 0.6, r('Marzo, tercera caja, debajo de un queso. Ahí está tu calle.', 0.5, -3), r('Marzo de otro siglo. Muy interesante, pero no.', 0.2, 10, { mins: 15 })),
        o('fuerza', 'Mover la estantería del fondo', 0.55, r('Detrás hay otra estantería. Esa sí.', 0.5, 6, { energy: -5 }), r('La estantería te mueve a ti.', 0.2, 26, { energy: -5 })),
        s('Leerlos por orden', r('Divorcios, lindes y una herencia de gallinas. A las dos horas, el tuyo.', 0.28, 6, { mins: 45 })),
      ],
    },
    gestoria_2: {
      who: 'op_vigilante',
      text: 'Es el contrato de tu local, con una firma que no es la de tu casero. Y es el vigilante, con un bocadillo que no pensaba compartir.',
      opts: [
        o('labia', 'Decirle que vienes de parte de Morales', 0.55, r('«¿A estas horas? Ese hombre no tiene vida». Te sujeta la puerta.', 0.6, -5), r('«Morales murió en enero». Silencio. Un silencio larguísimo.', 0.2, 28)),
        o('astucia', 'Sacarle una foto y dejarlo como estaba', 0.58, r('Clic. Cuando enciende la luz, tú ya eres un ruido en la escalera.', 0.55, 0), r('Clic. Con flash.', 0.25, 24)),
        s('Comprarle el bocadillo', r('Por ese dinero ni te ha visto ni ha cenado.', 0.3, 3, { cash: -15 })),
      ],
    },
    // --- Don Ginés en tu local ---
    gines_1: {
      who: 'ms_gines',
      text: 'Don Ginés ha traído su propia silla. La pone en medio de tu local y se sienta. «Yo de aquí me levanto con un cheque».',
      opts: [
        o('labia', 'Leer en voz alta la firma falsa', 0.57, r('Lees despacio. A la segunda línea ya no está tan cómodo.', 0.5, 0), r('Se sabe el papel mejor que tú. Te corrige una coma.', 0.2, 12)),
        o('fuerza', 'Levantarlo con silla y todo', 0.54, r('Pesa menos de lo que debe. Queda mirando a la pared.', 0.5, 8, { respect: 2 }), r('Los sobrinos levantan a la vez. Ahora está más alto.', 0.2, 20)),
        s('Ofrecerle café y dejarle hablar', r('Habla de su madre, de la guerra y del tipo de interés.', 0.28, 0, { mins: 20 })),
      ],
    },
    gines_2: {
      who: 'ms_sobrino',
      text: 'Los sobrinos miran el papel, miran a su tío y miran la puerta. Ninguno quiere ser el primero.',
      opts: [
        o('labia', 'Preguntarles cuánto les debe a ellos', 0.57, r('Se miran. Llevan cuatro años trabajando a cuenta de la herencia.', 0.6, 0, { respect: 2 }), r('Les debe mucho. Por eso no se pueden ir.', 0.2, 14)),
        o('astucia', 'Decir que hay una copia en el periódico', 0.57, r('«¿En cuál?». «En el de las peluquerías». Don Ginés se levanta despacio.', 0.6, 0), r('«Ese ya no lo lee nadie». Tiene razón, y duele.', 0.2, 14)),
        s('Esperar. El silencio también trabaja', r('Tres minutos. Uno de los sobrinos pide permiso para ir al baño y no vuelve.', 0.3, 0, { mins: 5 })),
      ],
    },
    // --- Villaseca ---
    pueblo_1: {
      text: 'La plaza: una orquesta de dos, un burro con sombrero y dos agentes preguntando qué hay detrás del cementerio.',
      opts: [
        o('labia', '«Detrás no hay nada. Por eso está detrás»', 0.58, r('Lo piensan. Lo piensan mucho. Asienten.', 0.5, -4), r('«¿Y delante?». Se ponen a andar.', 0.2, 18)),
        o('astucia', 'Hacerlos jurado del concurso de quesos', 0.58, r('Veintidós quesos. Desde el noveno ya no miran a ningún lado.', 0.5, 0, { mins: 15 }), r('Uno no tolera la leche. Sale a que le dé el aire, hacia el cementerio.', 0.2, 18)),
        s('Sacarlos a bailar con todo el pueblo', r('Bailan con Visitación, con su hermana y con el burro.', 0.3, 0, { mins: 20 })),
      ],
    },
    pueblo_2: {
      text: 'El burro se ha escapado. Va al trote hacia el cementerio y medio pueblo corre detrás. Los agentes, también.',
      opts: [
        o('fuerza', 'Agarrarlo del ramal', 0.55, r('Frena a dos metros de la tapia. Te mira. Os entendéis.', 0.6, 0, { energy: -5, respect: 2 }), r('Te arrastra treinta metros. Sois lo mejor de las fiestas.', 0.25, 18, { energy: -6 })),
        o('conduccion', 'Cortarle el paso con el tractor', 0.57, r('Lo cruzas en el camino y el burro frena en seco. «Qué manera de aparcar», dice un agente.', 0.6, 0), r('El tractor solo tiene marcha atrás. Nadie te lo había dicho.', 0.2, 16)),
        s('Tocar la campana de la comida', r('Dan la vuelta el burro, el pueblo y los agentes. En ese orden.', 0.32, 0, { mins: 10 })),
      ],
    },
    // --- La boda ---
    boda_1: {
      text: 'A la izquierda, trajes azul marino. A la derecha, chándales con corbata. En medio, el pasillo y tú.',
      opts: [
        o('astucia', 'Cambiar las tarjetas de las mesas', 0.58, r('Los que se odian acaban espalda con espalda. No se ven en toda la noche.', 0.45, 0), r('Has sentado juntos a los dos que se deben dinero.', 0.2, 18)),
        o('labia', 'Proponer el primer brindis', 0.57, r('«Por los que no han venido». Beben todos. Nadie pregunta por quién.', 0.45, 0, { respect: 2 }), r('«Por la familia». «¿Por cuál?», dice alguien.', 0.2, 18)),
        s('Servir lo tuyo antes que el vino', r('A la media hora hay dos enemigos comentando el mantel.', 0.3, 0, { mins: 15 })),
      ],
    },
    boda_2: {
      who: 'ms_estrella',
      text: 'El tío del novio saca a bailar a la madre de la novia. La última vez que se vieron fue en un juicio. Estrella te clava las uñas en el brazo.',
      opts: [
        o('fuerza', 'Meterte en medio y bailar con los dos', 0.55, r('Tres personas, un pasodoble y ningún herido.', 0.5, 0, { energy: -6 }), r('Te pisan los dos. Con intención.', 0.2, 16, { energy: -6 })),
        o('labia', 'Convencer a la orquesta de que toque algo lento', 0.57, r('Una balada de siete minutos. A la mitad están llorando los dos.', 0.5, 0), r('La orquesta es de Los Perros. Toca lo que quiere.', 0.2, 18)),
        s('Llevártelo a la barra', r('Te cuenta el juicio entero. Era inocente, dice. De eso.', 0.3, 0, { mins: 20 })),
      ],
    },
    boda_3: {
      text: 'El padrino encuentra una navaja dentro de la tarta. Era para cortarla, pero eso solo lo sabéis tú y el pastelero.',
      opts: [
        o('labia', 'Coger la navaja y cortar el primer trozo', 0.55, r('Cortas, sirves y sonríes. Trescientas personas vuelven a respirar.', 0.6, -5, { respect: 3 }), r('Cortas el mantel. Alguien ha sacado otra navaja, por no ser menos.', 0.25, 28)),
        o('astucia', 'Señalar al pastelero', 0.58, r('Sale, saluda y explica su técnica. Le contratan para dos bautizos.', 0.55, 0), r('El pastelero ya está en la carretera.', 0.25, 20)),
        s('Gritar «¡vivan los novios!»', r('Funciona siempre. Una vez.', 0.32, 5)),
      ],
    },
    // --- El testigo ---
    testigo_1: {
      who: 'ms_eladio',
      text: 'Eladio pesa ciento veinte kilos y abraza una jaula con un canario. «Sin él no declaro. Y con curvas, tampoco».',
      opts: [
        o('conduccion', 'Ir por la ronda, sin una sola curva', 0.58, r('Recto, suave y sin frenazos. El canario se duerme.', 0.5, -4), r('La ronda está en obras. El canario te mira muy serio.', 0.2, 16, { mins: 15 })),
        o('labia', 'Hablar con el canario', 0.57, r('Le cuentas el plan. Pía una vez. «Dice que vale», traduce Eladio.', 0.5, 0), r('«No le hable así, que se deprime».', 0.2, 10)),
        s('Pararos a desayunar', r('Tres tostadas, alpiste y un zumo. Ya se fía.', 0.28, 6, { mins: 30 })),
      ],
    },
    testigo_2: {
      text: 'Un coche gris. El mismo coche gris desde hace cuatro calles. El juzgado está a la vuelta.',
      opts: [
        o('conduccion', 'Meterte por el mercado a la hora de descarga', 0.55, r('Pasas entre dos camiones de lechugas. El gris se queda con las lechugas.', 0.6, 4), r('Las lechugas os las quedáis vosotros.', 0.25, 26)),
        o('astucia', 'Dejar a Eladio en la puerta de atrás y seguir con la jaula vacía', 0.57, r('Te siguen media hora. Cuando os paran, solo llevas alpiste.', 0.6, 0), r('Eladio no se separa de la jaula. Ni un segundo.', 0.2, 22)),
        s('Aparcar delante de comisaría y esperar', r('Se aburren antes que vosotros. Pero os han visto las caras.', 0.3, 8, { mins: 25 })),
      ],
    },
    // --- El barco ---
    faro_1: {
      who: 'ms_baltasar',
      text: 'Dos toneladas, una grúa que chirría y Baltasar contando en voz baja. «Si el capataz se despierta, somos pescadores».',
      opts: [
        o('fuerza', 'Cargar a mano, sin grúa', 0.55, r('Dos horas de espalda y ni un ruido.', 0.45, -6, { energy: -8 }), r('Al agua. Una caja. Y Baltasar detrás.', 0.2, 16, { energy: -8 })),
        o('astucia', 'Engrasar la grúa con aceite de las sardinas', 0.58, r('Va como la seda. Huele a merienda.', 0.45, 0), r('Vienen todos los gatos del puerto. Cantando.', 0.2, 20)),
        s('Cargar con cada golpe de campana', r('Una caja cada cuarto de hora. Muy bonito, muy lento.', 0.3, 0, { mins: 45 })),
      ],
    },
    faro_2: {
      text: 'El mar está como un plato y la radio del guardacostas suena demasiado cerca. Preguntan por un barco que no está en su lista.',
      opts: [
        o('labia', 'Contestar que vosotros tampoco lo veis', 0.55, r('«Recibido. Será la niebla». No hay niebla.', 0.5, -4), r('«¿Y quién es usted?». Buena pregunta en mitad del mar.', 0.2, 24)),
        o('conduccion', 'Apagar motores y dejarte llevar', 0.57, r('La corriente os pasa por detrás de su popa. Baltasar se quita la gorra.', 0.5, -5, { mins: 15 }), r('La corriente os lleva directos a ellos.', 0.2, 26)),
        s('Apagar la radio', r('Si no contestas, no existes. De momento.', 0.3, 10)),
      ],
    },
    faro_3: {
      text: 'El faro barre el agua cada doce segundos y la lancha que os espera está al otro lado de la luz.',
      opts: [
        o('conduccion', 'Cruzar entre dos vueltas del faro', 0.55, r('Once segundos. Baltasar abre un ojo y luego el otro.', 0.6, 0, { respect: 3 }), r('Trece segundos. Salís preciosos.', 0.25, 26)),
        o('astucia', 'Llamar al farero, que es primo de alguien', 0.56, r('El faro se funde un minuto. «Cosas de la bombilla».', 0.6, -5), r('Era primo del guardacostas.', 0.2, 28)),
        s('Esperar a que venga la lancha', r('Viene. Tarda, protesta y viene.', 0.32, 8, { mins: 30 })),
      ],
    },
  };
  // Sin pisar los momentos de otros sitios
  Object.keys(MOMENTS).forEach((k) => (IC.JobsData.MOMENTS[`ms_${k}`] = MOMENTS[k]));

  // Cómo se llama cada momento en la barra de arriba de la escena
  const SCENE_STEPS = { 2: ['Entrar', 'Rematar'], 3: ['Entrar', 'Imprevisto', 'Rematar'] };

  IC.QuestData = { PEOPLE, PERKS, STORIES, FAVORS, SCENE_STEPS };
})(window);
