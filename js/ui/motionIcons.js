/**
 * 모션캡처 프리셋별(한 손 0.5m / 상반신 1.2m / 전신 2.0m) 전용 SVG 모션 일러스트
 * 각 프리셋에 맞는 손 모양 / 상반신 자세 / 전신 자세 그림을 직관적으로 제공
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
      <!-- 검지 1개 펴기 (Pointing_Up) -->
      <rect x="27" y="10" width="8" height="24" rx="4" fill="#2ed573"/>
      <rect x="20" y="30" width="24" height="20" rx="8" fill="#ffd8b1" stroke="#2ed573" stroke-width="2"/>
      <path d="M31 12 L31 32" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>
      <rect x="35" y="26" width="6" height="10" rx="3" fill="#e8b48a"/>
      <rect x="41" y="29" width="5" height="10" rx="2.5" fill="#e8b48a"/>
      <path d="M22 36 C16 36 16 44 22 45" stroke="#ffd8b1" stroke-width="5" stroke-linecap="round"/>
    `, "#2ed573"),

    kick: wrapSvg(`
      <!-- 브이 표시 (Victory) -->
      <path d="M26 32 L19 12" stroke="#ffa502" stroke-width="6.5" stroke-linecap="round"/>
      <path d="M36 32 L43 12" stroke="#ffa502" stroke-width="6.5" stroke-linecap="round"/>
      <rect x="20" y="30" width="24" height="20" rx="8" fill="#ffd8b1" stroke="#ffa502" stroke-width="2"/>
      <circle cx="31" cy="36" r="4" fill="#e8b48a"/>
      <circle cx="39" cy="36" r="3.5" fill="#e8b48a"/>
    `, "#ffa502"),

    hadoken: wrapSvg(`
      <!-- 손바닥 활짝 펴기 (Open_Palm) -->
      <path d="M18 34 L14 21 M25 29 L23 12 M32 28 L32 10 M39 29 L41 13 M45 34 L50 22" stroke="#00d2d3" stroke-width="4.8" stroke-linecap="round"/>
      <rect x="19" y="29" width="26" height="22" rx="9" fill="#ffd8b1" stroke="#00d2d3" stroke-width="2"/>
      <circle cx="32" cy="40" r="6" fill="#00d2d3" fill-opacity="0.45"/>
    `, "#00d2d3"),

    guard: wrapSvg(`
      <!-- 주먹 꼭 쥐기 (Closed_Fist) -->
      <rect x="17" y="21" width="30" height="25" rx="9" fill="#ffd8b1" stroke="#70a1ff" stroke-width="2.5"/>
      <path d="M24 21 V32 M31 21 V32 M38 21 V32" stroke="#b98462" stroke-width="2"/>
      <path d="M20 35 H40" stroke="#70a1ff" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M12 16 C12 36 12 46 32 54 C52 46 52 36 52 16" stroke="#70a1ff" stroke-width="2" stroke-dasharray="3 3" stroke-opacity="0.7"/>
    `, "#70a1ff"),

    super: wrapSvg(`
      <!-- 엄지 척 (Thumb_Up) -->
      <path d="M27 32 L27 13 C27 9 34 9 34 15 L34 28" fill="#ffd32a" stroke="#ff6b2b" stroke-width="2"/>
      <rect x="20" y="28" width="25" height="22" rx="8" fill="#ffd8b1" stroke="#ffd32a" stroke-width="2.2"/>
      <path d="M35 33 H44 M35 39 H44 M35 45 H43" stroke="#b98462" stroke-width="2" stroke-linecap="round"/>
      <path d="M14 14 L19 19 M48 14 L43 19" stroke="#ffd32a" stroke-width="2.4" stroke-linecap="round"/>
    `, "#ffd32a"),

    dodge: wrapSvg(`
      <!-- 고개 좌/우 기울이기 (Head Tilt) -->
      <g transform="rotate(-18 32 36)">
        <circle cx="32" cy="34" r="13" fill="#ffd8b1" stroke="#a29bfe" stroke-width="2.2"/>
        <circle cx="27" cy="32" r="2" fill="#182036"/>
        <circle cx="37" cy="32" r="2" fill="#182036"/>
        <line x1="23" y1="32" x2="41" y2="32" stroke="#2ed573" stroke-width="2"/>
      </g>
      <path d="M10 34 L16 28 M10 34 L16 40 M54 34 L48 28 M54 34 L48 40" stroke="#ffd32a" stroke-width="2.6" stroke-linecap="round"/>
    `, "#a29bfe"),

    jump: wrapSvg(`
      <!-- 🤟 락앤롤 손가락 (ILoveYou) + 점프 화살표 -->
      <path d="M22 33 L21 15 M42 33 L43 17 M20 38 L12 31" stroke="#18dcff" stroke-width="5" stroke-linecap="round"/>
      <rect x="20" y="31" width="24" height="19" rx="8" fill="#ffd8b1" stroke="#18dcff" stroke-width="2"/>
      <circle cx="29" cy="36" r="3.5" fill="#e8b48a"/>
      <circle cx="36" cy="36" r="3.5" fill="#e8b48a"/>
      <path d="M32 18 V8 M28 12 L32 8 L36 12" stroke="#ffd32a" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
    `, "#18dcff")
  },

  /* ==================== 2. 스탠드 상반신 (1.2m — 허리 위 상체·팔 자세) ==================== */
  upper: {
    jab: wrapSvg(`
      <!-- 상반신 빠른 직선 펀치 -->
      <line x1="8" y1="54" x2="56" y2="54" stroke="rgba(255,255,255,0.22)" stroke-dasharray="3 3"/>
      <circle cx="24" cy="18" r="6.5" fill="#f5f7ff"/>
      <path d="M24 25 V52 M15 34 L24 29 L48 29" stroke="#f5f7ff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="50" cy="29" r="5.5" fill="#2ed573"/>
      <path d="M34 22 H48 M38 36 H50" stroke="#2ed573" stroke-width="2.2" stroke-linecap="round"/>
    `, "#2ed573"),

    kick: wrapSvg(`
      <!-- 상반신 한 손 높이 어퍼컷 -->
      <line x1="8" y1="54" x2="56" y2="54" stroke="rgba(255,255,255,0.22)" stroke-dasharray="3 3"/>
      <circle cx="28" cy="24" r="6.5" fill="#f5f7ff"/>
      <path d="M28 31 V53 M20 42 L28 34 L42 13" stroke="#f5f7ff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="43" cy="12" r="5.5" fill="#ffa502"/>
      <path d="M51 28 V12 M47 16 L51 12 L55 16" stroke="#ffa502" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
    `, "#ffa502"),

    hadoken: wrapSvg(`
      <!-- 상반신 양손 앞으로 모아 장풍 -->
      <line x1="8" y1="54" x2="56" y2="54" stroke="rgba(255,255,255,0.22)" stroke-dasharray="3 3"/>
      <circle cx="21" cy="18" r="6.5" fill="#f5f7ff"/>
      <path d="M21 25 V53 M21 30 L42 30 M21 35 L42 34" stroke="#f5f7ff" stroke-width="4.2" stroke-linecap="round"/>
      <circle cx="49" cy="32" r="8" fill="#00d2d3" fill-opacity="0.35" stroke="#00d2d3" stroke-width="2.2"/>
      <circle cx="49" cy="32" r="3.5" fill="#ffffff"/>
    `, "#00d2d3"),

    guard: wrapSvg(`
      <!-- 상반신 양팔 굽혀 얼굴 앞 하이 가드 -->
      <line x1="8" y1="54" x2="56" y2="54" stroke="rgba(255,255,255,0.22)" stroke-dasharray="3 3"/>
      <circle cx="32" cy="18" r="6.5" fill="#f5f7ff"/>
      <path d="M32 25 V53" stroke="#f5f7ff" stroke-width="5" stroke-linecap="round"/>
      <path d="M22 30 L17 40 L27 25 M42 30 L47 40 L37 25" stroke="#70a1ff" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="27" cy="24" r="4" fill="#70a1ff"/>
      <circle cx="37" cy="24" r="4" fill="#70a1ff"/>
    `, "#70a1ff"),

    super: wrapSvg(`
      <!-- 상반신 양팔 머리 위 활짝 만세(Y자) -->
      <line x1="8" y1="54" x2="56" y2="54" stroke="rgba(255,255,255,0.22)" stroke-dasharray="3 3"/>
      <circle cx="32" cy="24" r="6.5" fill="#f5f7ff"/>
      <path d="M32 31 V53 M32 34 L15 12 M32 34 L49 12" stroke="#f5f7ff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="15" cy="12" r="4.5" fill="#ffd32a"/>
      <circle cx="49" cy="12" r="4.5" fill="#ffd32a"/>
      <path d="M32 7 V13 M22 8 L25 13 M42 8 L39 13" stroke="#ffd32a" stroke-width="2.2" stroke-linecap="round"/>
    `, "#ffd32a"),

    dodge: wrapSvg(`
      <!-- 상반신 중심선 좌/우 스웨이 -->
      <line x1="32" y1="10" x2="32" y2="54" stroke="rgba(46,213,115,0.55)" stroke-width="2" stroke-dasharray="3 3"/>
      <circle cx="21" cy="20" r="6" fill="#a29bfe"/>
      <path d="M25 53 L21 27 M13 38 L21 31 L29 38" stroke="#a29bfe" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M10 24 L15 20 M10 24 L15 28 M54 24 L49 20 M54 24 L49 28" stroke="#ffd32a" stroke-width="2.4" stroke-linecap="round"/>
    `, "#a29bfe"),

    jump: wrapSvg(`
      <!-- 상반신 기준선 위로 수직 점프 -->
      <line x1="10" y1="48" x2="54" y2="48" stroke="rgba(255,255,255,0.3)" stroke-dasharray="3 3"/>
      <circle cx="32" cy="18" r="6" fill="#18dcff"/>
      <path d="M32 25 V42 M20 33 L32 28 L44 33" stroke="#f5f7ff" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M14 44 V26 M10 30 L14 26 L18 30 M50 44 V26 M46 30 L50 26 L54 30" stroke="#ffd32a" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
    `, "#18dcff")
  },

  /* ==================== 3. 스탠드 전신 (2.0m — 머리~발끝 풀바디 자세) ==================== */
  full: {
    jab: wrapSvg(`
      <!-- 전신 스트레이트 펀치 -->
      <line x1="8" y1="56" x2="56" y2="56" stroke="rgba(255,255,255,0.28)"/>
      <circle cx="23" cy="14" r="5" fill="#f5f7ff"/>
      <path d="M23 20 V38 L16 55 M23 38 L31 55 M16 28 L23 23 L48 23" stroke="#f5f7ff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="50" cy="23" r="4.5" fill="#2ed573"/>
      <path d="M36 17 H48 M38 29 H50" stroke="#2ed573" stroke-width="2" stroke-linecap="round"/>
    `, "#2ed573"),

    kick: wrapSvg(`
      <!-- 전신 실제 무릎/발차기! -->
      <line x1="8" y1="56" x2="56" y2="56" stroke="rgba(255,255,255,0.28)"/>
      <circle cx="23" cy="14" r="5" fill="#f5f7ff"/>
      <path d="M23 20 L21 37 L18 55 M15 28 L22 23 L30 28" stroke="#f5f7ff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M21 37 L36 31 L50 28" stroke="#ffa502" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="51" cy="28" r="4" fill="#ffa502"/>
      <path d="M44 20 A16 16 0 0 1 54 36" stroke="#ffd32a" stroke-width="2.2" stroke-linecap="round"/>
    `, "#ffa502"),

    hadoken: wrapSvg(`
      <!-- 전신 기마자세 양손 장풍 -->
      <line x1="8" y1="56" x2="56" y2="56" stroke="rgba(255,255,255,0.28)"/>
      <circle cx="20" cy="16" r="5" fill="#f5f7ff"/>
      <path d="M20 22 V38 L12 55 M20 38 L29 55 M20 26 L41 26 M20 30 L41 29" stroke="#f5f7ff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="49" cy="28" r="7.5" fill="#00d2d3" fill-opacity="0.38" stroke="#00d2d3" stroke-width="2"/>
      <circle cx="49" cy="28" r="3" fill="#ffffff"/>
    `, "#00d2d3"),

    guard: wrapSvg(`
      <!-- 전신 무릎 굽히고 얼굴 앞 하이 가드 -->
      <line x1="8" y1="56" x2="56" y2="56" stroke="rgba(255,255,255,0.28)"/>
      <circle cx="32" cy="15" r="5" fill="#f5f7ff"/>
      <path d="M32 21 V39 L24 55 M32 39 L40 55" stroke="#f5f7ff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M25 25 L21 33 L28 21 M39 25 L43 33 L36 21" stroke="#70a1ff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="28" cy="20" r="3.4" fill="#70a1ff"/>
      <circle cx="36" cy="20" r="3.4" fill="#70a1ff"/>
    `, "#70a1ff"),

    super: wrapSvg(`
      <!-- 전신 양팔 하늘로 만세 -->
      <line x1="8" y1="56" x2="56" y2="56" stroke="rgba(255,255,255,0.28)"/>
      <circle cx="32" cy="20" r="5" fill="#f5f7ff"/>
      <path d="M32 26 V40 L25 55 M32 40 L39 55 M32 28 L17 11 M32 28 L47 11" stroke="#f5f7ff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="17" cy="11" r="3.8" fill="#ffd32a"/>
      <circle cx="47" cy="11" r="3.8" fill="#ffd32a"/>
      <path d="M32 6 V12" stroke="#ffd32a" stroke-width="2.4" stroke-linecap="round"/>
    `, "#ffd32a"),

    dodge: wrapSvg(`
      <!-- 전신 좌/우 사이드 스텝 -->
      <line x1="32" y1="10" x2="32" y2="56" stroke="rgba(46,213,115,0.55)" stroke-width="2" stroke-dasharray="3 3"/>
      <line x1="8" y1="56" x2="56" y2="56" stroke="rgba(255,255,255,0.28)"/>
      <circle cx="20" cy="16" r="4.8" fill="#a29bfe"/>
      <path d="M20 22 V38 L13 55 M20 38 L27 55 M14 28 L26 28" stroke="#a29bfe" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M40 32 H53 M48 27 L53 32 L48 37" stroke="#ffd32a" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
    `, "#a29bfe"),

    jump: wrapSvg(`
      <!-- 전신 두 발이 바닥에서 떠서 점프! -->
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
