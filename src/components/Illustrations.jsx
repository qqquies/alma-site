import './Illustrations.css'

// Фирменные иллюстрации Alma. Рисованы вручную послойно: мягкие тени,
// стопка страниц, свечение света и звёздочки-блики вместо случайных
// чёрточек. Тема подхватывается CSS-переменными (art-surface, art-ink).

// Четырёхлучевая звезда-блик: не «плюсик», а плавные лучи.
function Spark({ x, y, r = 9, opacity = 1 }) {
  const d = `M0 ${-r} C ${r * 0.12} ${-r * 0.2} ${r * 0.2} ${-r * 0.12} ${r} 0 C ${r * 0.2} ${r * 0.12} ${r * 0.12} ${r * 0.2} 0 ${r} C ${-r * 0.12} ${r * 0.2} ${-r * 0.2} ${r * 0.12} ${-r} 0 C ${-r * 0.2} ${-r * 0.12} ${-r * 0.12} ${-r * 0.2} 0 ${-r} Z`

  return (
    <path
      d={d}
      transform={`translate(${x} ${y})`}
      className="art-accent-fill"
      opacity={opacity}
      aria-hidden="true"
    />
  )
}

export function HeroArt() {
  return (
    <svg
      viewBox="0 0 520 440"
      className="art art--hero"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        {/* Мягкое пятно света за композицией */}
        <radialGradient id="hero-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--color-accent)" stopOpacity="0.16" />
          <stop offset="70%" stopColor="var(--color-accent)" stopOpacity="0.04" />
          <stop offset="100%" stopColor="var(--color-accent)" stopOpacity="0" />
        </radialGradient>
        {/* Тень приподнятых карточек */}
        <filter id="hero-shadow" x="-20%" y="-20%" width="140%" height="150%">
          <feDropShadow dx="0" dy="7" stdDeviation="9" floodOpacity="0.16" />
        </filter>
        {/* Лёгкий свет фокусного луча */}
        <filter id="hero-glow-blur" x="-120%" y="-120%" width="340%" height="340%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
      </defs>

      <circle cx="260" cy="232" r="228" fill="url(#hero-glow)" />

      {/* Орбита мысли */}
      <ellipse
        cx="260"
        cy="238"
        rx="214"
        ry="132"
        fill="none"
        stroke="var(--color-accent)"
        strokeOpacity="0.35"
        strokeWidth="1.4"
        strokeDasharray="2 9"
        transform="rotate(-11 260 238)"
      />
      <circle cx="72" cy="288" r="4.5" className="art-accent-fill" />
      <circle cx="456" cy="166" r="3" className="art-accent-fill" opacity="0.7" />
      <Spark x="60" y="150" r="8" opacity="0.9" />
      <Spark x="470" y="286" r="6.5" opacity="0.75" />

      {/* Тень под книгой */}
      <ellipse cx="262" cy="384" rx="150" ry="11" fill="currentColor" opacity="0.1" />

      {/* Стопка страниц под книгой */}
      <g
        fill="var(--color-surface)"
        stroke="currentColor"
        strokeOpacity="0.18"
        strokeWidth="1.3"
        strokeLinejoin="round"
        transform="translate(0 7)"
      >
        <path d="M110 258 258 272v90L110 348v-90Z" />
        <path d="M262 272 410 258v90L262 362v-90Z" />
      </g>
      <g
        fill="var(--color-surface)"
        stroke="currentColor"
        strokeOpacity="0.24"
        strokeWidth="1.4"
        strokeLinejoin="round"
        transform="translate(0 13)"
      >
        <path d="M110 258 258 272v90L110 348v-90Z" />
        <path d="M262 272 410 258v90L262 362v-90Z" />
      </g>

      {/* Раскрытая книга: сгиб провисает в корешке, страницы к краям выше */}
      <path
        d="M110 258 258 272v90L110 348v-90Z"
        fill="var(--color-surface)"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M262 272 410 258v90L262 362v-90Z"
        fill="var(--color-surface)"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <line x1="260" y1="272" x2="260" y2="362" className="art-ink" strokeWidth="1.8" />

      {/* Лента-закладка: вдоль верхнего ребра правой страницы */}
      <path
        d="M298 268.8 318 266.6v24l-10-7-10 7v-24Z"
        fill="var(--color-accent)"
        opacity="0.92"
      />

      {/* Блик-изгиб страниц у корешка */}
      <path
        d="M248 273c-9 26-9 61 0 87"
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.16"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="M272 273c9 26 9 61 0 87"
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.16"
        strokeWidth="1.4"
        strokeLinecap="round"
      />

      {/* Строки текста: параллельны рёбрам страниц (уклон 14/148) */}
      <g className="art-dim" strokeWidth="1.6" strokeLinecap="round">
        <line x1="124" y1="279" x2="246" y2="291" />
        <line x1="124" y1="294" x2="246" y2="306" />
        <line x1="124" y1="309" x2="246" y2="321" />
        <line x1="124" y1="324" x2="246" y2="336" />
        <line x1="274" y1="291" x2="398" y2="279" />
        <line x1="274" y1="306" x2="398" y2="294" />
      </g>
      {/* Выделенная строка на правой странице — та же геометрия */}
      <line
        x1="274"
        y1="321"
        x2="398"
        y2="309"
        stroke="var(--color-accent)"
        strokeWidth="2.4"
        strokeLinecap="round"
        opacity="0.85"
      />
      <line x1="274" y1="336" x2="398" y2="324" className="art-dim" strokeWidth="1.6" strokeLinecap="round" />

      {/* Подсвеченные тики линейки под книгой */}
      <g className="art-dim" strokeWidth="1.2" strokeLinecap="round">
        <line x1="84" y1="404" x2="436" y2="404" />
        <line x1="120" y1="398" x2="120" y2="410" />
        <line x1="196" y1="400" x2="196" y2="408" />
        <line x1="260" y1="396" x2="260" y2="412" />
        <line x1="324" y1="400" x2="324" y2="408" />
        <line x1="400" y1="398" x2="400" y2="410" />
      </g>

      {/* Экран со световыми часами — фирменная модель модуля СТО */}
      <g filter="url(#hero-shadow)" transform="translate(96 46)">
        <rect
          width="188"
          height="116"
          rx="14"
          fill="var(--color-surface)"
          stroke="currentColor"
          strokeOpacity="0.35"
          strokeWidth="1.6"
        />
        {/* Зеркала часов */}
        <rect x="34" y="26" width="112" height="5" rx="2.5" fill="var(--color-accent)" opacity="0.9" />
        <rect x="34" y="84" width="112" height="5" rx="2.5" fill="var(--color-accent)" opacity="0.55" />
        {/* Луч света */}
        <line
          x1="90"
          y1="34"
          x2="90"
          y2="82"
          stroke="var(--color-accent)"
          strokeWidth="2"
          strokeDasharray="4 6"
          opacity="0.55"
        />
        <circle cx="90" cy="58" r="5.5" fill="var(--color-accent)" filter="url(#hero-glow-blur)" opacity="0.8" />
        <circle cx="90" cy="58" r="4" fill="var(--color-accent-strong)" />
        {/* Такты на экране */}
        <g strokeWidth="1.5" strokeLinecap="round" className="art-dim">
          <line x1="34" y1="58" x2="52" y2="58" />
          <line x1="128" y1="58" x2="146" y2="58" />
        </g>
        <text
          x="94"
          y="106"
          textAnchor="middle"
          fontSize="11"
          fontFamily="inherit"
          fill="currentColor"
          opacity="0.55"
        >
          световые часы
        </text>
      </g>

      {/* Карточка с проверкой */}
      <g filter="url(#hero-shadow)" transform="translate(330 74)">
        <rect
          width="140"
          height="76"
          rx="12"
          fill="var(--color-surface)"
          stroke="currentColor"
          strokeOpacity="0.35"
          strokeWidth="1.5"
        />
        <circle cx="28" cy="27" r="12" fill="var(--color-accent-soft)" />
        <path
          d="m22.5 27 3.8 3.8L34 23"
          fill="none"
          stroke="var(--color-accent-strong)"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <line x1="48" y1="22" x2="118" y2="22" className="art-dim" strokeWidth="1.8" strokeLinecap="round" />
        <line x1="48" y1="33" x2="94" y2="33" className="art-dim" strokeWidth="1.8" strokeLinecap="round" />
        <line x1="20" y1="54" x2="120" y2="54" className="art-dim" strokeWidth="1.4" strokeLinecap="round" />
        <line x1="20" y1="63" x2="98" y2="63" className="art-dim" strokeWidth="1.4" strokeLinecap="round" />
      </g>

      {/* Мини-карточка с вариантами ответа */}
      <g filter="url(#hero-shadow)" transform="translate(40 178)">
        <rect
          width="104"
          height="74"
          rx="11"
          fill="var(--color-surface)"
          stroke="currentColor"
          strokeOpacity="0.35"
          strokeWidth="1.4"
        />
        <rect width="5" height="74" rx="2.5" fill="var(--color-accent)" />
        <circle cx="26" cy="26" r="6" fill="none" stroke="var(--color-accent-strong)" strokeWidth="2" />
        <line x1="40" y1="26" x2="86" y2="26" className="art-dim" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="26" cy="48" r="6" fill="none" stroke="currentColor" strokeOpacity="0.3" strokeWidth="2" />
        <line x1="40" y1="48" x2="76" y2="48" className="art-dim" strokeWidth="1.6" strokeLinecap="round" />
      </g>

      <circle cx="310" cy="410" r="3" className="art-accent-fill" opacity="0.55" />
      <circle cx="420" cy="304" r="3.5" className="art-accent-fill" opacity="0.8" />
      <circle cx="94" cy="80" r="3" className="art-accent-fill" opacity="0.6" />
    </svg>
  )
}

