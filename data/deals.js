// Imperio Criminal — data/deals.js
// Los negocios grandes que trae El Pirri: la gente de fuera con la que trata, los coches de la empresa, lo que dice al
// proponerte algo, al traerte la respuesta y al volver, y lo que puede pasar por el camino. Las reglas están en core/deals.js.
//
// {quien}: con quién se trata     {ciudad}, {g}, {que}, {n}, {cuando}: lo hablado     {nombre}: quién conduce
// {o} es el género de {quien}

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  // =========================================================================
  // DÓNDE. hours: lo que se tarda en ir con un coche normal     risk: lo vigilado que está aquello
  // =========================================================================
  const CITIES = {
    murcia: { name: 'Murcia', hours: 4, risk: 0.85 },
    zaragoza: { name: 'Zaragoza', hours: 4, risk: 0.9 },
    valencia: { name: 'Valencia', hours: 5, risk: 1 },
    salamanca: { name: 'Salamanca', hours: 5, risk: 0.8 },
    bilbao: { name: 'Bilbao', hours: 6, risk: 1 },
    malaga: { name: 'Málaga', hours: 7, risk: 1.15 },
    vigo: { name: 'Vigo', hours: 8, risk: 1.05 },
    lisboa: { name: 'Lisboa', hours: 9, risk: 1.1 },
    andorra: { name: 'Andorra', hours: 7, risk: 1.4 },
    ibiza: { name: 'Ibiza', hours: 9, risk: 1.2, fly: true },
    tenerife: { name: 'Tenerife', hours: 13, risk: 1, fly: true },
  };

  // =========================================================================
  // CON QUIÉN
  // does: qué tratos tiene     wants: qué pide (q: calidad mínima; item: del laboratorio)     price: lo que paga de lo que
  // vale en la calle     style: cómo negocia     eye: lo que entiende     at: a qué hora queda     era: desde cuándo
  // =========================================================================
  const PEOPLE = {
    socio_mana: {
      name: 'Pilar «La Maña»', f: true, city: 'zaragoza', tag: 'Tres bares en Zaragoza', does: ['venta'], wants: [{ q: 'buena', w: 3 }, { q: 'neutra', w: 2 }],
      price: 0.9, style: 'recta', eye: 0.65, at: 21,
      intro: 'Te cuento quién es: Pilar lleva tres bares y no ha regateado en su vida. Dice un número y lo dice en serio.',
      bio: 'Dice un precio y lo mantiene. Si le subes mucho, cuelga.',
    },
    socio_mendi: {
      name: 'Iñaki «Mendi»', city: 'bilbao', tag: 'Cocina para ochenta en Bilbao', does: ['venta'], wants: [{ q: 'excelente', w: 3 }, { q: 'buena', w: 2 }],
      price: 0.95, style: 'lujo', eye: 0.9, at: 20,
      intro: 'Iñaki lleva una sociedad gastronómica. Lo quiere todo de primera: el chuletón, el vino y lo nuestro. A cambio, paga.',
      bio: 'Paga muy bien, pero distingue lo bueno de lo que lo parece.',
    },
    socio_falla: {
      name: 'Vicent «Mascletà»', city: 'valencia', tag: 'Fiestas y pirotecnia en Valencia', does: ['venta'], wants: [{ item: 'extasis', w: 3 }, { item: 'mdma', w: 2 }, { q: 'buena', w: 2 }],
      price: 0.88, style: 'regateo', eye: 0.35, at: 23,
      intro: 'Vicent monta fiestas y castillos de fuegos. Habla a gritos por costumbre, no te lo tomes a mal.',
      bio: 'Empieza por lo bajo y disfruta regateando. Siempre se le puede sacar algo más.',
    },
    socio_mares: {
      name: 'Macarena «Siete Mares»', f: true, city: 'malaga', tag: 'Alquila barcos en Málaga', does: ['venta', 'compra'], wants: [{ q: 'neutra', w: 3 }, { q: 'buena', w: 2 }, { item: 'purple_drank', w: 1 }], sells: ['neutra', 'buena'],
      price: 0.86, style: 'regateo', eye: 0.45, at: 19, size: 1.2,
      intro: 'Macarena alquila barcos a turistas. A ella le da igual de dónde venga, pero lo quiere en cantidad.',
      bio: 'Quiere cantidad antes que calidad, y regatea hasta el aparcamiento.',
    },
    socio_percebe: {
      name: 'Suso «Percebe»', city: 'vigo', tag: 'Media vida en el mar, en Vigo', does: ['compra', 'venta'], wants: [{ q: 'buena', w: 2 }, { item: 'cristal', w: 1 }], sells: ['buena', 'excelente'],
      price: 0.9, style: 'calma', eye: 0.6, at: 7,
      intro: 'Suso tarda en contestar, y cuando contesta te hace otra pregunta. Pero lo que promete, lo cumple.',
      bio: 'Se toma su tiempo para contestar. Nunca le ha fallado a nadie.',
    },
    socio_huerta: {
      name: 'Ezequiel «Limonero»', city: 'murcia', tag: 'Invernaderos en Murcia', does: ['compra'], sells: ['neutra', 'buena'],
      price: 0.9, style: 'recta', eye: 0.7, at: 8, size: 1.2,
      intro: 'Ezequiel tiene invernaderos hasta donde alcanza la vista. Entre tomatera y tomatera hay otra cosa.',
      bio: 'Vende lo que cultiva, a buen precio y sin rodeos.',
    },
    socio_becas: {
      name: 'Aurora «Matrícula»', f: true, city: 'salamanca', tag: 'Pisos de estudiantes en Salamanca', does: ['venta'], wants: [{ q: 'neutra', w: 3 }, { q: 'buena', w: 2 }, { item: 'extasis', w: 1 }],
      price: 0.85, style: 'lio', eye: 0.3, at: 18, size: 0.8,
      intro: 'Aurora alquila quince pisos de estudiantes. Es simpática y un desastre: apunta las citas en servilletas.',
      bio: 'Entiende poco y se fía mucho. Lo malo es que nunca sabes cómo va a acabar la cita.',
    },
    socio_fado: {
      name: 'Duarte «Fado»', city: 'lisboa', tag: 'Antigüedades en Lisboa', does: ['venta', 'compra'], wants: [{ q: 'excelente', w: 2 }, { q: 'buena', w: 3 }, { item: 'mdma', w: 1 }], sells: ['buena', 'excelente'],
      price: 0.96, style: 'calma', eye: 0.75, at: 22,
      intro: 'Duarte vende muebles viejos en Lisboa. Está lejos y suspira mucho, pero es de los que mejor pagan.',
      bio: 'Está lejos y contesta sin prisa. De los que mejor pagan.',
    },
    socio_nieve: {
      name: 'Montse «Forfait»', f: true, city: 'andorra', tag: 'Apartamentos de esquí en Andorra', does: ['venta'], wants: [{ q: 'excelente', w: 3 }, { item: 'mdma', w: 2 }, { item: 'cristal', w: 1 }],
      price: 1.05, style: 'lujo', eye: 0.8, at: 17, size: 0.85,
      intro: 'Montse trabaja con gente que baja la montaña en trajes de mil euros. Paga como nadie, pero hay una frontera por medio.',
      bio: 'La que mejor paga. Para llegar hay que pasar una frontera.',
    },
    socio_cala: {
      name: 'Ximo «Amanecer»', city: 'ibiza', tag: 'Lleva una sala en Ibiza', does: ['venta'], wants: [{ item: 'extasis', w: 3 }, { item: 'mdma', w: 3 }, { q: 'excelente', w: 2 }],
      price: 1.12, style: 'lujo', eye: 0.6, at: 23,
      intro: 'Ximo lleva una sala en Ibiza donde se entra de noche y se sale con gafas de sol. Ahí un coche no nos sirve de nada.',
      bio: 'Paga precios de isla. Solo se llega en avión.',
    },
    socio_calima: {
      name: 'Yeray «Calima»', city: 'tenerife', tag: 'Hoteles en Tenerife', does: ['venta'], wants: [{ q: 'buena', w: 3 }, { q: 'excelente', w: 2 }, { item: 'extasis', w: 1 }],
      price: 1.08, style: 'calma', eye: 0.5, at: 16,
      intro: 'Yeray surte a medio hotel de Tenerife. No tiene prisa para nada, así que no le metas tú ninguna.',
      bio: 'Se lo toma con calma y paga bien. Solo se llega en avión.',
    },
  };

  // room: cuánto puede subir de lo primero que dice     turns: las veces que aguanta que le discutas     wait: horas en contestar
  const STYLES = {
    recta: { room: [0.05, 0.1], turns: 2, wait: [3, 6], label: 'Va al grano' },
    regateo: { room: [0.17, 0.27], turns: 3, wait: [3, 7], label: 'Le gusta regatear' },
    calma: { room: [0.1, 0.16], turns: 3, wait: [7, 12], label: 'Sin prisas' },
    lujo: { room: [0.09, 0.15], turns: 2, wait: [4, 8], label: 'Quiere lo mejor' },
    lio: { room: [0.1, 0.22], turns: 3, wait: [4, 11], label: 'Un caos de persona' },
  };

  // =========================================================================
  // LOS COCHES. load: gramos que caben     speed: cuánto corre     disc: lo poco que llama la atención (de 100)
  // =========================================================================
  const CARS = {
    pirri: { name: 'El coche de El Pirri', load: 300, speed: 0.95, disc: 40, gas: 11, own: true, desc: 'Un utilitario del 98 con más kilómetros que la Luna. Lo conocen hasta los radares.' },
    utilitario: { name: 'Utilitario gris', load: 450, speed: 1, disc: 58, gas: 9, price: 900, desc: 'Como otros mil. Pequeño, pero nadie se vuelve a mirarlo.' },
    furgoneta: { name: 'Furgoneta de reparto', load: 1200, speed: 0.88, disc: 52, gas: 14, price: 2400, desc: 'Cabe de todo. A la policía también le gusta mirar dentro.' },
    familiar: { name: 'Familiar con sillita', load: 800, speed: 0.97, disc: 74, gas: 11, price: 3600, desc: 'Sillita, migas de galleta y pegatina de bebé a bordo. Nadie sospecha de una familia.' },
    berlina: { name: 'Berlina negra', load: 600, speed: 1.25, disc: 46, gas: 16, price: 6500, desc: 'Llega antes que nadie. Y todo el mundo la ve llegar.' },
    funebre: { name: 'Coche fúnebre', load: 1600, speed: 0.85, disc: 88, gas: 15, price: 9000, desc: 'Nadie para un coche fúnebre. Lo que da yuyu es conducirlo.' },
    mudanzas: { name: 'Camión de mudanzas', load: 4000, speed: 0.76, disc: 66, gas: 24, price: 12000, desc: 'Entre un sofá y tres lámparas cabe media cosecha.' },
  };
  // El avión no se compra: se paga cada vez. Lo lleva quien conoce El Pirri
  const PLANE = { name: 'Un vuelo y dos maletas', load: 350, disc: 64, cost: 380, desc: 'Billetes, maletas y propina para quien no mira.' };

  // =========================================================================
  // LO QUE TE PROPONE
  // =========================================================================
  const OFFER = {
    venta: [
      'He organizado una reunión con {quien}, en {ciudad}. Quiere {g} de {que} y pone {n} € sobre la mesa. Sería {cuando}. ¿Aceptas?',
      'Me ha llamado {quien} desde {ciudad}. Necesita {g} de {que} y habla de {n} €. Quedaríamos {cuando}. ¿Qué le digo?',
      'Tengo algo serio. {quien}, en {ciudad}: {g} de {que} por {n} €, {cuando}. Tú mandas.',
      'Hay una reunión que nos interesa. {quien} se llevaría {g} de {que} en {ciudad}, {cuando}. Ofrece {n} €.',
    ],
    casa: [
      '{quien} pasa por aquí {cuando}. Se llevaría {g} de {que} por {n} €, sin que nadie coja el coche. ¿Te interesa?',
      'Esta vez vienen a casa. {quien} quiere {g} de {que}, {cuando}. Paga {n} €: menos que yendo nosotros, pero no movemos un dedo.',
      'He quedado con {quien} en el local {cuando}, si te parece bien. {g} de {que} por {n} €.',
    ],
    compra: [
      '{quien} suelta {g} de {que} por {n} €. Hay que ir a buscarlo a {ciudad}, {cuando}. En la calle vale más del doble.',
      'He organizado una reunión para comprar {g} de {que} por {n} €. Es con {quien}, en {ciudad}, {cuando}. ¿Aceptas?',
      'Si andas justo de hierba, escucha: {quien} tiene {g} de {que} en {ciudad}. Pide {n} €, y la recogida sería {cuando}.',
    ],
    porte: [
      'Un favor bien pagado. {quien} necesita que alguien le lleve un paquete a {ciudad}, {cuando}. No preguntes qué hay dentro, que yo no he preguntado. Son {n} €.',
      '{quien} paga {n} € por un viaje a {ciudad}, {cuando}. Un paquete de {g} y ninguna pregunta. Solo ponemos el coche.',
    ],
    vuelo: [
      'Esto es otra cosa: {quien}, en {ciudad}. {g} de {que} por {n} €, {cuando}. El coche ahí no llega, pero conozco a quien conoce al de las maletas.',
      'Prepárate, que esto va por el aire. {quien} paga {n} € por {g} de {que} puestos en {ciudad}, {cuando}. Los billetes corren de nuestra cuenta.',
    ],
  };
  // La primera vez que trae algo así, lo explica
  const FIRST = {
    todo: 'Esto no es vender en una esquina. Aquí las cosas van despacio: yo llevo el recado, espero la respuesta y te la traigo.',
    coche: 'Hay que ir hasta allí. Si no tienes coche de empresa, llevo el mío, pero cabe poco y canta mucho.',
    vuelo: 'En avión va poca cosa y se paga bien. Los billetes los pagas tú, y de las maletas me encargo yo.',
    grande: 'Ojo, que todo eso no cabe en ningún coche de los nuestros. O vamos con menos, o compras uno más grande.', // Esta, siempre que pase
  };

  // Lo que contestas tú y lo que dice al llevarse el recado
  const YOU = {
    si: ['Adelante, ciérralo.', 'Me parece bien. Hecho.', 'Dile que sí.', 'Venga, vamos a por ello.', 'Me gusta. Ciérralo antes de que se arrepienta.', 'Sí. Y que no se hable más.', 'Vale. Tú pones la cara y yo la mercancía.', 'Trato hecho. Avísale.'],
    no: ['Esta vez no.', 'Paso. Ya saldrá otra cosa.', 'No me convence, déjalo.', 'Ahora no nos viene bien.', 'No. Pero dale las gracias.', 'Esta la dejamos correr.'],
    pide: { n: '{n} €', g: '{g}', d: 'y {d} más para prepararlo' },
    anular: ['Anúlalo. No va a poder ser.', 'Llama y dile que no podemos.', 'Me he pillado los dedos. Anúlalo.'],
  };
  const SENT = {
    bien: ['Se lo digo. En cuanto me conteste, te aviso.', 'Voy a llamar. No esperes la respuesta en cinco minutos, que esta gente se lo piensa.', 'Bien visto. Le llega ahora mismo.', 'Me gusta cómo piensas. Marcando.', 'Se lo suelto con el café, que es cuando mejor entra.', 'Eso mismo le habría pedido yo. Ahora te digo.'],
    normal: ['Se lo paso. Ya te diré.', 'Le doy el recado y esperamos.', 'Vale. Cuando sepa algo te escribo.', 'Apuntado. Le llamo en un rato.', 'Se lo digo tal cual, a ver por dónde sale.'],
    mal: ['Lo que tú digas. Se lo paso.', 'Recado dado. A ver.', 'Vale. Llamo. Otra vez.'],
  };
  const DEAL = [
    'Hecho. Queda para {cuando}.', 'Trato cerrado con {quien}: {cuando}. No me hagas quedar mal.', 'Dado. {quien} nos espera {cuando}.', 'Ya está hablado: {cuando}, y sin sorpresas.', 'Cerrado. {quien} ya lo ha apuntado: {cuando}.',
    'Pues tenemos cita: {cuando}. Ve preparándolo con tiempo, que luego todo son prisas.',
  ];
  const PASS = {
    bien: ['Sin problema. Le digo que otra vez será.', 'Tú sabrás. A mí me parece bien.', 'Bien hecho. A mí tampoco me olía bien.', 'Tranquilidad, que el teléfono suena todos los días.'],
    normal: ['Vale. Se lo digo.', 'Pues nada. Ya saldrá otra cosa.', 'Lo entiendo. Se lo digo con cariño.', 'Apuntado: que no.'],
    mal: ['Otra que dejas pasar. Tú sabrás.', 'Me paso el día colgado del teléfono para esto. Vale.'],
  };

  // Lo que contestan, según cómo son. si: aceptan     otra: contraoferta     final: es lo último     nada: se levantan
  const REPLY = {
    recta: {
      si: ['{quien} dice que bien, que no hacía falta tanta vuelta.', 'Que sí. {quien} no ha tardado ni un minuto en contestar.'],
      otra: ['{quien} no pasa de ahí: {g} por {n} €.', 'Me dice que {n} € por {g}, y que ya está subiendo más de lo que quería.'],
      final: ['{quien} dice que {n} € por {g}, y que si no, tan amigos. Yo no volvería a llamar.', 'Última palabra de {quien}: {g}, {n} €. Sí o no.'],
      nada: ['{quien} me ha colgado. Le has pedido la luna.', 'Dice {quien} que para reírse ya tiene la tele. Se acabó.'],
    },
    regateo: {
      si: ['Se ha quejado media hora, pero {quien} dice que sí.', '{quien} ha llorado, ha jurado que le arruinas y ha aceptado. Lo normal.'],
      otra: ['{quien} se ha llevado las manos a la cabeza. Dice que {n} € por {g}, y que porque eres tú.', '«¿Pero tú quieres que cierre?», me dice. Se queda en {n} € por {g}. Yo creo que hay más.'],
      final: ['Ya no baila más: {g} por {n} €. {quien} se ha puesto en serio.', '{quien} dice que hasta aquí ha llegado: {n} € por {g}. Esta vez le creo.'],
      nada: ['{quien} se ha cansado. Con lo que le gusta discutir, ya es difícil.', 'Se ha levantado de la mesa. {quien} dice que ya hablaremos otro año.'],
    },
    calma: {
      si: ['Ha tardado, pero {quien} dice que sí.', '{quien} dice que lo ha consultado con la almohada y que adelante.'],
      otra: ['{quien} se lo ha pensado: {n} € por {g}. Y me ha preguntado qué tal el tiempo por aquí.', 'Me ha contestado con otra pregunta, pero al final: {g} por {n} €.'],
      final: ['{quien} no le da más vueltas: {g} por {n} €. Si te vale, bien, y si no, también.', 'Dice que ya se lo ha pensado bastante. {n} € por {g}.'],
      nada: ['{quien} dice que mejor lo dejamos. Muy educado todo, pero es que no.', 'Suspiro largo y «otra vez será». Con {quien}, eso es que no.'],
    },
    lujo: {
      si: ['{quien} dice que sí, siempre que sea de la buena. Yo no le daría el cambiazo.', 'Aceptado. {quien} no discute por dinero, pero va a mirar cada gramo.'],
      otra: ['{quien} sube a {n} € por {g}. Por más, dice, espera que venga con lazo.', 'Se queda en {n} € por {g}. Me ha dicho que la calidad no se negocia, pero el precio un poco sí.'],
      final: ['{quien} dice que {n} € por {g} es lo que vale lo mejor, y que lo nuestro aún está por ver.', 'Última oferta: {g} por {n} €. {quien} tiene a otra persona esperando.'],
      nada: ['{quien} ya se lo ha comprado a otro. Con esa gente no se juega a esto.', 'Me ha dado las gracias con mucha clase. Traducido: que no.'],
    },
    lio: {
      si: ['{quien} dice que sí. Bueno, primero me ha llamado Manolo, pero dice que sí.', 'Que vale, que sí a todo. No sé si me estaba escuchando.'],
      otra: ['{quien} ha perdido la servilleta con los números, pero cree que son {n} € por {g}.', 'A ver si lo he entendido: {g} por {n} €. Se cortaba, había una fiesta detrás.'],
      final: ['{quien} dice que {n} € por {g}, que se queda sin batería y que sí o no.', 'Que no puede más, que {g} por {n} € y que le digas algo hoy.'],
      nada: ['{quien} ya no se acuerda de qué hablábamos. Se ha perdido por el camino.', 'Le he llamado tres veces. Al final me ha dicho que ya lo ha apañado con un primo.'],
    },
  };
  // Si no contestas a tiempo
  const LATE = {
    oferta: ['{quien} se ha cansado de esperar. Le he dicho que tenías lío.', 'Lo de {quien} ya se lo ha llevado otra gente. Más rápida, no mejor.', 'Lo de {quien} se ha enfriado. Cuando me tengas ahí esperando, al menos dime que no.'],
  };

  // Lo que opina de lo que vas a pedir. Con confianza te lo dice claro
  const VIEW = {
    si: ['Eso te lo compran sin pestañear.', 'Por ahí entra seguro. Igual te quedas corto.'],
    justo: ['Por ahí anda el límite. Yo lo probaría.', 'Va justo, pero lo veo.'],
    duro: ['Se va a quejar. Te hará otra oferta.', 'Mucho pides. Algo subirá, pero no tanto.'],
    loco: ['Con eso nos cuelga.', 'No me hagas llamar para decir esa cifra.'],
    vago: ['Tú sabrás. Yo no digo nada.', 'A mí no me preguntes, que solo llevo recados.'],
  };

  // =========================================================================
  // PREPARARLO Y SALIR
  // =========================================================================
  const WARN = {
    viaje: ['Lo de {quien} es {cuando}. El coche tiene que salir a las {hora} y aún no hay nada preparado.', 'Te recuerdo lo de {ciudad}. O preparamos algo antes de las {hora} o no llegamos.'],
    casa: ['{quien} viene {cuando} y no has apartado nada. ¿Qué le enseño, las paredes?', 'Queda poco para que llegue {quien}. Aparta los {g} o me toca dar conversación.'],
    poco: ['Para lo de {quien} nos falta género: son {g} y no los veo por ningún lado.'],
  };
  // Con buena relación, si se te pasa lo prepara él
  const DIDIT = ['Como no decías nada, lo de {quien} lo he preparado yo. De nada.', 'He apartado lo de {quien} y he sacado el coche. Para eso estoy.'];
  const GO = {
    yo: ['Salgo para {ciudad} con {coche}. Vuelvo {vuelta}.', 'Depósito lleno y bocadillo hecho. Salgo para {ciudad} y vuelvo {vuelta}.', 'En marcha. {ciudad}, allá voy. Calcula que estoy de vuelta {vuelta}.'],
    otro: ['{nombre} sale hacia {ciudad} con {coche}. Vuelve {vuelta}.', 'Ya ha salido el coche. Conduce {nombre}, y vuelve de {ciudad} {vuelta}.'],
    vuelo: ['Las maletas ya están facturadas. Sabremos algo {vuelta}.', 'Ya han despegado las maletas. Yo, desde aquí, con los dedos cruzados. Sabremos algo {vuelta}.'],
  };
  const FAIL = {
    casa: ['{quien} ha venido, ha mirado las estanterías vacías y se ha ido. Yo no sabía dónde meterme.', 'Se ha presentado {quien} y no había nada que enseñar. Le he hecho un café. Se lo ha dejado entero.'],
    viaje: ['Lo de {quien} se ha perdido. Nos ha estado esperando en {ciudad} como un{a} pasmarote.', 'Acaba de llamar {quien}. No hemos aparecido y no le ha hecho ninguna gracia.'],
    anular: ['Se lo he dicho a {quien}. Ha estado un rato callad{o}. Mala señal.', 'Anulado. {quien} me ha preguntado si somos una banda o una comunidad de vecinos.'],
  };

  // =========================================================================
  // CÓMO ACABA
  // =========================================================================
  const END = {
    venta: ['Todo en orden. {quien} ha pagado {n} € y me ha dado un abrazo que casi me parte.', 'Ya está de vuelta el dinero: {n} €. {quien} content{o}, y yo también.', 'Entregado y cobrado: {n} €. Así da gusto.'],
    casa: ['{quien} se ha llevado lo suyo. {n} € en la caja, y ni hemos bajado la persiana.', 'Visto, pesado y pagado. {n} €.'],
    compra: ['Aquí está todo: {g} de {que}. Pesado dos veces.', 'De vuelta con {g} de {que}. El coche huele que alimenta.'],
    porte: ['Paquete entregado. {n} € por conducir y callarse.', 'Hecho. Sigo sin saber qué llevaba, y así quiero seguir. {n} €.'],
    vuelo: ['Las maletas han llegado y el dinero también: {n} €.', '{n} €. Y dice {quien} que la próxima vez vayas tú, que invita a la copa.'],
    poco: ['Hemos cobrado {n} €. No es lo hablado, pero es dinero.', '{n} €. Podía haber ido mejor, y también mucho peor.'],
    nada: ['No hay dinero. Mañana será otro día, pero hoy no me preguntes.', 'Hemos vuelto con las manos vacías. No me apetece hablar del tema.'],
  };
  const CHEAT = {
    pillado: ['{quien} ha abierto una bolsa, la ha olido y me ha mirado. Sabe que no es lo que pidió. Ha pagado menos, y de la confianza ni hablamos.', 'Nos han pillado con lo flojo. {quien} se ha quedado con ello, pero rebajado, y no se le va a olvidar.'],
    colado: ['{quien} no se ha dado cuenta de lo que llevaba. Que no se convierta en costumbre.'],
    justo: ['Llevábamos menos de lo hablado. {quien} ha pagado lo que había y ha torcido el gesto.'],
    tarde: ['Llegamos tarde y se notó: {quien} pagó menos de lo hablado.'],
    nuncaviene: ['Cuando llegamos, {quien} ya se había ido. Nos volvemos con todo.'],
  };

  // La primera vez que vuelve con su coche, te pide uno de empresa
  const BUYCAR = [
    'Una cosa. Mi coche no aguanta otro viaje de estos, y la policía ya lo saluda.',
    'Nos hace falta uno de la empresa. Los hay discretos, los hay grandes y los hay que corren: las tres cosas a la vez, no. Míralos en Negocios.',
  ];
  const SEEN = ['Ojo, que {coche} ya les suena. Yo le cambiaría la matrícula.', 'Dos veces me han mirado raro con {coche}. Toca cambiar la matrícula o dejarlo descansar.'];

  // =========================================================================
  // LO QUE PASA POR EL CAMINO
  // leg: dónde puede pasar     bad: es un peligro (si no, solo una anécdota)     own: lo que hace quien conduce si no contestas
  // by: de qué depende (disc: lo discreto que es el coche; mano: saber conducir; temple: no ponerse nervioso; labia: hablar bien;
  //     matón: llevar escolta; trato: que se fíen de ti)     p: probabilidad fija     base: de lo que se parte
  // win / lose: { text, lose: parte de la carga que se pierde, jail: probabilidad de que se lleven a quien conduce, hours: retraso,
  //     short: parte del dinero que no se cobra, pay: lo que cuesta, seen: cuánto se fijan en el coche, heat, rel, trust, cancel }
  // =========================================================================
  const EVENTS = {
    control: {
      leg: ['salida', 'carretera', 'entrada'], bad: true, w: 3, own: 'rodeo', title: 'Control en la carretera',
      text: ['Control de la Guardia Civil a un kilómetro. Se ven las luces desde aquí. ¿Qué hago?', 'Están parando coches ahí delante, y no son pocos. Dime algo rápido.'],
      opts: [
        { id: 'pasar', label: 'Pasa con toda normalidad', by: 'disc', base: 0.22, win: { text: ['He bajado la ventanilla, he dado los buenos días y me han dicho que siguiera. Tengo la camisa empapada.', 'Ni me han mirado. A la furgoneta de detrás, en cambio, le han sacado hasta la rueda.'] }, lose: { text: ['Me han hecho abrir el maletero. He salvado lo que he podido.', 'Han tirado del hilo hasta dar con parte de la carga. Lo demás no lo han visto.'], lose: [0.35, 0.6], jail: 0.3, seen: 18, heat: 4 } },
        { id: 'rodeo', label: 'Métete por la secundaria', hint: 'Tres horas más', by: 'fijo', p: 0.93, win: { text: ['He dado media provincia de vuelta, pero ni un uniforme.'], hours: 3 }, lose: { text: ['Me he perdido por un camino de cabras y se ha roto una bolsa.'], hours: 4, lose: [0.05, 0.12] } },
        { id: 'cafe', label: 'Para en el bar y espera', hint: 'Unas dos horas', by: 'temple', base: 0.5, win: { text: ['Me he tomado tres cafés mirando por la ventana. Ya se han ido.'], hours: 2 }, lose: { text: ['El control ha entrado a desayunar. Me han podido los nervios, y he tenido que dejar parte en la cuneta.'], hours: 2, lose: [0.15, 0.3] } },
      ],
    },
    moto: {
      leg: ['carretera', 'salida', 'entrada'], bad: true, w: 2, own: 'gasolina', title: 'Una moto detrás',
      text: ['Llevo una moto de Tráfico detrás desde hace diez minutos. Ni me adelanta ni se va.', 'Tengo a una pareja de Tráfico pegada al coche. O les gusta el color o les gusta otra cosa.'],
      opts: [
        { id: 'seguir', label: 'Sigue a noventa y sonríe', by: 'temple', base: 0.42, win: { text: ['Se han ido por la salida del hospital. No era por mí.'] }, lose: { text: ['Me he saltado una línea de los nervios y me han parado. Multa, y media carga por el desagüe.'], lose: [0.25, 0.45], pay: 200, seen: 14, heat: 3 } },
        { id: 'gasolina', label: 'Para a echar gasolina', by: 'disc', base: 0.38, win: { text: ['He puesto veinte euros y han pasado de largo. Me tiemblan las piernas.'], hours: 0.5 }, lose: { text: ['Han parado a mi lado a por agua. El perro ha hecho el resto.'], lose: [0.3, 0.55], jail: 0.25, seen: 18, heat: 4 } },
        { id: 'correr', label: 'Písale y piérdelos', hint: 'Se van a quedar con el coche', by: 'mano', base: 0.3, win: { text: ['Dos rotondas, un polígono y ya no están. Ha sido precioso.'], seen: 22, rel: 1 }, lose: { text: ['No ha habido manera. He tirado todo lo que he podido antes de parar.'], lose: [0.6, 0.9], jail: 0.45, seen: 30, heat: 8 } },
      ],
    },
    perro: {
      leg: ['carretera', 'destino'], bad: true, w: 2, own: 'irse', title: 'Un perro con buen olfato',
      text: ['En el área de servicio hay un perro policía que no le quita ojo al maletero. Yo a él tampoco.', 'He parado a comer y al lado ha aparcado una patrulla con perro. El perro ya sabe algo.'],
      opts: [
        { id: 'irse', label: 'Arranca despacio y vete', by: 'temple', base: 0.45, win: { text: ['Me he ido masticando. El bocadillo se ha quedado allí, descanse en paz.'] }, lose: { text: ['Ha empezado a ladrar cuando arrancaba. He soltado lastre por el camino.'], lose: [0.25, 0.45], seen: 15, heat: 3 } },
        { id: 'bocata', label: 'Tírale medio bocadillo', by: 'fijo', p: 0.66, win: { text: ['Se lo ha comido entero y me ha dado la pata. Somos amigos.'], rel: 1 }, lose: { text: ['Era un perro muy profesional. El bocadillo ni lo ha olido.'], lose: [0.3, 0.5], jail: 0.2, seen: 15, heat: 3 } },
        { id: 'charla', label: 'Dale conversación al agente', by: 'labia', base: 0.4, win: { text: ['Me ha contado media vida. Se separó en marzo, el hombre. Ni se ha acordado del perro.'], hours: 1 }, lose: { text: ['Le he hablado tanto que se ha interesado por mí. Han abierto el maletero.'], lose: [0.35, 0.6], jail: 0.35, seen: 20, heat: 4 } },
      ],
    },
    averia: {
      leg: ['carretera'], bad: true, w: 2, own: 'grua', title: 'El coche no arranca',
      text: ['Humo blanco. El coche se ha parado en mitad de la autovía con todo dentro.', 'He pinchado, y la rueda de repuesto está debajo de lo que llevamos. Fíjate qué gracia.'],
      opts: [
        { id: 'apano', label: 'Apáñalo como puedas', by: 'mano', base: 0.42, win: { text: ['Con una brida y un calcetín. No preguntes, pero anda.'], hours: 1 }, lose: { text: ['Lo he dejado peor. Ha tenido que venir la grúa y ha costado el doble.'], hours: 5, pay: 260 } },
        { id: 'grua', label: 'Llama a una grúa', hint: 'Unas tres horas y 140 €', by: 'fijo', p: 0.9, win: { text: ['El de la grúa no ha preguntado nada. Le he dado propina para que siga sin preguntar.'], hours: 3, pay: 140 }, lose: { text: ['Con la grúa ha venido una patrulla a ayudar. Qué majos. He tenido que tirar una parte al barranco.'], hours: 3, pay: 140, lose: [0.2, 0.4], heat: 2 } },
        { id: 'auto', label: 'Para a alguien y pídele ayuda', by: 'labia', base: 0.45, win: { text: ['Ha parado un camionero con más herramientas que un taller. No ha querido ni cobrar.'], hours: 1 }, lose: { text: ['Ha parado uno, sí. Y cuando me he dado la vuelta faltaba una bolsa.'], hours: 2, lose: [0.12, 0.25] } },
      ],
    },
    frontera: {
      leg: ['destino'], bad: true, w: 9, own: 'cola', only: 'andorra', title: 'La frontera',
      text: ['La frontera está hoy llena de gente con chaleco. Miran uno de cada cinco.', 'Hay cola en la aduana y están abriendo maleteros. Nos quedan ocho coches.'],
      opts: [
        { id: 'cola', label: 'Aguanta la cola', by: 'disc', base: 0.26, win: { text: ['Han parado al de delante y al de detrás. A mí me han dicho que buen viaje.'] }, lose: { text: ['Ha tocado. Han encontrado la mitad y han dado las gracias.'], lose: [0.4, 0.6], jail: 0.3, seen: 20, heat: 4 } },
        { id: 'noche', label: 'Vuelve de noche, cuando relevan', hint: 'Cuatro horas más', by: 'fijo', p: 0.9, win: { text: ['A las tantas solo quedaba uno, y estaba con el móvil. Pasado.'], hours: 4 }, lose: { text: ['De noche eran menos, pero más despiertos. He tenido que dejar algo por el camino.'], hours: 4, lose: [0.2, 0.35] } },
        { id: 'esquis', label: 'Compra unos esquís y ponlos en el techo', hint: 'Cuestan 180 €', by: 'temple', base: 0.55, win: { text: ['Con los esquís puestos me han preguntado por la nieve. He dicho que blanca.'], pay: 180, rel: 1 }, lose: { text: ['Me han preguntado en qué estación iba a esquiar y he dicho que en la de autobuses.'], pay: 180, lose: [0.3, 0.5], seen: 15, heat: 3 } },
      ],
    },
    aeropuerto: {
      leg: ['salida', 'destino'], bad: true, w: 9, own: 'esperar', by: 'avion', title: 'Las maletas',
      text: ['Una de las maletas ha salido por la cinta que no era. La de los objetos especiales.', 'Hay más perros que pasajeros en el aeropuerto. La maleta sigue en la bodega.'],
      opts: [
        { id: 'recoger', label: 'Que la recoja como si nada', by: 'disc', base: 0.24, win: { text: ['Ha enseñado el billete, ha firmado un papel y ha salido con ella. Yo ya estaba rezando.'] }, lose: { text: ['La han abierto delante de todo el mundo. Adiós a lo que llevaba.'], lose: [0.45, 0.7], heat: 5 } },
        { id: 'esperar', label: 'Que espere al cambio de turno', hint: 'Seis horas más', by: 'fijo', p: 0.86, win: { text: ['Con el turno nuevo ha salido por la puerta de siempre.'], hours: 6 }, lose: { text: ['Cuando ha vuelto a por ella, alguien se había servido.'], hours: 6, lose: [0.2, 0.35] } },
        { id: 'dejar', label: 'Que la deje allí', hint: 'Se pierde la mitad', by: 'fijo', p: 1, win: { text: ['Mejor media carga que un juicio. La otra maleta ha pasado sin problema.'], lose: [0.45, 0.55] } },
      ],
    },
    rebaja: {
      leg: ['destino', 'casa'], bad: true, w: 2.4, own: 'debe', people: true, title: 'Trae menos dinero',
      text: ['Ya estoy con {quien}. Dice que hoy solo trae el ochenta por ciento, que el resto otro día.', '{quien} ha contado los billetes delante de mí. Faltan dos de cada diez y no parece preocuparle.'],
      opts: [
        { id: 'parte', label: 'Que se lleve solo lo que paga', by: 'trato', base: 0.55, win: { text: ['Le ha parecido justo. Se lleva el ochenta por ciento, y lo demás se viene de vuelta.'], back: 0.2, short: 0.2 }, lose: { text: ['Le ha sentado mal. Se lo lleva, pero ha tardado una hora en firmar la paz.'], back: 0.2, short: 0.2, hours: 1, trust: -6 } },
        { id: 'debe', label: 'Que lo deba', hint: 'Si es de fiar, lo pagará con creces', by: 'trato', base: 0.45, win: { text: ['Dice que en dos días lo tienes, con un poco más por las molestias.'], short: 0.2, owe: 0.24, trust: 6 }, lose: { text: ['«Claro que sí», ha dicho. Tenía cara de no acordarse mañana.'], short: 0.2, trust: 2 } },
        { id: 'plantarse', label: 'O todo o nada', by: 'maton', base: 0.36, win: { text: ['Ha mirado a los lados, ha suspirado y ha sacado otro fajo del calcetín.'], trust: -3, respect: 2 }, lose: { text: ['No ha funcionado. Nos hemos quedado mirándonos, y al final pagó aún menos.'], short: 0.32, trust: -8 } },
      ],
    },
    cuatro: {
      leg: ['destino'], bad: true, w: 2, own: 'despacio', people: true, title: 'Ha venido demasiada gente',
      text: ['Habíamos quedado con una persona y aquí hay cuatro. Dos no se quitan las gafas de sol, y es de noche.', 'El sitio está vacío, menos por tres tipos apoyados en una furgoneta. {quien} no contesta.'],
      opts: [
        { id: 'despacio', label: 'Que hablen antes de abrir nada', by: 'labia', base: 0.45, win: { text: ['Eran primos de {quien} que querían ver mundo. Al final hasta nos hemos reído.'], hours: 1 }, lose: { text: ['Hablando, hablando, uno ha abierto el maletero por su cuenta. Falta una parte.'], lose: [0.2, 0.4], trust: -4 } },
        { id: 'escolta', label: 'Que se vea que no va solo', by: 'maton', base: 0.28, win: { text: ['Se han quitado las gafas y han saludado. Mano de santo.'], respect: 2 }, lose: { text: ['Ha habido empujones. Hemos salido con lo puesto y poco más.'], lose: [0.35, 0.6], heat: 3 } },
        { id: 'fuera', label: 'Vuelve con todo', hint: 'Se pierde el trato, no la carga', by: 'fijo', p: 1, win: { text: ['Me he dado la vuelta antes de apagar el motor. {quien} dice que era un malentendido. Puede ser.'], cancel: true, trust: -8 } },
      ],
    },
    prueba: {
      leg: ['destino', 'casa'], bad: false, w: 2, own: 'claro', people: true, title: 'Quiere probarlo',
      text: ['{quien} quiere probarlo antes de pagar. Lleva ya un buen rato probándolo.', '{quien} ha traído a alguien que entiende. Está mirando cada bolsa con una lupa, y no es broma.'],
      opts: [
        { id: 'claro', label: 'Que pruebe lo que quiera', by: 'fijo', p: 1, win: { text: ['Ha dicho que «correcto», y luego no ha dicho nada más en un cuarto de hora.'], lose: [0.01, 0.02], trust: 4 } },
        { id: 'prisa', label: 'Dile que hay prisa', by: 'labia', base: 0.5, win: { text: ['Ha guardado la lupa y ha pagado. La prisa siempre da categoría.'], trust: 1 }, lose: { text: ['Le ha sonado a que escondemos algo. Ha pagado un poco menos, por si acaso.'], short: 0.07, trust: -4 } },
        { id: 'regalo', label: 'Regálale unos gramos aparte', by: 'fijo', p: 1, win: { text: ['Se ha puesto de un humor buenísimo. Dice que contigo da gusto.'], lose: [0.025, 0.035], trust: 9 } },
      ],
    },
    sueno: {
      leg: ['carretera'], bad: false, w: 1.6, own: 'dormir', title: 'Se cierran los ojos',
      text: ['Llevo tres canciones que no recuerdo haber oído. Se me cierran los ojos.', 'Acabo de leer dos veces el mismo cartel, y eran carteles distintos. Tengo sueño.'],
      opts: [
        { id: 'dormir', label: 'Para y duerme un rato', hint: 'Dos horas más', by: 'fijo', p: 1, win: { text: ['Dos horas en un área de servicio y como una rosa. Gracias.'], hours: 2, rel: 1, loy: 3 } },
        { id: 'cafe', label: 'Un café y sigue', by: 'temple', base: 0.55, win: { text: ['Cuatro cafés. Ahora oigo los colores, pero estoy llegando.'] }, lose: { text: ['Me he despertado en el arcén con un quitamiedos por almohada. El coche está bien. Yo, regular.'], hours: 2, pay: 120, loy: -4, rel: -1 } },
        { id: 'charla', label: 'Quédate al teléfono y dale conversación', by: 'fijo', p: 1, win: { text: ['Hemos arreglado el país, la liga y mi vida. Ya estoy llegando.'], rel: 2, loy: 4 } },
      ],
    },
    bocadillo: {
      leg: ['carretera'], bad: false, w: 1.6, own: 'parar', title: 'Un sitio de carretera',
      text: ['Voy a pasar por delante de Casa Rufina, que hace el mejor bocadillo de lomo de la península. Te lo digo por si acaso.', 'Huele a brasas desde la autovía. Yo no digo nada, solo informo.'],
      opts: [
        { id: 'parar', label: 'Para, que te lo has ganado', hint: 'Una hora', by: 'fijo', p: 1, win: { text: ['Con pimientos. He llorado un poco.'], hours: 1, rel: 2, loy: 3 } },
        { id: 'traer', label: 'Para, y tráeme uno', hint: 'Una hora y 12 €', by: 'fijo', p: 1, win: { text: ['Te llevo dos, que uno no llega entero. Ya te aviso yo.'], hours: 1, pay: 12, rel: 3, loy: 3, energy: 15 } },
        { id: 'seguir', label: 'Sigue, que nos esperan', by: 'fijo', p: 1, win: { text: ['Entendido. He pasado por delante sin mirar. Bueno, he mirado.'], rel: -1, loy: -1 } },
      ],
    },
    autoestop: {
      leg: ['carretera'], bad: false, w: 1.3, own: 'pasar', title: 'Alguien hace dedo',
      text: ['Hay una monja haciendo dedo en la rotonda. Con maleta. Yo solo te lo comento.', 'Una señora mayor hace autostop con una jaula vacía. No sé si parar.'],
      opts: [
        { id: 'subir', label: 'Que suba: nadie para a quien lleva una monja', by: 'fijo', p: 0.8, win: { text: ['Ha rezado todo el camino. Hemos pasado dos controles saludando con la mano.'], seen: -12, rel: 1 }, lose: { text: ['Ha querido bajarse en cada pueblo a saludar a alguien.'], hours: 3 } },
        { id: 'pasar', label: 'Ni se te ocurra', by: 'fijo', p: 1, win: { text: ['He acelerado. Me ha mirado como si supiera lo que llevo.'] } },
        { id: 'dinero', label: 'Dale 20 € para el autobús', by: 'fijo', p: 1, win: { text: ['Me ha dado una estampita. La llevo puesta en el salpicadero.'], pay: 20, rel: 1 } },
      ],
    },
    vecina: {
      leg: ['casa'], bad: false, w: 1.6, own: 'cafe', people: true, title: 'Visita con preguntas',
      text: ['{quien} ya está aquí y dice que quiere ver las plantas antes de pagar. Que en las fotos todas parecen buenas.', 'Está {quien} en la puerta, y ha venido con hambre. Dice que con el estómago vacío no firma nada.'],
      opts: [
        { id: 'ensenar', label: 'Enséñale el local', by: 'trato', base: 0.6, win: { text: ['Se ha paseado como por un museo. Dice que la próxima vez pide el doble.'], trust: 9 }, lose: { text: ['Ha mirado demasiado. Ahora sabe cuánta gente tenemos y dónde está la puerta de atrás.'], trust: 3, heat: 3 } },
        { id: 'cafe', label: 'Invítale a algo en el bar', hint: 'Unos 25 €', by: 'fijo', p: 1, win: { text: ['Dos cafés, una tostada y trato hecho. Los negocios se cierran en los bares.'], pay: 25, trust: 5 } },
        { id: 'negocio', label: 'Aquí se viene a lo que se viene', by: 'labia', base: 0.55, win: { text: ['Ha dicho que así le gusta la gente, seria. Y ha pagado.'], trust: 1 }, lose: { text: ['Se ha ido con lo suyo y con mala cara.'], trust: -5 } },
      ],
    },
    regalo: {
      leg: ['destino'], bad: false, w: 1.2, own: 'coger', people: true, title: 'Un detalle',
      text: ['{quien} me ha metido un jamón en el maletero. Dice que es para ti y que no acepta un no.', 'Antes de irnos, {quien} ha sacado una caja de botellas. Que las compartamos, dice.'],
      opts: [
        { id: 'coger', label: 'Dale las gracias y tráelo', by: 'fijo', p: 1, win: { text: ['En el asiento de atrás va, con el cinturón puesto.'], trust: 4, energy: 20 } },
        { id: 'quedate', label: 'Para ti, por el viaje', by: 'fijo', p: 1, win: { text: ['¿En serio? Mira que me lo llevo a casa. Gracias.'], trust: 2, rel: 4, loy: 6 } },
        { id: 'vender', label: 'Véndelo por el camino', by: 'fijo', p: 1, win: { text: ['Setenta euros en un bar de carretera. Que no se entere quien nos lo dio.'], pay: -70, trust: -1 } },
      ],
    },
  };

  // Cuando no contestas a tiempo o te pilla durmiendo
  const ALONE = ['No contestabas, así que he decidido por mi cuenta.', 'No te he querido despertar.', 'He tirado por lo seguro, que no me cogías el teléfono.'];
  const JAIL = ['Se han llevado a {nombre}. Quiroga ya está avisado y te escribirá. De la carga, olvídate.', 'Malas noticias: {nombre} está en comisaría, y la carga también. Habla con Quiroga.'];

  // Los tramos de un viaje, con lo peligroso que es cada uno
  const LEGS = {
    salida: { name: 'Salir de tu ciudad', risk: 0.28, home: true },
    carretera: { name: 'La carretera', risk: 0.24 },
    destino: { name: 'Llegar a {ciudad}', risk: 0.3, city: true },
    entrada: { name: 'Entrar en tu ciudad', risk: 0.28, home: true },
  };
  // Lo que ayuda cada policía comprado. Solo en tu ciudad
  const BRIBES = { patrullero: 8, sargento: 7, inspector: 6, comisario: 9 };

  // =========================================================================
  // LO QUE SE LLEVA EL PIRRI de cada negocio. goal: hacia dónde va vuestra relación con ese reparto
  // =========================================================================
  const SHARES = {
    5: { label: 'El 5 %', goal: 38, say: 'El cinco. Vale. He visto propinas más generosas, pero vale.' },
    10: { label: 'El 10 %', goal: 60, say: 'El diez es lo justo. Así trabajo a gusto.' },
    15: { label: 'El 15 %', goal: 82, say: '¿El quince? Me acabas de alegrar la semana. No te vas a arrepentir.' },
  };

  IC.DealsData = { CITIES, PEOPLE, STYLES, CARS, PLANE, OFFER, FIRST, YOU, SENT, DEAL, PASS, REPLY, LATE, VIEW, WARN, DIDIT, GO, FAIL, END, CHEAT, BUYCAR, SEEN, EVENTS, ALONE, JAIL, LEGS, BRIBES, SHARES };
})(window);
