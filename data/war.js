// Imperio Criminal — data/war.js
// La guerra por los barrios: los cuatro jefes rivales, lo que dicen, lo que te piden y los momentos de los
// golpes, los tratos y las defensas. Las reglas están en core/war.js y la pantalla en ui/war.js.
//
// Los momentos usan las mismas piezas que data/jobs.js (o = con tirada, s = segura, r = resultado). Aquí la
// "parte" es control del barrio, y en las defensas, lo que aguantas. Además de lo de siempre, un resultado
// puede llevar:  rival = cómo cambia lo que ese jefe piensa de ti     mate = cae herido uno de los tuyos
// En los textos: {barrio}, {jefe}, {hora}, {n} y {k} (dinero), {dias} y {otro} (otra banda).

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const { o, s, r } = IC.JobsData.make;

  // Cómo es cada barrio cuando vas a por él
  const PLACES = {
    muelles_sur: { art: 'muelles', local: 'La caseta del muelle nueve' },
    distrito_financiero: { art: 'mesa', local: 'La oficina de la planta doce' },
    barrio_asfalto: { art: 'callejon', local: 'El taller de la persiana roja' },
    suburbio_digital: { art: 'puerta', local: 'El sótano de los servidores' },
    mercado_viejo: { art: 'trastero', local: 'El almacén de las subastas' },
    zona_industrial: { art: 'desguace', local: 'La nave de empaquetado' },
  };

  // =========================================================================
  // LOS JEFES
  //   hours  = a qué horas atacan      power = con cuánta gente     anger = ganas de pelea
  //   greedy = ganas de cobrarte       price = lo que cuesta calmarlos    word = cuánto se fían de una tregua
  // =========================================================================
  const BOSSES = {
    puerto: {
      id: 'jefe_puerto', name: 'Amparo «La Capitana»', short: 'La Capitana', female: true,
      about: 'Fue la primera mujer que manejó una grúa en los muelles. Avisa siempre antes de pegar y nunca rompe su palabra.',
      hours: [20, 24], power: 7, anger: 0.8, greedy: 0.4, price: 1, word: 0.14,
      say: {
        hola: ['Soy Amparo. En el puerto me llaman La Capitana, y no fue idea mía. Me gusta saludar antes de discutir.'],
        amenaza: ['A las {hora} voy a recuperar lo mío en {barrio}. Te lo digo a la cara porque así se hacen las cosas.', 'Llevo cuarenta años en {barrio}. Tú, dos ratos. A las {hora} lo hablamos allí, y no voy a ir sola.'],
        gana: ['En {barrio} todo vuelve a su sitio. Sin rencores. Yo he perdido mucho más que esto y aquí sigo.', 'Ya está. La próxima vez que quieras algo del puerto, me lo pides.'],
        pierde: ['Buena defensa. Hacía años que nadie me plantaba cara así. No te acostumbres.', 'Hoy la marea era tuya. Mañana sube otra.'],
        tributo: ['En {barrio} todo el mundo paga por el sitio. Tú también. {n} € y no se hable más.'],
        tregua: ['Tengo a tres en el hospital y tú otros tantos. {dias} días sin tocarnos. Mi palabra vale por un contrato.'],
        favor: ['No te pido que me quieras. Te pido que molestes a {otro} en {barrio}. Hay {n} € encima de la mesa.'],
        favorHecho: ['Lo he visto desde la grúa. Ahí tienes tus {n} €. El puerto no olvida estas cosas.'],
        favorTarde: ['Dijiste que sí y no has ido. Yo apunto esas cosas.'],
        golpe: ['Han venido a contarme lo de {barrio}. Creía que eras otra clase de persona.', 'Esa caseta la pinté yo. Con brocha. Vamos a tener que hablar.'],
        calle: ['Los de {barrio} hablan bien de ti. Eso me preocupa más que un golpe.'],
        pacto: ['Lo hablado, hablado está. Así da gusto.'],
        rota: ['Teníamos una tregua. Yo la cumplí. Ahora ya no hay nada que cumplir.'],
        perdido: ['Ya no me queda nada en {barrio}. Cuida aquello. Lo digo en serio.'],
        pagado: ['Contado y correcto. Tienes mi palabra.'],
        rebaja: ['Regateas como una pescadera. Es un cumplido. {k} € y en paz.'],
        rebajaNo: ['Yo no regateo con la palabra. Nos vemos en {barrio}.'],
        negado: ['Me lo has dicho a la cara. Eso te honra. No te va a servir de nada.'],
        trato: ['Hecho. {dias} días. Quien la rompa se las ve con todo el puerto.'],
        cobrado: ['{n} € por las molestias. Bien. Pero ni una caja más.'],
        cobradoNo: ['¿Encima quieres cobrar? Se acabó la conversación.'],
        rechazo: ['Tú sabrás. Yo ya he cumplido con preguntar.'],
        esperando: ['Allí estaré. A la hora. Yo no llego tarde.'],
        calma: ['Tienes razón en una cosa: esta noche no gana nadie. Lo dejamos para otro día.'],
        calmaNo: ['Hablas muy bien. Pero yo ya he dado una orden y no me gusta dar dos.'],
        siTregua: ['Acepto. {dias} días. Dame la mano cuando nos veamos.'],
        noTregua: ['Todavía no. Primero me demuestras que no te hace falta.'],
        regalo: ['Un detalle. Mira, hay gente que todavía sabe tratar.'],
        favorSi: ['Bien. Sin prisa, pero sin pausa.'],
        favorNo: ['Entendido. Se lo pediré a otro.'],
        silencio: ['No contestas. Eso también es una respuesta.'],
      },
    },
    firma: {
      id: 'jefe_firma', name: 'Don Leandro «El Notario»', short: 'El Notario',
      about: 'Trata de usted hasta cuando amenaza. Para él todo tiene un precio, y le gusta que se lo pregunten.',
      hours: [10, 14], power: 6.5, anger: 0.7, greedy: 1.5, price: 1.35, word: 0.06,
      say: {
        hola: ['Buenos días. Le escribo en nombre de unos inversores con intereses en la zona. Puede llamarme Leandro.'],
        amenaza: ['Le informo de que a las {hora} se personarán unos señores en {barrio}. Le recomiendo no estar.', 'Hemos revisado su situación en {barrio}. El desalojo está previsto para las {hora}. Es solo un trámite.'],
        gana: ['El asunto de {barrio} queda resuelto. Le agradecemos su colaboración, aunque haya sido involuntaria.', 'Como verá, era más sencillo pagar. Buenas tardes.'],
        pierde: ['Mis clientes están sorprendidos. Yo también, y no me ocurre a menudo.', 'Tomo nota. Revisaremos el procedimiento.'],
        tributo: ['Existe una cuota de permanencia en {barrio}. Este mes son {n} €. No acepto tarjeta, como comprenderá.', 'Le adjunto el importe pendiente por operar en {barrio}: {n} €. El plazo es breve.'],
        tregua: ['Este conflicto resulta caro para ambas partes. Propongo {dias} días de suspensión. Sin letra pequeña.'],
        favor: ['Nos interesa que {otro} pierda valor en {barrio}. La minuta es de {n} €. No quedará nada por escrito.'],
        favorHecho: ['Trabajo conforme. Le hago llegar {n} €. Un placer.'],
        favorTarde: ['El encargo ha vencido sin ejecutarse. Consta en su expediente.'],
        golpe: ['Han entrado en una de nuestras oficinas de {barrio}. Le costará más de lo que se ha llevado.', 'He visto las imágenes. Tiene usted una espalda muy reconocible.'],
        calle: ['Me dicen que los conserjes de {barrio} ahora le saludan a usted primero. Curioso.'],
        pacto: ['Quedo satisfecho con el acuerdo. Lo mío es que todo el mundo firme algo.'],
        rota: ['Ha incumplido usted el acuerdo. Las cláusulas de penalización son desagradables.'],
        perdido: ['{barrio} figura ya a su nombre. Le felicito. Y le tengo muy en cuenta.'],
        pagado: ['Recibido. Queda usted al corriente.'],
        rebaja: ['Puedo aplicarle un descuento por pronto pago: {k} €. No lo comente.'],
        rebajaNo: ['Lamento que lo vea así. Iniciamos el procedimiento.'],
        negado: ['Queda constancia de su negativa. Pase usted un buen día, mientras pueda.'],
        trato: ['Suspendido durante {dias} días. Le enviaría una copia, pero no existe.'],
        cobrado: ['Aceptamos una compensación de {n} €. Es usted de los que leen antes de firmar.'],
        cobradoNo: ['No procede. Retiro la propuesta.'],
        rechazo: ['Entendido. Los gastos correrán de su cuenta.'],
        esperando: ['Como prefiera. Les diré que lleven zapatos cómodos.'],
        calma: ['Admito que el presupuesto del desalojo era excesivo. Queda aplazado.'],
        calmaNo: ['Sus argumentos son interesantes. Los señores ya van de camino.'],
        siTregua: ['Conforme. {dias} días naturales desde este momento.'],
        noTregua: ['La oferta no cubre los daños. Pruebe más adelante.'],
        regalo: ['Muy considerado. Lo haré constar en el apartado de buena voluntad.'],
        favorSi: ['Excelente. Yo no le he dicho nada.'],
        favorNo: ['Una lástima. Ofertas así no se repiten.'],
        silencio: ['Al no recibir respuesta, damos el asunto por cerrado. A nuestra manera.'],
      },
    },
    perros: {
      id: 'jefe_perros', name: 'Iván «Mordisco»', short: 'Mordisco',
      about: 'Heredó la banda a los veintidós y desde entonces no ha dormido una noche entera. Ataca mucho y piensa después. Solo respeta a quien no se aparta.',
      hours: [22, 27], power: 6, anger: 1.6, greedy: 0.8, price: 0.75, word: 0.1,
      say: {
        hola: ['Soy Mordisco. Si preguntas por qué me llaman así es que no quieres saberlo.'],
        primera: ['He visto que ya tienes gente en {barrio}. Un trocito. Qué mono. Disfrútalo mientras puedas.'],
        amenaza: ['ESTA NOCHE. {barrio}. A las {hora}. Tráete a tu gente que yo llevo a la mía.', 'Me han dicho que en {barrio} mandas tú. JAJAJA. A las {hora} voy a preguntarlo en persona.'],
        gana: ['¿Ves? {barrio} huele a perro otra vez. Como tiene que ser.', 'JAJAJA. Habéis corrido más que en la escuela.'],
        pierde: ['Vale. VALE. Hoy no era el día. Me habéis roto el coche, que lo sepas.', 'No me lo esperaba. Tienes gente dura. No se lo digas a nadie, pero mola.'],
        tributo: ['Por estar en {barrio} se paga. {n} €. No es una pregunta.'],
        tregua: ['Mira, tengo a medio grupo cojeando. {dias} días de paz y luego ya veremos. ¿Trato o qué?'],
        favor: ['No soporto a {otro}. Ve a {barrio} y dales un susto de mi parte. Te doy {n} €. En serio, los tengo aquí.'],
        favorHecho: ['¡¡¡LO HAS HECHO!!! Toma los {n} €. Me lo han contado tres veces y no me canso.'],
        favorTarde: ['Mucho sí, mucho sí, y luego nada. Eres un cuento.'],
        golpe: ['¿HAS SIDO TÚ? ¿Lo de {barrio}? Dime que has sido tú. Dímelo.', 'Me habéis dejado el local hecho un cristo. Os voy a devolver la visita.'],
        calle: ['La señora del kiosco de {barrio} me ha dicho que ya no me fía. ¿QUÉ LE HAS DADO?'],
        pacto: ['Yo no sé hablar sentado, pero ha estado bien. Las patatas, muy bien.'],
        rota: ['TENÍAMOS UN TRATO. Uno. Era lo único que tenías que hacer.'],
        perdido: ['Quédate {barrio}. Total, los bares eran una pena. Ya volveré.'],
        pagado: ['Así me gusta. Hoy duermes en tu cama.'],
        rebaja: ['Bah. {k} € y desaparece, que me lías.'],
        rebajaNo: ['¿Tú te crees que esto es un mercadillo? Vamos para allá.'],
        negado: ['JAJA. Me caes bien. Voy a ir igual.'],
        trato: ['{dias} días. Ni uno más. Y a ver qué hago yo ahora por las noches.'],
        cobrado: ['Joder. Toma, {n} €. Sales caro hasta en paz.'],
        cobradoNo: ['¿Pagarte YO? Olvídalo. Olvida todo.'],
        rechazo: ['Pues nada. Se lo digo a los míos. Se van a alegrar.'],
        esperando: ['ESO. Eso quería oír. Allí nos vemos.'],
        calma: ['Pff. Vale. Hoy hay partido, de todas formas.'],
        calmaNo: ['Bla, bla, bla. Me has convencido de llevar a dos más.'],
        siTregua: ['Venga, {dias} días. Pero no me escribas todas las noches, ¿eh?'],
        noTregua: ['¿Tregua? ¿Ahora que me estoy divirtiendo? Ni de broma.'],
        regalo: ['¿Esto es para mí? ¿Dónde está la trampa? ... Pues gracias, supongo.'],
        favorSi: ['¡Ese es el espíritu! Grábalo si puedes.'],
        favorNo: ['Qué sosería. Ya voy yo.'],
        silencio: ['¿Me dejas en visto? ¿A MÍ? Muy bien. Muy bien.'],
      },
    },
    fantasmas: {
      id: 'jefe_fantasmas', name: 'Noa «Cero»', short: 'Cero', female: true,
      about: 'Nadie la ha visto en persona dos veces. Sabe a qué hora te levantas. Nunca dice cuándo va a venir, solo que va a venir.',
      hours: [24, 29], power: 6, anger: 1, greedy: 0.5, price: 1.1, word: 0.1, secret: true,
      say: {
        hola: ['hola. soy cero. tranqui, este número no existe. el tuyo sí'],
        amenaza: ['esta noche te va a faltar algo en {barrio}. no te digo la hora. sería feo', 'he mirado tus turnos en {barrio}. tienen un agujero. nos vemos dentro'],
        gana: ['{barrio} vuelve a estar en silencio. gracias por dejar la luz encendida', 'fácil. cambia las cerraduras. y la contraseña del wifi, que da pena'],
        pierde: ['no salió como lo simulé. interesante. voy a tener que mirarte mejor', 'vale. eso no lo vi venir. y yo lo veo casi todo'],
        tributo: ['{n} € y tus cámaras de {barrio} siguen grabando. si no, graban otra cosa'],
        tregua: ['me aburre esto. {dias} días sin tocarnos. acepta y duerme tranqui'],
        favor: ['necesito ruido en {barrio}, donde {otro}. tú haces ruido muy bien. {n} €'],
        favorHecho: ['perfecto. {n} € en tu cuenta. en la otra, la que crees que no conozco'],
        favorTarde: ['se pasó el plazo. ya lo hice yo. en siete minutos'],
        golpe: ['has desenchufado cosas en {barrio}. ¿sabes cuánto tarda en arrancar eso?', 'te he visto en cuatro cámaras. en la tercera saludas. qué majo todo'],
        calle: ['la gente de {barrio} ha cambiado el fondo de pantalla. sales tú. es raro'],
        pacto: ['bien. casi me caes bien. casi'],
        rota: ['había un acuerdo. lo he borrado. ahora no hay nada'],
        perdido: ['{barrio} para ti. me voy a otro servidor. no me busques'],
        pagado: ['ok. borrado'],
        rebaja: ['{k} €. me has hecho gracia'],
        rebajaNo: ['no. ya estoy dentro, por cierto'],
        negado: ['apuntado. qué valiente todo'],
        trato: ['{dias} días. he puesto una alarma'],
        cobrado: ['{n} €. ya te han llegado. revisa'],
        cobradoNo: ['no. se cierra la ventana'],
        rechazo: ['ok. tú mismo'],
        esperando: ['no vas a saber cuándo. pero suerte'],
        calma: ['mm. cierto. esta noche no compensa. me voy a dormir'],
        calmaNo: ['escribes mucho cuando tienes miedo'],
        siTregua: ['vale. {dias} días. te dejo de leer los mensajes. casi todos'],
        noTregua: ['no. pregunta otro día'],
        regalo: ['no hacía falta. pero me lo quedo'],
        favorSi: ['guay. borra esto'],
        favorNo: ['ok. sin drama'],
        silencio: ['leído a las {hora}. sin respuesta. ok'],
      },
    },
  };

  // Lo que escribes tú
  const MINE = {
    pagar: ['Toma. Y que no se repita.', 'Ahí va el dinero. Quiero tranquilidad.'],
    regatear: ['Eso es una barbaridad. Vamos a hablar de números.', '¿Y si lo dejamos en algo razonable?'],
    negarse: ['No voy a pagar por estar en mi barrio.', 'De mí no vas a ver ni un euro.'],
    aceptar: ['Trato hecho.', 'De acuerdo. Yo cumplo.'],
    cobrar: ['Acepto, si me pagas los destrozos.'],
    rechazar: ['No. Esto se acaba cuando te vayas.', 'Ahora que voy ganando, no.'],
    plantar: ['Aquí te espero.', 'Ven. Voy a estar yo en la puerta.'],
    comprar: ['¿Y si esta noche te quedas en casa? Pago yo.'],
    hablar: ['Antes de hacer esto, piénsalo un momento.', 'Esto nos sale caro a los dos.'],
    favorSi: ['Cuenta con ello.', 'Me encargo.'],
    favorMas: ['Por ese dinero, no. Sube un poco y voy.'],
    favorNo: ['Esta no es mi guerra.'],
    tregua: ['Te propongo una tregua. Unos días sin tocarnos.', 'Vamos a parar un poco. Nos conviene.'],
    regalo: ['Te mando un detalle. Sin segundas.'],
  };

  // Lo que puedes contestar a cada cosa. cost = qué dato se paga, stat = depende de ti
  const ASKS = {
    amenaza: {
      opts: [
        { id: 'plantar', label: 'Decirle que le esperas allí', hint: 'Irás tú a defenderlo' },
        { id: 'comprar', label: 'Pagar para que no venga', cost: 'n', hint: 'Se queda en casa, pero se corre la voz' },
        { id: 'hablar', label: 'Quitarle la idea', stat: 'labia', base: 0.36, hint: 'Si sale mal, trae a más gente' },
      ],
    },
    tributo: {
      mins: 420,
      opts: [
        { id: 'pagar', label: 'Pagar', cost: 'n', hint: 'Dos días de calma' },
        { id: 'regatear', label: 'Dejarlo en {k} €', stat: 'labia', base: 0.46, hint: 'Si sale mal, atacan' },
        { id: 'negarse', label: 'No pagar', hint: 'Atacarán. Tu gente lo verá con buenos ojos' },
      ],
    },
    tregua: {
      mins: 600,
      opts: [
        { id: 'aceptar', label: 'Aceptar la tregua', hint: '{dias} días sin ataques. Tú tampoco puedes' },
        { id: 'cobrar', label: 'Aceptar si te pagan', stat: 'labia', base: 0.42, hint: '+{n} €. Si sale mal, no hay tregua' },
        { id: 'rechazar', label: 'Seguir la guerra', hint: 'Le sentará mal' },
      ],
    },
    favor: {
      mins: 600,
      opts: [
        { id: 'favorSi', label: 'Aceptar', hint: 'Tienes dos días para dar el golpe' },
        { id: 'favorMas', label: 'Pedirle {k} €', stat: 'labia', base: 0.45, hint: 'Si sale mal, retira la oferta' },
        { id: 'favorNo', label: 'Decirle que no' },
      ],
    },
  };

  // Tu gente: quién se entera antes y cómo lo cuenta después
  const CREW = {
    aviso: ['Ojo con {barrio}. Me ha llegado que van a ir sobre las {hora}.', 'Un primo mío ha visto mucho movimiento. Van a por {barrio}, a eso de las {hora}.', 'No me preguntes cómo lo sé: {barrio}, sobre las {hora}.'],
    aguanta: ['Han venido y se han ido. Seguimos mandando en {barrio}.', 'Aquí en {barrio} todo en orden. Bueno, falta una puerta. Pero en orden.', 'Se pensaban que esto estaba vacío. Ya no lo piensan.'],
    cae: ['Eran demasiados. Hemos perdido parte de {barrio}. Lo siento.', 'No he podido hacer más. Se han quedado con media calle.', 'Nos han echado de {barrio}. Dame un par de días y volvemos.'],
    guardia: ['Voy para {barrio}. Me llevo un termo.', 'En {barrio} me quedo. Si pasa algo, te enteras.'],
  };

  // =========================================================================
  // LO QUE PUEDES HACER EN UN BARRIO
  // =========================================================================
  const MODES = {
    pacto: {
      name: 'Sentarte con {jefe}', verb: 'Ir a hablar', brief: 'Una mesa, un mapa y mucha educación. Ganas menos, pero no te haces enemigos.',
      energy: 12, cash: 350, heat: 3, respect: 3, gain: 11, moral: 2, rival: 4, hours: [11, 25], mins: 18, stats: ['labia', 'astucia'], kinds: ['g_mesa'], steps: ['Saludar', 'Imprevisto', 'Cerrar'],
    },
    calle: {
      name: 'Ganarte a la calle', verb: 'Salir a la calle', brief: 'Los que abren la persiana cada mañana deciden quién manda. Que te conozcan a ti.',
      energy: 18, cash: 150, heat: 6, respect: 4, gain: 15, moral: 0, rival: -5, hours: [9, 23], mins: 16, stats: ['astucia', 'labia'], kinds: ['g_calle'], steps: ['Entrar', 'Imprevisto', 'Convencer'],
    },
    golpe: {
      name: 'Quitarles un local', verb: 'Dar el golpe', brief: 'Entras, lo cierras y te llevas la caja. Es lo que más control da y lo que peor sienta.',
      energy: 24, cash: 0, heat: 14, respect: 7, gain: 22, moral: -4, rival: -12, hours: [20, 30], mins: 12, stats: ['fuerza', 'conduccion'], kinds: ['g_golpe', 'dentro'], steps: ['Entrar', 'Imprevisto', 'Rematar'],
    },
    defensa: {
      name: 'Defender el barrio', verb: '', brief: '', energy: 10, cash: 0, heat: 8, respect: 6, gain: 100, moral: 0, rival: 0, hours: [0, 24], mins: 8, stats: ['fuerza', 'astucia'], kinds: ['g_defensa'], steps: ['Llegan', 'Imprevisto', 'Echarlos'],
    },
  };

  const TWISTS = {
    // --- En un golpe ---
    g_refuerzos: {
      in: ['g_golpe'],
      text: 'Se oye un coche en la puerta. Son dos de los suyos con la cena para todos. No contaban contigo.',
      opts: [
        o('labia', 'Abrirles y coger las bolsas', 0.5, r('«Pasad, que se enfría». Dejan la cena y se van a por el pan. Cierras con llave.', 0.1, -4), r('«¿Y tú quién eres?». La cena acaba en el suelo.', 0, 24)),
        o('fuerza', 'Esperarlos detrás de la puerta', 0.52, r('Dos minutos después están sentados, atados y cenando.', 0.1, 6, { energy: -5 }), r('Uno de ellos traía una sartén. Llena.', 0, 16, { hurt: true })),
        s('Salir por atrás y volver a entrar cuando se vayan', r('Cenan despacio. Hasta hacen café.', 0, 6, { mins: 35 })),
      ],
    },
    g_foto: {
      in: ['g_golpe'],
      text: 'Un chaval de la banda rival te está grabando con el móvil desde la acera. Tiembla más que tú.',
      opts: [
        o('labia', 'Preguntarle cuánto le pagan', 0.55, r('Menos que en una hamburguesería. Borra el vídeo y te pide trabajo.', 0.1, -6), r('Sale corriendo. El vídeo, también.', 0, 22)),
        o('astucia', 'Posar de espaldas y darle algo falso que contar', 0.52, r('Mañana sus jefes buscarán una furgoneta verde que no existe.', 0, -8), r('El vídeo tiene sonido. Y tú has dicho tu nombre.', 0, 24)),
        s('Bajar la persiana', r('Graba una persiana durante cuatro minutos.', 0, 10)),
      ],
    },
    // --- Ganándote la calle ---
    g_cobrador: {
      in: ['g_calle'],
      text: 'En mitad de la charla entra el cobrador de la otra banda. Viene cada semana a la misma hora. Hoy hay silencio.',
      opts: [
        o('fuerza', 'Decirle que aquí ya no se cobra', 0.52, r('Mira a la gente. La gente le mira a él. Se va sin el sobre.', 0.15, 4, { respect: 3, rival: -3 }), r('Vuelve con dos amigos. La gente mira al suelo.', -0.1, 18, { hurt: true })),
        o('labia', 'Invitarle a sentarse', 0.52, r('Cuenta que le deben tres meses. A la segunda caña ya trabaja para ti.', 0.12, -4), r('Se sienta. Lo escucha todo. Y se lo cuenta a su jefe.', -0.1, 14, { rival: -4 })),
        s('Pagar tú lo de todos', r('Hoy no ha pagado nadie. Se van a acordar.', 0.05, 0, { cash: -30 })),
      ],
    },
    g_abuela: {
      in: ['g_calle'],
      who: 'op_vecina',
      text: '«Tú eres de los que hacen ruido por las noches». Todo el portal está asomado a la escalera.',
      opts: [
        o('labia', 'Pedir perdón y subirle la compra', 0.58, r('Cuatro pisos y una bandeja de croquetas. Ahora eres de la casa.', 0.12, -5, { energy: -4, moral: 3 }), r('Cuatro pisos. Las croquetas no son para ti.', 0, 8, { energy: -6 })),
        o('astucia', 'Arreglarle la luz de la escalera', 0.56, r('Llevaba así desde el invierno pasado. Te aplauden. De verdad.', 0.12, 0, { mins: 12 }), r('Se va la luz de todo el edificio.', -0.1, 14, { mins: 20 })),
        s('Prometer que se acabó el ruido', r('«Eso dijeron los otros». Pero toma nota.', 0, 3)),
      ],
    },
    g_carteles: {
      in: ['g_calle'],
      text: 'Alguien ha ido detrás de ti arrancando todo lo que dejabas y pagando a la gente para que no te escuche.',
      opts: [
        o('astucia', 'Dar la vuelta y seguirle tú', 0.56, r('Te lleva hasta su lista de quién paga y quién no. Muy útil.', 0.15, 0, { mins: 10 }), r('Te lleva hasta un callejón. No era tan tonto.', -0.05, 18, { mins: 10 })),
        o('conduccion', 'Adelantarte y llegar antes a cada puerta', 0.55, r('A la quinta puerta se cansa. Tú no.', 0.12, 0, { energy: -5 }), r('Él va en bici. En este barrio, la bici gana.', 0, 10, { energy: -6 })),
        s('Pagar un poco más que él', r('Funciona. Es caro, pero funciona.', 0.05, 0, { cash: -40 })),
      ],
    },
    // --- En la mesa ---
    g_silla: {
      in: ['g_mesa'],
      text: 'Falta una silla. La que hay libre es la que da la espalda a la puerta. Todos esperan a ver qué haces.',
      opts: [
        o('labia', 'Sentarte y pedir algo de beber', 0.58, r('Alguien sonríe. El ambiente se afloja un poco.', 0.1, -4), r('Nadie se levanta a servirte.', -0.05, 10)),
        o('astucia', 'Mover la mesa entera', 0.54, r('Chirría una eternidad. Ahora la puerta la vigilan ellos y tú.', 0.12, 0, { respect: 2 }), r('Se cae el café encima del mapa. Encima de tu parte del mapa.', -0.1, 12)),
        s('Quedarte de pie', r('Se te cansan las piernas, pero ves la calle.', 0, 0, { energy: -4 })),
      ],
    },
    g_primo: {
      in: ['g_mesa'],
      who: 'op_portero',
      text: '«Este me debe una». Uno de los de la mesa te señala. No te suena de nada. Puede que tenga razón.',
      opts: [
        o('labia', 'Reírte y preguntarle cuánto', 0.56, r('Doce euros, de una apuesta de hace años. Se ríen hasta los de la puerta.', 0.1, -3), r('No era una broma, ni eran doce euros.', -0.1, 14)),
        o('fuerza', 'Mirarle sin decir nada', 0.52, r('A los diez segundos cree que se ha confundido de persona.', 0.1, 0, { respect: 2 }), r('A los diez segundos se levanta. Es más alto sentado, pero no mucho.', -0.05, 15, { rival: -3 })),
        s('Pagarle y seguir', r('Se guarda el dinero y no vuelve a hablar.', 0, 0, { cash: -20 })),
      ],
    },
    g_llamada: {
      in: ['g_mesa'],
      text: 'Suena un teléfono. Contestan, escuchan y dejan de sonreír. «Nos dicen que uno de los tuyos está ahora mismo en nuestra calle».',
      opts: [
        o('astucia', 'Preguntar quién llama', 0.55, r('Un tercero que quería fastidiar la reunión. Ahora tenéis algo en común.', 0.15, 0), r('Quien llama es su madre. Ha sido un mal momento para dudar.', -0.1, 12, { rival: -2 })),
        o('labia', 'Poner tu móvil encima de la mesa', 0.56, r('«Llamad vosotros». Nadie llama. Se aprecia el gesto.', 0.1, -5), r('Justo entonces te escribe uno de los tuyos. Desde su calle.', -0.1, 16)),
        s('Pedir disculpas por si acaso', r('No era verdad, pero queda bien.', -0.05, 0)),
      ],
    },
    // --- Defendiendo ---
    g_atras: {
      in: ['g_defensa'],
      text: 'Los de delante hacen mucho ruido. Demasiado. Alguien está entrando por la parte de atrás.',
      opts: [
        o('astucia', 'Apagar las luces y esperarlos dentro', 0.58, r('Se chocan entre ellos. Dos veces.', 0.15, -4), r('Tampoco tú ves nada. Se cuelan tres.', -0.1, 8, { mate: true })),
        o('fuerza', 'Bloquear la puerta con lo que haya', 0.56, r('Una nevera, dos bidones y un sofá. No pasa ni el aire.', 0.12, 0, { energy: -5 }), r('La puerta abría hacia fuera.', -0.1, 10, { energy: -6 })),
        s('Mandar a la mitad atrás', r('Aguantáis en los dos sitios. Justo, pero aguantáis.', 0, 4)),
      ],
    },
    g_herido: {
      in: ['g_defensa'],
      text: 'A uno de los tuyos le han dado con una botella. Se toca la frente y mira la mano como si no fuera suya.',
      opts: [
        o('fuerza', 'Sacarlo en brazos de la primera línea', 0.6, r('Pesa lo suyo. Los demás lo ven y aprietan los dientes.', 0.12, 0, { energy: -6, moral: 3 }), r('Llegas tarde. Se lleva otra.', -0.1, 6, { mate: true })),
        o('labia', 'Decirle que es un rasguño', 0.55, r('No lo es, pero se levanta. Vaya si se levanta.', 0.15, 0), r('Se mira en un cristal. No es un rasguño.', -0.05, 6, { mate: true })),
        s('Que se vaya a casa', r('Uno menos. Pero mañana estará bien.', -0.08, 0)),
      ],
    },
    g_vecinos: {
      in: ['g_defensa'],
      text: 'Se han encendido todas las ventanas de la calle. Los vecinos miran. Alguno ya tiene el teléfono en la mano.',
      opts: [
        o('labia', 'Gritarles que se metan dentro, que esto acaba ya', 0.56, r('Se apagan casi todas. De una cae una maceta. Sobre ellos.', 0.12, -10), r('Más ventanas. Ahora con niños.', 0, 22)),
        o('astucia', 'Llevar la pelea al descampado', 0.55, r('Lejos de las casas nadie llama a nadie.', 0.1, -14, { mins: 5 }), r('El descampado estaba lleno de barro. Y de ellos.', -0.1, 8, { mate: true })),
        s('Seguir y que miren', r('Mañana lo contarán. Para bien o para mal.', 0, 12)),
      ],
    },
    g_oferta: {
      in: ['g_defensa'],
      text: 'El que los manda levanta una mano. «Nadie tiene que acabar en el hospital. Dadnos la mitad y nos vamos».',
      opts: [
        o('labia', 'Decirle que sí y no darle nada', 0.52, r('Se gira para contárselo a los suyos. Cuando vuelve, ya sois el doble.', 0.18, 0), r('Se ha dado cuenta. Y está más enfadado que antes.', -0.1, 10)),
        o('fuerza', 'Contestarle dando un paso adelante', 0.55, r('Él da uno atrás. Los suyos lo ven.', 0.15, 4, { respect: 3 }), r('Él también da un paso adelante.', -0.05, 8, { hurt: true })),
        s('Aceptar un trozo pequeño', r('Un par de esquinas. Se van medio contentos.', -0.12, -8)),
      ],
    },
  };

  const MOMENTS = {
    // =======================================================================
    // GOLPES: uno por barrio
    // =======================================================================
    golpe_muelles_sur_1: {
      text: 'La caseta del muelle nueve es donde apuntan todo lo que entra. Dentro hay dos estibadores, una radio y una estufa.',
      opts: [
        o('conduccion', 'Cruzar una carretilla delante de la puerta', 0.55, r('No se abre ni a patadas. Ahora la caseta es tuya y ellos, de momento, también.', 0.45, 4), r('La carretilla va marcha atrás. Tú, no.', 0.2, 20)),
        o('fuerza', 'Entrar y sentarte en la silla del jefe', 0.52, r('Se miran, recogen los abrigos y salen. Uno te deja el café.', 0.5, 6, { respect: 2 }), r('El de la izquierda descarga sacos desde los quince años.', 0.2, 16, { hurt: true })),
        s('Esperar al cambio de turno', r('Cinco minutos sin nadie. Suficiente para cambiar la cerradura.', 0.35, 3, { mins: 25 })),
      ],
    },
    golpe_muelles_sur_2: {
      text: 'Tienes el libro de entradas en la mano. Fuera, una grúa se ha parado y el foco se gira despacio hacia la caseta.',
      opts: [
        o('astucia', 'Llamar por la radio imitando al capataz', 0.52, r('«Falsa alarma, sigue con lo tuyo». La grúa sigue con lo suyo.', 0.65, -6), r('El capataz era ella.', 0.3, 24)),
        o('fuerza', 'Arrancar el cuadro de luces', 0.55, r('Todo el muelle a oscuras. Los tuyos entran andando.', 0.65, 8), r('Se apagan tus luces. Las de la grúa van aparte.', 0.35, 22)),
        s('Llevarte el libro y dejar la caseta', r('Sin el libro no saben lo que tienen. Tú sí.', 0.4, 2)),
      ],
    },
    golpe_distrito_financiero_1: {
      text: 'Planta doce. Una placa dorada con un nombre que no existe y una recepcionista que no te quita ojo.',
      opts: [
        o('labia', 'Decirle que vienes a auditar', 0.54, r('Se le va el color de la cara. Te abre todos los armarios.', 0.5, -4), r('«¿A quién?». Tenías que haber traído una carpeta.', 0.2, 20)),
        o('astucia', 'Subir con los de la limpieza', 0.56, r('Con un carrito y una bata eres invisible.', 0.45, 0, { mins: 10 }), r('Te mandan limpiar los baños. Todos.', 0.2, 10, { mins: 25 })),
        s('Esperar a la hora de la comida', r('A las dos y media no queda nadie. Ni la planta de plástico.', 0.35, 2, { mins: 30 })),
      ],
    },
    golpe_distrito_financiero_2: {
      text: 'En el despacho del fondo hay un cajón con los contratos de medio barrio. El ascensor acaba de pararse en tu planta.',
      opts: [
        o('conduccion', 'Bajar por el garaje con su propio coche', 0.52, r('Asientos de cuero y la barrera abierta. Los contratos, en el maletero.', 0.7, 4), r('La barrera pide una tarjeta. La tarjeta pide otra tarjeta.', 0.3, 24)),
        o('labia', 'Cruzarte con ellos en el pasillo y saludar', 0.52, r('«Buenos días». «Buenos días». La gente bien vestida no hace preguntas.', 0.65, -5), r('«¿Esa carpeta es nuestra?». Sí. Lo pone bien grande.', 0.3, 26)),
        s('Hacer fotos y dejarlo todo como estaba', r('No saben que lo sabes. De momento.', 0.4, 0)),
      ],
    },
    golpe_barrio_asfalto_1: {
      text: 'El taller de la persiana roja. Se oye música, un motor y a alguien cantando muy mal. Aquí cobraban antes a tu esquina.',
      opts: [
        o('fuerza', 'Levantar la persiana de un tirón', 0.54, r('La música se para. El que cantaba, no. Los otros salen por la ventana.', 0.5, 7, { respect: 2 }), r('Está echada por dentro. Ahora saben que estás fuera.', 0.2, 20)),
        o('conduccion', 'Entrar con un coche «averiado»', 0.57, r('Lo suben al elevador y te invitan a pasar. Ya estás dentro.', 0.45, -3), r('Le encuentran una avería de verdad. Te cobran.', 0.2, 10, { cash: -20 })),
        s('Esperar a que salgan a fumar', r('Salen los tres. Cierras tú.', 0.35, 4, { mins: 15 })),
      ],
    },
    golpe_barrio_asfalto_2: {
      who: 'op_perro',
      text: '«Conozco esta calle desde niño. No me voy a ir porque lo digas tú». Tiene una llave inglesa y ninguna gana de usarla.',
      opts: [
        o('labia', 'Ofrecerle seguir en el taller, pero contigo', 0.56, r('Mira la llave. Mira el taller. «¿Con contrato?».', 0.7, -4, { moral: 3 }), r('Escupe al suelo. En este barrio eso es un no.', 0.3, 14)),
        o('fuerza', 'Quitarle la llave inglesa', 0.54, r('Se la quitas despacio. Casi parece aliviado.', 0.65, 5), r('Sí que tenía ganas de usarla.', 0.3, 14, { hurt: true })),
        s('Dejarle una noche para pensarlo', r('Mañana la persiana estará a medio abrir. Es un principio.', 0.4, 0)),
      ],
    },
    golpe_suburbio_digital_1: {
      text: 'Un sótano que zumba. Doscientas luces verdes, un ventilador enorme y una puerta con teclado que te pide ocho números.',
      opts: [
        o('astucia', 'Mirar qué teclas están gastadas', 0.55, r('Cuatro teclas brillantes. A la tercera, clic.', 0.5, 0, { mins: 6 }), r('Están gastadas todas. Suena un pitido que no te gusta.', 0.2, 22)),
        o('fuerza', 'Desmontar la puerta por las bisagras', 0.54, r('Mucha cerradura y tres tornillos. La dejas apoyada en la pared.', 0.45, 6, { energy: -5 }), r('Una de las bisagras tiene su propia alarma. Quién hace eso.', 0.2, 22, { energy: -5 })),
        s('Esperar a que traigan una pizza', r('La puerta se abre sola. La pizza se la queda el repartidor.', 0.35, 3, { mins: 25 })),
      ],
    },
    golpe_suburbio_digital_2: {
      text: 'Una pantalla se enciende sola. «hola. ya que estás aquí, no toques el cable azul». Hay tres cables azules.',
      opts: [
        o('astucia', 'Desenchufar todos menos los azules', 0.54, r('Las luces verdes se apagan una a una. El silencio es precioso.', 0.7, 0), r('Se apagan las tuyas también. Y se cierra la puerta.', 0.3, 24)),
        o('labia', 'Contestarle en el teclado', 0.5, r('Le preguntas qué hace el azul. Te lo cuenta. Le encanta contarlo.', 0.7, -5, { rival: 2 }), r('Mientras escribías, ha mandado tu foto a medio barrio.', 0.3, 24)),
        s('Llevarte los discos y salir', r('Pesan más que tú. Dentro está la vida de mucha gente.', 0.45, 5, { energy: -6 })),
      ],
    },
    golpe_mercado_viejo_1: {
      text: 'El almacén de las subastas está lleno de cajas con número. En la puerta, un anciano dormido con una campanilla en la mano.',
      opts: [
        o('astucia', 'Quitarle la campanilla sin despertarlo', 0.57, r('Un dedo, otro dedo. Sigue soñando.', 0.5, 0), r('Dormía con los ojos cerrados. Pero no dormía.', 0.2, 22)),
        o('labia', 'Despertarlo y decirle que eres el nuevo dueño', 0.52, r('«Otro más», dice. Te da las llaves y vuelve a cerrar los ojos.', 0.5, -3), r('Toca la campanilla. Se oye en tres calles.', 0.2, 24)),
        s('Entrar por el tejado', r('Telarañas, polvo y una vista preciosa. Pero dentro.', 0.35, 5, { mins: 15, energy: -5 })),
      ],
    },
    golpe_mercado_viejo_2: {
      text: 'La próxima subasta es mañana y todo lo que se vende está aquí. Se oye una persiana. Alguien ha venido a mirar el género antes de tiempo.',
      opts: [
        o('conduccion', 'Cargar las mejores cajas y salir por el callejón', 0.54, r('Caben once. Mañana subastarán aire.', 0.7, 6), r('Entre dos puestos de fruta. Encajas perfectamente. Demasiado.', 0.3, 24)),
        o('labia', 'Abrir y venderle algo', 0.54, r('Paga en el acto y te pregunta cuándo abres. «Desde hoy», le dices.', 0.7, -4), r('Pregunta por una caja que no sabes ni pronunciar.', 0.35, 16)),
        s('Cambiar los números de las cajas', r('Tardarán semanas en entender qué ha pasado.', 0.45, 0, { mins: 12 })),
      ],
    },
    golpe_zona_industrial_1: {
      text: 'Una nave con las ventanas pintadas de negro. Doce personas empaquetando y dos vigilando a las doce.',
      opts: [
        o('fuerza', 'Ir a por los dos que vigilan', 0.52, r('Los doce dejan de empaquetar. Alguno sonríe.', 0.5, 8, { respect: 2, moral: 2 }), r('Eran dos en la puerta. Dentro, cuatro.', 0.2, 20, { hurt: true })),
        o('astucia', 'Hacer sonar la sirena del descanso', 0.57, r('Salen todos a la vez, vigilantes incluidos. Hoy el descanso es largo.', 0.5, 0), r('Hoy ya habían descansado.', 0.2, 18)),
        s('Colarte en el turno siguiente', r('Te dan una bata y un gorro. Empaquetas un rato.', 0.35, 0, { mins: 35 })),
      ],
    },
    golpe_zona_industrial_2: {
      text: 'El encargado te enseña las llaves de la nave y las del camión. «Solo te llevas unas. Decide rápido, que vienen los del turno de noche».',
      opts: [
        o('conduccion', 'Coger las del camión y cruzarlo en la entrada', 0.54, r('Nadie entra ni sale. La nave viene de regalo.', 0.7, 6), r('Tiene catorce marchas. Encuentras tres.', 0.3, 22)),
        o('fuerza', 'Coger las dos', 0.5, r('Te las da. Sabía que ibas a hacer eso.', 0.75, 8, { respect: 2 }), r('Las de la nave se quedan en su mano. Su mano se cierra.', 0.3, 20, { hurt: true })),
        s('Coger las de la nave y cerrar por dentro', r('Los del turno de noche llaman un rato. Luego se van.', 0.45, 5)),
      ],
    },

    // =======================================================================
    // GANARTE A LA CALLE
    // =======================================================================
    calle_muelles_sur: {
      text: 'La cantina del puerto a la hora del bocadillo. Cuarenta personas, una tele sin sonido y nadie que te mire.',
      opts: [
        o('labia', 'Subirte a una silla y presentarte', 0.52, r('Corto y claro. Alguien golpea la mesa. Aquí eso es un aplauso.', 0.45, 3), r('Vuelve el sonido de la tele.', 0.2, 10)),
        o('astucia', 'Sentarte con quien reparte los turnos', 0.57, r('Te apunta en una servilleta quién manda de verdad.', 0.45, 0, { mins: 8 }), r('Habla de fútbol hasta que se acaba el descanso.', 0.2, 6, { mins: 15 })),
        s('Pagar una ronda', r('Cuarenta cafés. Cuarenta caras que ya te suenan.', 0.35, 0, { cash: -30 })),
      ],
    },
    calle_distrito_financiero: {
      text: 'Los que mandan aquí no llevan corbata: conserjes, camareros y el del parking. Saben a qué hora entra y sale todo el mundo.',
      opts: [
        o('labia', 'Aprenderte sus nombres', 0.57, r('Nadie se los había preguntado en once años.', 0.45, -3), r('Llamas Paco a Pedro. A los dos.', 0.2, 8)),
        o('astucia', 'Ofrecerles algo mejor que una propina', 0.54, r('Un aparcamiento, un médico, un colegio. Cada uno pide una cosa y tú la tienes.', 0.5, 0), r('Uno se ofende. Los otros hacen como que se ofenden.', 0.2, 14)),
        s('Dejar propina en todas partes', r('Funciona como siempre ha funcionado.', 0.35, 0, { cash: -40 })),
      ],
    },
    calle_barrio_asfalto: {
      text: 'Aquí te conocen. Te vieron pasar bolsas en la esquina. Media calle te saluda y la otra media se cambia de acera.',
      opts: [
        o('labia', 'Ir primero a los que se cambian de acera', 0.55, r('Tenían motivos. Los escuchas todos. Al final te sacan una silla.', 0.5, -4, { moral: 2 }), r('Tenían motivos. Y vasos de agua en la ventana.', 0.2, 8)),
        o('fuerza', 'Quitar tú el coche quemado de la plaza', 0.56, r('Seis meses llevaba ahí. Para la tarde hay niños jugando.', 0.45, 0, { energy: -7, moral: 3 }), r('Se mueve un metro. Ahora tapa el portal.', 0.2, 8, { energy: -8 })),
        s('Dar una vuelta con quien siempre te ha saludado', r('Tres portales, dos bares y una abuela.', 0.35, 0)),
      ],
    },
    calle_suburbio_digital: {
      text: 'Un local de pantallas abierto toda la noche. Los chavales de aquí hacen papeles falsos entre partida y partida.',
      opts: [
        o('astucia', 'Retarlos a una partida', 0.54, r('Pierdes con estilo y ganas la revancha. Te hacen un hueco.', 0.48, 0, { mins: 10 }), r('Diecinueve segundos. Lo han grabado.', 0.2, 6)),
        o('labia', 'Contarles lo que se paga fuera por esos papeles', 0.55, r('Les están pagando la décima parte. Dejan de jugar.', 0.5, 0), r('Ya lo sabían. Quien no sabía cosas eras tú.', 0.2, 10)),
        s('Pagarles la conexión de un mes', r('Te ponen nombre de usuario. Es un honor, por lo visto.', 0.35, 0, { cash: -30 })),
      ],
    },
    calle_mercado_viejo: {
      text: 'Las seis filas del mercado. En cada puesto pagan por estar, y nadie sabe muy bien a cambio de qué.',
      opts: [
        o('labia', 'Ir puesto por puesto preguntando qué falta', 0.56, r('Luz, agua y que alguien ate a ese perro. Lo apuntas todo.', 0.48, 0, { mins: 10 }), r('Falta de todo. Te han vendido dos kilos de limones.', 0.2, 6, { cash: -5 })),
        o('astucia', 'Hablar solo con la del puesto más viejo', 0.57, r('Asiente una vez. Antes de comer lo sabe todo el mercado.', 0.5, 0), r('Es sorda. Y le caes mal igualmente.', 0.2, 8)),
        s('Comprar un poco en cada puesto', r('Vuelves a casa con comida para un mes.', 0.35, 0, { cash: -35 })),
      ],
    },
    calle_zona_industrial: {
      text: 'El autobús de las seis trae al turno entero. Tienes el tiempo que tarda en fumarse un cigarro toda esa gente.',
      opts: [
        o('labia', 'Hablarles de horas extra que se pagan', 0.55, r('Alguien repite «que se pagan» para que lo oigan los de atrás.', 0.5, 0), r('Eso les prometieron los anteriores.', 0.2, 10)),
        o('conduccion', 'Llevar tú a los que han perdido el autobús', 0.57, r('Tres viajes. Entran a su hora y te dan la mano uno a uno.', 0.45, 0, { energy: -5 }), r('Tres viajes. Al tercero entran tarde por tu culpa.', 0.2, 8, { energy: -5 })),
        s('Repartir café en la entrada', r('Hace frío. Es la mejor idea que ha tenido nadie en años.', 0.35, 0, { cash: -20 })),
      ],
    },
    calle_fin_1: {
      text: 'La trastienda de un bar. Han venido más de los que esperabas y nadie quiere ser el primero en hablar.',
      opts: [
        o('labia', 'Decir en voz alta lo que piensan todos', 0.55, r('Un silencio. Luego hablan todos a la vez. Ya está hecho.', 0.65, 0, { respect: 2 }), r('No era eso lo que pensaban.', 0.3, 12)),
        o('astucia', 'Dejar que hable el más callado', 0.56, r('Dice cuatro frases. Pesan más que las tuyas.', 0.65, -3), r('Dice que tiene que irse. Se van tres con él.', 0.3, 8)),
        s('Apuntar teléfonos y no forzar nada', r('Once números. Alguno contestará.', 0.42, 0)),
      ],
    },
    calle_fin_2: {
      text: 'Toca elegir quién va a cuidar de la calle por ti. Se han ofrecido dos hermanos que no se hablan desde Navidad.',
      opts: [
        o('labia', 'Sentarlos juntos hasta que se hablen', 0.52, r('Era por una herencia. Era una cafetera. Ahora trabajan los dos para ti.', 0.7, 0, { moral: 2 }), r('Era por una herencia. Y ahora también por esto.', 0.3, 12, { mins: 15 })),
        o('astucia', 'Darle a cada uno una acera', 0.57, r('Compiten por ver cuál está mejor. Perfecto.', 0.65, 0), r('Discuten por dónde pasa la línea. Con tiza.', 0.32, 10)),
        s('No elegir a ninguno todavía', r('Se quedan los dos esperando. La calle también.', 0.42, 0)),
      ],
    },
    calle_fin_3: {
      text: 'Alguien ha pintado tu nombre en una pared. Está mal escrito, pero es enorme. La gente se para a mirarlo.',
      opts: [
        o('astucia', 'Tacharlo tú delante de todos', 0.54, r('«Aquí no manda un nombre». Lo repiten durante semanas.', 0.7, -5, { respect: 2 }), r('Manchas a una señora. Con abrigo.', 0.3, 12)),
        o('fuerza', 'Subirte al andamio y corregir la falta', 0.54, r('Aplausos. Una letra y la pared es tuya.', 0.65, 8, { respect: 3 }), r('El andamio tenía opinión propia.', 0.3, 12, { hurt: true })),
        s('Dejarlo como está', r('Con el tiempo, la gente lo dirá así.', 0.42, 6)),
      ],
    },

    // =======================================================================
    // SENTARTE CON EL JEFE
    // =======================================================================
    pacto_puerto_1: {
      who: 'jefe',
      text: '«Siéntate. Aquí se come primero y se habla después». Te ha puesto delante un plato de sardinas y no te quita ojo.',
      opts: [
        o('labia', 'Comértelas todas y preguntar por la receta', 0.58, r('Limón y paciencia. Se le nota que le ha gustado la pregunta.', 0.45, -3, { rival: 2 }), r('Te has comido también la de adorno.', 0.2, 6)),
        o('astucia', 'Preguntarle qué barco le ha dado más guerra', 0.55, r('Media hora de historia. Y al final, un dato que vale dinero.', 0.5, 0, { mins: 12 }), r('Se queda mirando al mar un buen rato. Mal tema.', 0.2, 8)),
        s('Comer en silencio', r('No molestas. Tampoco avanzas mucho.', 0.35, 0)),
      ],
    },
    pacto_firma_1: {
      who: 'jefe',
      text: '«Le agradezco la puntualidad. He preparado un borrador». Son cuarenta páginas y la letra es muy pequeña.',
      opts: [
        o('astucia', 'Ir directo a la última página', 0.55, r('Ahí estaba. La cláusula mala siempre va al final. Sonríe: era una prueba.', 0.5, 0, { rival: 2 }), r('La última página está en blanco. La mala era la treinta y dos.', 0.2, 8)),
        o('labia', 'Cerrar la carpeta y pedirle que se lo cuente', 0.55, r('En voz alta suena mucho peor. Tacha tres párrafos.', 0.48, 0), r('Lo cuenta. Entero. Con las notas al pie.', 0.2, 4, { mins: 25 })),
        s('Leerlo todo', r('Una hora larga. No encuentras nada, y eso también es raro.', 0.35, 0, { mins: 35 })),
      ],
    },
    pacto_perros_1: {
      who: 'jefe',
      text: '«A mí esto de hablar me pone nervioso». Mueve la pierna tan rápido que tiembla la mesa. Detrás hay tres más igual que él.',
      opts: [
        o('fuerza', 'Echarle un pulso', 0.52, r('Pierde y se ríe a carcajadas. Ahora sí se puede hablar.', 0.5, 0, { respect: 2, rival: 3 }), r('Ganas tú, y eso tampoco le gusta. Rompe la mesa.', 0.2, 12, { rival: -2 })),
        o('labia', 'Pedir patatas para todos', 0.57, r('Con la boca llena escucha bastante mejor.', 0.45, -3), r('Quería las de jamón.', 0.2, 6)),
        s('Ir al grano', r('Se lo agradece. No se ha enterado de la mitad.', 0.35, 0)),
      ],
    },
    pacto_fantasmas_1: {
      who: 'jefe',
      text: '«has llegado cuatro minutos antes. te he visto dar la vuelta a la manzana». Está de verdad ahí, con una capucha y dos móviles.',
      opts: [
        o('astucia', 'Decirle qué has visto tú de ella', 0.54, r('Las zapatillas gastadas, el billete de tren. Deja un móvil en la mesa.', 0.5, 0, { rival: 3 }), r('Te corrige en todo. Hasta en el color de tus calcetines.', 0.2, 6)),
        o('labia', 'Apagar tu móvil delante de ella', 0.57, r('Lo mira apagarse. Es la mayor muestra de respeto que conoce.', 0.48, -5), r('«ese no. el otro». No tenías otro. ¿O sí?', 0.2, 10)),
        s('Contestar solo lo que pregunta', r('Doce preguntas. Ya sabía once.', 0.35, 0)),
      ],
    },
    pacto_fin_1: {
      who: 'jefe',
      text: 'Hay un plano de {barrio} encima de la mesa y un solo lápiz rojo. Lo coge, te mira y te lo pasa.',
      opts: [
        o('labia', 'Dibujar una línea justa y explicarla', 0.56, r('La mira del derecho y del revés. La repasa con el dedo. Vale.', 0.65, 0, { rival: 3 }), r('«Eso no es una línea. Es un insulto».', 0.3, 8, { rival: -3 })),
        o('astucia', 'Dejar fuera la calle que no quiere nadie', 0.54, r('Discute dos horas por esa calle. Tú te llevas el resto.', 0.75, 0), r('Resulta que ahí vive su familia.', 0.3, 10, { rival: -4 })),
        s('Pedir poco', r('Firmado en un minuto. Pequeño, pero tuyo.', 0.42, 0)),
      ],
    },
    pacto_fin_2: {
      who: 'jefe',
      text: '«Me parece bien. Solo falta una cosa: que me digas por qué tendría que fiarme de ti».',
      opts: [
        o('labia', 'Contarle una verdad que no te deja bien', 0.55, r('Tarda en contestar. Luego te da la mano, y aprieta.', 0.7, 0, { rival: 4, moral: 2 }), r('Era una verdad demasiado grande.', 0.3, 6, { rival: -3 })),
        o('astucia', 'Preguntarle a quién más tiene', 0.54, r('A nadie. Lo sabíais los dos.', 0.68, 0, { respect: 2 }), r('Tiene a otro. Está en la habitación de al lado.', 0.3, 10)),
        s('Poner dinero encima', r('Es la respuesta de siempre. Suele valer.', 0.45, 0, { cash: -40 })),
      ],
    },

    // =======================================================================
    // DEFENDER LO TUYO: loot es lo que aguantas. Con 60 % o más, no te quitan nada
    // =======================================================================
    defensa_puerto_1: {
      text: 'Vienen andando por el medio de la calle, en silencio y con ganchos de estibador. Ella va delante. Son puntuales.',
      opts: [
        o('fuerza', 'Salir a la puerta y plantarte', 0.56, r('Se paran a diez pasos. Nadie esperaba que salieras.', 0.45, 0, { respect: 2 }), r('Se paran a diez pasos. Luego dan once.', 0.12, 8, { energy: -4 })),
        o('conduccion', 'Cerrar la calle con dos coches', 0.57, r('Por ahí ya no pasan de tres en tres. De uno en uno son menos.', 0.42, 3), r('Los apartan a pulso. Estibadores.', 0.12, 10)),
        s('Esperarlos dentro, con todo cerrado', r('Golpean la persiana. La persiana aguanta un rato.', 0.28, 5)),
      ],
    },
    defensa_firma_1: {
      text: 'Tres furgonetas blancas y ocho hombres con chaleco y papeles. «Buenos días. Esto es un desalojo». Los papeles parecen de verdad.',
      opts: [
        o('astucia', 'Pedirles el número de expediente', 0.57, r('Se miran. El que tenía que saberlo no ha venido.', 0.45, -5), r('Se lo saben. Y llevan copia para ti.', 0.12, 8)),
        o('labia', 'Llamar a los vecinos a gritos', 0.55, r('En dos minutos hay cincuenta personas y una señora con una escoba.', 0.45, 6), r('Salen dos. Uno pregunta si están contratando.', 0.12, 12)),
        s('Leerles el papel entero en voz alta', r('Les haces perder media hora. Tu gente la aprovecha.', 0.28, 0, { mins: 20 })),
      ],
    },
    defensa_perros_1: {
      text: 'Se los oye llegar desde cuatro calles antes. Motos, gritos y una bocina que toca una canción. Van a entrar por donde caiga.',
      opts: [
        o('astucia', 'Dejar abierta la puerta que lleva al patio', 0.57, r('Entran todos. El patio no tiene otra salida.', 0.45, 0), r('Uno se queda fuera. Era el que llevaba las llaves de las motos. Y la gasolina.', 0.12, 12)),
        o('fuerza', 'Recibirlos en la acera', 0.55, r('El primero se baja de la moto. El segundo ya no se baja.', 0.45, 6, { respect: 2 }), r('Vienen muchos. Vienen demasiados.', 0.12, 8, { mate: true })),
        s('Tirar aceite en la entrada', r('No es elegante. Es muy divertido.', 0.3, 5)),
      ],
    },
    defensa_fantasmas_1: {
      text: 'Se apagan las farolas. Todas a la vez. Tu móvil no tiene cobertura y en la esquina ya hay sombras que antes no estaban.',
      opts: [
        o('astucia', 'Escuchar y no moverte', 0.56, r('Un crujido a la izquierda. Llegas antes que ellos a su propio sitio.', 0.45, -4), r('El crujido era un señuelo. Claro que lo era.', 0.12, 8)),
        o('conduccion', 'Encender los faros de todos los coches', 0.57, r('Seis siluetas congeladas en mitad de la calle. Una saluda.', 0.45, 5), r('No arrancan. Ninguno. Ya habían pasado por aquí.', 0.12, 10)),
        s('Ir puerta por puerta con una linterna', r('Lento, pero encuentras a dos.', 0.28, 3, { mins: 10 })),
      ],
    },
    defensa_fin_1: {
      text: 'Quedan pocos en pie, de los suyos y de los tuyos. El que los manda respira hondo y mira la salida. Todavía no se va.',
      opts: [
        o('fuerza', 'Ir a por él', 0.54, r('No hace falta ni tocarlo. Da media vuelta y los demás detrás.', 0.65, 4, { respect: 3 }), r('Ese también sabía pelear. Os quedáis los dos sentados en el suelo.', 0.2, 10, { hurt: true })),
        o('labia', 'Señalarle la salida', 0.56, r('«Por hoy está bien». Se van cojeando y en orden.', 0.6, -6), r('Cree que tienes miedo. Se acercan otra vez.', 0.2, 10, { mate: true })),
        s('Dejar que se vayan con algo', r('Se llevan un trozo de calle y una anécdota.', 0.28, -6)),
      ],
    },
    defensa_fin_2: {
      text: 'Llegan refuerzos. Los faros doblan la esquina y nadie sabe todavía si son los tuyos o los suyos.',
      opts: [
        o('astucia', 'Gritar «¡ya era hora!» como si fueran tuyos', 0.56, r('Los otros se lo creen y echan a correr. Era el camión de la basura.', 0.68, 0), r('Eran suyos. Te lo agradecen.', 0.2, 12, { mate: true })),
        o('conduccion', 'Cruzarles un coche antes de que lleguen', 0.55, r('Se paran en seco. Desde ahí no pueden ni abrir las puertas.', 0.62, 5), r('Lo cruzas. Pero en la otra calle.', 0.2, 12)),
        s('Apretaros en la puerta y aguantar', r('Codo con codo. Se pierde la acera, no el portal.', 0.34, 4)),
      ],
    },
    defensa_fin_3: {
      text: 'Han conseguido entrar en el local de la esquina. Si se hacen fuertes ahí, mañana será suyo.',
      opts: [
        o('fuerza', 'Entrar detrás de ellos', 0.54, r('Tres minutos muy largos. Salen por la ventana, y no por gusto.', 0.68, 6), r('Una puerta estrecha y mucha gente al otro lado.', 0.2, 10, { mate: true })),
        o('astucia', 'Cortarles la luz y el agua, y esperar', 0.56, r('A la media hora salen. Preguntan si hay un baño.', 0.62, -4, { mins: 25 }), r('Han traído bocadillos.', 0.2, 6, { mins: 25 })),
        s('Olvidarte de la esquina y guardar el resto', r('Una esquina. Se puede vivir sin una esquina.', 0.3, 0)),
      ],
    },
  };

  // Cuánto cuenta cada paso según salga bien, vayas a lo seguro o falle. Fallar tiene que doler, y al defender
  // lo seguro no basta: ahí lo que te sostiene es la gente que hayas dejado
  const WEIGH = { ataque: { win: 1, sure: 0.75, lose: 0.35 }, defensa: { win: 0.8, sure: 0.5, lose: 0.3 } };
  Object.keys(MOMENTS).forEach((k) => {
    const w = WEIGH[k.startsWith('defensa') ? 'defensa' : 'ataque'];
    const scale = (res, by) => (res.loot = Number((res.loot * by).toFixed(2)));
    MOMENTS[k].opts.forEach((x) => {
      scale(x.win, x.sure ? w.sure : w.win);
      if (x.lose) scale(x.lose, w.lose);
    });
  });
  Object.assign(IC.JobsData.TWISTS, TWISTS);
  Object.assign(IC.JobsData.MOMENTS, MOMENTS);

  IC.WarData = { PLACES, BOSSES, MINE, ASKS, CREW, MODES };
})(window);
