// Imperio Criminal — data/staff.js
// Los que trabajan para ti desde la Era II: gente nueva de cada oficio, los ocho caracteres, los cuatro tonos con los
// que puedes hablarles y lo que contesta cada uno. Las reglas están en core/staff.js, la vida de cada uno fuera del
// trabajo en data/crew.js, sus caras en data/faces.js y lo que cobra cada oficio en data/catalog.js (HENCHMAN_ROLES).
//
// En los textos {o} se vuelve "o" o "a" según quién habla, {nombre} es su nombre y {que} lo último que hizo.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  // [id de la cara, nombre, mujer, edad, oficios que sabe]
  const NEW = [
    // Jardineros
    ['crew_tiesto', 'Ulises "Tiesto"', 0, 58, 'jardinero'],
    ['crew_semilla', 'Rosario "Semilla"', 1, 61, 'jardinero'],
    ['crew_abono', 'Ginés "Abono"', 0, 44, 'jardinero'],
    ['crew_raiz', 'Candela "Raíz"', 1, 29, 'jardinero'],
    ['crew_manguera', 'Jacinto "Manguera"', 0, 37, 'jardinero'],
    ['crew_trebol', 'Nerea "Trébol"', 1, 26, 'jardinero'],
    ['crew_regadera', 'Dolores "Regadera"', 1, 66, 'jardinero'],
    ['crew_injerto', 'Kike "Injerto"', 0, 31, 'jardinero'],
    ['crew_musgo', 'Amadou "Musgo"', 0, 34, 'jardinero'],
    ['crew_huerta', 'Baldomero "Huerta"', 0, 63, 'jardinero'],
    // Chavales del barrio
    ['crew_patin', 'Izan "Patín"', 0, 19, 'chaval'],
    ['crew_zapa', 'Lucas "Zapa"', 0, 20, 'chaval'],
    ['crew_pecas', 'Nora "Pecas"', 1, 20, 'chaval'],
    ['crew_flaco', 'Joel "Flaco"', 0, 21, 'chaval'],
    ['crew_trenzas', 'Fátima "Trenzas"', 1, 22, 'chaval'],
    ['crew_gominola', 'Zoe "Gominola"', 1, 21, 'chaval'],
    ['crew_pilas', 'Adrián "Pilas"', 0, 23, 'chaval'],
    ['crew_cromo', 'Yusuf "Cromo"', 0, 20, 'chaval'],
    ['crew_bocata', 'Unai "Bocata"', 0, 24, 'chaval'],
    ['crew_chicle', 'Carmen "Chicle"', 1, 25, 'chaval'],
    ['crew_balon', 'Moha "Balón"', 0, 22, 'chaval'],
    ['crew_capucha', 'Lola "Capucha"', 1, 23, 'chaval'],
    ['crew_petardo', 'Eric "Petardo"', 0, 19, 'chaval'],
    ['crew_pestanas', 'Saray "Pestañas"', 1, 19, 'chaval'],
    // Repartidores
    ['crew_rotonda', 'Manolo "Rotonda"', 0, 49, 'conductor'],
    ['crew_casco', 'Jimena "Casco"', 1, 28, 'conductor'],
    ['crew_furgo', 'Tomás "Furgo"', 0, 41, 'conductor'],
    ['crew_atajo', 'Keila "Atajo"', 1, 33, 'conductor'],
    // Contables
    ['crew_recibo', 'Paulino "Recibo"', 0, 57, 'contable'],
    ['crew_decimal', 'Blanca "Decimal"', 1, 35, 'contable'],
    ['crew_calculadora', 'Arturo "Calculadora"', 0, 46, 'contable'],
    // Hackers
    ['crew_cable', 'Tirso "Cable"', 0, 30, 'hacker'],
    // Químicos
    ['crew_probeta', 'Eulogio "Probeta"', 0, 63, 'quimico'],
    ['crew_matraz', 'Marta "Matraz"', 1, 39, 'quimico'],
    ['crew_bata', 'Lázaro "Bata"', 0, 48, 'quimico'],
    ['crew_gotero', 'Míriam "Gotero"', 1, 32, 'quimico'],
    ['crew_pipeta', 'Teo "Pipeta"', 0, 27, 'quimico'],
    ['crew_cristal', 'Ingrid "Cristal"', 1, 45, 'quimico'],
    ['crew_farmacia', 'Benito "Farmacia"', 0, 55, 'quimico'],
    ['crew_neon', 'Kaori "Neón"', 1, 30, 'quimico'],
    ['crew_nieve', 'Anselmo "Nieve"', 0, 51, 'quimico'],
    ['crew_prisma', 'Irina "Prisma"', 1, 36, 'quimico'],
  ];

  // Los de siempre (data/crew.js): su edad y lo que saben hacer
  const OLD = {
    crew_buitre: [45, 'maton conductor'],
    crew_sombra: [31, 'hacker maton'],
    crew_tuercas: [39, 'conductor'],
    crew_cifra: [37, 'contable'],
    crew_maza: [42, 'maton'],
    crew_faro: [36, 'conductor'],
    crew_navaja: [48, 'maton'],
    crew_pluma: [41, 'contable'],
    crew_valvula: [34, 'conductor'],
    crew_sargento: [56, 'maton'],
    crew_codigo: [29, 'hacker'],
    crew_asfalto: [33, 'conductor'],
    crew_medianoche: [38, 'hacker conductor'],
    crew_grua: [40, 'maton conductor'],
    crew_dedos: [44, 'maton'],
    crew_candado: [47, 'contable maton'],
    crew_balanza: [51, 'contable'],
    crew_cuervo: [35, 'maton hacker'],
    crew_relampago: [27, 'conductor'],
    crew_nudillos: [32, 'maton'],
    crew_llaves: [34, 'conductor contable'],
    crew_cerilla: [28, 'hacker'],
  };

  const PEOPLE = IC.CrewData.PEOPLE;
  PEOPLE.forEach((p) => {
    const more = OLD[p.id];
    if (more) Object.assign(p, { age: more[0], trades: more[1].split(' ') });
  });
  NEW.forEach(([id, name, female, age, trades]) => PEOPLE.push({ id, name, female: !!female, age, trades: trades.split(' ') }));
  IC.Catalog.HENCHMAN_NAMES = PEOPLE.map((p) => p.name);

  // =========================================================================
  // CARACTERES
  // firm y press: la disciplina y el ritmo a los que vuelve por su cuenta.
  // tones: lo que le hace cada tono en [trato, presión, disciplina].
  // =========================================================================
  const TEMPERS = {
    currante: {
      label: 'Trabaja sin que se lo digan',
      hint: 'Dicen que no falta nunca',
      know: 'Cumple sin que estés encima. Las prisas y las broncas le ofenden.',
      firm: 78,
      press: 55,
      tones: { reconocer: [7, -4, 0], prisa: [-9, 12, 0], firme: [-10, 6, 4], aflojar: [3, -14, -1] },
    },
    vago: {
      label: 'Se escaquea si no miras',
      hint: 'Dicen que se le da mejor sentarse que levantarse',
      know: 'Hay que estar encima. Si aflojas o le das la palmadita, se sienta.',
      firm: 32,
      press: 28,
      tones: { reconocer: [4, -12, -6], prisa: [-2, 20, 8], firme: [-4, 10, 16], aflojar: [5, -26, -12] },
    },
    orgulloso: {
      label: 'Tiene mucho orgullo',
      hint: 'Dicen que tiene buen concepto de su trabajo',
      know: 'Un halago le dura días. Una bronca, también.',
      firm: 64,
      press: 50,
      tones: { reconocer: [12, -4, 2], prisa: [-5, 12, 2], firme: [-14, 6, 6], aflojar: [-1, -12, -2] },
    },
    nervioso: {
      label: 'Se agobia enseguida',
      hint: 'Dicen que se muerde las uñas',
      know: 'Lo hace bien hasta que le metes prisa. Entonces todo se le cae.',
      firm: 58,
      press: 62,
      tones: { reconocer: [8, -12, 2], prisa: [-5, 28, -4], firme: [-7, 20, 10], aflojar: [7, -24, 0] },
    },
    pasota: {
      label: 'Pasa de todo',
      hint: 'Dicen que nada le quita el sueño',
      know: 'Ni lo bueno ni lo malo le cala. Solo te escucha cuando te pones firme.',
      firm: 40,
      press: 32,
      tones: { reconocer: [3, -2, -1], prisa: [-1, 7, 1], firme: [-4, 8, 14], aflojar: [2, -10, -3] },
    },
    pelota: {
      label: 'Te da la razón en todo',
      hint: 'Dicen que cae bien a los jefes',
      know: 'Dice que sí a todo y a los dos días se le ha olvidado.',
      firm: 52,
      press: 48,
      fade: 2, // Vuelve a lo suyo el doble de rápido
      tones: { reconocer: [7, -4, -2], prisa: [1, 14, 4], firme: [0, 6, 10], aflojar: [5, -16, -4] },
    },
    rebelde: {
      label: 'No aguanta órdenes',
      hint: 'Dicen que ha dejado plantados a tres jefes',
      know: 'Cuanto más le aprietas, peor. Con cuerda larga rinde como nadie.',
      firm: 42,
      press: 40,
      tones: { reconocer: [5, -3, 1], prisa: [-8, 12, -4], firme: [-10, 8, -6], aflojar: [7, -16, 8] },
    },
    perfeccionista: {
      label: 'Repasa todo tres veces',
      hint: 'Dicen que ordena los billetes por el número de serie',
      know: 'Lo que hace sale mejor, pero no le toques el ritmo.',
      firm: 88,
      press: 42,
      fine: 1, // Lo que toca sale mejor
      tones: { reconocer: [5, -2, 0], prisa: [-8, 18, -6], firme: [-7, 10, 2], aflojar: [5, -18, 1] },
    },
  };

  // Cómo suele sentar cada tono, mientras no conoces a la persona
  const TONES = {
    reconocer: { label: 'Reconocerle el trabajo', does: 'Mejora el trato y relaja un poco', base: [6, -4, -1] },
    prisa: { label: 'Meterle prisa', does: 'Trabaja más rápido, pero cansa', base: [-3, 16, 2] },
    firme: { label: 'Ponerle firme', does: 'Más disciplina a cambio de trato', base: [-5, 6, 14] },
    aflojar: { label: 'Aflojar un poco', does: 'Le quita presión y le relaja', base: [4, -18, -4] },
  };

  // --- LO QUE LE DICES --- según lo último que ha hecho: bien, mal o nada especial
  const YOU = {
    reconocer: {
      any: ['Buen trabajo. Se nota y te lo digo.', 'Así da gusto. Sigue igual.', 'Lo estás haciendo bien. Que lo sepas.'],
      bien: ['He visto {que}. Muy bien hecho.', 'Me ha gustado {que}. Así se hacen las cosas.'],
      mal: ['Un fallo lo tiene cualquiera. Lo demás va muy bien.', 'Lo del otro día ya está olvidado. Buen trabajo con el resto.'],
    },
    prisa: {
      any: ['Necesito más ritmo. Vamos justos.', 'Estos días hay que apretar.', 'Esto tiene que ir más rápido.'],
      bien: ['Si puedes con eso, puedes con más. Vamos.', 'Muy bien. Ahora el doble de rápido.'],
      mal: ['Vamos con retraso por {que}. Hay que recuperarlo.', 'Con {que} hemos perdido tiempo. Aprieta.'],
    },
    firme: {
      any: ['Aquí se hacen las cosas bien o no se hacen.', 'Te quiero más pendiente. No te lo repito.', 'Las normas son para todos. Para ti también.'],
      bien: ['No te relajes por un buen día.', 'Bien. Pero no me bajes la guardia.'],
      mal: ['Explícame {que}.', 'Ya sé {que}. No puede volver a pasar.'],
    },
    aflojar: {
      any: ['Baja un poco el ritmo. No hay prisa.', 'Tómatelo con calma estos días.', 'Respira. Esto no se hunde por una tarde.'],
      bien: ['Te has ganado ir más tranquilo unos días.', 'Buen trabajo. Ahora afloja un poco.'],
      mal: ['Ya está, olvídalo. Ve con calma.', 'No le des más vueltas. Despacio y buena letra.'],
    },
  };

  // --- LO QUE TE CONTESTA CADA CARÁCTER ---
  const BACK = {
    currante: {
      reconocer: ['Gracias. Sigo con lo mío.', 'Es mi trabajo. Pero se agradece.', 'Vale. ¿Algo más? Que tengo faena.'],
      prisa: ['Más rápido no se puede sin hacerlo mal.', 'Llevo desde primera hora sin parar. ¿Más prisa?', 'Si voy más deprisa, luego hay que repetirlo.'],
      firme: ['Entendido. No volverá a pasar.', 'Nadie me había tenido que decir eso nunca.', 'Vale. Pero conmigo no hace falta ese tono.'],
      aflojar: ['No me hace falta. Pero gracias.', 'Si paro, me oxido.', 'Vale, hoy acabo a mi hora. Por una vez.'],
    },
    vago: {
      reconocer: ['¿Sí? Pues me voy a por un café para celebrarlo.', 'Ya te lo decía yo. Oye, ¿mañana a qué hora hay que estar?', 'Hombre, por fin alguien lo ve.'],
      prisa: ['Voy, voy. Justo me estaba levantando.', 'Cinco minutos y me pongo.', '¿Ahora? Vale, vale. Ahora.'],
      firme: ['Que sí. Que me pongo. Ya.', 'Vale. No hacía falta ponerse así.', 'Estaba descansando la vista. Ya está.'],
      aflojar: ['¿En serio? Eres lo más grande.', 'Más calma que yo no tiene nadie, pero lo intento.', 'Perfecto. Pues me siento un rato.'],
    },
    orgulloso: {
      reconocer: ['Por fin alguien que entiende de esto.', 'Lo sé. Pero me gusta oírlo.', 'Dilo más alto, que te oigan los demás.'],
      prisa: ['Las cosas bien hechas llevan su tiempo. Pero vale.', '¿Prisa a mí? Pregunta por ahí quién es más rápido.', 'Dame dos días y te callo la boca. Con cariño.'],
      firme: ['A mí no me hables así.', 'Llevo en esto más años que tú. Cuidado con el tono.', 'Muy bien. Tú mandas. Por ahora.'],
      aflojar: ['No estoy cansad{o}, si es lo que insinúas.', '¿Crees que no puedo con ello?', 'Bueno. Pero porque lo dices tú.'],
    },
    nervioso: {
      reconocer: ['¿De verdad? Pensaba que venías a echarme.', 'Uf. Gracias. No sabes la semana que llevo.', '¿Seguro? Vale. Vale. Gracias.'],
      prisa: ['Voy, voy, voy. No me mires mientras lo hago.', 'Vale. Más rápido. Vale. Se me ha caído todo.', '¿Cuánto más? No, si puedo. Creo.'],
      firme: ['Perdón. No vuelve a pasar. Perdón.', 'Lo sabía. Sabía que te ibas a enfadar.', 'Me lo apunto todo. Todo. ¿Tienes un boli?'],
      aflojar: ['Gracias. Me hacía mucha falta.', '¿Puedo sentarme un momento? Vale.', 'Hoy igual hasta duermo.'],
    },
    pasota: {
      reconocer: ['Ah, vale.', 'Guay.', 'Pues muy bien.'],
      prisa: ['Ya.', 'Luego lo miro.', 'Sí, sí. Ritmo.'],
      firme: ['Vale, vale. Hoy vienes fuerte.', 'Eso sí lo he oído.', 'Bueno. Ya me pongo, no me mires así.'],
      aflojar: ['Más flojo ya no se puede.', 'Por mí, perfecto.', 'Ok.'],
    },
    pelota: {
      reconocer: ['¡Todo gracias a ti!', 'Se aprende de quien se aprende. Ya me entiendes.', 'Qué buen ojo tienes. Siempre lo digo.'],
      prisa: ['¡Claro que sí! Justo iba a proponértelo.', 'Lo que tú digas. Y además, qué razón llevas.', '¡A tope! Qué gran idea.'],
      firme: ['Tienes toda la razón. Como siempre.', 'Me lo merezco. Gracias por decírmelo.', 'Qué bien explicas las cosas. No volverá a pasar. Seguro.'],
      aflojar: ['Eres demasiado. Se lo digo a todo el mundo.', 'Así da gusto trabajar para alguien.', '¿Te traigo un café? ¿Dos?'],
    },
    rebelde: {
      reconocer: ['Vale. Pero no te acostumbres.', '¿Qué quieres a cambio?', 'Lo he hecho a mi manera. Por eso ha salido.'],
      prisa: ['Si quieres más prisa, ponte tú.', 'Voy a mi ritmo o no voy.', '¿Y si no?'],
      firme: ['A mí no me da órdenes ni mi madre.', 'Pues ahora lo haré cuando me dé la gana.', '¿Has acabado?'],
      aflojar: ['Así sí. Sin nadie en la nuca se trabaja mejor.', 'Gracias. Vas a ver cómo rinde.', '¿Ves? Hablando se entiende la gente.'],
    },
    perfeccionista: {
      reconocer: ['Podría haber quedado mejor. Pero gracias.', '¿Has visto el detalle? Nadie ve el detalle.', 'Falta un último repaso. Luego me felicitas.'],
      prisa: ['¿Rápido o bien? Elige una.', 'Si corro, sale mal. Y si sale mal, no duermo.', 'Esto no es una cadena de montaje.'],
      firme: ['Ya lo había visto yo. Antes que tú.', 'Llevo toda la noche dándole vueltas a eso.', 'No hace falta que me lo digas. Ya me lo digo yo.'],
      aflojar: ['Bien. Así puedo repasarlo todo otra vez.', 'Con tiempo sale perfecto. Ya verás.', 'Gracias. Voy a ordenarlo todo por tamaños.'],
    },
  };

  // Con la presión por las nubes contesta otra cosa
  const BURNT = {
    reconocer: ['Gracias. Pero lo que necesito es dormir.', 'Se agradece. Ojalá tuviera fuerzas para alegrarme.'],
    prisa: ['No puedo más. De verdad te lo digo.', 'Si sigo así me va a dar algo.'],
    firme: ['¿Encima? Llevo días sin parar.', 'Haz lo que quieras. Ya me da igual.'],
    aflojar: ['Gracias. Ya no dormía.', 'Menos mal. Estaba a punto de dejarlo todo.'],
  };
  // Si le echas la bronca justo después de hacerlo bien
  const UNFAIR = ['¿Esto por hacerlo bien?', 'Hoy que me sale todo, me caes encima. Muy bonito.', 'Tomo nota de cómo se agradecen aquí las cosas.'];

  // --- AL LLEGAR ---
  const HOLA = {
    jardinero: ['¿Dónde están las plantas? Preséntame.', 'Ya he visto la tierra que tienes. Eso lo arreglo yo.', 'Dime qué armarios llevo y no te preocupes más.'],
    chaval: ['¿Qué hay que mover?', 'Me conozco todos los portales. Tú dame género.', 'Yo vendo hielo en invierno. Ya verás.'],
    conductor: ['Tú carga, que yo conduzco.', 'Llevo quince años sin una multa. Bueno, sin pagarla.', '¿A dónde vamos?'],
    contable: ['Necesito una mesa, una lámpara y que nadie me toque los papeles.', '¿Dónde guardas los recibos? Que no hay recibos. Entiendo.', 'Dame dos días y te digo dónde se te va el dinero.'],
    quimico: ['Que nadie toque mi mesa. Es la única norma.', '¿Ventanas? Mejor sin ventanas.', 'Con lo que tienes ahí no hago ni café. Pero nos apañaremos.'],
    maton: ['Tú dime quién y yo me encargo de que se lo piense.', 'Los chavales, conmigo. No los toca nadie.', '¿A quién hay que asustar?'],
    hacker: ['Tus cámaras tenían la contraseña 1234. Ya no.', 'Dame un enchufe y no me hables.', 'Ya estoy dentro. De tu wifi, digo.'],
  };

  // --- LAS CÁMARAS --- lo que se le ve hacer cuando trabaja y cuando no
  const DOING = {
    jardinero: ['Regando', 'Mirando las hojas', 'Atando ramas', 'Cambiando la tierra'],
    chaval: ['Vendiendo', 'Contando billetes', 'Hablando con un cliente', 'De un portal a otro'],
    conductor: ['Cargando el coche', 'Mirando el mapa', 'Tapando la matrícula', 'Al volante'],
    contable: ['Con las cuentas', 'Contando la caja', 'Rompiendo papeles', 'Al teléfono con el banco'],
    quimico: ['Pesando', 'Etiquetando botes', 'Mirando el reloj del lote', 'Limpiando la mesa'],
    maton: ['Vigilando la puerta', 'Mirando mal a alguien', 'Dando una vuelta', 'De brazos cruzados'],
    hacker: ['Tecleando', 'Mirando seis pantallas', 'Cambiando claves', 'Escuchando la radio de la policía'],
  };
  const SLACK = [
    { id: 'movil', text: 'Con el móvil' },
    { id: 'siesta', text: 'Echando la siesta' },
    { id: 'humo', text: 'Fumando' },
    { id: 'cartas', text: 'Jugando a las cartas' },
  ];
  // Lo que dice cuando le pillas, y cuando le acusas sin motivo
  const CAUGHT = {
    jardinero: ['Estaba hablando con las plantas. Les viene bien.', 'Era un descanso de cinco minutos. De hace una hora.'],
    chaval: ['El móvil era por trabajo.', 'Estaba esperando a un cliente. Que no venía.'],
    conductor: ['Se me estaba enfriando el motor.', 'Los pies en el salpicadero son para la espalda.'],
    contable: ['Estaba sumando de cabeza.', 'Con los ojos cerrados se ven mejor los números.'],
    quimico: ['Esperaba a que reposara. Y reposaba yo también.', 'Hay que dejar que los vapores se vayan. Fuera. Con un café.'],
    maton: ['Vigilaba con los ojos cerrados. Se oye mejor.', 'Nadie ha entrado, ¿no? Pues eso.'],
    hacker: ['Eso que parecía un videojuego era un cortafuegos.', 'Estaba cargando. Yo, digo.'],
  };
  const INNOCENT = ['¿Yo? ¡Si no he parado!', 'Mira otra vez la cámara, anda.', 'Justo cuando estoy trabajando. Qué puntería.'];

  // Lo que se aprende con los días: nombre de cada nivel
  const LEVELS = ['', 'Nuevo en esto', 'Ya se defiende', 'Con oficio', 'De los buenos', 'De lo mejor que hay'];
  const LEVELS_F = ['', 'Nueva en esto', 'Ya se defiende', 'Con oficio', 'De las buenas', 'De lo mejor que hay'];

  // Cómo os lleváis, juntando el trato y la presión (core/staff.js, bondOf)
  const BONDS = {
    equipo: 'Se deja la piel por ti',
    amigos: 'Casi sois amigos',
    trabajo: 'Lo vuestro es solo trabajo',
    nuevo: 'Os estáis conociendo',
    distancia: 'Va a lo suyo',
    miedo: 'Te tiene miedo',
  };

  // Cuando acaba lo que le encargaste vender (core/staff.js, closeJobs). Primero lo que ha pasado y luego qué hace ahora
  const JOB = {
    hecho: ['Ya está todo lo que me diste: {g}. Han salido {n} €.', 'Listo. {g}, vendido hasta el último gramo. Te guardo {n} €.', 'Terminado lo que me encargaste. {g} y {n} € para ti.'],
    corto: ['Ya no queda más de {que} en el almacén. He vendido {g} y te guardo {n} €.', 'Se ha acabado antes de tiempo: no hay más {que}. Han sido {g}, {n} €.'],
    nada: ['Iba a por lo que me encargaste y ya no queda nada de {que}.', 'Lo que me encargaste ya no está. No he vendido nada de {que}.'],
    seco: ['Me he quedado sin {que}. En cuanto entre más, sigo.', 'No queda {que}. Cuando haya más, sigo con lo mío.'],
    parado: ['Mientras tanto no vendo nada.', 'Hasta entonces, si quieres, dame otra cosa.'],
    sigue: ['Sigo con {otra}.', 'Ahora voy con {otra}.'],
    libre: ['Mientras, vendo lo que haya.', 'Si no me dices otra cosa, sigo con lo que haya en el almacén.'],
    espera: ['¿Qué vendo ahora?', 'Dime qué más hay que mover.', 'Espero a que me digas.'],
  };

  IC.StaffData = { JOB, BONDS, TEMPERS, TONES, YOU, BACK, BURNT, UNFAIR, HOLA, DOING, SLACK, CAUGHT, INNOCENT, LEVELS, LEVELS_F };
})(window);
