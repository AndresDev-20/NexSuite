import { useSeason } from "../../features/seasons/seasonContext";
import "./loginLoader.css";

/**
 * Animación de carga al entrar (2026-11-28). Según la temporada que se ve en este equipo:
 * - Navidad: Papá Noel carga los regalos en el trineo con fuerza; al entrar se monta y se va con los renos.
 * - Halloween: una bruja vuela suave frente a la luna; al entrar, sube y se va.
 * - El resto del año: el logo con un anillo de progreso, chispas en órbita y un aura que respira.
 * Con clave incorrecta («failed»): Papá Noel no alcanza a subirse y los renos se van sin él; la bruja se cae de
 * la escoba; el anillo se pone rojo con una X.
 * status: "loading" | "success" | "failed". logo: el logo de la empresa (img o LogoMark), para el modo normal.
 */

/** Un reno mirando a la derecha (x: el centro del cuerpo); lead: el de adelante, con nariz roja. */
const Reindeer = ({ x, lead }) => (
  <g className="xmas__deer" style={{ "--d": lead ? "0.3s" : "0s" }}>
    <g className="xmas__legs">
      {[x - 12, x - 6, x + 5, x + 11].map((left, index) => (
        <g key={index} className="xmas__leg">
          <rect x={left} y="135" width="3.4" height="20" rx="1.6" fill="#7a4a22" />
          <rect x={left - 0.4} y="153" width="4.2" height="3.4" rx="1" fill="#2a1a12" />
        </g>
      ))}
    </g>
    <circle cx={x - 17} cy="127" r="3" fill="#fff" />
    <ellipse cx={x} cy="131" rx="17" ry="9.5" fill="#a0622f" />
    <ellipse cx={x} cy="135" rx="11" ry="4" fill="#d9a46b" />
    <path d={`M${x + 9} 128 Q${x + 15} 120 ${x + 16} 112`} stroke="#a0622f" strokeWidth="7" strokeLinecap="round" fill="none" />
    <path d={`M${x + 8} 122 Q${x + 13} 127 ${x + 18} 120`} stroke="#d81e3c" strokeWidth="3" fill="none" />
    <circle cx={x + 13} cy="125.5" r="2.2" fill="#ffd54a" />
    <g className="xmas__deer-head">
      <path
        d={`M${x + 16} 104 L${x + 12} 94 M${x + 13} 97 L${x + 8} 95 M${x + 12.5} 95 L${x + 14} 89 M${x + 20} 104 L${x + 23} 94 M${x + 22} 97 L${x + 27} 96 M${x + 23} 95 L${x + 22} 89`}
        stroke="#7a4f2a"
        strokeWidth="1.8"
        strokeLinecap="round"
        fill="none"
      />
      <ellipse cx={x + 14} cy="105.5" rx="3.4" ry="1.7" fill="#8a5226" transform={`rotate(-25 ${x + 14} 105.5)`} />
      <ellipse cx={x + 19} cy="109" rx="7.5" ry="5.5" fill="#a0622f" />
      <ellipse cx={x + 25} cy="111" rx="4" ry="3.4" fill="#c98a52" />
      <circle cx={x + 28.5} cy="110.5" r={lead ? 2.6 : 2.1} fill={lead ? "#ff3b4e" : "#3a2414"} className={lead ? "xmas__nose" : undefined} />
      <circle cx={x + 20} cy="107.5" r="1.1" fill="#1d1208" />
    </g>
  </g>
);