export function StudentArt() {
  return (
    <svg
      viewBox="0 0 220 180"
      className="art art--card"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <filter id="st-shadow" x="-30%" y="-30%" width="160%" height="170%">
          <feDropShadow dx="0" dy="5" stdDeviation="6" floodOpacity="0.15" />
        </filter>
      </defs>

      <circle cx="112" cy="94" r="72" fill="var(--color-accent-soft)" />
      <ellipse cx="112" cy="158" rx="66" ry="9" fill="currentColor" opacity="0.08" />

      {/* Блокнот на спирали */}
      <g filter="url(#st-shadow)" transform="rotate(-4 108 94)">
        <rect
          x="48"
          y="26"
          width="120"
          height="134"
          rx="10"
          fill="var(--color-surface)"
          stroke="currentColor"
          strokeWidth="1.7"
        />
        {/* Спираль */}
        <g fill="none" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.6" strokeLinecap="round">
          <path d="M60 30c-5 1-5 5 0 6" />
          <path d="M60 46c-5 1-5 5 0 6" />
          <path d="M60 62c-5 1-5 5 0 6" />
          <path d="M60 78c-5 1-5 5 0 6" />
          <path d="M60 94c-5 1-5 5 0 6" />
          <path d="M60 110c-5 1-5 5 0 6" />
          <path d="M60 126c-5 1-5 5 0 6" />
          <path d="M60 142c-5 1-5 5 0 6" />
        </g>
        {/* Отступ текста */}
        <line x1="80" y1="44" x2="150" y2="44" className="art-dim" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="80" y1="60" x2="136" y2="60" className="art-dim" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="80" y1="76" x2="146" y2="76" className="art-dim" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="80" y1="92" x2="126" y2="92" className="art-dim" strokeWidth="1.5" strokeLinecap="round" />
        {/* Разобранные пункты с галочками */}
        <path
          d="m82 112 3.4 3.4L93 108"
          fill="none"
          stroke="var(--color-accent-strong)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <line x1="102" y1="113" x2="142" y2="113" className="art-dim" strokeWidth="1.5" strokeLinecap="round" />
        <path
          d="m82 130 3.4 3.4L93 126"
          fill="none"
          stroke="var(--color-accent-strong)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <line x1="102" y1="131" x2="132" y2="131" className="art-dim" strokeWidth="1.5" strokeLinecap="round" />
        {/* Загиб угла */}
        <path
          d="M158 150c6-2 9-6 10-12l-10 2Z"
          fill="var(--color-accent-soft)"
          stroke="currentColor"
          strokeOpacity="0.3"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      </g>

      {/* Карандаш */}
      <g filter="url(#st-shadow)" transform="rotate(-24 148 148)">
        <rect x="112" y="142" width="52" height="9" rx="3" fill="var(--color-surface)" stroke="currentColor" strokeWidth="1.4" />
        <rect x="112" y="142" width="52" height="3" rx="1.5" fill="var(--color-accent)" opacity="0.35" />
        <path d="M164 142l12 4.5-12 4.5v-9Z" fill="var(--color-accent-soft)" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M172 144.2l4 2.3-4 2.3v-4.6Z" fill="currentColor" opacity="0.7" />
        <rect x="106" y="142" width="6" height="9" rx="2" fill="var(--color-accent)" opacity="0.8" />
      </g>

      {/* Кольцо прогресса */}
      <g filter="url(#st-shadow)">
        <circle cx="167" cy="49" r="21" fill="var(--color-surface)" stroke="var(--color-border-strong)" strokeWidth="1.4" />
        <path
          d="M167 28a21 21 0 0 1 14.8 35.8"
          fill="none"
          stroke="var(--color-accent)"
          strokeWidth="3.4"
          strokeLinecap="round"
        />
        <circle cx="167" cy="28" r="2.6" className="art-accent-fill" />
      </g>

      <Spark x="34" y="49" r="7" opacity="0.85" />
    </svg>
  )
}

