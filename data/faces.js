// Imperio Criminal — data/faces.js
// Retrato robot. PIECES dice qué hay dibujado en cada lámina de assets/caras (de izquierda a derecha y de
// arriba abajo) y FACE_RECIPES describe a cada personaje con esas mismas palabras. Lo que una receta no
// dice, lo elige el juego siempre igual para esa persona. Para cambiar una cara, cambia sus palabras.
// Las láminas se preparan con tools/hornear-caras.ps1.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  // [lámina, columnas, filas, nombres]. Los nombres con guion bajo final son de mujer; con guion bajo
  // inicial, de hombre; sin guion, valen para cualquiera. El punto (.) marca los que solo salen por receta.
  const SHEETS = {
    cabeza: [
      ['cabezas', 2, 2, '_ovalada _cuadrada fina_ _huesuda'],
      ['cabezas_2', 2, 2, '_gordo .viejo fuerte_ rellena_'],
    ],
    ojos: [
      ['ojos', 2, 4, '_cansados _afilados grandes_ .rasgados .arrugados _fieros .asustados serenos_'],
      ['ojos_2', 2, 4, 'risueños aburridos redondos_ .ojerosos maquillados_ .cejudos _desconfiados normales'],
    ],
    nariz: [
      ['narices', 4, 2, '_recta .rota _ancha estrecha _ganchuda corta _gorda _larga'],
      ['narices_2', 4, 2, 'menuda_ chata _aguileña _plana .torcida puntiaguda .vieja delicada_'],
    ],
    boca: [
      ['bocas', 4, 2, '_finos carnosa_ _ladeada _seria _amplia pequeña .cortada media'],
      ['bocas_2', 4, 2, 'dulce_ tensa _picara _belfa .hundida morritos_ firme gordita_'],
    ],
    pelo: [
      ['pelos', 2, 2, '_engominado _revuelto ondulado_ bob_'],
      ['pelos_2', 2, 2, '_rapado _rizado .entradas _undercut'],
      ['pelos_3', 2, 2, 'coleta_ pixie_ flequillo_ moño_'],
      ['pelos_4', 2, 2, '.afro .rastas .melena rizos_'],
    ],
    barba: [['barbas', 2, 2, '_barbudo _perilla _bigote _barbita']],
    gorro: [['gorros', 2, 2, 'gorro gorra .fedora .capucha']],
    gafas: [['gafas', 2, 2, 'redondas .aviador pasta .parche']],
    ropa: [
      ['ropa', 2, 2, 'cuero sudadera .traje chandal'],
      ['ropa_2', 2, 2, 'vaquera .gabardina plumas cuello'],
    ],
    marca: [['marcas', 2, 2, '.cicatriz pecas .arrugas _demacrado']],
  };

  // Láminas ya pintadas y preparadas: solo se usan estas
  const READY = ['cabezas', 'cabezas_2', 'ojos', 'ojos_2', 'narices', 'narices_2', 'bocas', 'bocas_2', 'pelos', 'pelos_2', 'pelos_3', 'pelos_4', 'barbas', 'gorros', 'gafas', 'ropa', 'ropa_2', 'marcas'];

  const PIECES = {};
  Object.keys(SHEETS).forEach((slot) => {
    PIECES[slot] = [];
    SHEETS[slot].filter((s) => READY.includes(s[0])).forEach(([sheet, cols, rows, names]) =>
      names.split(' ').forEach((raw, index) => {
        PIECES[slot].push({
          name: raw.replace(/^[._]+|_+$/g, ''),
          sheet,
          cols,
          rows,
          index,
          rare: raw.startsWith('.'),
          sex: raw.startsWith('_') ? 'm' : raw.endsWith('_') ? 'f' : '',
        });
      })
    );
  });

  // Ajustes de colocación de algunas piezas sobre la plantilla
  const TWEAKS = {
    gorra: 'transform:translateY(-7.5%);',
    bigote: 'transform:scale(0.7);transform-origin:50% 59%;',
    arrugas: 'opacity:0.42;',
    cicatriz: 'opacity:0.8;transform:scale(0.8);transform-origin:62% 50%;',
  };

  // Colores: filtros sobre la pintura
  const SKINS = {
    palido: 'brightness(1.08) saturate(0.72)',
    claro: 'none',
    tostado: 'brightness(0.9) saturate(1.2)',
    moreno: 'brightness(0.74) saturate(1.45)',
    negro: 'brightness(0.52) saturate(1.5) contrast(1.05)',
  };
  const HAIRS = {
    castaño: 'none',
    oscuro: 'brightness(0.55)',
    rubio: 'brightness(1.75) saturate(1.15)',
    pelirrojo: 'hue-rotate(-14deg) saturate(1.9) brightness(1.1)',
    canoso: 'grayscale(1) brightness(1.75)',
    platino: 'grayscale(0.75) brightness(2.5)',
    rosa: 'hue-rotate(-60deg) saturate(1.8) brightness(1.4)',
    azul: 'hue-rotate(190deg) saturate(1.5) brightness(1.2)',
  };

  const FACE_RECIPES = {
    // Peces gordos
    tuerto: 'viejo canoso entradas fedora parche barbita traje arrugas seria claro',
    puerto: 'fuerte bob oscuro gorro cicatriz gabardina afilados palido',
    perros: 'cuadrada rapado oscuro perilla aviador cuero rota seria tostado',
    barbero: 'ovalada engominado canoso bigote risueños recta picara cuello claro',
    practico: 'gordo gorro canoso barbudo serenos ancha firme gabardina arrugas tostado',
    loba: 'fina melena platino afilados cicatriz estrecha ladeada cuero tostado',
    beto_desguace: 'gordo canoso rapado barbudo gorra vaquera gorda tostado',
    miki_cerrajero: 'huesuda engominado oscuro perilla redondas cuello afilados palido',
    vero_quimica: 'fina bob pelirrojo redondas sudadera serenos palido',
    nico_growshop: 'ovalada revuelto castaño gorro perilla redondas sudadera risueños claro',
    sandro_guante: 'huesuda engominado oscuro bigote aviador traje ladeada claro',
    // La policía de la calle
    agente_robles: 'cuadrada rapado oscuro desconfiados seria bigote tostado',
    agente_vidal: 'huesuda engominado castaño afilados tensa claro',
    agente_cano: 'gordo rapado canoso cansados gorda amplia claro',
    // Gente de los encargos
    op_paraguas: 'huesuda engominado oscuro fedora afilados tensa gabardina palido',
    op_vecina: 'rellena moño canoso redondas arrugas hundida cansados cuello claro',
    op_vigilante: 'gordo entradas castaño bigote gorra aburridos gorda cuero claro',
    op_chispa: 'huesuda revuelto pelirrojo asustados tensa sudadera pecas palido',
    op_mulo: 'gordo calvo barbudo oscuro fieros rota chandal seria tostado',
    op_nervios: 'huesuda engominado castaño asustados tensa chandal palido',
    op_perro: 'cuadrada rapado oscuro fieros rota cuero cicatriz seria tostado',
    op_fermin: 'ovalada entradas castaño barbita asustados vaquera pequeña claro',
    op_chaval: 'huesuda revuelto castaño normales larga chandal pecas claro',
    op_borracho: 'gordo revuelto castaño ojerosos gorda amplia traje tostado',
    op_rubia: 'fina ondulado rubio maquillados carnosa traje palido',
    op_casero: 'viejo entradas canoso bigote fieros seria vaquera claro',
    op_camionero: 'gordo rapado oscuro barbudo gorra desconfiados plumas tostado',
    op_emisario: 'huesuda engominado oscuro pasta afilados finos traje palido',
    op_chivato: 'ovalada undercut castaño asustados corta plumas claro',
    op_estibadora: 'fuerte coleta oscuro gorro serenos firme gabardina tostado',
    op_portero: 'cuadrada calvo perilla oscuro fieros traje seria moreno',
    op_patrulla: 'cuadrada rapado oscuro desconfiados ancha seria claro',
    // La gente de la calle (sus nombres están en data/barrio.js)
    ba_repartidor: 'ovalada rizado oscuro gorra chandal normales media tostado',
    ba_enfermera: 'fina coleta castaño cuello serenos dulce menuda claro',
    ba_obrero: 'cuadrada rapado castaño barbudo vaquera cansados ancha tostado',
    ba_camarero: 'ovalada engominado oscuro barbita cuello risueños picara claro',
    ba_taxista: 'gordo entradas canoso bigote cejudos amplia plumas tostado',
    ba_mozo: 'cuadrada undercut castaño gorro sudadera aburridos gorda claro',
    ba_guiri: 'huesuda revuelto pelirrojo pecas gorra redondas amplia larga palido',
    ba_guiri2: 'fina ondulado rubio pecas aviador amplia puntiaguda palido',
    ba_majo: 'cuadrada engominado castaño normales amplia recta cuero claro',
    ba_simpatica: 'fina bob castaño grandes dulce plumas menuda claro',
    ba_deportivas: 'ovalada rapado oscuro barbita chandal risueños ladeada recta moreno',
    ba_pipas: 'viejo entradas canoso gorra arrugados hundida vieja arrugas vaquera tostado',
    ba_paquita: 'rellena moño canoso redondas arrugas gordita cansados cuello claro',
    ba_vinos: 'gordo revuelto canoso ojerosos gorda hundida gabardina tostado',
    ba_corredor: 'huesuda undercut oscuro capucha asustados tensa claro',
    ba_bolsa: 'cuadrada melena oscuro cuero fieros torcida seria bigote tostado',
    ba_trueque: 'fina rastas castaño gorro vaquera serenos carnosa claro',
    ba_toni: 'huesuda engominado oscuro chandal fieros rota ladeada barbita claro',
    ba_yoli: 'fuerte coleta platino maquillados firme cuero claro',
    ba_cuco: 'gordo rizado pelirrojo gorra redondos pequeña chata sudadera pecas palido',
    // Los jefes de las otras bandas (data/war.js)
    jefe_puerto: 'fuerte moño canoso serenos firme arrugas gabardina tostado',
    jefe_firma: 'ovalada engominado canoso pasta bigote traje cejudos finos larga claro',
    jefe_perros: 'cuadrada undercut platino cicatriz chandal fieros amplia rota tostado',
    jefe_fantasmas: 'fina flequillo azul cuero ojerosos pequeña menuda palido',
    // Tu gente (sus nombres están en data/crew.js)
    crew_buitre: 'huesuda entradas canoso aguileña afilados finos cuero demacrado tostado',
    crew_sombra: 'fina ondulado oscuro capucha maquillados tensa gabardina palido',
    crew_tuercas: 'cuadrada rapado castaño gorra barbudo vaquera normales amplia claro',
    crew_cifra: 'fina moño oscuro redondas traje serenos tensa moreno',
    crew_maza: 'gordo calvo barbudo oscuro fieros rota seria cuero tostado',
    crew_faro: 'fuerte coleta rubio gorro gabardina serenos pecas firme claro',
    crew_navaja: 'huesuda undercut oscuro cicatriz afilados ladeada cuero tostado',
    crew_pluma: 'fina ondulado castaño pasta cuello redondos dulce claro',
    crew_valvula: 'ovalada rizado oscuro bigote sudadera risueños picara moreno',
    crew_sargento: 'cuadrada rapado canoso bigote arrugas plumas cejudos seria claro',
    crew_codigo: 'fina pixie platino redondas sudadera aburridos pequeña palido',
    crew_asfalto: 'cuadrada afro oscuro barbita chandal ancha normales negro',
    crew_medianoche: 'huesuda rizado oscuro perilla gorro cuero cansados finos tostado',
    crew_grua: 'gordo revuelto pelirrojo barbudo plumas normales amplia claro',
    crew_dedos: 'ovalada melena oscuro perilla chandal desconfiados ladeada moreno',
    crew_candado: 'cuadrada engominado castaño barbita cuello desconfiados finos claro',
    crew_balanza: 'gordo engominado oscuro pasta bigote traje aburridos gorda tostado',
    crew_cuervo: 'huesuda melena oscuro gabardina ojerosos finos demacrado palido',
    crew_relampago: 'fina rastas oscuro chandal grandes carnosa negro',
    crew_nudillos: 'fuerte coleta castaño cicatriz chandal serenos firme chata claro',
    crew_llaves: 'rellena rizos oscuro vaquera maquillados carnosa moreno',
    crew_cerilla: 'fina flequillo pelirrojo pecas cuero grandes morritos palido',
    // ...y los de cada oficio, desde la Era II (sus nombres están en data/staff.js)
    el_pirri: 'cuadrada engominado canoso perilla cicatriz risueños rota ladeada cuero tostado',

    // La gente de fuera con la que trata El Pirri
    socio_mana: 'rellena bob castaño serenos recta firme cuello claro',
    socio_mendi: 'cuadrada entradas canoso barbudo cejudos gorda amplia vaquera claro',
    socio_falla: 'gordo rizado oscuro bigote risueños ancha amplia chandal tostado',
    socio_mares: 'ovalada coleta rubio aviador afilados recta picara vaquera tostado',
    socio_percebe: 'viejo gorra canoso barbudo arrugas cansados vieja seria plumas tostado',
    socio_huerta: 'fuerte rapado oscuro normales ancha media vaquera moreno',
    socio_becas: 'fina revuelto pelirrojo pecas redondas grandes menuda gordita sudadera palido',
    socio_fado: 'huesuda ondulado canoso bigote cansados aguileña tensa gabardina claro',
    socio_nieve: 'fina pixie platino maquillados delicada finos plumas claro',
    socio_cala: 'fina undercut azul pasta ojerosos recta dulce cuero tostado',
    socio_calima: 'rellena rastas oscuro serenos chata dulce sudadera moreno',
    crew_tiesto: 'cuadrada entradas canoso bigote risueños gorda amplia vaquera arrugas tostado',
    crew_semilla: 'rellena moño canoso arrugas serenos menuda dulce cuello claro',
    crew_abono: 'gordo rapado oscuro barbudo normales ancha seria vaquera tostado',
    crew_raiz: 'fina rastas castaño pecas grandes delicada dulce vaquera claro',
    crew_manguera: 'huesuda revuelto castaño gorra cansados larga ladeada sudadera barbita claro',
    crew_trebol: 'fina coleta pelirrojo pecas risueños menuda carnosa sudadera palido',
    crew_regadera: 'viejo moño canoso pasta arrugados vieja hundida cuello claro',
    crew_injerto: 'ovalada undercut rubio barbita afilados recta picara cuero claro',
    crew_musgo: 'cuadrada rastas oscuro gorro normales ancha media plumas negro',
    crew_huerta: 'viejo calvo canoso bigote arrugados gorda hundida chandal tostado',
    crew_patin: 'ovalada revuelto rubio gorro risueños corta picara sudadera claro',
    crew_zapa: 'ovalada rizado castaño normales recta ladeada chandal tostado',
    crew_pecas: 'fina flequillo castaño pecas grandes menuda morritos sudadera claro',
    crew_flaco: 'huesuda undercut oscuro cansados larga finos chandal demacrado moreno',
    crew_trenzas: 'fina rastas oscuro capucha rasgados delicada dulce plumas moreno',
    crew_gominola: 'rellena bob rosa risueños menuda gordita sudadera palido',
    crew_pilas: 'cuadrada rapado castaño gorra barbita afilados chata amplia plumas tostado',
    crew_cromo: 'ovalada rizado oscuro normales ancha belfa chandal negro',
    crew_bocata: 'gordo revuelto castaño barbita risueños gorda amplia sudadera claro',
    crew_chicle: 'fina coleta azul maquillados estrecha morritos vaquera claro',
    crew_balon: 'cuadrada undercut oscuro perilla fieros aguileña seria chandal tostado',
    crew_capucha: 'fuerte pixie oscuro capucha aburridos chata tensa sudadera moreno',
    crew_petardo: 'huesuda revuelto pelirrojo pecas asustados puntiaguda picara cuero palido',
    crew_pestanas: 'rellena ondulado platino maquillados delicada carnosa plumas tostado',
    crew_rotonda: 'gordo entradas canoso bigote cansados gorda seria vaquera claro',
    crew_casco: 'fuerte pixie castaño aviador serenos corta firme cuero tostado',
    crew_furgo: 'cuadrada engominado castaño gorra barbudo normales ancha amplia plumas claro',
    crew_atajo: 'fina afro oscuro grandes chata carnosa vaquera negro',
    crew_recibo: 'huesuda calvo canoso pasta aburridos larga finos traje palido',
    crew_decimal: 'fina bob oscuro redondas serenos estrecha pequeña cuello claro',
    crew_calculadora: 'ovalada entradas castaño pasta bigote desconfiados ganchuda tensa traje tostado',
    crew_cable: 'gordo melena castaño pasta barbita aburridos corta media sudadera palido',
    crew_probeta: 'viejo revuelto canoso redondas ojerosos aguileña hundida cuello palido',
    crew_matraz: 'fina moño pelirrojo pasta serenos estrecha firme gabardina claro',
    crew_bata: 'huesuda engominado oscuro perilla afilados aguileña finos gabardina claro',
    crew_gotero: 'rellena flequillo castaño redondas redondos menuda dulce cuello tostado',
    crew_pipeta: 'ovalada rizado platino aviador risueños puntiaguda picara sudadera claro',
    crew_cristal: 'fina pixie platino maquillados delicada tensa traje palido',
    crew_farmacia: 'cuadrada entradas canoso pasta barbudo normales gorda media cuello claro',
    crew_neon: 'fina bob azul rasgados menuda pequeña cuero palido',
    crew_nieve: 'cuadrada engominado canoso bigote serenos recta seria traje tostado',
    crew_prisma: 'fina pixie pelirrojo redondas afilados puntiaguda tensa cuello claro',
    abogado_quiroga: 'huesuda engominado canoso redondas traje finos afilados claro',
    // Primeros contactos
    javi_bmx: 'ovalada revuelto castaño gorro sudadera normales picara claro',
    dani_flaco: 'huesuda undercut rubio aviador chandal claro',
    carla_bar: 'fina ondulado castaño cuero grandes carnosa claro',
    ruben_taller: 'cuadrada revuelto oscuro barbita vaquera cicatriz tostado',
    marga_barrio: 'rellena moño pelirrojo vaquera dulce claro',
    sofia_uni: 'fina flequillo castaño redondas gabardina redondos claro',
    el_chino: 'ovalada engominado oscuro rasgados cuero recta claro',
    nacho_poligono: 'cuadrada calvo barbudo castaño sudadera tostado',
    sergio_pub: 'cuadrada calvo cuero fieros rota moreno',
    kiko_after: 'huesuda rizado platino vaquera ojerosos demacrado palido',
    // Barrio
    toni_panadero: 'gordo rapado castaño gorro risueños gorda claro cuello',
    lucia_patin: 'fina coleta oscuro gorra plumas redondos claro',
    abuelo_paco: 'viejo entradas canoso bigote arrugados arrugas cuello claro',
    ines_peluquera: 'rellena pixie pelirrojo maquillados carnosa claro cuello',
    chema_basket: 'ovalada rapado oscuro barbita chandal ancha negro',
    noe_tattoo: 'fina pixie oscuro cuero maquillados morritos palido',
    willy_skate: 'ovalada melena rubio gorra sudadera pecas claro',
    pili_kiosco: 'rellena rizos canoso redondas arrugas cuello hundida claro',
    oscar_gym: 'cuadrada rapado castaño chandal amplia tostado',
    yoli_super: 'rellena coleta rubio vaquera aburridos claro',
    tito_moto: 'huesuda undercut oscuro bigote cuero picara tostado',
    bea_vecina: 'fina moño castaño sudadera cansados claro',
    rafa_guitarra: 'ovalada melena oscuro barbudo vaquera cansados tostado',
    samu_insti: 'huesuda revuelto castaño larga cuello normales claro',
    gema_yoga: 'fina flequillo castaño serenos dulce cuello tostado',
    lolo_fruta: 'gordo entradas castaño bigote vaquera risueños tostado',
    dario_pizza: 'ovalada rizado oscuro gorra plumas pecas claro',
    vane_bingo: 'rellena ondulado pelirrojo maquillados carnosa traje claro',
    jon_becario: 'ovalada revuelto castaño pasta traje ojerosos tensa palido',
    // Recomendados
    alba_uni: 'fina bob azul vaquera grandes pecas palido',
    hugo_dron: 'gordo revuelto castaño pasta barbita plumas claro',
    maite_flores: 'rellena moño canoso risueños dulce arrugas cuello claro',
    pablo_taxi: 'viejo rapado canoso gorra barbita cuero cansados tostado',
    raquel_enf: 'fuerte coleta oscuro ojerosos gabardina moreno',
    charly_dj: 'cuadrada undercut oscuro redondas perilla chandal tostado',
    nuria_foto: 'fina bob castaño traje serenos claro',
    manu_obra: 'cuadrada rapado oscuro gorra barbita vaquera arrugas tostado',
    iker_surf: 'ovalada melena rubio barbudo sudadera risueños tostado',
    silvia_teatro: 'fuerte rizos oscuro maquillados carnosa cuello palido',
    fran_barbas: 'ovalada undercut castaño barbudo traje claro',
    eli_camping: 'fuerte coleta rubio gorro plumas pecas claro',
    santi_poker: 'huesuda engominado canoso ladeada desconfiados traje claro',
    adri_streamer: 'ovalada undercut azul sudadera ojerosos palido',
    monica_abogada: 'fuerte bob oscuro traje serenos claro',
    curro_ganadero: 'viejo rapado canoso gorro arrugas arrugados vieja tostado cuello',
    tamara_club: 'fina coleta oscuro maquillados morritos cuero moreno',
    beltran_pijo: 'ovalada engominado rubio plumas ladeada claro',
    rosa_rastro: 'rellena ondulado canoso arrugas arrugados gabardina tostado',
    kevin_rap: 'ovalada rastas oscuro plumas ancha moreno',
    lorena_airbnb: 'fuerte ondulado rubio gabardina maquillados tostado',
    guille_chef: 'cuadrada undercut oscuro barbita cuello afilados claro',
    irene_gestora: 'fina pixie canoso redondas arrugas traje claro',
    mauro_barco: 'viejo canoso barbudo rapado gorro cuello tostado',
    diana_rave: 'fina pixie rosa cuero maquillados palido',
    nico_futbol: 'ovalada undercut oscuro chandal normales moreno',
    ruth_galeria: 'fuerte bob platino pasta cuello seria palido',
    peque_poligono: 'gordo rapado oscuro rota plumas pequeña claro',
    victor_hotel: 'viejo engominado canoso bigote traje claro',
    aina_festival: 'fina ondulado rubio vaquera pecas risueños claro',
    marcelo_moda: 'huesuda rizado platino pasta cuello tostado',
    rebeca_casino: 'fina moño oscuro traje serenos claro',
    ivan_concesion: 'cuadrada engominado oscuro traje amplia tostado',
    celia_podcast: 'rellena rizos castaño pasta morritos sudadera claro',
    el_noruego: 'huesuda engominado platino afilados gabardina finos palido',
    patri_socia: 'fuerte rizos oscuro maquillados carnosa gabardina tostado',
    ramon_cazador: 'viejo entradas canoso fedora bigote gabardina claro',
    olga_yate: 'fina ondulado rubio aviador traje tostado',
    los_mellizos: 'cuadrada rapado oscuro chandal desconfiados claro',
  };

  IC.Faces = { PIECES, TWEAKS, SKINS, HAIRS, RECIPES: FACE_RECIPES };
})(window);