const Santa = () => (
  <svg className="xmas" viewBox="0 0 320 190" aria-hidden="true">
    <defs>
      <linearGradient id="xmas-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#1b2a5a" />
        <stop offset="1" stopColor="#3a4f8f" />
      </linearGradient>
      <linearGradient id="xmas-sleigh" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#e5364b" />
        <stop offset="1" stopColor="#a3122a" />
      </linearGradient>
    </defs>
    <rect className="xmas__sky" width="320" height="190" rx="18" fill="url(#xmas-sky)" />
    {/* Estrellas y copos */}
    {[[30, 24], [92, 14], [150, 30], [214, 18], [286, 34], [256, 60], [60, 56]].map(([x, y], index) => (
      <circle key={index} className="xmas__star" cx={x} cy={y} r={index % 2 ? 1.2 : 1.7} style={{ "--d": `${index * 0.35}s` }} />
    ))}
    {Array.from({ length: 14 }, (_, index) => (
      <circle key={`s${index}`} className="xmas__flake" cx={(index * 23 + 9) % 320} cy="-6" r={index % 3 ? 1.6 : 2.4} style={{ "--d": `${(index * 0.27) % 2.4}s`, "--t": `${2.6 + (index % 4) * 0.5}s` }} />
    ))}
    {/* Nieve del piso */}
    <path d="M0 160 Q60 148 120 158 T240 156 T320 152 V190 H0 Z" fill="#f4f8ff" />
    <path d="M0 170 Q80 162 160 170 T320 166 V190 H0 Z" fill="#dfe8f7" />

    {/* Montón de regalos al lado de Papá Noel */}
    {/* (cada regalo que levanta se va del montón: primero el de arriba) */}
    <g className="xmas__pile">
      <g className="xmas__pile-gift" style={{ "--i": 2 }}>
        <rect x="6" y="138" width="24" height="22" rx="2" fill="#2f9e5b" />
        <rect x="16" y="138" width="4" height="22" fill="#ffd54a" />
      </g>
      <g className="xmas__pile-gift" style={{ "--i": 1 }}>
        <rect x="28" y="128" width="20" height="32" rx="2" fill="#3b6fd8" />
        <rect x="36" y="128" width="4" height="32" fill="#fff" />
      </g>
      <g className="xmas__pile-gift" style={{ "--i": 0 }}>
        <rect x="10" y="122" width="18" height="16" rx="2" fill="#f2a93b" />
        <rect x="17" y="122" width="4" height="16" fill="#c8102e" />
      </g>
    </g>

    {/* Papá Noel: se agacha, levanta y lanza con fuerza; al entrar salta al trineo */}
    <g transform="translate(-30 0)">
      <g className="xmas__santa">
        <g className="xmas__santa-body">
          <ellipse cx="100" cy="160" rx="22" ry="4" fill="#000" opacity="0.12" />
          <rect x="88" y="142" width="9" height="16" rx="3" fill="#b3102b" />
          <rect x="103" y="142" width="9" height="16" rx="3" fill="#b3102b" />
          <rect x="85" y="154" width="14" height="6" rx="3" fill="#1d1d1f" />
          <rect x="101" y="154" width="14" height="6" rx="3" fill="#1d1d1f" />
          <ellipse cx="100" cy="128" rx="21" ry="20" fill="#d81e3c" />
          <rect x="80" y="134" width="40" height="6" fill="#1d1d1f" />
          <rect x="96" y="133" width="8" height="8" rx="1" fill="none" stroke="#ffd54a" strokeWidth="2" />
          <path d="M100 108 V148" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
          <circle cx="100" cy="98" r="11" fill="#f7c9a8" />
          <circle cx="96" cy="97" r="1.4" fill="#2a1a12" />
          <circle cx="104" cy="97" r="1.4" fill="#2a1a12" />
          <circle cx="100" cy="100" r="2" fill="#ef8c7a" />
          <path d="M88 101 Q100 122 112 101 Q106 106 100 104 Q94 106 88 101 Z" fill="#fff" />
          <path d="M89 92 Q98 72 116 82 L112 90 Z" fill="#d81e3c" />
          <rect x="87" y="88" width="27" height="6" rx="3" fill="#fff" />
          <circle cx="118" cy="82" r="4" fill="#fff" />
          <g className="xmas__puff">
            <circle cx="122" cy="96" r="3" fill="#fff" />
            <circle cx="128" cy="92" r="2.2" fill="#fff" />
          </g>
        </g>
        <g className="xmas__arms">
          <path d="M84 122 Q76 112 88 104" stroke="#d81e3c" strokeWidth="8" strokeLinecap="round" fill="none" />
          <path d="M116 122 Q124 112 112 104" stroke="#d81e3c" strokeWidth="8" strokeLinecap="round" fill="none" />
          <circle cx="88" cy="103" r="4" fill="#fff" />
          <circle cx="112" cy="103" r="4" fill="#fff" />
        </g>
      </g>
    </g>

    {/* Regalos que vuelan al trineo (uno cada 0,8 s) */}
    {[
      ["#f2a93b", "#c8102e", 152, 123],
      ["#3b6fd8", "#fff", 174, 120],
      ["#2f9e5b", "#ffd54a", 161, 104],
    ].map(([box, ribbon, x, y], index) => (
      <g key={index} className="xmas__toss" style={{ "--i": index, "--ex": `${x}px`, "--ey": `${y}px` }}>
        <g className="xmas__toss-spin">
          <rect x="-9" y="-9" width="18" height="18" rx="2" fill={box} />
          <rect x="-2" y="-9" width="4" height="18" fill={ribbon} />
          <rect x="-9" y="-2" width="18" height="4" fill={ribbon} />
          <path d="M0 -9 Q-7 -16 -3 -9 M0 -9 Q7 -16 3 -9" stroke={ribbon} strokeWidth="2.4" fill="none" />
        </g>
      </g>
    ))}

    {/* El trineo con los renos: al entrar despegan todos juntos */}
    <g className="xmas__team">
      {/* Arnés y riendas */}
      <path d="M226 124 Q240 129 258 129 L294 129" stroke="#7a4a22" strokeWidth="2" fill="none" />
      <path className="xmas__reins" d="M141 114 Q196 132 252 126" stroke="#7a4a22" strokeWidth="1.6" fill="none" />
      {[[282, true], [246, false]].map(([x, lead]) => (
        <Reindeer key={x} x={x} lead={lead} />
      ))}

      <g transform="translate(-80 0)">
        <g className="xmas__sleigh">
          {/* Papá Noel ya montado (aparece cuando salta) */}
          <g className="xmas__rider">
            <ellipse cx="205" cy="118" rx="13" ry="13" fill="#d81e3c" />
            <path d="M205 106 V128" stroke="#fff" strokeWidth="3" />
            <circle cx="205" cy="100" r="8.5" fill="#f7c9a8" />
            <circle cx="208" cy="99" r="1.1" fill="#2a1a12" />
            <path d="M197 102 Q206 118 214 102 Q209 106 205 105 Q201 106 197 102 Z" fill="#fff" />
            <path d="M197 95 Q205 80 219 88 L215 94 Z" fill="#d81e3c" />
            <rect x="196" y="92" width="21" height="5" rx="2.5" fill="#fff" />
            <circle cx="221" cy="88" r="3.2" fill="#fff" />
            <path d="M210 116 Q218 110 221 114" stroke="#d81e3c" strokeWidth="6" strokeLinecap="round" fill="none" />
            <circle cx="221" cy="114" r="3.2" fill="#fff" />
          </g>
          <g className="xmas__load">
            <g className="xmas__stack" style={{ "--i": 0 }}>
              <rect x="222" y="114" width="20" height="18" rx="2" fill="#f2a93b" />
              <rect x="230" y="114" width="4" height="18" fill="#c8102e" />
            </g>
            <g className="xmas__stack" style={{ "--i": 1 }}>
              <rect x="244" y="108" width="20" height="24" rx="2" fill="#3b6fd8" />
              <rect x="252" y="108" width="4" height="24" fill="#fff" />
            </g>
            <g className="xmas__stack" style={{ "--i": 2 }}>
              <rect x="232" y="96" width="18" height="16" rx="2" fill="#2f9e5b" />
              <rect x="239" y="96" width="4" height="16" fill="#ffd54a" />
            </g>
          </g>
          <path d="M196 128 H286 Q300 128 298 112 L304 108 Q306 140 284 146 H204 Q192 146 196 128 Z" fill="url(#xmas-sleigh)" />
          <path d="M200 132 H284" stroke="#ffd54a" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M190 156 H292 Q308 156 310 144" stroke="#c9a24a" strokeWidth="4" strokeLinecap="round" fill="none" />
          <path d="M214 146 V156 M276 146 V156" stroke="#c9a24a" strokeWidth="3.4" />
          <g className="xmas__trail">
            {[0, 1, 2, 3, 4, 5].map((index) => (
              <circle key={index} cx={186 - index * 12} cy={152 + index * 3} r={3.2 - index * 0.4} fill="#ffd54a" />
            ))}
          </g>
        </g>
      </g>
      {/* Polvo de nieve al caer cada regalo */}
      <g className="xmas__dust">
        <circle cx="156" cy="128" r="5" fill="#fff" />
        <circle cx="174" cy="124" r="4" fill="#fff" />
        <circle cx="166" cy="118" r="3" fill="#fff" />
      </g>
    </g>
  </svg>
);

