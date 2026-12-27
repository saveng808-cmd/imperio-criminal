// Imperio Criminal — data/petty.js
// Los apaños: negocios pequeños que te proponen por el móvil los clientes de toda la vida, desde la Era II.
// Poco dinero y una decisión. Lo que pasa con cada respuesta está en core/petty.js.
//
// ask     cómo te lo propone        say     lo que contestas tú, por respuesta
// back    lo que te dice él. Lo que llega al cabo de unas horas va en later
// Huecos: {n} {m} dinero   {g} gramos   {st} una variedad   {k} otra cantidad
// A quien juega y a quien escribe no se les supone si son hombre o mujer.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  IC.PettyData = {
    prestamo: {
      name: 'Un préstamo',
      ask: [
        '¿Me dejas {n} €? Mañana cobro una cosa y te devuelvo {m}.',
        'Me da apuro pedírtelo. Necesito {n} € para llegar a mañana. Te doy {m} de vuelta.',
        'Se me ha roto la lavadora con todo dentro. Con {n} € salgo del paso, y mañana te doy {m}.',
      ],
      say: { si: ['Cuenta con ello. Mañana me lo das.', 'Hecho. No me falles.'], mitad: ['Te dejo la mitad. Más no puedo.'], no: ['Ahora no puedo, lo siento.'] },
      back: { si: ['Me salvas la vida. Mañana sin falta.', 'Te debo una. Bueno, te debo {m} €.'], mitad: ['Algo es algo. Gracias.'], no: ['Nada, no pasa nada. Ya me apaño.'] },
      later: {
        bien: ['Lo prometido: ahí van tus {m} €. Gracias por fiarte.', 'Aquí tienes los {m} €. Cuentas claras.'],
        mal: ['No me ha salido como pensaba. Te doy {k} € y me olvido yo de dormir tranquilo.', 'Solo he podido juntar {k} €. Me da una vergüenza terrible.'],
      },
    },
    reventa: {
      name: 'Comprar y vender',
      ask: [
        'Vendo una bici buenísima por {n} €. Sé quién la quiere por {m}, pero no cobra hasta mañana y yo no puedo esperar. ¿La compras tú?',
        'Tengo una consola por {n} €. Hay alguien que da {m} mañana, y a mí me hace falta hoy. ¿Te interesa el apaño?',
        'Un amplificador, {n} €. Mañana se lo llevan por {m}. Yo pongo el contacto y tú la paciencia.',
      ],
      say: { si: ['Me la quedo. Avísame cuando cobres.', 'Venga, apunta el apaño.'], regatea: ['Por {k} € me lo pienso.'], no: ['No quiero trastos.'] },
      back: { si: ['Hecho. Mañana te cuento.'], regateaBien: ['Vale, {k} €. Pero no lo cuentes por ahí.'], regateaMal: ['Por eso me lo quedo yo. Déjalo.'], no: ['Tú te lo pierdes.'] },
      later: {
        bien: ['¡Vendido! Aquí van tus {m} €.', 'Se lo han llevado sin mirar. {m} € para ti.'],
        mal: ['Se ha echado atrás. Se lo he colocado a otro por {k} €. Es lo que hay.', 'Al final no le gustaba el color. He sacado {k} €.'],
      },
    },
    caja: {
      name: 'Guardar una caja',
      ask: [
        '¿Me guardas una caja hasta mañana? Te doy {n} €. No pesa casi nada.',
        'Necesito un sitio para una caja, una noche. {n} €. Y si no la abres, mejor para los dos.',
      ],
      say: { si: ['Tráela. Mañana te la llevas.'], doble: ['Por {k} € la guardo y no pregunto.'], no: ['Cajas de nadie, no.'] },
      back: { si: ['Perfecto. Te la dejo en la puerta.'], dobleBien: ['Vale, {k} €. Pero ni una pregunta.'], dobleMal: ['Por ese dinero la llevo a un trastero. Olvídalo.'], no: ['Lo entiendo. Yo tampoco la guardaría.'] },
      later: {
        bien: ['Ya he recogido la caja. Ahí tienes los {n} €. Eran figuritas de belén, por si no dormías.', 'Caja recogida, {n} € pagados. Todo un gusto.'],
        mal: ['Toma tus {n} €. Oye, que han venido dos agentes preguntando por la caja. He dicho que no sé nada, pero tu calle la han mirado bien.'],
      },
    },
    muestra: {
      name: 'Alguien nuevo',
      ask: [
        'Tengo a alguien que quiere probar lo tuyo antes de decidirse. ¿Le llevo {g} g de {st}?',
        'Mi vecindad pregunta de dónde saco lo mío. Dame {g} g de {st} y te traigo clientela.',
      ],
      say: { si: ['Llévaselos. Invito yo.'], paga: ['Que pague lo suyo: {n} €.'], no: ['Yo no regalo nada.'] },
      back: { si: ['Así se hacen los amigos. Luego te digo.'], paga: ['Vale. Toma los {n} €. Luego te digo qué tal.'], no: ['Pues nada. Le diré que te lo estás pensando.'] },
      later: {
        bien: ['Le ha encantado. Le he dado tu número: se llama {name}.', 'Éxito total. {name} quiere más. Ya tienes su número.'],
        mal: ['Dice que muy bien, pero que lo suyo es la infusión. Una pena.', 'Le ha dado sueño y ya no contesta. Yo diría que no.'],
      },
    },
    fiesta: {
      name: 'Para una fiesta',
      ask: [
        'Esta noche nos juntamos unos cuantos. ¿Me das {g} g de {st} por {n} €? Paso yo a por ello.',
        'Cumpleaños sorpresa. La sorpresa es que no hay nada de fumar. {g} g de {st}, {n} €, y lo recojo ahora.',
      ],
      say: { si: ['Trato. Pásate a por ello.'], sube: ['Por {k} € es tuyo.'], no: ['Hoy no puede ser.'] },
      back: { si: ['¡Grande! Te guardo un trozo de tarta.'], subeBien: ['Venga, {k} €. Que pongan un poco más entre todos.'], subeMal: ['Uf, no llegamos. Ponemos música y ya está.'], no: ['Pues será una fiesta de las de antes: hablando.'] },
    },
    soplo: {
      name: 'Un soplo',
      ask: [
        'He visto por dónde pasa la patrulla y a qué hora. {n} € y te lo cuento.',
        'Desde mi ventana se ve todo, también a la policía. ¿Te vale por {n} €?',
      ],
      say: { si: ['Ahí van. Cuenta.'], gratis: ['Entre amigos esas cosas se cuentan.'], no: ['No me hace falta.'] },
      back: { si: ['{soplo}'], gratisBien: ['Tienes razón. {soplo}'], gratisMal: ['Entre amigos también se pagan las cosas. Otro día.'], no: ['Como quieras. Yo sigo en la ventana.'] },
    },
    sobrante: {
      name: 'Le sobra género',
      ask: [
        'Un pariente ha cosechado de más. {g} g de {st}, está bien curada. Te la dejo en {n} €.',
        'Me han pagado una deuda con {g} g de {st}. Yo prefiero {n} €. ¿Te la quedas?',
      ],
      say: { si: ['Me la quedo entera.'], regatea: ['Te doy {k} € y me la llevo ya.'], no: ['Voy bien de género.'] },
      back: { si: ['Hecho. Toda tuya.'], regateaBien: ['Venga, {k} €. Así no ocupa sitio.'], regateaMal: ['Por eso la regalo en el portal. Déjalo.'], no: ['Pues ya se la fumará alguien.'] },
    },
    mudanza: {
      name: 'Echar una mano',
      ask: [
        'Me mudo y el sofá no baja solo. {n} € si me echas una mano.',
        'Hay que subir una nevera a un cuarto sin ascensor. {n} € y te invito a lo que haya dentro.',
      ],
      say: { si: ['Voy para allá.'], manda: ['Te mando a alguien de los míos.'], no: ['Mi espalda dice que no.'] },
      back: { si: ['¡Listo! Ha sobrado una pata del sofá, pero mejor no preguntar. Tus {n} €.'], manda: ['Ha venido y lo ha hecho. {k} € para ti y el resto por las molestias.'], no: ['La mía también. Ya veré.'] },
    },
    trueque: {
      name: 'Un cambio',
      ask: [
        'No llevo dinero, pero tengo {k} semillas de {seed}. ¿Me das {g} g de {st} por ellas?',
        'Te propongo un cambio de los de antes: {k} semillas de {seed} por {g} g de {st}.',
      ],
      say: { si: ['Cambio hecho.'], no: ['Prefiero dinero.'] },
      back: { si: ['Un placer hacer negocios sin dinero.'], no: ['El dinero estropea las amistades. Lo dejo aquí.'] },
    },
  };

  // Si no le contestas a tiempo
  IC.PettyData.LATE = ['Nada, ya lo he arreglado por otro lado.', 'Como no decías nada, me he buscado la vida.', 'Olvídalo, ya está hecho.'];
  // Lo que te escribe tu mejor cliente cuando montas la banda (o la primera vez que abres una partida que ya la tenía)
  IC.PettyData.STAY = [
    'Me han dicho que ahora tienes gente que vende por ti. Muy bien. Pero a mí me atiendes tú, como siempre.',
    'Enhorabuena por el local. Una cosa: yo quiero seguir pillándote a ti. A tu gente no la conozco.',
  ];
})(window);
