// Imperio Criminal — data/haggle.js
// Cómo negocia cada proveedor desde que tienes un local: lo que aguanta, los gestos que hace mientras le aprietas y lo
// que dice al cerrar, al plantarse y al romper el trato. Uno de sus gestos le delata; cuál, cambia en cada partida.
// Las reglas están en core/haggle.js.
//
// nerve = lo que aguanta (más, mejor)   tells = [{ id, text, move }]: text en presente; move = cómo se mueve su retrato
// push = al empezar a apretarle   base = si cierras sin apretar   won = le has sacado algo   tight = le has sacado mucho
// less = se planta y te quita género   more = se planta y te sube el precio   broke = no hay trato

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  const WHO = {
    tuerto: {
      nerve: 0.36,
      tells: [
        { id: 'parche', text: 'Se rasca el parche', move: 'tilt' },
        { id: 'reloj', text: 'Mira el reloj', move: 'nod' },
        { id: 'nudillos', text: 'Se cruje los nudillos', move: 'shake' },
        { id: 'risa', text: 'Se ríe por lo bajo', move: 'bob' },
      ],
      push: ['Venga, aprieta. A ver quién se cansa antes.', 'Ya empezamos. Dime, dime.'],
      base: ['Trato hecho y sin marear. Así da gusto.', 'Toma. Y que no se diga que no soy serio.'],
      won: ['Vale, vale. Llévatelo antes de que me arrepienta.', 'Me has pillado blando. Trato hecho.'],
      tight: ['Me has sacado hasta las muelas. Y eso que me quedaban pocas.', 'Si todos fueran como tú, yo vendería pañuelos.'],
      less: ['Se acabó. Y por apretar tanto, esto vuelve a la bolsa.', 'Hasta aquí. Quito un puñado y no se hable más.'],
      more: ['Pues ahora vale más. Haber dicho que sí.', 'Acaba de subir. La paciencia también se cobra.'],
      broke: ['Fuera. Hoy no te vendo ni los buenos días.', 'Me has tocado las narices. No hay trato.'],
    },
    puerto: {
      nerve: 0.3,
      tells: [
        { id: 'muelle', text: 'Mira hacia el muelle', move: 'turn' },
        { id: 'libreta', text: 'Apunta algo en la libreta', move: 'nod' },
        { id: 'mangas', text: 'Se remanga', move: 'bob' },
        { id: 'caja', text: 'Tamborilea en la caja', move: 'shake' },
      ],
      push: ['Tienes hasta que suene la grúa.', 'Aprieta, que a mí me pagan por horas.'],
      base: ['Firmado. El siguiente.', 'Así me gusta: rápido y sin teatro.'],
      won: ['Venga, llévatelo y desaparece.', 'Hoy el muelle invita. Que no se entere nadie.'],
      tight: ['Con esto no pago ni la gasolina de la carretilla.', 'Eres peor que los de aduanas.'],
      less: ['Ya vale. Saco un puñado y te llevas lo que quede.', 'Se acabó la caja. Haber cerrado antes.'],
      more: ['Acaba de subir. Cosas del puerto.', 'Por insistir tanto, ahora cuesta más.'],
      broke: ['Recojo la caja. Hoy no hay nada para ti.', 'No tengo el día. Vuelve cuando se te pase.'],
    },
    perros: {
      nerve: 0.27,
      tells: [
        { id: 'llaves', text: 'Juega con las llaves', move: 'shake' },
        { id: 'cuello', text: 'Se cruje el cuello', move: 'tilt' },
        { id: 'moto', text: 'Mira su moto', move: 'turn' },
        { id: 'gafas', text: 'Se coloca las gafas', move: 'nod' },
      ],
      push: ['¿Quieres jugar? Pues jugamos.', 'Habla. Pero cuidado con lo que pides.'],
      base: ['Hecho. Y sin preguntas.', 'Dinero, bolsa y puerta.'],
      won: ['Coge eso y corre, antes de que lo piense.', 'Tienes morro. Me gusta. Trato.'],
      tight: ['Como me lo vuelvas a hacer, te muerdo.', 'Me has dejado en los huesos.'],
      less: ['Te he avisado. Esto me lo quedo yo.', 'Se acabó el recreo. Te llevas menos.'],
      more: ['Ahora es más caro. Y mañana, ni te cuento.', 'Acabas de pagar la cena de los perros.'],
      broke: ['Largo. No hay trato.', 'Cierro el maletero. Adiós.'],
    },
    barbero: {
      nerve: 0.4,
      tells: [
        { id: 'tijeras', text: 'Abre y cierra las tijeras', move: 'shake' },
        { id: 'espejo', text: 'Se mira en el espejo', move: 'turn' },
        { id: 'toalla', text: 'Dobla la toalla', move: 'nod' },
        { id: 'bigote', text: 'Se atusa el bigote', move: 'tilt' },
      ],
      push: ['Siéntate, que esto va para largo.', 'Regatea, regatea. Tengo toda la tarde.'],
      base: ['Un placer. Ojalá todo el mundo pagara así.', 'Trato hecho. Y el peinado, de regalo.'],
      won: ['Qué labia. Venga, para ti.', 'Me has convencido. No se lo cuentes a nadie.'],
      tight: ['Me has afeitado en seco.', 'Con clientes así cierro la barbería.'],
      less: ['Hasta aquí. Recorto un poco y en paz.', 'Se me ha ido la tijera. Una pena.'],
      more: ['Acaba de subir la tarifa. Cosas del gremio.', 'Cuanto más hablas, más cuesta.'],
      broke: ['Se levanta la sesión. Hoy no hay trato.', 'Cierro. Vuelve cuando traigas otros modales.'],
    },
    practico: {
      nerve: 0.25,
      tells: [
        { id: 'gorro', text: 'Se cala el gorro', move: 'nod' },
        { id: 'carpeta', text: 'Cierra la carpeta', move: 'shake' },
        { id: 'marea', text: 'Mira cómo va la marea', move: 'turn' },
        { id: 'tos', text: 'Carraspea', move: 'bob' },
      ],
      push: ['Tienes un minuto.', 'Convénceme. Rápido.'],
      base: ['Cerrado. Siguiente.', 'Números claros. Correcto.'],
      won: ['De acuerdo. Que lo carguen.', 'Bien jugado. Apuntado.'],
      tight: ['Con esto el barco no paga ni el gasóleo.', 'No me lo vuelvas a hacer.'],
      less: ['Se acabó el minuto. Descargo una parte.', 'Tarde. Te llevas menos.'],
      more: ['El precio acaba de cambiar.', 'Tarde. Ahora cuesta más.'],
      broke: ['Barco completo. No hay sitio para ti.', 'Fin de la conversación.'],
    },
    loba: {
      nerve: 0.37,
      tells: [
        { id: 'sonrisa', text: 'Sonríe de medio lado', move: 'tilt' },
        { id: 'motor', text: 'Da un acelerón', move: 'shake' },
        { id: 'unas', text: 'Se mira las uñas', move: 'nod' },
        { id: 'anillo', text: 'Da vueltas al anillo', move: 'turn' },
      ],
      push: ['A ver esos dientes.', 'Muerde. Yo también sé.'],
      base: ['Hecho. ¿Ves qué fácil?', 'Pagas lo que pido y sin llorar. Qué raro.'],
      won: ['Vale, me has hecho gracia. Llévatelo.', 'Buen mordisco. Trato hecho.'],
      tight: ['Me has dejado el motor sin gasolina.', 'Rafa lleva años intentando sacarme eso.'],
      less: ['Te has pasado. Esto se queda en mi garaje.', 'Demasiado morro. Te llevas menos.'],
      more: ['Uy. Acaba de subir.', 'Por hablar de más, pagas de más.'],
      broke: ['Fuera de mi garaje. Hoy no hay trato.', 'Se acabó. Y agradece que te deje salir andando.'],
    },
  };

  // Lo que contesta si vuelves el mismo día
  const TODAY = {
    tuerto: 'Por hoy ya hemos hecho negocios. Mañana, más.',
    puerto: 'Una caja al día por cliente. Mañana te apunto otra.',
    perros: 'Hoy ya has comido. Vuelve mañana.',
    barbero: 'Un corte al día. Mañana te doy cita.',
    practico: 'Uno al día. Es la norma.',
    loba: 'Con un mordisco al día te vale. Mañana, otro.',
  };

  // Y si ese día ha roto el trato
  const SULK = 'Hoy no quiere verte ni en pintura. Mañana se le habrá pasado.';

  IC.HaggleData = { WHO, TODAY, SULK };
})(window);
