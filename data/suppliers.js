// Imperio Criminal — data/suppliers.js
// Los proveedores: cuánto traen, lo que dicen y quién te presenta a quién. Los tres primeros están en
// data/catalog.js; aquí se suman sus jefes, que no tratan con cualquiera: llegas a ellos cuando los de abajo se
// fían de ti del todo. Las reglas están en core/supplier.js.
// {g}: gramos, {s}: variedad, {d}: desde cuándo

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});
  const ALL = IC.Catalog.STREET_EMPLOYERS;

  // =========================================================================
  // LOS JEFES DE LOS JEFES
  //   from = quién te lo presenta     deal = lo que rebaja por comprar a lo grande     least = lo mínimo que vende
  //   pool = de qué familias trae (si no se dice, de todas)
  // =========================================================================
  Object.assign(ALL, {
    barbero: {
      id: 'barbero', tier: 2, from: 'tuerto', deal: 0.9, least: 10,
      name: 'Barrio Sur (La barbería)', dealerName: 'El Barbero', dealerTitle: 'El jefe del Tuerto · Barrio Sur',
      minRespect: 0, color: '#FDBA74', backroomChance: 0.6, packSizes: [10, 20, 50],
      qualityWeights: { mala: 0.05, neutra: 0.42, buena: 0.4, excelente: 0.13 },
      greeting: 'Pasa, pasa. Tijera, navaja o conversación, tú eliges.',
      desc: 'Corta el pelo a medio barrio y lo sabe todo de la otra mitad. Trae más cantidad y mejor que El Tuerto.',
    },
    practico: {
      id: 'practico', tier: 2, from: 'puerto', deal: 0.88, least: 20, pool: ['sativa', 'hibrida'],
      name: 'Los del Puerto (Muelle nueve)', dealerName: 'Moncho "El Práctico"', dealerTitle: 'Mete los barcos · Los del Puerto',
      minRespect: 0, color: '#7DD3FC', backroomChance: 0.6, packSizes: [20, 50, 100],
      qualityWeights: { mala: 0.04, neutra: 0.46, buena: 0.4, excelente: 0.1 },
      greeting: 'Diez minutos. Luego entra un barco.',
      desc: 'Decide cuántas cajas bajan del barco. Nadie trae tanto como él.',
    },
    loba: {
      id: 'loba', tier: 2, from: 'perros', deal: 0.92, least: 20,
      name: 'Los Perros del Asfalto (El garaje)', dealerName: 'Mara "La Loba"', dealerTitle: 'Manda en el garaje · Perros del Asfalto',
      minRespect: 0, color: '#FCA5A5', backroomChance: 0.6, packSizes: [20, 50, 100],
      qualityWeights: { mala: 0, neutra: 0.24, buena: 0.46, excelente: 0.3 },
      greeting: 'Habla rápido, que tengo el motor en marcha.',
      desc: 'La jefa de Rafa. Lo mejor de la ciudad pasa por su garaje.',
    },
  });
  ALL.tuerto.next = 'barbero';
  ALL.puerto.next = 'practico';
  ALL.perros.next = 'loba';

  // Lo que trae de cada variedad: [de, a, lo más que llega, cada cuántos días]. Primero en la Era I y luego, con local
  const SIZES = {
    tuerto: [[16, 28, 42, 1], [45, 80, 140, 2]],
    puerto: [[26, 48, 85, 1], [70, 120, 210, 3]],
    perros: [[35, 65, 120, 1], [80, 140, 240, 3]],
    barbero: [[60, 110, 180, 4], [170, 300, 520, 5]],
    practico: [null, [280, 480, 820, 6]],
    loba: [null, [220, 380, 650, 6]],
  };
  // Desde la Era III tu gente mueve mucho más
  const GROWTH = [1, 1, 2.2, 4];

  // =========================================================================
  // EL DÍA QUE TE LO PRESENTAN
  //   intro = lo que te escribe quien te lo presenta: ahí va el consejo      hello = lo primero que te dice
  //   opts = cómo te presentas. trust: con cuánta confianza empiezas
  // =========================================================================
  const MEET = {
    barbero: {
      intro: [
        'Llevas conmigo desde el primer día y nunca me has fallado. Eso, en este barrio, lo he visto dos veces.',
        'Yo no te puedo dar más de lo que tengo. Pero el que me lo trae a mí quiere conocerte. Le llaman El Barbero.',
        '{donde} Un consejo: el primer día no le hables de dinero. Dile que vienes a aprender, que eso le encanta.',
      ],
      where: ['Hoy está en el almacén.', 'Se va a pasar por tu local.'],
      hello: 'Así que tú eres la joya de la que habla El Tuerto. Siéntate, que te repaso las patillas mientras charlamos. ¿Qué te trae por aquí?',
      opts: [
        { id: 'aprender', label: 'Vengo a aprender de quien sabe', trust: 28, face: 'happy', say: 'Mira qué educación. A quien quiere aprender se le enseña todo. Y a quien tiene prisa, nada. Ven cuando quieras.' },
        { id: 'dinero', label: 'Quiero más cantidad y mejor precio', trust: 8, face: 'neutral', say: 'Directo al dinero. Como todos. Bueno, para eso estamos: ahí tienes la mesa.' },
        { id: 'barrio', label: 'Quiero quedarme con el barrio', trust: 14, respect: 3, annoy: 15, face: 'happy', say: 'Con el barrio. Qué gracia. Me vas a caer bien, ya lo verás. Ahí tienes la mesa.' },
      ],
    },
    practico: {
      intro: [
        'Me has vaciado el muelle tantas veces que ya preguntan por ti en los barcos.',
        'Yo solo reparto las cajas. Quien decide cuántas bajan es Moncho. Le llaman El Práctico: mete los barcos en el puerto y no le gusta perder el tiempo.',
        'Quiere hablar contigo. Dale números, y que sean de verdad. Los cumplidos le aburren.',
      ],
      hello: 'Moncho. Me dicen que pagas y que no hablas de más. Tengo diez minutos y un barco esperando. ¿Qué necesitas?',
      opts: [
        { id: 'numeros', label: 'Medio kilo por semana, al contado', trust: 28, face: 'happy', say: 'Eso es una respuesta. Te apunto en la lista buena. No me hagas borrarte.' },
        { id: 'halago', label: 'Me han contado maravillas de usted', trust: 8, face: 'neutral', say: 'Ya. Y a mí, del tiempo que va a hacer mañana. Mira lo que hay y decide.' },
        { id: 'todo', label: 'Lo que traigas, yo lo vendo', trust: 14, face: 'suspicious', say: 'Eso dicen todos hasta que ven el palé. Empezaremos por poco.' },
      ],
    },
    loba: {
      intro: [
        'Hay alguien que quiere verte la cara. Mi jefa. Mara. La Loba.',
        'Le he dicho que se puede contar contigo. Si la lías, el que duerme en la caseta soy yo.',
        'No bajes la mirada y no le hagas la pelota. Si te vacila, vacílale. Es su manera de saludar.',
      ],
      hello: 'Rafa dice que muerdes. Yo te veo cara de haber desayunado galletas. ¿Qué haces en mi garaje?',
      opts: [
        { id: 'vacile', label: 'Busco a la de los dientes. ¿Ha salido?', trust: 28, face: 'happy', say: 'Rafa ha dejado de respirar, ¿lo has visto? Me gusta. Mira lo que quieras, y sin miedo.' },
        { id: 'honor', label: 'Es un honor conocerla, señora', trust: 8, face: 'suspicious', say: '¿Señora? Señora es mi madre. Anda, mira la mesa y no me hagas reverencias.' },
        { id: 'mirada', label: 'Aguantarle la mirada sin decir nada', trust: 16, respect: 1, face: 'neutral', say: 'Vale. Por lo menos no tiemblas. Eso ya es más de lo que traía Rafa el primer día.' },
      ],
    },
  };

  // Con toda la confianza, pero todavía sin un local donde guardar tanto
  const LATER = {
    puerto: ['Con lo bien que pagas, hay alguien a quien le gustaría conocerte. Pero no trata con quien guarda la mercancía debajo de la cama. Cuando tengas un local, hablamos.'],
    perros: ['Mi jefa ha preguntado por ti. Le he dicho que de momento guardas las cosas en un piso y se ha reído un rato. Cuando tengas un sitio de verdad, te la presento.'],
  };

  // El Tuerto se queda con el almacén del Barbero
  const HEIR = {
    title: 'Lleva el almacén del Barbero',
    barbero: [
      'Desde esta mañana, el almacén del Barbero lo llevo yo. Tiene más metros que mi casa.',
      'Ahora me llega lo que le llegaba a él. Cuando quieras cantidad de verdad, ya no hace falta que te sientes en ninguna silla.',
    ],
    navaja: [
      'El Barbero ha cerrado y se ha ido del barrio. Dicen que le debía dinero a gente peor que él.',
      'Me he quedado con su almacén. Te lo cuento porque ahora me llega bastante más, y tu precio sigue siendo tu precio.',
    ],
  };

  // =========================================================================
  // LO QUE DICEN DE SU GÉNERO
  // =========================================================================
  const TALK = {
    tuerto: {
      found: ['Esto acaba de llegar y ni lo he sacado: {g} de {s}.', 'Algo tenía apartado. {g} de {s}, mira.'],
      old: ['Espera… En la caja de atrás me quedan {g} de {s}, de {d}.', 'A ver qué hay por aquí… {g} de {s}. Es de {d}, pero está bien.'],
      fresh: ['Me ha entrado {s} esta mañana. No creo que llegue a la noche.', 'Ayer me vaciaron la mesa. Hoy tengo {s}, y ya me han preguntado dos.'],
      saved: ['La {s} que querías. La tengo guardada para ti, pero solo hoy.'],
      sorry: ['De {s}, nada, no ha habido manera. Si la sigues queriendo, dímelo y pruebo otra vez.'],
      order: ['Mañana pregunto por ahí, a ver si te la traigo.'],
      more: ['Mira que eres pesado. {g} de {s}.', 'Rebuscando, rebuscando… {g} de {s}.'],
      none: ['Lo que ves es lo que hay, chaval.', 'Hoy ando seco. Apáñate con lo de la mesa.'],
      done: ['Ya te lo he sacado todo. ¿Qué quieres, el colchón?', 'Se acabó, no queda ni una hebra. Mañana será otro día.'],
      yes: ['¿{s}? Estás de suerte: me quedan {g} atrás.', '{s}… Sí, algo guardaba. {g}, para ti.'],
      no: ['De {s} no me queda nada hoy. Prueba con otro.', '¿{s}? Eso vuela. Hoy no tengo.'],
    },
    puerto: {
      found: ['Llegó una caja sin apuntar: {g} de {s}.', 'Esto lo han bajado hace un rato: {g} de {s}.'],
      old: ['En el palé del fondo quedan {g} de {s}, de {d}.', '{g} de {s}. Vino en el barco de {d}.'],
      fresh: ['Hoy ha bajado {s}. Hay más gente esperando, así que decide.', 'Barco nuevo: {s}. Lo de ayer ya voló casi todo.'],
      saved: ['Tu {s} venía en el barco. Te la aparto hasta mañana.'],
      sorry: ['{s} no venía en el barco. Si la quieres, la vuelvo a pedir.'],
      order: ['Miro si viene en el barco de mañana.'],
      more: ['Venga, abro otra caja. {g} de {s}.', 'Al fondo del contenedor… {g} de {s}.'],
      none: ['Todo lo que ha bajado del barco está en la mesa.', 'Nada más. Hoy ha venido poca carga.'],
      done: ['El barco ya está vacío. Mañana entra otro.', 'No queda ni una caja por abrir.'],
      yes: ['{s}, sí. Vienen {g} en la última caja.', 'De {s} me quedan {g}. Te los saco.'],
      no: ['{s} no ha venido en este barco.', 'Hoy no hay {s}. Pregunta en otro sitio.'],
    },
    perros: {
      found: ['Tengo {g} de {s} en el maletero. No se lo saco a cualquiera.', 'Para ti, {g} de {s}. Y no preguntes de dónde.'],
      old: ['Me quedan {g} de {s}, de {d}. O te los llevas tú o se los doy a otro.', '{g} de {s}. Llevan ahí desde {d}.'],
      fresh: ['Hoy hay {s}. Mañana, ya veremos.', 'Recién traído: {s}. El que llega tarde no fuma.'],
      saved: ['Tu {s}. Me ha costado, así que no me hagas guardarla dos días.'],
      sorry: ['{s} no he encontrado. Insiste y la busco otra vez.'],
      order: ['La pido. Mañana te digo.'],
      more: ['Eres insaciable. {g} de {s}.', 'Me vas a dejar pelado. {g} de {s}.'],
      none: ['¿Te parece poco lo que hay? Pues es todo.', 'Nada. Y no me mires así.'],
      done: ['Ni un gramo más. No me hagas repetirlo.', 'Se acabó por hoy. Compra o circula.'],
      yes: ['¿{s}? Tú sabes lo que quieres. {g}, ahí van.', '{g} de {s}. Que no se entere nadie.'],
      no: ['{s}, hoy no. Búscate la vida.', 'No tengo {s}. Siguiente pregunta.'],
    },
    barbero: {
      found: ['Debajo de las toallas hay {g} de {s}. A ti te las enseño.', 'Mira en el cajón de las tijeras: {g} de {s}.'],
      old: ['Me quedan {g} de {s}, de {d}. Huelen un poco a colonia, pero nada grave.', '{g} de {s}, de {d}. El que venía a por ello se ha quedado calvo.'],
      fresh: ['Ha llegado {s}. Siéntate y te lo enseño con calma.', 'Género nuevo en la trastienda: {s}. Eres la primera visita del día.'],
      saved: ['Tu {s}, recién llegada. Yo a mis clientes les guardo la hora y lo que haga falta.'],
      sorry: ['{s} no me han traído. Y mira que lo he pedido con educación.'],
      order: ['Te la apunto para la próxima carga.'],
      more: ['Cómo te gusta mirar en los cajones. {g} de {s}.', 'Me vas a dejar sin nada que barrer. {g} de {s}.'],
      none: ['Lo que hay está encima de la mesa. No tengo dos barberías.', 'Hoy nada más. Si quieres te corto las puntas.'],
      done: ['Ni debajo de la silla queda nada. Vuelve mañana.', 'Se acabó. Me he quedado con las tijeras y poco más.'],
      yes: ['¿{s}? Para ti, {g}. No se lo digas a los que esperan.', 'Buen gusto. {g} de {s}, aquí los tienes.'],
      no: ['{s} no tengo hoy. Otra cosa que se te antoje.', 'De {s}, ni un pelo.'],
    },
    practico: {
      found: ['Sobran {g} de {s} en el manifiesto. Si te los llevas, no sobran.', '{g} de {s}. No estaban en la lista, así que no existen.'],
      old: ['Quedan {g} de {s}, de {d}. Ocupan sitio.', '{g} de {s}, del barco de {d}. Llévatelos o los devuelvo.'],
      fresh: ['Ha atracado esta mañana. {s}. El siguiente, en seis días.', 'Carga nueva: {s}. Elige y firma.'],
      saved: ['{s}, como pediste. Apartada y pesada.'],
      sorry: ['{s} no estaba en puerto. Lo vuelvo a pedir si me lo dices.'],
      order: ['Apuntado. Próximo barco.'],
      more: ['Otra caja. {g} de {s}. Esta ya es la última.', '{g} de {s}. Date prisa, que cierro la escotilla.'],
      none: ['Todo está en el muelle y a la vista.', 'Nada más. Ya te lo habría dicho.'],
      done: ['Bodega vacía. No insistas.', 'Se acabó la carga. Hasta el próximo.'],
      yes: ['{s}: {g}. Contados.', 'Sí. {g} de {s}, en la bodega dos.'],
      no: ['{s}: no hay.', 'No ha venido {s}. Siguiente pregunta.'],
    },
    loba: {
      found: ['Esto me lo guardaba para mí: {g} de {s}. Hoy estoy generosa.', 'En el maletero del rojo hay {g} de {s}. No toques la tapicería.'],
      old: ['{g} de {s}, de {d}. Los demás no han tenido narices de preguntar.', 'Me quedan {g} de {s}, de {d}. Siguen siendo mejores que lo de cualquiera.'],
      fresh: ['Ha entrado {s}. Lo mejor que vas a oler este mes.', 'Mira esto: {s}. Y ahora dime que Rafa tiene buen gusto.'],
      saved: ['Tu {s}. La he defendido a bocados, así que págala con alegría.'],
      sorry: ['{s} no ha habido forma. Y eso que lo pedí sin sonreír.'],
      order: ['La pido. Si la hay, viene.'],
      more: ['Tienes hambre, ¿eh? {g} de {s}.', 'Última vez que abro el capó. {g} de {s}.'],
      none: ['Lo que ves. ¿O te parezco un supermercado?', 'No hay más. Y me gusta que preguntes, pero no hay más.'],
      done: ['El garaje está vacío. Hasta las ratas se han ido.', 'Se acabó. Vete a dar una vuelta.'],
      yes: ['¿{s}? Sabes pedir. {g}, y porque eres tú.', '{g} de {s}. Los estaba guardando para alguien con criterio.'],
      no: ['{s} no tengo. No me mires, no me lo voy a inventar.', 'Hoy no hay {s}.'],
    },
  };
  // Cuando no trae género todos los días, lo de «mañana» no vale
  const NEXT_LOAD = ['La apunto para la próxima carga.', 'Lo pregunto para cuando llegue lo siguiente.'];

  const REMARK = {
    mala: 'Es floja, no te voy a engañar.',
    neutra: 'Normalita, de la que se vende sola.',
    buena: 'De la buena.',
    excelente: 'De lo mejor que vas a ver por aquí.',
  };
  const SHY = 'Cuando nos conozcamos mejor, igual te enseño más.';

  IC.SupplierData = { SIZES, GROWTH, MEET, LATER, HEIR, TALK, NEXT_LOAD, REMARK, SHY };
})(window);
