// Imperio Criminal — ui/scenes.js
// Escenas ilustradas estilo novela gráfica noir (SVG multicapa con iluminación volumétrica,
// textura de lluvia, siluetas y detalles animados) para cada fase y localización del juego.

(function (global) {
  'use strict';
  const IC = (global.ImperioCriminal = global.ImperioCriminal || {});

  function renderScenePiso() {
    return `
      <svg class="scene-svg" viewBox="0 0 1200 675" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="pisoWall" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#171514"/>
            <stop offset="65%" stop-color="#211d1a"/>
            <stop offset="100%" stop-color="#110f0e"/>
          </linearGradient>
          <linearGradient id="pisoFloor" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#1a1613"/>
            <stop offset="100%" stop-color="#0b0a09"/>
          </linearGradient>
          <radialGradient id="lampGlow" cx="50%" cy="40%" r="55%">
            <stop offset="0%" stop-color="#fbbf24" stop-opacity="0.58"/>
            <stop offset="35%" stop-color="#d97706" stop-opacity="0.22"/>
            <stop offset="100%" stop-color="#d97706" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="lampCone" x1="0.5" y1="0" x2="0.5" y2="1">
            <stop offset="0%" stop-color="#fde68a" stop-opacity="0.34"/>
            <stop offset="100%" stop-color="#d97706" stop-opacity="0.02"/>
          </linearGradient>
          <linearGradient id="windowSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#090d16"/>
            <stop offset="60%" stop-color="#161b26"/>
            <stop offset="100%" stop-color="#2b1b14"/>
          </linearGradient>
          <radialGradient id="neonCrimson" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#dc2626" stop-opacity="0.35"/>
            <stop offset="100%" stop-color="#dc2626" stop-opacity="0"/>
          </radialGradient>
          <pattern id="brickPat" width="48" height="24" patternUnits="userSpaceOnUse">
            <rect width="48" height="24" fill="none"/>
            <path d="M0 12 H48 M24 0 V12 M0 12 V24 M48 12 V24" stroke="#0d0b0a" stroke-width="1.5" opacity="0.55"/>
          </pattern>
        </defs>

        <!-- Paredes y suelo en perspectiva -->
        <rect width="1200" height="470" fill="url(#pisoWall)"/>
        <rect width="1200" height="470" fill="url(#brickPat)"/>
        <polygon points="0,470 1200,470 1200,675 0,675" fill="url(#pisoFloor)"/>
        <!-- Tablas del suelo -->
        <g stroke="#090807" stroke-width="2" opacity="0.7">
          <line x1="0" y1="505" x2="1200" y2="505"/>
          <line x1="0" y1="548" x2="1200" y2="548"/>
          <line x1="0" y1="600" x2="1200" y2="600"/>
          <line x1="210" y1="470" x2="110" y2="675"/>
          <line x1="450" y1="470" x2="410" y2="675"/>
          <line x1="740" y1="470" x2="780" y2="675"/>
          <line x1="990" y1="470" x2="1090" y2="675"/>
        </g>

        <!-- Ventana lluviosa al fondo izquierda -->
        <g>
          <rect x="130" y="75" width="230" height="225" fill="url(#windowSky)" stroke="#0c0a09" stroke-width="8"/>
          <!-- Edificios fuera de la ventana -->
          <rect x="145" y="160" width="52" height="136" fill="#0d1017"/>
          <rect x="208" y="130" width="66" height="166" fill="#0a0c12"/>
          <rect x="285" y="175" width="62" height="121" fill="#0e1118"/>
          <!-- Ventanitas iluminadas ciudad -->
          <g fill="#f59e0b" opacity="0.65">
            <rect x="155" y="175" width="7" height="10"/><rect x="175" y="195" width="7" height="10"/>
            <rect x="220" y="148" width="8" height="11"/><rect x="242" y="168" width="8" height="11"/>
            <rect x="225" y="210" width="8" height="11"/><rect x="300" y="198" width="7" height="10"/>
          </g>
          <!-- Reflejo rojo neón exterior -->
          <ellipse cx="245" cy="235" rx="140" ry="70" fill="url(#neonCrimson)"/>
          <!-- Barrotes/marcos ventana -->
          <line x1="245" y1="75" x2="245" y2="300" stroke="#181513" stroke-width="6"/>
          <line x1="130" y1="188" x2="360" y2="188" stroke="#181513" stroke-width="6"/>
          <!-- Persiana medio bajada -->
          <rect x="130" y="75" width="230" height="44" fill="#1b1815" stroke="#0d0b0a" stroke-width="2"/>
          <line x1="130" y1="88" x2="360" y2="88" stroke="#0c0a09" stroke-width="2"/>
          <line x1="130" y1="102" x2="360" y2="102" stroke="#0c0a09" stroke-width="2"/>
        </g>

        <!-- Cama / Colchón clandestino (Izquierda abajo) -->
        <g>
          <polygon points="75,455 390,455 430,575 45,575" fill="#2c2623" stroke="#0d0b0a" stroke-width="4"/>
          <!-- Colchón levantado esquina con billetes escondidos -->
          <polygon points="85,442 385,442 405,500 68,500" fill="#463e37" stroke="#120f0d" stroke-width="3"/>
          <polygon points="325,445 385,442 396,472 342,468" fill="#5c5249" stroke="#120f0d" stroke-width="2"/>
          <!-- Fajo de billetes asomando bajo colchón -->
          <rect x="342" y="468" width="38" height="12" rx="2" fill="#22c55e" stroke="#052e16" stroke-width="2"/>
          <rect x="357" y="468" width="8" height="12" fill="#f59e0b"/>
          <!-- Manta arrugada -->
          <path d="M75,475 Q180,455 280,485 L315,565 L52,565 Z" fill="#3a2320" stroke="#120b0a" stroke-width="3"/>
          <!-- Almohada -->
          <ellipse cx="145" cy="445" rx="48" ry="18" fill="#685f56" stroke="#14110f" stroke-width="3"/>
        </g>

        <!-- Lámpara colgante y cono de luz sobre la Mesa de Empaquetado (Centro) -->
        <g>
          <line x1="600" y1="0" x2="600" y2="145" stroke="#0a0908" stroke-width="4"/>
          <polygon points="565,145 635,145 655,178 545,178" fill="#27221d" stroke="#0b0a09" stroke-width="3"/>
          <ellipse cx="600" cy="178" rx="35" ry="9" fill="#fde68a"/>
          <polygon points="550,180 650,180 860,550 340,550" fill="url(#lampCone)"/>
          <circle cx="600" cy="310" r="260" fill="url(#lampGlow)"/>
        </g>

        <!-- Mesa de madera con báscula digital, bolsas y mochila (Centro) -->
        <g>
          <polygon points="445,425 755,425 785,475 415,475" fill="#3b2c20" stroke="#120d09" stroke-width="4"/>
          <rect x="430" y="475" width="18" height="125" fill="#241a12" stroke="#0c0907" stroke-width="3"/>
          <rect x="752" y="475" width="18" height="125" fill="#241a12" stroke="#0c0907" stroke-width="3"/>
          <!-- Báscula digital -->
          <rect x="530" y="432" width="76" height="32" rx="4" fill="#1f2326" stroke="#090a0b" stroke-width="2"/>
          <rect x="540" y="437" width="42" height="15" rx="2" fill="#4b5563"/>
          <rect x="586" y="440" width="16" height="10" rx="1" fill="#22c55e" opacity="0.9"/>
          <!-- Bolsitas zip verdes -->
          <g fill="#16a34a" stroke="#bbf7d0" stroke-width="1.4" opacity="0.9">
            <rect x="625" y="438" width="24" height="22" rx="3"/>
            <rect x="655" y="442" width="24" height="22" rx="3"/>
            <rect x="640" y="426" width="24" height="20" rx="3"/>
          </g>
          <!-- Mochila gastada -->
          <path d="M465,388 Q490,375 516,388 L522,452 Q490,460 458,452 Z" fill="#2a2b2e" stroke="#0b0c0e" stroke-width="3"/>
          <rect x="472" y="418" width="36" height="22" rx="4" fill="#1d1e21" stroke="#0a0a0c" stroke-width="2"/>
        </g>

        <!-- Saco de boxeo colgando (Derecha media) -->
        <g>
          <line x1="890" y1="0" x2="890" y2="145" stroke="#524a42" stroke-width="4" stroke-dasharray="6 4"/>
          <rect x="855" y="145" width="70" height="215" rx="26" fill="#4c1d1b" stroke="#140807" stroke-width="4"/>
          <path d="M870,165 Q875,250 870,340" stroke="#7f1d1d" stroke-width="6" fill="none" opacity="0.6"/>
          <rect x="855" y="170" width="70" height="14" fill="#1c1917"/>
          <rect x="855" y="320" width="70" height="14" fill="#1c1917"/>
        </g>

        <!-- Puerta de salida blindada con cadena (Extremo Derecha) -->
        <g>
          <rect x="990" y="145" width="150" height="330" fill="#29211b" stroke="#0d0a08" stroke-width="6"/>
          <rect x="1010" y="170" width="110" height="115" fill="#221b16" stroke="#110d0a" stroke-width="3"/>
          <rect x="1010" y="310" width="110" height="135" fill="#221b16" stroke="#110d0a" stroke-width="3"/>
          <!-- Pomo y cadena -->
          <circle cx="1016" cy="312" r="7" fill="#d97706" stroke="#0b0908" stroke-width="2"/>
          <path d="M990,260 Q1010,275 1030,260" stroke="#a8a29e" stroke-width="3" fill="none"/>
        </g>
      </svg>
    `;
  }

  function renderSceneParque() {
    return `
      <svg class="scene-svg" viewBox="0 0 1200 675" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="parkSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#070a10"/>
            <stop offset="55%" stop-color="#131922"/>
            <stop offset="100%" stop-color="#1f1b16"/>
          </linearGradient>
          <radialGradient id="streetLampGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#fef08a" stop-opacity="0.85"/>
            <stop offset="25%" stop-color="#f59e0b" stop-opacity="0.4"/>
            <stop offset="70%" stop-color="#d97706" stop-opacity="0.1"/>
            <stop offset="100%" stop-color="#d97706" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="wetPath" x1="0.5" y1="0" x2="0.5" y2="1">
            <stop offset="0%" stop-color="#181a1f"/>
            <stop offset="55%" stop-color="#26211b"/>
            <stop offset="100%" stop-color="#0e0e11"/>
          </linearGradient>
        </defs>

        <!-- Cielo nocturno y skyline distante -->
        <rect width="1200" height="675" fill="url(#parkSky)"/>
        <g fill="#0c0f15">
          <rect x="40" y="180" width="90" height="220"/><rect x="150" y="120" width="110" height="280"/>
          <rect x="280" y="195" width="85" height="205"/><rect x="460" y="140" width="120" height="260"/>
          <rect x="640" y="165" width="95" height="235"/><rect x="810" y="110" width="130" height="290"/>
          <rect x="980" y="170" width="120" height="230"/>
        </g>
        <!-- Luces de ciudad -->
        <g fill="#f59e0b" opacity="0.45">
          <rect x="170" y="150" width="10" height="14"/><rect x="200" y="190" width="10" height="14"/>
          <rect x="500" y="170" width="10" height="14"/><rect x="540" y="210" width="10" height="14"/>
          <rect x="840" y="145" width="10" height="14"/><rect x="885" y="185" width="10" height="14"/>
        </g>

        <!-- Arboleda y niebla del parque -->
        <path d="M0,390 Q140,260 280,350 Q420,250 560,365 Q760,260 950,350 Q1080,280 1200,360 L1200,470 L0,470 Z" fill="#0d1412"/>
        <!-- Suelo césped oscuro y camino de asfalto mojado -->
        <rect x="0" y="420" width="1200" height="255" fill="#0c110f"/>
        <polygon points="480,420 710,420 1050,675 180,675" fill="url(#wetPath)" stroke="#1b1917" stroke-width="3"/>

        <!-- Valla de hierro -->
        <g stroke="#1a1d20" stroke-width="4" opacity="0.85">
          <line x1="0" y1="405" x2="1200" y2="405"/>
          <line x1="0" y1="435" x2="1200" y2="435"/>
        </g>

        <!-- Farola clásica encendida (Centro izquierda) -->
        <g>
          <rect x="372" y="155" width="14" height="360" fill="#181716" stroke="#080808" stroke-width="2"/>
          <polygon points="354,155 404,155 394,115 364,115" fill="#fbbf24" stroke="#181716" stroke-width="4"/>
          <circle cx="379" cy="145" r="240" fill="url(#streetLampGlow)"/>
          <!-- Reflejo ámbar en el charco del suelo -->
          <ellipse cx="445" cy="575" rx="135" ry="30" fill="#f59e0b" opacity="0.16"/>
        </g>

        <!-- Banco de madera del parque (Punto de encuentro) -->
        <g>
          <rect x="520" y="445" width="220" height="16" rx="3" fill="#473323" stroke="#120d09" stroke-width="3"/>
          <rect x="520" y="468" width="220" height="16" rx="3" fill="#3d2b1d" stroke="#120d09" stroke-width="3"/>
          <polygon points="510,492 750,492 762,512 498,512" fill="#4f3927" stroke="#120d09" stroke-width="3"/>
          <rect x="525" y="442" width="12" height="92" fill="#171717"/>
          <rect x="723" y="442" width="12" height="92" fill="#171717"/>
        </g>

        <!-- Silueta árbol primer plano derecha -->
        <path d="M980,675 L1030,360 L920,210 L965,195 L1055,310 L1145,155 L1195,180 L1095,380 L1130,675 Z" fill="#070809"/>
      </svg>
    `;
  }

  function renderSceneTrastero() {
    return `
      <svg class="scene-svg" viewBox="0 0 1200 675" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="basementBg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#0f0d0c"/>
            <stop offset="60%" stop-color="#1c1714"/>
            <stop offset="100%" stop-color="#090808"/>
          </linearGradient>
          <radialGradient id="bulbLight" cx="50%" cy="32%" r="55%">
            <stop offset="0%" stop-color="#fde68a" stop-opacity="0.62"/>
            <stop offset="30%" stop-color="#d97706" stop-opacity="0.25"/>
            <stop offset="100%" stop-color="#d97706" stop-opacity="0"/>
          </radialGradient>
        </defs>

        <rect width="1200" height="675" fill="url(#basementBg)"/>
        <!-- Ventanuco enrejado superior izquierda -->
        <rect x="95" y="70" width="190" height="72" fill="#111927" stroke="#080707" stroke-width="6"/>
        <g stroke="#080707" stroke-width="5">
          <line x1="142" y1="70" x2="142" y2="142"/><line x1="190" y1="70" x2="190" y2="142"/><line x1="238" y1="70" x2="238" y2="142"/>
        </g>

        <!-- Cajas de contrabando apiladas a los lados -->
        <g stroke="#0a0807" stroke-width="4">
          <rect x="70" y="340" width="175" height="145" fill="#2e241b"/>
          <rect x="95" y="220" width="135" height="120" fill="#3a2d22"/>
          <rect x="935" y="310" width="195" height="175" fill="#2a2119"/>
          <rect x="960" y="195" width="145" height="115" fill="#362a20"/>
        </g>

        <!-- Bombilla colgante -->
        <line x1="600" y1="0" x2="600" y2="128" stroke="#080808" stroke-width="4"/>
        <circle cx="600" cy="142" r="16" fill="#fef3c7"/>
        <circle cx="600" cy="245" r="320" fill="url(#bulbLight)"/>

        <!-- Silueta imponente de EL TUERTO detrás de la mesa -->
        <g>
          <!-- Hombros y abrigo -->
          <path d="M460,460 Q485,335 555,325 L645,325 Q715,335 740,460 Z" fill="#121110" stroke="#060606" stroke-width="4"/>
          <!-- Solapas -->
          <polygon points="565,325 600,410 635,325" fill="#221e1b"/>
          <!-- Cabeza y sombrero -->
          <ellipse cx="600" cy="272" rx="44" ry="52" fill="#29221d" stroke="#090807" stroke-width="3"/>
          <!-- Parche de El Tuerto -->
          <line x1="560" y1="252" x2="642" y2="275" stroke="#080808" stroke-width="5"/>
          <ellipse cx="584" cy="262" rx="13" ry="10" fill="#080808"/>
          <!-- Ojo bueno con brillo ámbar -->
          <circle cx="618" cy="264" r="4" fill="#fbbf24"/>
          <!-- Sombrero fedora -->
          <ellipse cx="600" cy="232" rx="74" ry="15" fill="#141210" stroke="#050505" stroke-width="3"/>
          <path d="M552,230 Q562,182 600,184 Q638,182 648,230 Z" fill="#181513" stroke="#050505" stroke-width="3"/>
          <!-- Cigarro encendido con brasa roja -->
          <line x1="612" y1="296" x2="646" y2="303" stroke="#e7e5e4" stroke-width="4"/>
          <circle cx="648" cy="304" r="4" fill="#ef4444"/>
        </g>

        <!-- Mesa metálica de tratos con fardos y fajos -->
        <polygon points="340,455 860,455 920,675 280,675" fill="#231e1b" stroke="#0a0908" stroke-width="5"/>
        <!-- Bolsas de hierba sobre la mesa -->
        <g fill="#15803d" stroke="#86efac" stroke-width="2">
          <rect x="425" y="480" width="68" height="44" rx="8"/>
          <rect x="462" y="465" width="68" height="44" rx="8"/>
          <rect x="405" y="508" width="68" height="44" rx="8"/>
        </g>
        <!-- Fajos de dólares -->
        <g fill="#22c55e" stroke="#052e16" stroke-width="2">
          <rect x="680" y="492" width="76" height="30" rx="3"/>
          <rect x="695" y="476" width="76" height="30" rx="3"/>
        </g>
      </svg>
    `;
  }

  function renderFleetBanner(vehicleId) {
    if (vehicleId === 'submarino') {
      return `
        <svg class="scene-svg" viewBox="0 0 1200 320" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="subWater" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#071318"/><stop offset="55%" stop-color="#0b1f26"/><stop offset="100%" stop-color="#050c0f"/>
            </linearGradient>
            <radialGradient id="subSpot" cx="50%" cy="20%" r="55%">
              <stop offset="0%" stop-color="#34d399" stop-opacity="0.35"/><stop offset="100%" stop-color="#34d399" stop-opacity="0"/>
            </radialGradient>
          </defs>
          <rect width="1200" height="320" fill="url(#subWater)"/>
          <circle cx="620" cy="70" r="340" fill="url(#subSpot)"/>
          <!-- Astillero secreto en manglar -->
          <path d="M0,130 L1200,130 L1200,0 L0,0 Z" fill="#090e10"/>
          <g stroke="#1e2d30" stroke-width="6">
            <line x1="150" y1="0" x2="150" y2="170"/><line x1="1050" y1="0" x2="1050" y2="170"/>
            <line x1="0" y1="55" x2="1200" y2="55"/>
          </g>
          <!-- Narcosubmarino semisumergible -->
          <path d="M290,215 Q420,162 640,162 Q860,162 945,215 Q860,248 620,248 Q380,248 290,215 Z" fill="#1e293b" stroke="#0f172a" stroke-width="5"/>
          <!-- Torreta de observación -->
          <rect x="580" y="128" width="95" height="38" rx="6" fill="#273549" stroke="#0f172a" stroke-width="4"/>
          <rect x="645" y="138" width="22" height="12" rx="2" fill="#34d399"/>
          <!-- Estela de agua -->
          <path d="M210,222 Q600,205 1020,226" stroke="#34d399" stroke-width="3" fill="none" opacity="0.45"/>
        </svg>
      `;
    }
    return `
      <svg class="scene-svg" viewBox="0 0 1200 320" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="jungleSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#090b12"/><stop offset="65%" stop-color="#1b1714"/><stop offset="100%" stop-color="#0d0c0b"/>
          </linearGradient>
        </defs>
        <rect width="1200" height="320" fill="url(#jungleSky)"/>
        <!-- Pista clandestina con antorchas ámbar -->
        <polygon points="480,150 720,150 1080,320 120,320" fill="#1b1917" stroke="#2d2822" stroke-width="3"/>
        <g fill="#f59e0b">
          <circle cx="460" cy="175" r="5"/><circle cx="380" cy="220" r="6"/><circle cx="280" cy="275" r="7"/>
          <circle cx="740" cy="175" r="5"/><circle cx="820" cy="220" r="6"/><circle cx="920" cy="275" r="7"/>
        </g>
        <!-- Silueta Avioneta Cessna -->
        <g fill="#262422" stroke="#0c0b0a" stroke-width="3">
          <polygon points="410,178 790,178 780,190 420,190"/>
          <ellipse cx="600" cy="198" rx="34" ry="22"/>
          <polygon points="582,162 618,162 608,185 592,185"/>
          <circle cx="600" cy="202" r="9" fill="#fde68a"/>
        </g>
      </svg>
    `;
  }

  IC.Scenes = {
    renderScenePiso,
    renderSceneParque,
    renderSceneTrastero,
    renderFleetBanner,
  };
})(window);