export function TeacherArt() {
  return (
    <svg
      viewBox="0 0 220 180"
      className="art art--card"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <filter id="tc-shadow" x="-30%" y="-30%" width="160%" height="170%">
          <feDropShadow dx="0" dy="5" stdDeviation="6" floodOpacity="0.15" />
        </filter>
      </defs>

      <circle cx="110" cy="96" r="72" fill="var(--color-accent-soft)" />
      <ellipse cx="110" cy="160" rx="66" ry="9" fill="currentColor" opacity="0.08" />

      {/* Задний лист */}
      <g transform="rotate(6 110 94)">
        <rect
          x="60"
          y="30"
          width="108"
          height="130"
          rx="9"
          fill="var(--color-surface)"
          stroke="currentColor"
          strokeWidth="1.4"
          opacity="0.55"
        />
      </g>

      {/* Передний лист с загнутым углом */}
      <g filter="url(#tc-shadow)" transform="rotate(-3 108 94)">
        <path
          d="M46 33a9 9 0 0 1 9-9h87l16 17v115a9 9 0 0 1-9 9H55a9 9 0 0 1-9-9V33Z"
          fill="var(--color-surface)"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
        <path
          d="M142 24l16 17h-12a4 4 0 0 1-4-4v-13Z"
          fill="var(--color-accent-soft)"
          stroke="currentColor"
          strokeOpacity="0.4"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        <line x1="64" y1="50" x2="140" y2="50" className="art-dim" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="64" y1="66" x2="122" y2="66" className="art-dim" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="64" y1="82" x2="134" y2="82" className="art-dim" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="64" y1="98" x2="112" y2="98" className="art-dim" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="64" y1="114" x2="128" y2="114" className="art-dim" strokeWidth="1.5" strokeLinecap="round" />
      </g>

      {/* Мини-слайд с диаграммой */}
      <g filter="url(#tc-shadow)" transform="translate(138 20)">
        <rect
          width="58"
          height="42"
          rx="7"
          fill="var(--color-surface)"
          stroke="currentColor"
          strokeWidth="1.4"
        />
        <rect x="5" y="0" width="3.5" height="42" rx="1.75" fill="var(--color-accent)" />
        <line x1="14" y1="34" x2="52" y2="34" stroke="currentColor" strokeOpacity="0.3" strokeWidth="1.3" strokeLinecap="round" />
        <rect x="17" y="24" width="7" height="10" rx="1.5" fill="var(--color-accent)" opacity="0.45" />
        <rect x="28" y="17" width="7" height="17" rx="1.5" fill="var(--color-accent)" opacity="0.7" />
        <rect x="39" y="11" width="7" height="23" rx="1.5" fill="var(--color-accent)" />
      </g>

      {/* Печать готовности: двойное кольцо */}
      <g filter="url(#tc-shadow)">
        <circle cx="154" cy="138" r="20" fill="none" stroke="var(--color-accent)" strokeOpacity="0.4" strokeWidth="1.6" />
        <circle cx="154" cy="138" r="15.5" fill="var(--color-accent)" />
        <path
          d="m146.5 138 5 5 10-11"
          fill="none"
          stroke="var(--color-on-accent)"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      <Spark x="30" y="121" r="7" opacity="0.85" />
    </svg>
  )
}