const Witch = () => (
  <svg className="witch" viewBox="0 0 320 190" aria-hidden="true">
    <defs>
      <linearGradient id="witch-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#1a0f33" />
        <stop offset="1" stopColor="#47215f" />
      </linearGradient>
      <radialGradient id="witch-moon" cx="0.42" cy="0.4" r="0.6">
        <stop offset="0" stopColor="#fff8d6" />
        <stop offset="1" stopColor="#f4d27a" />
      </radialGradient>
      <radialGradient id="witch-glow">
        <stop offset="0" stopColor="#ffe9a3" stopOpacity="0.55" />
        <stop offset="1" stopColor="#ffe9a3" stopOpacity="0" />
      </radialGradient>
    </defs>
    <rect width="320" height="190" rx="18" fill="url(#witch-sky)" />
    {[[24, 22], [70, 48], [118, 16], [262, 22], [296, 70], [210, 40], [40, 120], [286, 130]].map(([x, y], index) => (
      <circle key={index} className="witch__star" cx={x} cy={y} r={index % 2 ? 1.1 : 1.6} style={{ "--d": `${index * 0.4}s` }} />
    ))}
    <circle className="witch__glow" cx="170" cy="86" r="78" fill="url(#witch-glow)" />
    <circle cx="170" cy="86" r="48" fill="url(#witch-moon)" />
    <circle cx="154" cy="74" r="7" fill="#e9c068" opacity="0.5" />
    <circle cx="186" cy="100" r="5" fill="#e9c068" opacity="0.45" />
    <circle cx="178" cy="66" r="3.4" fill="#e9c068" opacity="0.4" />
    {/* Nubes que pasan despacio */}
    <g className="witch__cloud" style={{ "--d": "0s" }}>
      <ellipse cx="60" cy="140" rx="34" ry="9" fill="#6c4a8f" opacity="0.7" />
      <ellipse cx="78" cy="134" rx="20" ry="8" fill="#6c4a8f" opacity="0.7" />
    </g>
    <g className="witch__cloud witch__cloud--slow" style={{ "--d": "-3s" }}>
      <ellipse cx="250" cy="150" rx="40" ry="9" fill="#5a3a7c" opacity="0.75" />
      <ellipse cx="236" cy="143" rx="20" ry="8" fill="#5a3a7c" opacity="0.75" />
    </g>
    {/* Colinas, árbol y murciélagos */}
    <path d="M0 172 Q70 150 140 168 T320 160 V190 H0 Z" fill="#160a26" />
    <path d="M276 166 V128 M276 140 L290 128 M276 148 L262 136 M276 134 L284 122" stroke="#160a26" strokeWidth="3.4" strokeLinecap="round" />
    {[[48, 70, 0], [258, 92, 0.5], [98, 96, 1]].map(([x, y, delay], index) => (
      <g key={index} className="witch__bat" style={{ "--d": `${delay}s` }}>
        <path d={`M${x - 9} ${y} Q${x - 4} ${y - 6} ${x} ${y} Q${x + 4} ${y - 6} ${x + 9} ${y} Q${x + 4} ${y - 2} ${x} ${y + 2} Q${x - 4} ${y - 2} ${x - 9} ${y} Z`} fill="#0c0616" />
      </g>
    ))}

    {/* La bruja: entra suave, flota frente a la luna y deja chispas */}
    <g className="witch__flight">
      <g className="witch__bob">
        <g className="witch__sparks">
          {[0, 1, 2, 3, 4, 5].map((index) => (
            <circle key={index} className="witch__spark" cx={-34 - index * 9} cy={8 + (index % 2) * 4} r={2.4 - index * 0.3} style={{ "--d": `${index * 0.12}s` }} />
          ))}
        </g>
        {/* Escoba */}
        <path d="M-30 8 L46 -2" stroke="#7a4a22" strokeWidth="3.2" strokeLinecap="round" />
        <path className="witch__bristles" d="M-30 8 L-50 0 L-52 10 L-50 18 Z" fill="#d9a441" />
        <path d="M-32 4 L-32 13" stroke="#8b2f8f" strokeWidth="2.6" />
        {/* Gato en la cola de la escoba */}
        <g>
          <ellipse cx="-16" cy="0" rx="7" ry="5.4" fill="#0c0616" />
          <circle cx="-11" cy="-5" r="4.2" fill="#0c0616" />
          <path d="M-14 -8 L-13 -12 L-11 -8 M-10 -8 L-8 -12 L-7 -7" fill="#0c0616" stroke="#0c0616" strokeWidth="1.2" />
          <circle cx="-10" cy="-5.5" r="0.9" fill="#ffd54a" />
          <path className="witch__tail" d="M-22 2 Q-30 -6 -26 -12" stroke="#0c0616" strokeWidth="2" fill="none" strokeLinecap="round" />
        </g>
        {/* La bruja (con clave incorrecta se cae de la escoba) */}
        <g className="witch__rider">
        <path className="witch__cape" d="M8 -14 Q-6 -2 -6 10 Q4 4 14 6 Z" fill="#5b1f78" />
        {/* Cuerpo, cara y sombrero */}
        <path d="M6 -16 Q2 2 10 6 L24 4 Q22 -10 16 -18 Z" fill="#2c1140" />
        <path d="M14 4 L22 16" stroke="#2c1140" strokeWidth="4" strokeLinecap="round" />
        <path d="M22 16 L28 16" stroke="#0c0616" strokeWidth="3" strokeLinecap="round" />
        <circle cx="16" cy="-22" r="6.4" fill="#8fd18a" />
        <path d="M21 -22 L25 -20 L21 -19 Z" fill="#79bf74" />
        <circle cx="18" cy="-23.6" r="0.9" fill="#1a0f33" />
        <path d="M10 -24 Q8 -14 14 -12" stroke="#e8792b" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        <path d="M2 -26 L28 -28" stroke="#2c1140" strokeWidth="3" strokeLinecap="round" />
        <path className="witch__hat" d="M8 -27 L20 -28 L10 -46 Q12 -34 8 -27 Z" fill="#2c1140" />
        <path d="M8.5 -29.6 L19.6 -30.4" stroke="#ff9a1f" strokeWidth="2" />
        <path d="M18 -10 L32 -4" stroke="#2c1140" strokeWidth="3.4" strokeLinecap="round" />
        </g>
      </g>
    </g>
  </svg>
);

