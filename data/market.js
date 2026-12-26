// Imperio Criminal — data/market.js
// Lo que mueve los precios de la calle, y lo que se dice de ello. Las reglas están en core/market.js.
//
// KINDS[id]: size = lo que cambia el precio (0.13 = un 13 %; en negativo, baja), days = cuánto dura, w = lo que sale,
//   why = el motivo en pocas palabras, para la pantalla de Precios, who = quién lo puede contar en El Patio,
//   tales = [lo que cuenta, lo que dice al día siguiente si era verdad, y lo que dice si no lo era]
//   {s} es la variedad, siempre en femenino («la Thai»).
// TRUE[quién]: cuántas veces de cada cien acierta. En la pantalla se ve lo que lleva acertado, no este número.
// ASK[proveedor]: lo que contesta si le preguntas: up y down si es verdad (sube o baja), no si es mentira, dunno si no lo sabe.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const KINDS = {
    // =========================================================================
    // HACEN QUE SUBA
    // =========================================================================
    camion: {
      size: 0.13, days: 3, w: 3, why: 'Han parado un camión y no llega',
      who: ['ba_taxista', 'ba_repartidor', 'ba_grua', 'ba_mudanza', 'ba_pipas'],
      tales: [
        [
          'Han parado un camión en la rotonda. Iba cargado de {s}. El conductor insiste en que son geranios.',
          'Lo del camión era verdad. Hoy la {s} va carísima y a mí nadie me ha dado las gracias.',
          'Una cosa sobre el camión: eran geranios. Geranios de verdad. Perdón.',
        ],
        [
          'Quien estuviera esperando {s}, que espere sentado. El camión que la traía duerme hoy en el depósito.',
          'Os avisé del camión. Quien compró {s} ayer hoy ha dormido como un bebé.',
          'Han soltado el camión. Llevaba sandías. La {s} sigue costando lo mismo.',
        ],
        [
          'Tres patrullas alrededor de un camión. El perro policía se ha sentado delante y no hay quien lo mueva. Esta semana no va a haber {s}.',
          'El camión sigue ahí y el perro también. Ya casi no queda {s}, y la que queda se paga.',
          'El perro policía quería el bocadillo del conductor. De la {s} del camión, ni rastro: todo sigue igual.',
        ],
      ],
    },
    granizo: {
      size: 0.12, days: 4, w: 2, why: 'Una granizada se llevó un campo entero',
      who: ['ba_obrero', 'ba_ciclista', 'ba_corredor', 'ba_perro', 'ba_pipas'],
      tales: [
        [
          'Ha granizado en el pueblo de mi cuñado. Se ha quedado sin tomates y sin {s}. Los tomates le dan igual.',
          'Lo del granizo iba en serio. Mi cuñado llora por las esquinas y la {s} ha subido.',
          'Lo del granizo fueron cuatro gotas. La {s} está estupenda y mi cuñado es un exagerado.',
        ],
        [
          'Una granizada se ha llevado un campo entero a las afueras. Era todo {s}. El dueño dice que eran lechugas, pero lloraba demasiado.',
          'Ha subido la {s}, como dije. Al final el tiempo sí era un tema de conversación.',
          'El del campo a las afueras lloraba por las lechugas. Eran lechugas. La {s}, donde siempre.',
        ],
        [
          'Piedras como huevos esta mañana en el campo. No ha quedado ni una {s} de pie.',
          'Tras el granizo queda poca {s} y muy orgullosa. Mirad los precios.',
          'He ido a ver el campo y está perfecto. A la {s} no le pasa nada. Los huevos eran huevos.',
        ],
      ],
    },
    cancion: {
      size: 0.11, days: 4, w: 2, why: 'Se ha puesto de moda',
      who: ['ba_video', 'ba_musico', 'ba_orquesta', 'ba_grafitera', 'ba_tuno'],
      tales: [
        [
          'Hay una canción nueva que nombra la {s} once veces. Las he contado. Mañana la busca todo el barrio.',
          'Media ciudad tarareando la canción y la otra media buscando {s}. Os lo dije.',
          'La canción era de un anuncio de colchones. La {s} no salía. Oí lo que quise oír.',
        ],
        [
          'Un famoso ha dicho en directo que su favorita es la {s}. En mi grupo ya pregunta por ella hasta quien no fuma.',
          'La {s} está de moda desde lo del famoso. Yo la conocía de antes, que conste.',
          'El famoso ha pedido perdón y se ha borrado la cuenta. Con la {s} no ha pasado nada.',
        ],
        [
          'Sale la {s} en una serie. El protagonista ni la enciende, pero la mira muy bien.',
          'Desde la serie, todo el mundo quiere {s} y todo el mundo la mira igual que el protagonista.',
          'Han cancelado la serie en el segundo capítulo. La {s} se queda como estaba.',
        ],
      ],
    },
    boda: {
      size: 0.12, days: 2, w: 2, why: 'Se la han llevado toda para una fiesta',
      who: ['ba_fotografa', 'ba_vinos', 'ba_camarero', 'ba_vocal', 'ba_pipas'],
      tales: [
        [
          'Boda el sábado con trescientos invitados. Han encargado toda la {s} que había. En la lista pone «centros de mesa».',
          'No queda {s} ni en los cajones: se la ha llevado la boda. Los centros de mesa, preciosos.',
          'Se ha cancelado la boda. Queda {s} de sobra y tarta para ocho meses.',
        ],
        [
          'Se han llevado toda la {s} de la ciudad para una fiesta en una finca. Querían factura.',
          'Confirmado lo de la fiesta en la finca: la {s}, por las nubes. Los invitados, también.',
          'La fiesta de la finca era de la comunidad de regantes y han servido horchata. La {s}, donde siempre.',
        ],
        [
          'Hay un congreso de ingenieros en el hotel y han arrasado con la {s}. No te fíes nunca de alguien con acreditación.',
          'El congreso de ingenieros se ha quedado sin {s} y ha hecho una gráfica. El precio sube y luego sigue subiendo.',
          'Los ingenieros del congreso buscaban un cargador. De la {s} no han tocado nada.',
        ],
      ],
    },
    premio: {
      size: 0.11, days: 4, w: 2, why: 'Ha ganado un premio y todos la quieren',
      who: ['ba_sibarita', 'ba_vinos', 'ba_guiri', 'ba_guiri2', 'ba_encuesta'],
      tales: [
        [
          'La {s} ha ganado un premio en una feria de Ámsterdam. Le han dado hasta un diploma.',
          'Desde lo del premio, la {s} se cree alguien. Y quien la vende, más.',
          'El premio de Ámsterdam era a la mejor etiqueta. La {s} sigue costando igual, eso sí, muy bien etiquetada.',
        ],
        [
          'Una revista ha puesto la {s} la primera de su lista. La lista la ha hecho quien la vende, pero nadie lee la letra pequeña.',
          'La lista de la revista ha hecho efecto: la {s} ha subido en toda la ciudad.',
          'La lista de la revista era del año pasado. Con la {s} no ha cambiado nada.',
        ],
        [
          'Han votado la mejor del año y ha salido la {s}. Yo voté en blanco.',
          'La mejor del año ya cobra como la mejor del año. Hablo de la {s}.',
          'Repiten la votación: ha votado más gente de la que hay. La {s}, a su precio normal.',
        ],
      ],
    },

    // =========================================================================
    // HACEN QUE BAJE
    // =========================================================================
    barco: {
      size: -0.13, days: 3, w: 3, why: 'Ha llegado un barco lleno',
      who: ['ba_mozo', 'ba_repartidor', 'ba_taxista', 'ba_mudanza', 'ba_pipas'],
      tales: [
        [
          'Ha atracado un barco que venía muy hundido. Traía {s} como para regalar. Regalar no la van a regalar, pero casi.',
          'Con lo del barco, la {s} está por los suelos. Quien la tenga guardada, que respire hondo.',
          'El barco venía cargado de pienso. De la {s} olvidaos, que sigue igual.',
        ],
        [
          'Toda la noche descargando en el muelle: {s}, {s} y más {s}. Tengo la espalda fatal y sé cosas.',
          'Lo que os dije del muelle: {s} por todas partes. Ayer me ofrecieron en la cola del pan.',
          'Lo que descargaban en el muelle eran azulejos. Me lo ha dicho mi espalda. La {s}, sin cambios.',
        ],
        [
          'Han llegado tres contenedores de {s}. En el papel pone «té». Mucho té es eso.',
          'No era té. La {s} está tirada de precio y nadie en esta ciudad ha merendado.',
          'Pues los contenedores traían té. Té de verdad. Tengo una taza delante. La {s}, como estaba.',
        ],
      ],
    },
    balcones: {
      size: -0.11, days: 4, w: 2, why: 'Medio barrio la ha cosechado a la vez',
      who: ['ba_paquita', 'ba_portal', 'ba_perro', 'ba_lorero', 'ba_corredor'],
      tales: [
        [
          'Este año a todo el mundo le ha salido bien la {s}. Desde mi ventana cuento nueve balcones y un tendedero muy sospechoso.',
          'Con tanto balcón, la {s} ha bajado. Lo vi venir desde el mío.',
          'Falsa alarma con los balcones: era perejil. La {s}, como siempre.',
        ],
        [
          'Media ciudad está cosechando {s} a la vez. Anoche la calle olía a vacaciones.',
          'Hay tanta {s} que la usan de posavasos. Así va el precio.',
          'Lo que olía anoche era una barbacoa. La {s}, la de siempre y al precio de siempre.',
        ],
        [
          'En mi escalera hay tanta {s} que han pagado con ella la derrama del ascensor. No voy a dar nombres. Son del tercero.',
          'Los del tercero han llenado el barrio de {s}. El precio ha bajado. El ascensor, también, y no vuelve a subir.',
          'La derrama la han pagado en billetes, como todo el mundo. La {s}, sin novedad.',
        ],
      ],
    },
    calcetin: {
      size: -0.1, days: 3, w: 2, why: 'Corre por ahí una que sabe a calcetín',
      who: ['ba_sibarita', 'ba_camarero', 'ba_forzudo', 'ba_deportivas', 'ba_musico'],
      tales: [
        [
          'Ojo con la {s} que corre por ahí. Sabe a calcetín. A calcetín de deporte.',
          'Nadie quiere {s} después de lo del calcetín. La dejan casi regalada y ni así.',
          'Rectifico: la {s} está buenísima. El calcetín era mío.',
        ],
        [
          'He probado la {s} de esta semana y he acabado fregando el balcón para olvidarme del sabor.',
          'La fama de la {s} está por los suelos. El precio la ha acompañado. Mi balcón, reluciente.',
          'Lo de la {s} era cosa de una sola bolsa. El resto, perfecto y al mismo precio.',
        ],
        [
          'Se está hablando mal de la {s}. Cuatro personas me han dicho que pica y una se ha pasado a las infusiones.',
          'Lo de que la {s} pica ya lo sabe todo el mundo. Está más barata que la manzanilla.',
          'Ni picaba ni nada: habían cenado kebab. La {s} sigue a lo suyo.',
        ],
      ],
    },
    saldo: {
      size: -0.12, days: 2, w: 2, why: 'Alguien lo deja y la está liquidando',
      who: ['ba_portal', 'ba_trueque', 'ba_mudanza', 'ba_camarero', 'ba_pipas'],
      tales: [
        [
          'Uno que yo me sé lo deja y se va a vivir al mar. Vende toda la {s} que le queda a mitad de precio.',
          'El que se va al mar ha soltado toda la {s} de golpe. Precio de risa en todas partes.',
          'Al final no se va: ha visto lo que cuesta vivir en el mar. La {s} se la queda.',
        ],
        [
          'Un conocido se jubila a los cuarenta y tiene el armario lleno de {s}. Mañana la saca toda. Quien tenga, que venda hoy.',
          'Mientras le dure al que se jubila, la {s} va tirada. Ayer le vi mirando obras.',
          'El que se jubilaba se aburría y ha vuelto al trabajo. La {s} sigue en el armario y el precio, en su sitio.',
        ],
        [
          'Liquidación por mudanza: un sofá, una lámpara y una cantidad absurda de {s}. El sofá lo quiero yo.',
          'La de la mudanza ha vaciado el piso. {s} por cuatro duros en todas partes. El sofá, una joya.',
          'La liquidación era de lámparas. Preciosas. De {s}, nada.',
        ],
      ],
    },
    cansa: {
      size: -0.1, days: 4, w: 2, why: 'Se ha pasado de moda',
      who: ['ba_video', 'ba_vinos', 'ba_grafitera', 'ba_encuesta', 'ba_deportivas'],
      tales: [
        [
          'Se ha pasado de moda la {s}. Me he enterado hoy, con la mía recién comprada.',
          'Confirmado: decir que fumas {s} es como llevar riñonera. El precio ya se ha enterado.',
          'Vuelve a estar de moda la {s}. Ha durado una tarde. Me alegro por la mía.',
        ],
        [
          'Ayer, en una cena, saqué {s} y me preguntaron si no tenía otra cosa. Ahí lo dejo.',
          'Nadie pide {s}. Lo mismo vuelve, como los pantalones de campana.',
          'Retiro lo de la {s}: sigue gustando. Lo que estaba pasado de moda era la cena.',
        ],
        [
          'La {s} ya la tiene hasta mi dentista. Mañana no la quiere nadie.',
          'Mi dentista intenta venderme {s} con descuento. Peor señal no hay.',
          'Mi dentista no tiene {s}. Era menta. La de verdad, al precio de siempre.',
        ],
      ],
    },
  };

  const TRUE = {
    ba_paquita: 92, ba_repartidor: 88, ba_grua: 90, ba_mozo: 86, ba_taxista: 80, ba_mudanza: 80, ba_camarero: 74, ba_portal: 72,
    ba_obrero: 78, ba_ciclista: 80, ba_corredor: 70, ba_perro: 76, ba_lorero: 66, ba_sibarita: 88, ba_vinos: 62, ba_guiri: 60, ba_guiri2: 68,
    ba_encuesta: 70, ba_fotografa: 82, ba_vocal: 78, ba_trueque: 70, ba_forzudo: 58, ba_deportivas: 62, ba_musico: 70, ba_orquesta: 74,
    ba_grafitera: 76, ba_tuno: 55, ba_video: 52, ba_pipas: 38,
  };

  const ASK = {
    tuerto: {
      up: ['Es verdad. Mañana la {s} sube, y yo también tendré que subirla. Hoy todavía no.', 'Verdad de la buena. Si quieres {s}, hoy es el día. Mañana me lo agradeces.'],
      down: ['Es verdad: viene {s} a espuertas. Si te queda, suéltala hoy.', 'Por desgracia, sí. Mañana la {s} valdrá menos. No me compres mucha, y mira que me duele decirlo.'],
      no: ['Mentira. De la {s} sé yo más que todo ese patio junto, y no le pasa nada.', 'Eso se lo ha inventado alguien que se aburre. La {s} sigue donde estaba.'],
      dunno: ['Algo he oído de la {s}, pero no me juego el otro ojo.', 'No te lo sé decir. Y a quien no conozco mucho, menos.'],
    },
    puerto: {
      up: ['Es cierto. Yo contaba con más {s} y no va a haber. Mañana valdrá más.', 'Cierto. Lo que tengo de {s} es lo que hay, y mañana lo sabrá todo el mundo.'],
      down: ['Cierto. Mañana habrá {s} hasta en las macetas del puerto.', 'Es verdad. Tanta {s} no la he visto junta en años. Va a bajar.'],
      no: ['En el muelle no se ha movido nada de {s}. Alguien se aburre mucho.', 'No es verdad. Si le pasara algo a la {s}, me enteraría yo antes que ese patio.'],
      dunno: ['No me consta. Y lo que no me consta no lo firmo.', 'He oído lo mismo que tú de la {s}. Hasta ahí.'],
    },
    perros: {
      up: ['Es verdad. Si mañana me pides {s}, te va a doler. Hoy aún no.', 'Verdad. Yo que tú hoy cargaba de {s} y mañana me reía.'],
      down: ['Verdad. Van a tirar la {s}. Suéltala hoy si te queda.', 'Es verdad. Mañana la {s} no la quiere ni el perro.'],
      no: ['Eso es un cuento. ¿Quién te lo ha dicho? No, no me lo digas.', 'Mentira. Y a quien lo va contando me gustaría conocerle.'],
      dunno: ['Ni idea. Y si la tuviera, te costaría.', '¿Tengo cara de periódico? Cuando nos conozcamos más, hablamos.'],
    },
    barbero: {
      up: ['Se lo he oído a tres clientes con la toalla en la cara, y ahí nadie miente. La {s} sube mañana.', 'Verdad. Hoy te vendo {s} a precio de hoy. Mañana ya veremos qué precio se ha puesto.'],
      down: ['Cierto, por desgracia. Mañana la {s} valdrá menos que un corte de flequillo.', 'Sí. Yo ya he guardado la {s} detrás de las toallas, para no verla bajar.'],
      no: ['Por esa silla pasa media ciudad y nadie ha dicho nada de la {s}. No es verdad.', 'Mentira. Y mal contada, que es lo que más me molesta.'],
      dunno: ['Rumores. Barro muchos al día. De ese no te sé decir.', 'De eso no sé nada. Vuelve cuando nos conozcamos la nuca.'],
    },
    practico: {
      up: ['Confirmado. De {s} viene poca. Mañana, más cara.', 'Correcto. Compra hoy.'],
      down: ['Confirmado. Entra {s} de sobra. Mañana, más barata.', 'Correcto. Vende hoy.'],
      no: ['Negativo. De {s} no consta nada.', 'Falso. No pierdas el tiempo.'],
      dunno: ['Sin confirmar. No lo des por hecho.', 'No consta. Siguiente pregunta.'],
    },
    loba: {
      up: ['Es verdad, y por eso me he guardado unas cuantas cajas de {s}. Mañana sube.', 'Verdad. A ti te lo digo; a Rafa, que se entere solo.'],
      down: ['Verdad. La {s} se va a quedar en nada. Yo ya he soltado la mía.', 'Es verdad. Mañana la {s} la regalan con el pan.'],
      no: ['Mentira de las gordas. Lo sé porque ese rumor lo empecé yo.', 'No. Pero gracias por decírmelo, que me hacía falta reírme.'],
      dunno: ['No lo sé, y me molesta no saberlo. Pregúntame mañana.', 'Ni idea. Y no me gusta esa cara de decepción.'],
    },
  };

  // Lo que comentan en El Patio debajo de cada una
  const COMMENTS = {
    precioSube: ['Compro hoy, por si acaso.', 'Mi cuñado dice lo mismo, y mi cuñado nunca acierta.', 'Cada semana lo mismo.', 'Yo tengo en casa. O sea, nada. No tengo nada.', '¿Y el pan? ¿El pan también sube?', 'Esto con las pesetas no pasaba.'],
    precioBaja: ['Me pilla con el cajón lleno.', 'Pues mañana voy yo.', 'Lo sabía. Siempre compro el día de antes.', '¿Y el alquiler cuándo baja?', 'Vendo hoy. Es una forma de hablar.', 'Ni regalada.'],
    precioCierto: ['Te debo una caña.', 'Y yo sin hacerte caso.', 'Avisa más fuerte la próxima vez.', 'Di también los números de la lotería.', 'Pues al final tenías razón. No te acostumbres.'],
    precioFalso: ['Como el tiempo del telediario.', 'Me has hecho comprar para nada.', 'Menos mal que nunca te hago caso.', 'Te leía por los consejos. Ahora, por las risas.', 'Siempre igual.'],
  };

  // La que hacéis correr vosotros. Con w a 0 no sale sola
  KINDS.voz = { size: 0.09, days: 3, w: 0, why: 'Se ha corrido la voz', who: [], tales: [] };

  Object.assign(IC.PatioData.COMMENTS, COMMENTS); // core/patio.js los busca allí
  IC.MarketData = { KINDS, TRUE, ASK };
})(window);
