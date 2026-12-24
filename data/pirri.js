// Imperio Criminal — data/pirri.js
// El Pirri, tu mano derecha en la Era II. Lleva años en esto, tiene sus propios negocios y aun así te echa un cable.
// Se puede enfadar, pero no se va nunca.
// {nombre}, {otro}, {n}, {g}, {cepa}, {zona}, {sitio}, {que} y {nivel} salen de cada caso. {o} es el género de {nombre}.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  // --- EL DÍA QUE LE CONOCES ---
  const HELLO = {
    // Acabas de montar la banda
    found: [
      'Así que tú eres quien ha montado todo esto. Me llaman El Pirri.',
      'Llevo media vida moviendo cosas más grandes que esta, pero me gusta cómo trabajas. Te echo una mano hasta que no me necesites.',
      'Primera lección: tú ya no bajas a la calle. Tú plantas, y la gente vende lo que haya en el almacén.',
      'Te he traído a {nombre}. Llevará a tus clientes de siempre, y lo que sobre lo moverá por el barrio.',
      'Trátal{o} bien, pero que no se relaje. Cada mañana te cuento cómo ha ido el día.',
    ],
    // Ya tenías la banda montada cuando llegó
    old: [
      'Me llaman El Pirri. Me han hablado bien de lo que has montado, y vengo a ordenarlo un poco.',
      'Se acabó repartir bolsas en mano. Tu gente vende directamente de lo que haya en el almacén, y cobra su jornal cada mañana a las 8:00.',
      'A tus clientes de siempre los atienden ellos. Tú dedícate a plantar y a que nadie se duerma.',
    ],
    kid: 'Y te he traído a {nombre}, que conoce el barrio como la palma de su mano.',
    // Solo si tu banda es más grande de lo que cabía antes
    order: 'Cada mañana te cuento cómo ha ido el día. Si algo se tuerce, te enteras antes por mí.',
    // A quien se une a una partida empezada
    mate: [
      'Me llaman El Pirri. Llevo a la gente de aquí, y tu número me lo ha dado quien lleva el local.',
      'Los chavales venden lo que haya en el almacén. Vosotros, a plantar y a que nadie se duerma.',
      'Cada mañana os cuento cómo ha ido el día, a los dos lo mismo. Así no hay malentendidos.',
    ],
    // Quien ya va por la Era III: pasa a saludar y sigue su camino
    bye: 'Cada mañana, tu gente te contará cómo ha ido el día. A mí me esperan mis negocios, pero si me necesitas sabes dónde estoy.',
  };

  // --- CUANDO LLEGAS A LA ERA III ---
  const BYE = [
    'Ya está. Media ciudad sabe cómo te llamas, y la otra media pregunta.',
    'Lo mío era ayudarte a llegar hasta aquí. Ahora tengo mis negocios esperando, y a ti ya no te hace falta que nadie te lleve la agenda.',
    'El parte de cada mañana te lo dará tu gente. Y si un día me necesitas, sabes dónde estoy.',
  ];

  // --- AL COMPRAR EL LABORATORIO ---
  const LAB = [
    'Bonita clínica. Los de la puerta ya preguntan por el médico.',
    'Ahora búscate a alguien que sepa. A cada uno se le da bien una cosa, y los hay muy suyos: cómo salga un lote depende de cómo os llevéis.',
    'Te he dejado seis cajas de material para empezar. Las siguientes, a la Droguería Paqui.',
  ];

  // --- EL PARTE DE CADA MAÑANA ---
  const REPORT = {
    open: {
      bien: ['Buenos días, jefe. Café en mano y cuentas claras.', 'Buenos días. Ayer fue así.', 'Te cuento lo de ayer, que tiene su miga.', 'Arriba, que hay cosas que contar.'],
      normal: ['Buenos días. Lo de ayer, rápido.', 'Vamos con lo de ayer.', 'El parte de ayer.'],
      fuera: ['{k} días sin verte por aquí. Te lo resumo.', 'Han pasado {k} días. Te pongo al día.'],
      mal: ['Lo de ayer. Sin adornos, que no estoy para bromas.', 'Te cuento lo de ayer porque me toca. Luego hablamos tú y yo.'],
    },
    sold: ['Se vendieron {g} y han entrado {n} €.', '{g} en la calle, {n} € para ti.', 'Los chavales movieron {g}: {n} €.'],
    clients: ['Casi todo a los clientes de siempre.', 'La mayoría, gente de confianza.'],
    street: ['Casi todo en la calle, que paga menos.', 'Mucha calle y pocos clientes fijos.'],
    dry: ['No se vendió nada: el almacén está vacío.', 'Los chavales, de brazos cruzados. No había nada que vender.'],
    slow: ['Ayer no se vendió ni un gramo. Algo pasa con los chavales.'],
    night: ['De noche, lo del laboratorio dejó {n} €.', 'Lo del laboratorio: {n} € en una noche.'],
    best: ['Lo que más pidieron, {cosa}.', 'Se vendió sobre todo {cosa}.'],
    batch: ['{nombre} acabó un lote: {g} de {cosa}, calidad {nivel}.', 'Del laboratorio salieron {g} de {cosa}, calidad {nivel}.'],
    idle: ['{nombre} está de brazos cruzados en el laboratorio. Dile qué hacer.', 'En el laboratorio hay una mesa parada: la de {nombre}.'],
    boxes: ['{nombre} no tiene material para seguir. Hay que pedir cajas.'],
    harvest: ['Cosecha: {g} de {cepa}.', 'Se cortaron {g} de {cepa}.'],
    harvests: ['{k} cosechas, {g} en total.'],
    trip: ['{nombre} fue a {zona} y volvió con {n} €.'],
    trips: ['{k} viajes, {n} €.'],
    slip: ['Habla con {nombre} por {que}.', '{nombre} la lió: {que}.', 'Ojo con {nombre}, por {que}.'],
    up: ['{nombre} va a más: {nivel}.', 'A {nombre} se le nota el tiempo: {nivel}.'],
    burnt: ['{nombre} se ha quedado en casa. Se le apretó demasiado.'],
    friend: ['{nombre} ha traído a alguien nuevo: {otro}.'],
    unpaid: ['No llegó para pagar a {nombre}. Eso se arregla hoy o se nos va.'],
    unpaids: ['No llegó para pagar a {k} de los nuestros. Eso se arregla hoy o se van.'],
    wages: ['En sueldos se fueron {n} €.'],
    short: ['A las cuentas les faltan {n} €.'],
    none: ['Nada que contar. Día tranquilo.', 'Ayer no pasó nada. Que también se agradece.'],
    seeds: ['Sin semillas en {sitio}.', 'En {sitio} no hay nada plantado: faltan semillas.'],
    gear: ['A {sitio} le falta equipo.'],
    full: ['La cosecha de {sitio} no cabe en el almacén.'],
  };

  // Un consejo por parte, y no el mismo dos días seguidos
  const TIPS = {
    chaval: 'Te falta gente en la calle. Sin un chaval, la hierba coge polvo.',
    jardinero: 'Hay {k} plantas y dos manos: las tuyas. Yo buscaría un jardinero.',
    contable: 'Tienes {n} € repartidos en bolsillos ajenos. Un contable los traería cada día.',
    conductor: 'Con {g} en el almacén, el barrio se queda pequeño. Busca un repartidor.',
    quimico: 'El laboratorio está vacío. Una mesa sin nadie es un mueble.',
    party: 'Hoy hay fiesta. De noche se va a vender todo lo del laboratorio.',
    lab: 'Con lo que tienes en la caja podrías comprar el laboratorio. La hierba da para vivir; lo otro, para crecer.',
    maton: 'Demasiados chavales solos por ahí. Un matón cerca les quitaría sustos.',
    local: 'Ya no cabe nadie más. Toca ampliar el local.',
    rooms: 'Tienes {k} sitios sin montar. Cada uno es una cosecha que se pierde.',
    firm: 'La gente anda floja. Pásate por las cámaras y que te vean.',
    press: 'Afloja un poco. Hay quien está a punto de reventar.',
  };

  // --- CUANDO ALGO SE TUERCE, NO ESPERA A MAÑANA ---
  const ALERT = {
    control: ['Malas noticias. A {nombre} le salió un control en {zona} y tiró {g} por la ventanilla. Trae {n} €.', '{nombre} tuvo que soltar {g} en {zona} para que no le pillaran. Lo demás son {n} €.'],
    timo: ['A {nombre} le han pagado de menos en {zona}: {n} €. Eran tres y con mala cara.', 'En {zona} se han reído de {nombre}. Vuelve con {n} €, la mitad de lo hablado.'],
    burnt: ['{nombre} no puede más y se ha ido a casa. Aprieta menos, jefe, que esto es largo.', 'Hoy no cuentes con {nombre}. Le has exprimido como a un limón.'],
    kid: ['Una banda sin nadie en la calle es un club de lectura. Te mando a {nombre}, y esta vez corre de mi cuenta.', 'He hablado con {nombre}. Empieza hoy y no te cuesta nada. Que no se repita, que no soy una ONG.'],
    dry: ['El almacén está vacío y los chavales, mirando al techo. Hace falta hierba.', 'No queda nada que vender. O cortas algo o compras, pero así no entra un euro.'],
  };

  IC.PirriData = { ID: 'el_pirri', NAME: 'El Pirri', TAG: 'Tu mano derecha', AWAY: 'Con sus negocios', HELLO, BYE, LAB, REPORT, TIPS, ALERT };
})(window);