const Power = ({ logo }) => (
  <div className="pulse">
    <svg className="pulse__ring" viewBox="0 0 120 120" aria-hidden="true">
      <defs>
        <linearGradient id="pulse-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--red-600, #c8102e)" />
          <stop offset="0.6" stopColor="#ff9a1f" />
          <stop offset="1" stopColor="#ffc83d" />
        </linearGradient>
      </defs>
      <circle cx="60" cy="60" r="54" className="pulse__track" />
      <circle cx="60" cy="60" r="54" className="pulse__progress" pathLength="100" />
    </svg>
    <span className="pulse__aura" />
    <span className="pulse__wave" />
    <span className="pulse__wave" style={{ "--d": "0.8s" }} />
    {[0, 1, 2].map((index) => (
      <span key={index} className="pulse__orbit" style={{ "--i": index }}>
        <span className="pulse__spark" />
      </span>
    ))}
    <div className="pulse__logo">{logo}</div>
    <svg className="pulse__check" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
    <svg className="pulse__cross" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 7l10 10M17 7L7 17" />
    </svg>
  </div>
);

const TEXTS = {
  christmas: { loading: "Cargando los regalos…", done: "¡Jo, jo, jo! Acceso concedido", failed: "¡Datos incorrectos! Los renos se fueron sin él" },
  halloween: { loading: "Preparando el hechizo…", done: "¡Acceso concedido!", failed: "¡Hechizo fallido! Datos incorrectos" },
  normal: { loading: "Cargando tu poder…", done: "¡Acceso concedido!", failed: "Datos incorrectos" },
};

const LoginLoader = ({ status, logo }) => {
  const { shown } = useSeason();
  const kind = shown === "christmas" || shown === "halloween" ? shown : "normal";
  const done = status === "success";
  const failed = status === "failed"; // clave incorrecta: no se entra
  return (
    <div className={`login__power loader loader--${kind}${done ? " loader--done" : ""}${failed ? " loader--failed" : ""}`} role="status" aria-live="polite">
      <div className="loader__stage">
        {kind === "christmas" ? <Santa /> : kind === "halloween" ? <Witch /> : <Power logo={logo} />}
      </div>
      <p className="loader__text">{done ? TEXTS[kind].done : failed ? TEXTS[kind].failed : TEXTS[kind].loading}</p>
      <div className="loader__bar">
        <span className="loader__fill" />
      </div>
    </div>
  );
};

export default LoginLoader;
