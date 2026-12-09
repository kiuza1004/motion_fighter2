/**
 * 모션캡처 프리셋별(한 손 0.5m / 상반신 1.2m / 전신 2.0m) 전용 SVG 모션 일러스트
 * 2D 사이드·수직·X교차 기반 무중복 동작 체계와 100% 일치하는 그림 제공
 */

const wrapSvg = (inner, accent = "#00d2d3") =>
  `<svg viewBox="0 0 64 64" width="46" height="46" fill="none" xmlns="http://www.w3.org/2000/svg" style="display:block;flex-shrink:0;">
    <rect x="2" y="2" width="60" height="60" rx="12" fill="rgba(12,18,36,0.9)" stroke="${accent}" stroke-opacity="0.45" stroke-width="1.8"/>
    ${inner}
  </svg>`;

export const MOTION_ICONS = {
  /* ==================== 1. 한 손 모드 (0.5m — 손 제스처 + 고개 기울기) ==================== */
  hand: {
    jab: wrapSvg(`
      <rect x="27" y="10" width="8" height="24" rx="4" fill="#2ed573"/>
      <rect x="20" y="30" width="24" height="20" rx="8" fill="#ffd8b1" stroke="#2ed573" stroke-width="2"/>
      <path d="M31 12 L31 32" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>
      <rect x="35" y="26" width="6" height="10" rx="3" fill="#e8b48a"/>
      <rect x="41" y="29" width="5" height="10" rx="2.5" fill="#e8b48a"/>
    `, "#2ed573"),

    kick: wrapSvg(`
      <path d="M26 32 L19 12" stroke="#ffa502" stroke-width="6.5" stroke-linecap="round"/>
      <path d="M36 32 L43 12" stroke="#ffa502" stroke-width="6.5" stroke-linecap="round"/>
      <rect x="20" y="30" width="24" height="20" rx="8" fill="#ffd8b1" stroke="#ffa502" stroke-width="2"/>
      <circle cx="31" cy="36" r="4" fill="#e8b48a"/>
      <circle cx="39" cy="36" r="3.5" fill="#e8b48a"/>
    `, "#ffa502"),

    hadoken: wrapSvg(`
      <path d="M18 34 L14 21 M25 29 L23 12 M32 28 L32 10 M39 29 L41 13 M45 34 L50 22" stroke="#00d2d3" stroke-width="4.8" stroke-linecap="round"/>
      <rect x="19" y="29" width="26" height="22" rx="9" fill="#ffd8b1" stroke="#00d2d3" stroke-width="2"/>
      <circle cx="32" cy="40" r="6" fill="#00d2d3" fill-opacity="0.45"/>
    `, "#00d2d3"),

    guard: wrapSvg(`
      <rect x="17" y="21" width="30" height="25" rx="9" fill="#ffd8b1" stroke="#70a1ff" stroke-width="2.5"/>
      <path d="M24 21 V32 M31 21 V32 M38 21 V32" stroke="#b98462" stroke-width="2"/>
      <path d="M20 35 H40" stroke="#70a1ff" stroke-width="4.5" stroke-linecap="round"/>
    `, "#70a1ff"),

    super: wrapSvg(`
      <path d="M27 32 L27 13 C27 9 34 9 34 15 L34 28" fill="#ffd32a" stroke="#ff6b2b" stroke-width="2"/>
      <rect x="20" y="28" width="25" height="22" rx="8" fill="#ffd8b1" stroke="#ffd32a" stroke-width="2.2"/>
      <path d="M14 14 L19 19 M48 14 L43 19" stroke="#ffd32a" stroke-width="2.4" stroke-linecap="round"/>
    `, "#ffd32a"),

    dodge: wrapSvg(`
      <g transform="rotate(-18 32 36)">
        <circle cx="32" cy="34" r="13" fill="#ffd8b1" stroke="#a29bfe" stroke-width="2.2"/>
        <line x1="23" y1="32" x2="41" y2="32" stroke="#2ed573" stroke-width="2"/>
        <circle cx="27" cy="32" r="2" fill="#182036"/>
        <circle cx="37" cy="32" r="2" fill="#182036"/>
      </g>
      <path d="M10 34 L16 28 M10 34 L16 40 M54 34 L48 28 M54 34 L48 40" stroke="#ffd32a" stroke-width="2.6" stroke-linecap="round"/>
    `, "#a29bfe"),

    jump: wrapSvg(`
      <path d="M22 33 L21 15 M42 33 L43 17 M20 38 L12 31" stroke="#18dcff" stroke-width="5" stroke-linecap="round"/>
      <rect x="20" y="31" width="24" height="19" rx="8" fill="#ffd8b1" stroke="#18dcff" stroke-width="2"/>
      <path d="M32 18 V8 M28 12 L32 8 L36 12" stroke="#ffd32a" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
    `, "#18dcff")
  },

  /* ==================== 2. 스탠드 상반신 (1.2m — 2D 측면/수직/X교차) ==================== */
  upper: {
    jab: wrapSvg(`
      <!-- 왼손(화면 좌측·초록)만 어깨 위로 가볍게 들기 -->
      <line x1="8" y1="54" x2="56" y2="54" stroke="rgba(255,255,255,0.22)" stroke-dasharray="3 3"/>
      <circle cx="34" cy="18" r="6" fill="#f5f7ff"/>
      <path d="M34 25 V52 M42 46 L42 32 L34 30" stroke="#cbd5f5" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M34 30 L18 30 L16 15" stroke="#2ed573" stroke-width="4.8" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="16" cy="14" r="5" fill="#2ed573"/>
      <path d="M10 28 V14 M7 17 L10 14 L13 17" stroke="#2ed573" stroke-width="2" stroke-linecap="round"/>
    `, "#2ed573"),

    kick: wrapSvg(`
      <!-- 오른손(화면 우측·주황)만 어깨 위로 가볍게 들기 -->
      <line x1="8" y1="54" x2="56" y2="54" stroke="rgba(255,255,255,0.22)" stroke-dasharray="3 3"/>
      <circle cx="30" cy="18" r="6" fill="#f5f7ff"/>
      <path d="M30 25 V52 M22 46 L22 32 L30 30" stroke="#cbd5f5" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M30 30 L46 30 L48 15" stroke="#ffa502" stroke-width="4.8" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="48" cy="14" r="5" fill="#ffa502"/>
      <path d="M54 28 V14 M51 17 L54 14 L57 17" stroke="#ffa502" stroke-width="2" stroke-linecap="round"/>
    `, "#ffa502"),

    hadoken: wrapSvg(`
      <!-- 양손 가슴·턱 앞 장풍 합장 모으기! -->
      <line x1="8" y1="54" x2="56" y2="54" stroke="rgba(255,255,255,0.22)" stroke-dasharray="3 3"/>
      <circle cx="32" cy="16" r="6" fill="#f5f7ff"/>
      <path d="M32 23 V53" stroke="#f5f7ff" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M22 30 L18 40 L29 33 M42 30 L46 40 L35 33" stroke="#00d2d3" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="32" cy="33" r="6.5" fill="#00d2d3" fill-opacity="0.45" stroke="#00d2d3" stroke-width="2"/>
      <circle cx="32" cy="33" r="2.8" fill="#ffffff"/>
    `, "#00d2d3"),

    guard: wrapSvg(`
      <!-- 양팔 가슴 앞 X자 교차 가드! -->
      <line x1="8" y1="54" x2="56" y2="54" stroke="rgba(255,255,255,0.22)" stroke-dasharray="3 3"/>
      <circle cx="32" cy="16" r="6" fill="#f5f7ff"/>
      <path d="M32 23 V53" stroke="#f5f7ff" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M18 42 L44 26 M46 42 L20 26" stroke="#70a1ff" stroke-width="4.8" stroke-linecap="round"/>
      <circle cx="44" cy="26" r="3.6" fill="#ffd32a"/>
      <circle cx="20" cy="26" r="3.6" fill="#ffd32a"/>
    `, "#70a1ff"),

    super: wrapSvg(`
      <!-- 양팔 머리 위로 높이 만세 (Y자) -->
      <line x1="8" y1="54" x2="56" y2="54" stroke="rgba(255,255,255,0.22)" stroke-dasharray="3 3"/>
      <circle cx="32" cy="24" r="6" fill="#f5f7ff"/>
      <path d="M32 31 V53" stroke="#f5f7ff" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M32 34 L14 12 M32 34 L50 12" stroke="#ffd32a" stroke-width="4.6" stroke-linecap="round"/>
      <circle cx="14" cy="12" r="4.5" fill="#ffd32a"/>
      <circle cx="50" cy="12" r="4.5" fill="#ffd32a"/>
    `, "#ffd32a"),

    dodge: wrapSvg(`
      <line x1="32" y1="10" x2="32" y2="54" stroke="rgba(46,213,115,0.55)" stroke-width="2" stroke-dasharray="3 3"/>
      <circle cx="21" cy="20" r="6" fill="#a29bfe"/>
      <path d="M25 53 L21 27 M13 38 L21 31 L29 38" stroke="#a29bfe" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M10 24 L15 20 M10 24 L15 28 M54 24 L49 20 M54 24 L49 28" stroke="#ffd32a" stroke-width="2.4" stroke-linecap="round"/>
    `, "#a29bfe"),

    jump: wrapSvg(`
      <!-- 고개를 아래에서 위로 들기 (턱 치켜들기) -->
      <line x1="8" y1="54" x2="56" y2="54" stroke="rgba(255,255,255,0.22)" stroke-dasharray="3 3"/>
      <path d="M28 36 V53 M18 46 L28 39 L38 46" stroke="#cbd5f5" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="28" cy="24" r="10" fill="#18dcff" fill-opacity="0.22" stroke="#18dcff" stroke-width="2.6"/>
      <circle cx="24" cy="20" r="1.8" fill="#ffffff"/>
      <circle cx="32" cy="20" r="1.8" fill="#ffffff"/>
      <circle cx="28" cy="22" r="2" fill="#ffd32a"/>
      <path d="M47 40 V14 M41 20 L47 14 L53 20" stroke="#ffd32a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    `, "#18dcff")
  },

  /* ==================== 3. 스탠드 전신 (2.0m — 2D 풀바디 측면/수직/X교차) ==================== */
  full: {
    jab: wrapSvg(`
      <!-- 전신 왼손(화면 좌측·초록) 가볍게 들기 -->
      <line x1="8" y1="56" x2="56" y2="56" stroke="rgba(255,255,255,0.28)"/>
      <circle cx="34" cy="14" r="5" fill="#f5f7ff"/>
      <path d="M34 20 V38 L27 55 M34 38 L41 55 M41 35 L41 25 L34 24" stroke="#cbd5f5" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M34 24 L20 24 L18 12" stroke="#2ed573" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="18" cy="11" r="4.2" fill="#2ed573"/>
    `, "#2ed573"),

    kick: wrapSvg(`
      <!-- 전신 다리 옆/위로 높게 차올리기! -->
      <line x1="8" y1="56" x2="56" y2="56" stroke="rgba(255,255,255,0.28)"/>
      <circle cx="23" cy="14" r="5" fill="#f5f7ff"/>
      <path d="M23 20 L21 37 L18 55 M15 28 L22 23 L30 28" stroke="#f5f7ff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M21 37 L37 31 L51 28" stroke="#ffa502" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="52" cy="28" r="4" fill="#ffa502"/>
    `, "#ffa502"),

    hadoken: wrapSvg(`
      <!-- 전신 양손 가슴 앞 장풍 모으기! -->
      <line x1="8" y1="56" x2="56" y2="56" stroke="rgba(255,255,255,0.28)"/>
      <circle cx="32" cy="14" r="5" fill="#f5f7ff"/>
      <path d="M32 20 V38 L24 55 M32 38 L40 55" stroke="#f5f7ff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M24 24 L20 33 L29 28 M40 24 L44 33 L35 28" stroke="#00d2d3" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="32" cy="28" r="5.5" fill="#00d2d3" fill-opacity="0.45" stroke="#00d2d3" stroke-width="1.8"/>
      <circle cx="32" cy="28" r="2.2" fill="#ffffff"/>
    `, "#00d2d3"),

    guard: wrapSvg(`
      <!-- 전신 가슴 앞 X자 교차 가드! -->
      <line x1="8" y1="56" x2="56" y2="56" stroke="rgba(255,255,255,0.28)"/>
      <circle cx="32" cy="14" r="5" fill="#f5f7ff"/>
      <path d="M32 20 V38 L24 55 M32 38 L40 55" stroke="#f5f7ff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M20 35 L44 21 M44 35 L20 21" stroke="#70a1ff" stroke-width="4.2" stroke-linecap="round"/>
    `, "#70a1ff"),

    super: wrapSvg(`
      <!-- 전신 양팔 하늘로 만세 -->
      <line x1="8" y1="56" x2="56" y2="56" stroke="rgba(255,255,255,0.28)"/>
      <circle cx="32" cy="20" r="5" fill="#f5f7ff"/>
      <path d="M32 26 V40 L25 55 M32 40 L39 55" stroke="#f5f7ff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M32 28 L16 10 M32 28 L48 10" stroke="#ffd32a" stroke-width="4" stroke-linecap="round"/>
      <circle cx="16" cy="10" r="3.8" fill="#ffd32a"/>
      <circle cx="48" cy="10" r="3.8" fill="#ffd32a"/>
    `, "#ffd32a"),

    dodge: wrapSvg(`
      <line x1="32" y1="10" x2="32" y2="56" stroke="rgba(46,213,115,0.55)" stroke-width="2" stroke-dasharray="3 3"/>
      <line x1="8" y1="56" x2="56" y2="56" stroke="rgba(255,255,255,0.28)"/>
      <circle cx="20" cy="16" r="4.8" fill="#a29bfe"/>
      <path d="M20 22 V38 L13 55 M20 38 L27 55 M14 28 L26 28" stroke="#a29bfe" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M40 32 H53 M48 27 L53 32 L48 37" stroke="#ffd32a" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
    `, "#a29bfe"),

    jump: wrapSvg(`
      <line x1="8" y1="56" x2="56" y2="56" stroke="rgba(255,255,255,0.35)"/>
      <circle cx="32" cy="13" r="4.8" fill="#18dcff"/>
      <path d="M32 19 V33 L24 43 L28 48 M32 33 L40 43 L36 48 M21 24 L32 21 L43 24" stroke="#f5f7ff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M13 48 V28 M9 32 L13 28 L17 32 M51 48 V28 M47 32 L51 28 L55 32" stroke="#ffd32a" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
    `, "#18dcff")
  }
};

export function getMotionIconSvg(preset, actionKey) {
  const group = MOTION_ICONS[preset] || MOTION_ICONS.hand;
  return group[actionKey] || "";
}
