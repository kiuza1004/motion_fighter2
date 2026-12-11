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
      <!-- 전신 좌/우 팔 옆으로 쭉 뻗어 사이드 펀치! -->
      <line x1="8" y1="56" x2="56" y2="56" stroke="rgba(255,255,255,0.28)"/>
      <circle cx="24" cy="14" r="5" fill="#f5f7ff"/>
      <path d="M24 20 V38 L17 55 M24 38 L31 55 M16 32 L24 24" stroke="#cbd5f5" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M24 24 H51" stroke="#2ed573" stroke-width="4.5" stroke-linecap="round"/>
      <circle cx="52" cy="24" r="4.5" fill="#2ed573"/>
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
      <!-- 전신 양팔 좌우 끝까지 T자 기폭발! -->
      <line x1="8" y1="56" x2="56" y2="56" stroke="rgba(255,255,255,0.28)"/>
      <circle cx="32" cy="14" r="5" fill="#f5f7ff"/>
      <path d="M32 20 V38 L24 55 M32 38 L40 55" stroke="#f5f7ff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M10 25 H54" stroke="#00d2d3" stroke-width="4.5" stroke-linecap="round"/>
      <circle cx="10" cy="25" r="4.2" fill="#00d2d3"/>
      <circle cx="54" cy="25" r="4.2" fill="#00d2d3"/>
    `, "#00d2d3"),

    guard: wrapSvg(`
      <!-- 전신 스쿼트 로우 가드! -->
      <line x1="8" y1="56" x2="56" y2="56" stroke="rgba(255,255,255,0.28)"/>
      <circle cx="32" cy="22" r="5" fill="#f5f7ff"/>
      <path d="M32 28 V42 L20 46 L22 55 M32 42 L44 46 L42 55" stroke="#70a1ff" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M22 39 L42 29 M42 39 L22 29" stroke="#70a1ff" stroke-width="4" stroke-linecap="round"/>
      <path d="M51 16 V34 M47 30 L51 34 L55 30" stroke="#ffd32a" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    `, "#70a1ff"),

    super: wrapSvg(`
      <!-- 전신 ★ 스타 포즈 (양팔 만세 + 양다리 넓게 벌리기!) -->
      <line x1="8" y1="56" x2="56" y2="56" stroke="rgba(255,255,255,0.28)"/>
      <circle cx="32" cy="19" r="5" fill="#f5f7ff"/>
      <path d="M32 25 V39" stroke="#f5f7ff" stroke-width="3.8" stroke-linecap="round"/>
      <path d="M32 27 L13 10 M32 27 L51 10 M32 39 L15 55 M32 39 L49 55" stroke="#ffd32a" stroke-width="4" stroke-linecap="round"/>
      <circle cx="13" cy="10" r="3.8" fill="#ffd32a"/>
      <circle cx="51" cy="10" r="3.8" fill="#ffd32a"/>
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
  },

  /* ==================== 4. TV 연결 스마트폰 움직임 컨트롤러 (IMU + 엄지 패드) ==================== */
  phone: {
    jab: wrapSvg(`
      <!-- 가벼운 손목 스냅 (앞/짧게 톡!) -->
      <rect x="20" y="16" width="18" height="32" rx="4" fill="#1e2742" stroke="#2ed573" stroke-width="2.4"/>
      <rect x="23" y="20" width="12" height="22" rx="2" fill="#2ed573" fill-opacity="0.28"/>
      <path d="M40 26 H53 M48 21 L53 26 L48 31" stroke="#2ed573" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M42 36 H50" stroke="#7bed9f" stroke-width="2.2" stroke-linecap="round"/>
    `, "#2ed573"),

    kick: wrapSvg(`
      <!-- 강하게 옆으로 파워 스윙 -->
      <path d="M12 42 Q26 10 52 24" stroke="#ffa502" stroke-width="3.2" stroke-linecap="round" stroke-dasharray="4 3"/>
      <g transform="rotate(24 34 32)">
        <rect x="25" y="15" width="18" height="32" rx="4" fill="#1e2742" stroke="#ffa502" stroke-width="2.6"/>
        <rect x="28" y="19" width="12" height="22" rx="2" fill="#ffa502" fill-opacity="0.34"/>
      </g>
      <path d="M46 18 L54 24 L47 30" stroke="#ffd32a" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
    `, "#ffa502"),

    hadoken: wrapSvg(`
      <!-- 상단 좌측 특수 버튼 탭 / 누른 채 스냅 -->
      <rect x="20" y="11" width="24" height="42" rx="5" fill="#1e2742" stroke="#00d2d3" stroke-width="2.2"/>
      <rect x="23" y="16" width="9" height="12" rx="2.5" fill="#00d2d3"/>
      <rect x="33" y="16" width="8" height="12" rx="2.5" fill="rgba(255,255,255,0.16)"/>
      <circle cx="27.5" cy="22" r="7" stroke="#00f5ff" stroke-width="2" stroke-opacity="0.7"/>
      <path d="M11 22 H17 M47 22 H53" stroke="#00f5ff" stroke-width="2.4" stroke-linecap="round"/>
    `, "#00d2d3"),

    guard: wrapSvg(`
      <!-- 하단 대형 가드 패드 꾹 누르기 -->
      <rect x="20" y="11" width="24" height="42" rx="5" fill="#1e2742" stroke="#70a1ff" stroke-width="2.2"/>
      <rect x="23" y="34" width="18" height="15" rx="3.5" fill="#1e90ff"/>
      <path d="M32 37 L38 39 V43 C38 46 35 48 32 49 C29 48 26 46 26 43 V39 Z" fill="#ffffff"/>
      <path d="M13 38 C11 32 11 24 14 18 M51 38 C53 32 53 24 50 18" stroke="#70a1ff" stroke-width="2.2" stroke-linecap="round"/>
    `, "#70a1ff"),

    super: wrapSvg(`
      <!-- 게이지 100% 상단 우측 황금 필살기 탭 -->
      <rect x="20" y="11" width="24" height="42" rx="5" fill="#1e2742" stroke="#ffd32a" stroke-width="2.2"/>
      <rect x="23" y="16" width="8" height="12" rx="2.5" fill="rgba(255,255,255,0.16)"/>
      <rect x="32" y="16" width="9" height="12" rx="2.5" fill="#ffd32a"/>
      <path d="M46 12 L52 8 M48 21 H55 M46 29 L52 33" stroke="#ffd32a" stroke-width="2.4" stroke-linecap="round"/>
    `, "#ffd32a"),

    dodge: wrapSvg(`
      <!-- 스마트폰 좌·우 기울기 회피 -->
      <g transform="rotate(-24 32 34)">
        <rect x="23" y="16" width="18" height="32" rx="4" fill="#1e2742" stroke="#a29bfe" stroke-width="2.4"/>
        <rect x="26" y="20" width="12" height="22" rx="2" fill="#a29bfe" fill-opacity="0.32"/>
      </g>
      <path d="M10 26 L15 20 M10 26 L16 31 M54 26 L49 20 M54 26 L48 31" stroke="#ffd32a" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
    `, "#a29bfe"),

    jump: wrapSvg(`
      <!-- 스마트폰 위로 휙 들어올리기 -->
      <rect x="23" y="21" width="18" height="30" rx="4" fill="#1e2742" stroke="#18dcff" stroke-width="2.4"/>
      <rect x="26" y="25" width="12" height="20" rx="2" fill="#18dcff" fill-opacity="0.32"/>
      <path d="M32 18 V8 M26 13 L32 7 L38 13" stroke="#ffd32a" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M14 42 V28 M50 42 V28" stroke="#18dcff" stroke-width="2.2" stroke-linecap="round"/>
    `, "#18dcff")
  },

  /* ==================== 5. TV 연결 스마트폰 리얼 격투 모션 (7종 전동작 모방!) ==================== */
  phoneReal: {
    jab: wrapSvg(`
      <!-- 앞으로 직선 복싱 잽! -->
      <circle cx="16" cy="24" r="6" fill="#cbd5f5"/>
      <path d="M16 30 V50 M16 35 H35" stroke="#2ed573" stroke-width="4.5" stroke-linecap="round"/>
      <rect x="33" y="21" width="11" height="20" rx="3" fill="#1e2742" stroke="#2ed573" stroke-width="2.4"/>
      <path d="M46 31 H57 M52 26 L57 31 L52 36" stroke="#7bed9f" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
    `, "#2ed573"),

    kick: wrapSvg(`
      <!-- 옆으로 크게 훅 스윙! -->
      <path d="M12 45 C18 14 42 12 54 27" stroke="#ffa502" stroke-width="4" stroke-linecap="round"/>
      <path d="M47 21 L55 27 L48 33" stroke="#ffd32a" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
      <g transform="rotate(30 34 32)">
        <rect x="27" y="18" width="14" height="26" rx="3.5" fill="#1e2742" stroke="#ffa502" stroke-width="2.4"/>
        <circle cx="34" cy="31" r="4" fill="#ffa502"/>
      </g>
    `, "#ffa502"),

    hadoken: wrapSvg(`
      <!-- 폰을 수평으로 눕혀 앞으로 장풍 밀기! -->
      <rect x="11" y="31" width="26" height="10" rx="3" fill="#1e2742" stroke="#00d2d3" stroke-width="2.4"/>
      <path d="M16 36 H32" stroke="#00f5ff" stroke-width="2.2" stroke-linecap="round"/>
      <circle cx="48" cy="36" r="9" fill="#00d2d3" fill-opacity="0.35" stroke="#00f5ff" stroke-width="2.4"/>
      <path d="M38 36 H46 M43 32 L47 36 L43 40" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    `, "#00d2d3"),

    guard: wrapSvg(`
      <!-- 얼굴 앞에 폰 수직 세워 복싱 오토 가드! -->
      <circle cx="21" cy="24" r="7" fill="#cbd5f5"/>
      <path d="M21 32 V52 M21 39 L34 36" stroke="#70a1ff" stroke-width="4" stroke-linecap="round"/>
      <rect x="33" y="14" width="12" height="26" rx="3.5" fill="#1e2742" stroke="#1e90ff" stroke-width="2.5"/>
      <path d="M51 15 V40" stroke="#70a1ff" stroke-width="3.6" stroke-linecap="round"/>
      <path d="M47 18 L51 14 L55 18" stroke="#70a1ff" stroke-width="2" stroke-linecap="round"/>
    `, "#70a1ff"),

    super: wrapSvg(`
      <!-- 하늘로 번쩍 어퍼 만세 초필살! -->
      <rect x="26" y="19" width="12" height="24" rx="3" fill="#1e2742" stroke="#ffd32a" stroke-width="2.5"/>
      <path d="M32 52 V43" stroke="#ffd32a" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M32 16 V7 M27 11 L32 6 L37 11" stroke="#ffd32a" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M13 18 L20 22 M51 18 L44 22 M14 34 L20 32 M50 34 L44 32" stroke="#ff6b2b" stroke-width="2.4" stroke-linecap="round"/>
    `, "#ffd32a"),

    dodge: wrapSvg(`
      <!-- 상체·주먹 좌/우 위빙 스웨이 -->
      <line x1="32" y1="10" x2="32" y2="54" stroke="rgba(46,213,115,0.5)" stroke-width="2" stroke-dasharray="3 3"/>
      <g transform="rotate(-24 26 36)">
        <rect x="19" y="18" width="13" height="26" rx="3.5" fill="#1e2742" stroke="#a29bfe" stroke-width="2.4"/>
      </g>
      <path d="M41 31 H54 M49 26 L54 31 L49 36 M21 26 L11 31 L16 36" stroke="#ffd32a" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
    `, "#a29bfe"),

    jump: wrapSvg(`
      <!-- 폰을 위로 휙 들기 / 제자리 살짝 점프 -->
      <rect x="25" y="23" width="14" height="25" rx="3.5" fill="#1e2742" stroke="#18dcff" stroke-width="2.4"/>
      <path d="M32 20 V9 M26 14 L32 8 L38 14" stroke="#18dcff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M14 48 H50" stroke="rgba(255,255,255,0.3)" stroke-width="2" stroke-dasharray="4 3"/>
    `, "#18dcff")
  }
};

export function getMotionIconSvg(preset, actionKey) {
  const group = MOTION_ICONS[preset] || MOTION_ICONS.hand;
  return group[actionKey] || "";
}
