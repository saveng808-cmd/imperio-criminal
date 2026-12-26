// Imperio Criminal — data/fest.js
// Los días señalados del barrio: dos por semana pasa algo que lo cambia todo un rato. Cuáles tocan y cuándo lo decide
// core/fest.js. Aquí está qué cambia cada uno y lo que se comenta en El Patio.
//
//   from / to = de qué hora a qué hora (26 = las 2 de la madrugada)     name = cómo se llama     art = el dibujo del cartel
//   crowd = dónde hay ambiente: { zone, slots, text }. slots son las partes del día (data/barrio.js) en las que quita el de siempre
//   quiet = partes del día en las que no hay ambiente en ningún sitio
//   mods  = lo que cambia mientras dura. En cada uno, un número para todos los sitios o uno por sitio:
//     gente    cada cuánto se te acerca alguien (0,7 = más a menudo)     precio  lo que paga la gente de la calle
//     parada   lo fácil que es que te pare una patrulla (0 = no hay)     viaje   minutos de más en cada viaje
//     fuera / dentro  lo deprisa que se secan las plantas                mensajes  cada cuánto te escriben
//   say   = para qué sirve saberlo, en una o dos frases
//   posts = lo que se cuenta: antes (el día de antes), dia (mientras dura) y luego. [quién, texto]
//   ronda = además se publican los horarios de las patrullas

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const FESTS = {
    derbi: {
      name: 'El derbi', art: 'balon', from: 20, to: 23.5,
      crowd: { zone: 'esquina', slots: ['noche'], text: 'el derbi en el bar' },
      mods: { parada: { esquina: 1.3, callejon: 0.55, parque: 0.55 } },
      say: 'El bar de La Esquina se llena. La policía mira al bar y deja tranquilos los demás sitios.',
      posts: {
        antes: [
          ['ba_camarero', 'Mañana, derbi. He pedido el doble de cerveza y la mitad de paciencia.'],
          ['nico_futbol', 'Mañana se juega el derbi. Yo no, pero lo voy a sufrir como si jugara.'],
        ],
        dia: [
          ['ba_camarero', 'No cabe nadie más en el bar. Hay uno viéndolo dentro del baño y dice que se ve bien.'],
          ['ba_forzudo', 'ERA PENALTI. Lo ha visto todo el mundo menos el que cobra por verlo.'],
        ],
        luego: [
          ['ba_camarero', 'Balance del derbi: nueve vasos rotos, dos abrazos y una silla que no era nuestra.'],
          ['ba_portal', 'El del quinto ha estado cantando el himno hasta las tres. Hemos perdido.'],
        ],
      },
    },
    verbena: {
      name: 'La verbena', art: 'farolillos', from: 20.5, to: 26,
      crowd: { zone: 'parque', slots: ['noche'], text: 'la verbena' },
      mods: { precio: { parque: 1.15 }, gente: { parque: 0.8 } },
      say: 'Todo el barrio acaba en El Puente hasta las dos. La gente va contenta y paga mejor.',
      posts: {
        antes: [
          ['ba_vocal', 'Mañana, verbena en El Puente. Hay orquesta, churros y un tío que dice que sabe de fuegos artificiales.'],
          ['ba_orquesta', 'Mañana tocamos en la verbena. El repertorio es el del año pasado. Y el del anterior.'],
        ],
        dia: [
          ['ba_vocal', 'La verbena está a reventar. Se han acabado los churros. Que nadie se lo diga a los de la cola.'],
          ['ba_paquita', 'ESTOY EN LA VERBENA. Me ha sacado a bailar un señor. Luego otro. Voy a por el tercero.'],
        ],
        luego: [
          ['ba_vocal', 'Verbena terminada. Ha aparecido un zapato. Es del pie izquierdo y no es de nadie.'],
          ['ba_orquesta', 'Gracias por venir anoche. A quien pidió «la de siempre» seis veces: la tocamos las seis.'],
        ],
      },
    },
    lluvia: {
      name: 'Diluvio', art: 'lluvia', from: 7, to: 27,
      quiet: ['mediodia', 'tarde', 'noche'],
      mods: { gente: 1.45, parada: 0.6, viaje: 3, fuera: 0, dentro: 0.9 },
      say: 'Baja menos gente a la calle, y menos policía. Tardas un poco más en llegar. Las plantas de fuera se riegan solas.',
      posts: {
        antes: [
          ['abuelo_paco', 'Mañana llueve. Me lo ha dicho la rodilla, que no falla desde el 82.'],
          ['ba_tecnica', 'El ayuntamiento informa: mañana se esperan lluvias fuertes. Las alcantarillas se limpiaron en su momento. No preguntéis en qué momento.'],
        ],
        dia: [
          ['pablo_taxi', 'Llueve. De repente todo el mundo es amigo mío.'],
          ['ba_ciclista', 'He llegado a casa con agua en los bolsillos. En los del chubasquero.'],
          ['lucia_patin', 'Repartir con lluvia: el pedido llega frío, yo llego fría y el cliente dice que podía haber esperado.'],
        ],
        luego: [
          ['ba_paquita', 'Ha parado de llover justo cuando he recogido la ropa. Me tiene manía.'],
          ['maite_flores', 'Después de la lluvia, las plantas están que da gusto. La tienda también está que da gusto, pero de agua.'],
        ],
      },
    },
    calor: {
      name: 'Ola de calor', art: 'sol', from: 8, to: 27,
      quiet: ['mediodia'],
      mods: { fuera: 1.4, dentro: 1.25, gente: { mediodia: 1.6, noche: 0.7 } },
      say: 'Las plantas se secan mucho antes. A mediodía no hay nadie en la calle y de noche está todo el mundo.',
      posts: {
        antes: [
          ['ba_tecnica', 'El ayuntamiento informa: mañana, ola de calor. Se recomienda beber agua y no discutir.'],
          ['rosa_rastro', 'Mañana dicen que cuarenta grados. Vendo abanicos. Cuanto más sudéis, más cuestan.'],
        ],
        dia: [
          ['yoli_super', 'He colocado los congelados yo sola. Dos horas. Nadie me ha pedido que tarde tanto, ha sido por gusto.'],
          ['manu_obra', 'Treinta y nueve grados. Hemos puesto una valla para que la gente mire cómo descansamos.'],
          ['ba_portal', 'Quien haya puesto la piscina hinchable en la azotea: preciosa. ¿Aguanta el techo?'],
        ],
        luego: [
          ['raquel_enf', 'Esta noche, siete lipotimias y un señor que solo venía por el aire acondicionado.'],
          ['ba_paquita', 'YA HA REFRESCADO. He sacado la manta por si acaso.'],
        ],
      },
    },
    apagon: {
      name: 'El apagón', art: 'bombilla', from: 20.5, to: 25,
      quiet: ['noche'],
      mods: { parada: 0.35, gente: 0.75 },
      say: 'Se queda sin luz toda la calle: la policía no ve ni sus pies y la gente sale de casa, que dentro se aburre.',
      posts: {
        antes: [
          ['ba_tecnica', 'El ayuntamiento informa: mañana por la noche habrá un corte de luz «breve y controlado». Tened velas.'],
          ['bea_vecina', 'Mañana cortan la luz. Voy a cocinar todo lo del congelador. Venid con hambre y sin manías.'],
        ],
        dia: [
          ['ba_portal', 'No hay luz. He conocido a mis vecinos. El del cuarto tiene bigote.'],
          ['hugo_dron', 'El barrio a oscuras desde arriba. No se ve nada. Es la mejor foto que he hecho.'],
          ['ba_paquita', 'SE HA IDO LA LUZ. Escribo a oscuras así que perdonad las faltaz'],
        ],
        luego: [
          ['ba_tecnica', 'El ayuntamiento informa: ha vuelto la luz. El corte ha sido breve en comparación con otros cortes.'],
          ['jon_becario', 'Ha vuelto la luz y con ella los correos del trabajo. Que se vaya otra vez.'],
        ],
      },
    },
    huelga: {
      name: 'Huelga de transporte', art: 'megafono', from: 7, to: 22,
      mods: { viaje: 8, parada: 0.55 },
      say: 'Toca ir andando: tardas ocho minutos más en llegar a cada sitio. La policía está en la manifestación.',
      posts: {
        antes: [
          ['ba_taxista', 'Mañana, huelga. No sale ni un taxi. Aviso para que luego no digáis que nadie avisó.'],
          ['pablo_taxi', 'Mañana paramos todos. Voy a dormir hasta las once y a eso lo voy a llamar lucha.'],
        ],
        dia: [
          ['jon_becario', 'Hora y media andando al trabajo. El jefe ha llamado para decir que hoy se queda en casa.'],
          ['ba_agente', 'Tres horas de pie en la manifestación. Me sé ya todas las canciones. La segunda es muy buena.'],
        ],
        luego: [
          ['ba_taxista', 'Se acabó la huelga. Hemos conseguido una reunión para hablar de otra reunión.'],
          ['oscar_gym', 'Ayer anduvo todo el barrio. Hoy tengo a la mitad pidiendo hora para las agujetas.'],
        ],
      },
    },
    limpio: {
      name: 'Campaña Barrio Limpio', art: 'escoba', from: 8, to: 26, ronda: true,
      mods: { parada: 1.35 },
      say: 'Más controles todo el día. A cambio, el ayuntamiento publica los horarios de las patrullas: apúntatelos.',
      posts: {
        antes: [
          ['ba_tecnica', 'Mañana empieza y acaba la campaña Barrio Limpio. Habrá más agentes, más papeleras y una foto con el concejal.'],
          ['ba_pipas', 'Mañana va a haber más uniformes que palomas. Yo aviso. Yo siempre aviso.'],
        ],
        dia: [
          ['ba_tecnica', 'Campaña Barrio Limpio: por transparencia, publicamos los horarios de todas las patrullas. Sí, todas. Sí, nos lo han preguntado ya.'],
          ['ba_grafitera', 'Han limpiado mi muro. Lo han dejado perfecto para volver a empezar.'],
        ],
        luego: [
          ['ba_tecnica', 'Balance de Barrio Limpio: tres papeleras nuevas. Quedan dos.'],
          ['ba_perro', 'En la campaña de limpieza, Sargento ha encontrado cuatro cosas. No eran suyas. Las ha enterrado.'],
        ],
      },
    },
    rodaje: {
      name: 'Rodaje en El Callejón', art: 'claqueta', from: 10, to: 20,
      crowd: { zone: 'callejon', slots: ['mediodia', 'tarde'], text: 'el rodaje de una película' },
      mods: { parada: { callejon: 0 } },
      say: 'Ruedan una película en El Callejón. Los policías que veas allí son actores: hoy no paran a nadie.',
      posts: {
        antes: [
          ['silvia_teatro', 'Mañana ruedan una película en El Callejón. Paso por ahí de casualidad seis o siete veces.'],
          ['ba_tecnica', 'El ayuntamiento informa: mañana habrá un rodaje en El Callejón. Si veis una persecución, no participéis.'],
        ],
        dia: [
          ['ba_video', 'EN DIRECTO desde el rodaje. Me han pedido que me aparte cuatro veces. Creo que salgo.'],
          ['ba_pipas', 'He avisado de que venía la policía y me han dicho: «Corten. ¿Quién es este señor?».'],
          ['silvia_teatro', 'Tengo frase. La frase es «ay». La he ensayado de cinco maneras.'],
        ],
        luego: [
          ['ba_mudanza', 'Los del cine se han dejado una farola de cartón. Es mejor que las del ayuntamiento.'],
          ['silvia_teatro', 'Han cortado mi escena. Queda mi codo. Es un buen codo.'],
        ],
      },
    },
    carrera: {
      name: 'La carrera popular', art: 'zapatilla', from: 9, to: 14.5,
      crowd: { zone: 'parque', slots: ['mediodia'], text: 'la meta de la carrera' },
      mods: { viaje: 5 },
      say: 'Media ciudad cortada hasta las dos y media: tardas más en moverte. La meta está en El Puente, llena de gente.',
      posts: {
        antes: [
          ['ba_corredor', 'Mañana, carrera popular. Diez kilómetros. Llevo todo el mes diciéndolo y ahora ya tengo que ir.'],
          ['oscar_gym', 'Mañana corre medio gimnasio. El otro medio lleva el agua.'],
        ],
        dia: [
          ['ba_corredor', 'Kilómetro siete. Me ha adelantado un señor con un carrito. El carrito iba cargado.'],
          ['dani_flaco', 'He bajado a por tabaco y me han dado un dorsal. Voy el treinta.'],
        ],
        luego: [
          ['ba_corredor', 'He llegado. No el primero, ni el último. El último sigue ahí. Animadle.'],
          ['abuelo_paco', 'Tercero en mi categoría. Éramos tres. Los otros dos eran primos.'],
        ],
      },
    },
    festival: {
      name: 'Festival en El Callejón', art: 'altavoz', from: 17.5, to: 26,
      crowd: { zone: 'callejon', slots: ['tarde', 'noche'], text: 'el festival' },
      mods: { precio: { callejon: 1.15 }, parada: { callejon: 1.2 } },
      say: 'Música en El Callejón desde media tarde hasta las dos. Mucha gente, buenos precios y algún uniforme.',
      posts: {
        antes: [
          ['aina_festival', 'Mañana, festival en El Callejón. Seis grupos, un baño. Id preparándoos.'],
          ['charly_dj', 'Mañana pincho en el festival. A las nueve en el cartel, a las once en la vida.'],
        ],
        dia: [
          ['aina_festival', 'Aforo completo. Si estás leyendo esto en la cola, no entras. Pero desde la cola se oye mejor.'],
          ['ba_portal', 'El festival se oye desde mi cocina. El bajo me ha fregado los platos.'],
        ],
        luego: [
          ['aina_festival', 'Objetos perdidos del festival: once chaquetas, un acordeón y Kevin.'],
          ['kiko_after', 'El festival acabó a las dos. Lo digo para los que lo recordáis de otra manera.'],
        ],
      },
    },
    rastro: {
      name: 'El rastro', art: 'puesto', from: 9, to: 15,
      crowd: { zone: 'parque', slots: ['mediodia'], text: 'el rastro' },
      mods: { parada: { parque: 0.4 }, gente: { parque: 0.8 } },
      say: 'Puestos en El Puente hasta las tres. Entre tanta gente con bolsas, nadie mira la tuya.',
      posts: {
        antes: [
          ['rosa_rastro', 'Mañana hay rastro grande en El Puente. Traigo tres relojes, un ancla y lo que me encuentre de camino.'],
          ['ba_trueque', 'Mañana estoy en el rastro. Cambio cualquier cosa por cualquier otra. Personas no, que ya hubo un lío.'],
        ],
        dia: [
          ['rosa_rastro', 'He vendido el ancla. Se la ha llevado en el autobús.'],
          ['ba_guiri', 'Muy bonito mercado. He comprado una puerta. Vivo en hotel.'],
        ],
        luego: [
          ['ba_trueque', 'Resumen del rastro: he salido con una bici y he vuelto con tres tostadoras. Voy ganando.'],
          ['lolo_fruta', 'En el rastro me han regateado un plátano. Un plátano.'],
        ],
      },
    },
    puente: {
      name: 'Fin de semana largo', art: 'maleta', from: 9, to: 27,
      mods: { precio: 1.2, gente: { esquina: 0.75, callejon: 0.9, parque: 0.9 }, mensajes: 1.35 },
      say: 'Medio barrio se va fuera y llegan los turistas. Te escribirán menos, pero en la calle pagan más.',
      posts: {
        antes: [
          ['lorena_airbnb', 'Mañana es puente y lo tengo todo lleno. He alquilado hasta el trastero. Lo he llamado «loft».'],
          ['victor_hotel', 'Mañana empieza el puente. En recepción ya hay cola y la mitad vienen de otra cola.'],
        ],
        dia: [
          ['ba_guiri2', 'Preciosa ciudad. He preguntado por el centro y me han mandado a tres centros.'],
          ['ba_camarero', 'Día de puente. Me han pedido un café «typical». Le he puesto uno normal con cara de tradición.'],
        ],
        luego: [
          ['victor_hotel', 'Se han ido todos. Se han llevado las toallas. Una familia ha dejado las suyas. No son mejores.'],
          ['marga_barrio', 'Ya hemos vuelto. Tres días fuera y la planta del rellano me ha reconocido.'],
        ],
      },
    },
  };

  IC.FestData = { FESTS };
})(window);
