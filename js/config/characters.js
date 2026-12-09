/**
 * 9종 캐릭터 정의 (가라데 / 복싱 / 태권도 / 마법사 / 캥거루 / 호랑이 / 풍술사 엘레나 / 쿠노이치 하루카 / 파워복서 발키리아)
 * 각 캐릭터는 고유 체형(archetype), 스탯, 기술명, 프레임 데이터, 투사체/돌진/낙뢰/스프라이트 등 고유 액션 메커니즘을 가짐.
 */

export const CHARACTERS = [
  {
    id: "karate",
    name: "류 (가라데)",
    shortName: "류",
    style: "가라데",
    archetype: "karate",
    emoji: "🥋",
    tagline: "균형 잡힌 정통 무도가 · 파동권과 진·파동포",
    stats: { power: 4, speed: 4, range: 4 },
    maxHp: 180,
    moveSpeed: 215,
    dodgeSpeed: 690,
    dodgeDur: 0.26,
    dodgeStyle: "step",
    jumpVel: -760,
    gravity: 2350,
    palette: {
      primary: "#f4f6fc",
      secondary: "#cfd8ec",
      accent: "#ff3838",
      glove: "#e84118",
      skin: "#f1c29b",
      hair: "#1e1b18",
      energy: "#00d2d3",
      superColor: "#ffa502"
    },
    altPalette: {
      primary: "#222944",
      secondary: "#151a2e",
      accent: "#ffa502",
      glove: "#8c1d40",
      skin: "#f1c29b",
      hair: "#d6a037",
      energy: "#ff4757",
      superColor: "#ff6b81"
    },
    moves: {
      jab: {
        name: "정권 찌르기",
        shortLabel: "정권",
        dmg: 7, range: 136, dur: 0.21, hitAt: 0.07, hitEnd: 0.14,
        knock: 34, superGain: 10, heavy: false, lunge: 220, sfx: "whoosh"
      },
      kick: {
        name: "돌려차기",
        shortLabel: "돌려차기",
        dmg: 14, range: 168, dur: 0.34, hitAt: 0.12, hitEnd: 0.22,
        knock: 74, superGain: 16, heavy: true, lunge: 290, sfx: "kickWhoosh"
      },
      hadoken: {
        name: "파동권",
        shortLabel: "파동권",
        dmg: 11, range: 0, dur: 0.36, hitAt: 0.14, hitEnd: 0.18,
        knock: 50, superGain: 11, heavy: false,
        projectile: { kind: "energyOrb", speed: 690, radius: 26, color: "#00d2d3" },
        sfx: "hadoken"
      },
      super: {
        name: "진·파동포",
        shortLabel: "진·파동포",
        dmg: 34, range: 440, dur: 0.72, hitAt: 0.24, hitEnd: 0.58,
        knock: 140, superGain: 0, heavy: true, invincible: true,
        superKind: "beam", sfx: "super"
      }
    }
  },
  {
    id: "boxing",
    name: "아이언 (복싱)",
    shortName: "아이언",
    style: "복싱",
    archetype: "boxing",
    emoji: "🥊",
    tagline: "초고속 연타와 폭발적 어퍼컷 · 근접 파괴자",
    stats: { power: 5, speed: 5, range: 2 },
    maxHp: 195,
    moveSpeed: 235,
    dodgeSpeed: 730,
    dodgeDur: 0.23,
    dodgeStyle: "weave",
    jumpVel: -725,
    gravity: 2380,
    palette: {
      primary: "#d63031",
      secondary: "#2d3436",
      accent: "#fdcb6e",
      glove: "#e84118",
      skin: "#b97a57",
      hair: "#1b1b1b",
      energy: "#ff7675",
      superColor: "#ff9f43"
    },
    altPalette: {
      primary: "#0984e3",
      secondary: "#1e272e",
      accent: "#00cec9",
      glove: "#0984e3",
      skin: "#b97a57",
      hair: "#2d3436",
      energy: "#74b9ff",
      superColor: "#00cec9"
    },
    moves: {
      jab: {
        name: "원투 잽",
        shortLabel: "원투잽",
        dmg: 8, range: 126, dur: 0.18, hitAt: 0.05, hitEnd: 0.13,
        knock: 26, superGain: 11, heavy: false, lunge: 265, multiHit: 2, sfx: "punchFast"
      },
      kick: {
        name: "드래곤 어퍼컷",
        shortLabel: "어퍼컷",
        dmg: 17, range: 140, dur: 0.32, hitAt: 0.10, hitEnd: 0.20,
        knock: 92, superGain: 17, heavy: true, lunge: 310, lift: true, sfx: "uppercut"
      },
      hadoken: {
        name: "뎀프시 러시 훅",
        shortLabel: "러시훅",
        dmg: 13, range: 190, dur: 0.33, hitAt: 0.09, hitEnd: 0.23,
        knock: 74, superGain: 14, heavy: true, lunge: 580,
        projectile: { kind: "shockwave", speed: 640, radius: 22, color: "#ff7675", maxDist: 300 },
        sfx: "punchHeavy"
      },
      super: {
        name: "메테오 연타 러시",
        shortLabel: "메테오러시",
        dmg: 38, range: 270, dur: 0.74, hitAt: 0.14, hitEnd: 0.62,
        knock: 155, superGain: 0, heavy: true, invincible: true, lunge: 440,
        superKind: "rushBarrage", sfx: "superRush"
      }
    }
  },
  {
    id: "taekwondo",
    name: "태양 (태권도)",
    shortName: "태양",
    style: "태권도",
    archetype: "taekwondo",
    emoji: "🦵",
    tagline: "화려한 공중 회전발차기와 최장 근접 리치",
    stats: { power: 4, speed: 5, range: 5 },
    maxHp: 170,
    moveSpeed: 250,
    dodgeSpeed: 760,
    dodgeDur: 0.24,
    dodgeStyle: "hopStep",
    jumpVel: -820,
    gravity: 2320,
    palette: {
      primary: "#ffffff",
      secondary: "#1e272e",
      accent: "#00a8ff",
      glove: "#0097e6",
      skin: "#f3c6a5",
      hair: "#222f3e",
      energy: "#00d2d3",
      superColor: "#18dcff"
    },
    altPalette: {
      primary: "#ecf0f1",
      secondary: "#c0392b",
      accent: "#ff4757",
      glove: "#e84118",
      skin: "#f3c6a5",
      hair: "#3c2f2f",
      energy: "#ff6b81",
      superColor: "#ff9f43"
    },
    moves: {
      jab: {
        name: "앞차기",
        shortLabel: "앞차기",
        dmg: 7, range: 154, dur: 0.20, hitAt: 0.06, hitEnd: 0.14,
        knock: 42, superGain: 10, heavy: false, lunge: 245, sfx: "kickWhoosh"
      },
      kick: {
        name: "540° 뒤후려차기",
        shortLabel: "회전킥",
        dmg: 15, range: 196, dur: 0.35, hitAt: 0.11, hitEnd: 0.24,
        knock: 88, superGain: 17, heavy: true, lunge: 360, aerial: true, sfx: "spinKick"
      },
      hadoken: {
        name: "나래차기 선풍",
        shortLabel: "선풍각",
        dmg: 11, range: 0, dur: 0.34, hitAt: 0.12, hitEnd: 0.17,
        knock: 56, superGain: 12, heavy: false,
        projectile: { kind: "windCrescent", speed: 760, radius: 28, color: "#18dcff" },
        sfx: "windSlash"
      },
      super: {
        name: "720° 천지회오리",
        shortLabel: "천지회오리",
        dmg: 35, range: 350, dur: 0.72, hitAt: 0.16, hitEnd: 0.60,
        knock: 145, superGain: 0, heavy: true, invincible: true, lunge: 520,
        superKind: "tornadoKick", sfx: "superWind"
      }
    }
  },
  {
    id: "wizard",
    name: "아르카나 (마법사)",
    shortName: "아르카나",
    style: "마법사",
    archetype: "wizard",
    emoji: "🧙",
    tagline: "낙뢰·파이어볼·순간이동·메테오 원거리 지배자",
    stats: { power: 5, speed: 3, range: 5 },
    maxHp: 165,
    moveSpeed: 195,
    dodgeSpeed: 880,
    dodgeDur: 0.20,
    dodgeStyle: "blink",
    jumpVel: -710,
    gravity: 1880,
    palette: {
      primary: "#4834d4",
      secondary: "#30336b",
      accent: "#f9ca24",
      glove: "#be2edd",
      skin: "#f5d0b5",
      hair: "#dff9fb",
      energy: "#a29bfe",
      superColor: "#ff9f43"
    },
    altPalette: {
      primary: "#006266",
      secondary: "#1B1464",
      accent: "#7bed9f",
      glove: "#12CBC4",
      skin: "#f5d0b5",
      hair: "#f7f1e3",
      energy: "#7bed9f",
      superColor: "#00d2d3"
    },
    moves: {
      jab: {
        name: "아케인 스파크",
        shortLabel: "스파크",
        dmg: 7, range: 172, dur: 0.22, hitAt: 0.07, hitEnd: 0.15,
        knock: 40, superGain: 11, heavy: false, lunge: 95, sfx: "magicSpark"
      },
      kick: {
        name: "썬더 스트라이크",
        shortLabel: "낙뢰",
        dmg: 15, range: 265, dur: 0.38, hitAt: 0.13, hitEnd: 0.26,
        knock: 76, superGain: 16, heavy: true, lunge: 0, strikeOffset: 185, sfx: "thunder"
      },
      hadoken: {
        name: "파이어볼",
        shortLabel: "파이어볼",
        dmg: 13, range: 0, dur: 0.35, hitAt: 0.13, hitEnd: 0.18,
        knock: 58, superGain: 12, heavy: false,
        projectile: { kind: "fireball", speed: 720, radius: 30, color: "#ff6b2b" },
        sfx: "fireball"
      },
      super: {
        name: "메테오 스톰",
        shortLabel: "메테오",
        dmg: 37, range: 480, dur: 0.76, hitAt: 0.22, hitEnd: 0.65,
        knock: 145, superGain: 0, heavy: true, invincible: true,
        superKind: "meteorStorm", sfx: "superMeteor"
      }
    }
  },
  {
    id: "kangaroo",
    name: "루 (캥거루)",
    shortName: "루",
    style: "캥거루",
    archetype: "kangaroo",
    emoji: "🦘",
    tagline: "꼬리 지탱 양발 드롭킥 & 스프링 도약 야생 복서",
    stats: { power: 4, speed: 5, range: 4 },
    maxHp: 185,
    moveSpeed: 245,
    dodgeSpeed: 780,
    dodgeDur: 0.26,
    dodgeStyle: "springHop",
    jumpVel: -890,
    gravity: 2280,
    palette: {
      primary: "#c47d3b",
      secondary: "#8c5120",
      accent: "#f7d794",
      glove: "#ffd32a",
      skin: "#e8be8c",
      hair: "#6e3b14",
      energy: "#ffa502",
      superColor: "#ffd32a"
    },
    altPalette: {
      primary: "#9c6340",
      secondary: "#5d351d",
      accent: "#ff9f43",
      glove: "#ff4757",
      skin: "#dfba93",
      hair: "#4a2713",
      energy: "#ff6348",
      superColor: "#ff4757"
    },
    moves: {
      jab: {
        name: "캥거루 연타 펀치",
        shortLabel: "연타펀치",
        dmg: 7, range: 138, dur: 0.19, hitAt: 0.06, hitEnd: 0.14,
        knock: 32, superGain: 11, heavy: false, lunge: 250, sfx: "punchFast"
      },
      kick: {
        name: "꼬리 지탱 양발킥",
        shortLabel: "양발킥",
        dmg: 16, range: 184, dur: 0.35, hitAt: 0.12, hitEnd: 0.24,
        knock: 108, superGain: 17, heavy: true, lunge: 340, sfx: "tailKick"
      },
      hadoken: {
        name: "아웃백 부메랑",
        shortLabel: "부메랑",
        dmg: 11, range: 0, dur: 0.34, hitAt: 0.12, hitEnd: 0.17,
        knock: 48, superGain: 12, heavy: false,
        projectile: { kind: "boomerang", speed: 710, radius: 24, color: "#ffd32a", returnable: true },
        sfx: "boomerang"
      },
      super: {
        name: "메가 스프링 스톰프",
        shortLabel: "메가스톰프",
        dmg: 36, range: 360, dur: 0.74, hitAt: 0.26, hitEnd: 0.62,
        knock: 160, superGain: 0, heavy: true, invincible: true, lunge: 480,
        superKind: "megaStomp", sfx: "superStomp"
      }
    }
  },
  {
    id: "tiger",
    name: "호령 (호랑이)",
    shortName: "호령",
    style: "호랑이",
    archetype: "tiger",
    emoji: "🐯",
    tagline: "사족 저공 돌진 · 발톱 참격 · 백수의 포효",
    stats: { power: 5, speed: 5, range: 4 },
    maxHp: 190,
    moveSpeed: 260,
    dodgeSpeed: 810,
    dodgeDur: 0.22,
    dodgeStyle: "feralDash",
    jumpVel: -810,
    gravity: 2300,
    palette: {
      primary: "#f39c12",
      secondary: "#1e1e1e",
      accent: "#fff5e1",
      glove: "#ff4757",
      skin: "#f8c291",
      hair: "#2c2c2c",
      energy: "#ff9f1a",
      superColor: "#ff3838"
    },
    altPalette: {
      primary: "#ecf0f1",
      secondary: "#2c3e50",
      accent: "#70a1ff",
      glove: "#00d2d3",
      skin: "#dfe4ea",
      hair: "#1e272e",
      energy: "#1e90ff",
      superColor: "#00d2d3"
    },
    moves: {
      jab: {
        name: "맹수 발톱 할퀴기",
        shortLabel: "발톱베기",
        dmg: 8, range: 146, dur: 0.19, hitAt: 0.06, hitEnd: 0.14,
        knock: 38, superGain: 11, heavy: false, lunge: 295, sfx: "clawSlash"
      },
      kick: {
        name: "맹호 도약 덮치기",
        shortLabel: "도약덮치기",
        dmg: 16, range: 196, dur: 0.34, hitAt: 0.11, hitEnd: 0.24,
        knock: 92, superGain: 17, heavy: true, lunge: 460, pounce: true, sfx: "roarShort"
      },
      hadoken: {
        name: "백수의 포효",
        shortLabel: "포효파",
        dmg: 12, range: 0, dur: 0.35, hitAt: 0.12, hitEnd: 0.17,
        knock: 66, superGain: 12, heavy: false,
        projectile: { kind: "roarWave", speed: 750, radius: 34, color: "#ff9f1a" },
        sfx: "roar"
      },
      super: {
        name: "혈풍 맹호난무",
        shortLabel: "맹호난무",
        dmg: 38, range: 400, dur: 0.74, hitAt: 0.16, hitEnd: 0.62,
        knock: 155, superGain: 0, heavy: true, invincible: true, lunge: 540,
        superKind: "feralRampage", sfx: "superRoar"
      }
    }
  },
  {
    id: "elena",
    name: "엘레나 (풍술사)",
    shortName: "엘레나",
    style: "풍술 부채",
    archetype: "sprite",
    sprite: {
      key: "elena",
      idleSrc: "./assets/fighters/elena_idle.png?v=5.2.0",
      attackSrc: "./assets/fighters/elena_attack.png?v=5.2.0",
      height: 178,
      idleOffsetX: 24,
      attackOffsetX: 46,
      attackScale: 1.05,
      vfxStyle: "jadeWind"
    },
    emoji: "🪭",
    tagline: "황금 부채와 비취 태풍 · 우아한 원근거리 풍술 무도가",
    stats: { power: 4, speed: 5, range: 5 },
    maxHp: 176,
    moveSpeed: 242,
    dodgeSpeed: 770,
    dodgeDur: 0.23,
    dodgeStyle: "windStep",
    jumpVel: -815,
    gravity: 2240,
    palette: {
      primary: "#10ac84",
      secondary: "#0b6e4f",
      accent: "#f7c948",
      glove: "#1dd1a1",
      skin: "#f3c7a1",
      hair: "#eef3f8",
      energy: "#1dd1a1",
      superColor: "#00f5d4"
    },
    altPalette: {
      primary: "#e84393",
      secondary: "#6c2352",
      accent: "#ffd32a",
      glove: "#fd79a8",
      skin: "#f3c7a1",
      hair: "#ffeaa7",
      energy: "#fd79a8",
      superColor: "#ff9ff3"
    },
    moves: {
      jab: {
        name: "비취 부채 베기",
        shortLabel: "부채베기",
        dmg: 7, range: 154, dur: 0.20, hitAt: 0.06, hitEnd: 0.14,
        knock: 36, superGain: 10, heavy: false, lunge: 235, sfx: "windSlash"
      },
      kick: {
        name: "청풍 선풍참",
        shortLabel: "선풍참",
        dmg: 15, range: 194, dur: 0.34, hitAt: 0.11, hitEnd: 0.23,
        knock: 88, superGain: 16, heavy: true, lunge: 325, sfx: "spinKick"
      },
      hadoken: {
        name: "비취 풍진파",
        shortLabel: "풍진파",
        dmg: 12, range: 0, dur: 0.34, hitAt: 0.12, hitEnd: 0.18,
        knock: 56, superGain: 12, heavy: false,
        projectile: { kind: "jadeFanWave", speed: 760, radius: 30, color: "#1dd1a1" },
        sfx: "windSlash"
      },
      super: {
        name: "천풍 비취난무",
        shortLabel: "비취난무",
        dmg: 36, range: 410, dur: 0.74, hitAt: 0.18, hitEnd: 0.62,
        knock: 148, superGain: 0, heavy: true, invincible: true, lunge: 430,
        superKind: "jadeTempest", sfx: "superWind"
      }
    }
  },
  {
    id: "haruka",
    name: "하루카 (쿠노이치)",
    shortName: "하루카",
    style: "닌자술",
    archetype: "sprite",
    sprite: {
      key: "haruka",
      idleSrc: "./assets/fighters/haruka_idle.png?v=5.2.0",
      attackSrc: "./assets/fighters/haruka_attack.png?v=5.2.0",
      height: 172,
      idleOffsetX: -8,
      attackOffsetX: 16,
      attackScale: 1.04,
      vfxStyle: "shadowKunai"
    },
    emoji: "🥷",
    tagline: "초고속 닌자 돌격과 쿠나이 연사 · 자홍 잔상 암살자",
    stats: { power: 4, speed: 5, range: 4 },
    maxHp: 168,
    moveSpeed: 268,
    dodgeSpeed: 845,
    dodgeDur: 0.20,
    dodgeStyle: "shadowBlink",
    jumpVel: -855,
    gravity: 2260,
    palette: {
      primary: "#5f27cd",
      secondary: "#2c1654",
      accent: "#ee5253",
      glove: "#ff4757",
      skin: "#eab68d",
      hair: "#7a2c1c",
      energy: "#ff4757",
      superColor: "#a55eea"
    },
    altPalette: {
      primary: "#006266",
      secondary: "#0a2a36",
      accent: "#00d2d3",
      glove: "#18dcff",
      skin: "#eab68d",
      hair: "#2d3436",
      energy: "#18dcff",
      superColor: "#00f5ff"
    },
    moves: {
      jab: {
        name: "쿠나이 연격",
        shortLabel: "쿠나이",
        dmg: 8, range: 144, dur: 0.17, hitAt: 0.05, hitEnd: 0.13,
        knock: 30, superGain: 11, heavy: false, lunge: 295, multiHit: 2, sfx: "clawSlash"
      },
      kick: {
        name: "홍련 질풍돌격",
        shortLabel: "질풍돌격",
        dmg: 15, range: 196, dur: 0.31, hitAt: 0.10, hitEnd: 0.22,
        knock: 88, superGain: 17, heavy: true, lunge: 470, sfx: "spinKick"
      },
      hadoken: {
        name: "수리검 쿠나이 투척",
        shortLabel: "쿠나이투척",
        dmg: 11, range: 0, dur: 0.30, hitAt: 0.10, hitEnd: 0.16,
        knock: 48, superGain: 12, heavy: false,
        projectile: { kind: "kunai", speed: 845, radius: 22, color: "#ff4757" },
        sfx: "whoosh"
      },
      super: {
        name: "비술·자홍 섬광난무",
        shortLabel: "섬광난무",
        dmg: 37, range: 410, dur: 0.72, hitAt: 0.15, hitEnd: 0.60,
        knock: 150, superGain: 0, heavy: true, invincible: true, lunge: 540,
        superKind: "shadowSlash", sfx: "superRush"
      }
    }
  },
  {
    id: "valkyria",
    name: "발키리아 (복서)",
    shortName: "발키리아",
    style: "파워 복싱",
    archetype: "sprite",
    sprite: {
      key: "valkyria",
      idleSrc: "./assets/fighters/valkyria_idle.png?v=5.2.0",
      attackSrc: "./assets/fighters/valkyria_attack.png?v=5.2.0",
      height: 176,
      idleOffsetX: 4,
      attackOffsetX: 50,
      attackScale: 1.04,
      vfxStyle: "goldenShock"
    },
    emoji: "🏆",
    tagline: "황금 충격파 스트레이트 · 강철 맷집 헤비급 여왕",
    stats: { power: 5, speed: 4, range: 3 },
    maxHp: 195,
    moveSpeed: 228,
    dodgeSpeed: 725,
    dodgeDur: 0.24,
    dodgeStyle: "weave",
    jumpVel: -735,
    gravity: 2380,
    palette: {
      primary: "#c0392b",
      secondary: "#f5f7fb",
      accent: "#ffd32a",
      glove: "#e84118",
      skin: "#e3a677",
      hair: "#f7c948",
      energy: "#ffd32a",
      superColor: "#ffa502"
    },
    altPalette: {
      primary: "#1e3799",
      secondary: "#f5f7fb",
      accent: "#00d2d3",
      glove: "#0984e3",
      skin: "#e3a677",
      hair: "#dfe6e9",
      energy: "#70a1ff",
      superColor: "#18dcff"
    },
    moves: {
      jab: {
        name: "발키리 스트레이트",
        shortLabel: "스트레이트",
        dmg: 8, range: 138, dur: 0.19, hitAt: 0.06, hitEnd: 0.14,
        knock: 34, superGain: 11, heavy: false, lunge: 270, sfx: "punchFast"
      },
      kick: {
        name: "황금 크러시 훅",
        shortLabel: "크러시훅",
        dmg: 17, range: 164, dur: 0.33, hitAt: 0.11, hitEnd: 0.22,
        knock: 102, superGain: 17, heavy: true, lunge: 350, sfx: "punchHeavy"
      },
      hadoken: {
        name: "골든 쇼크 펀치",
        shortLabel: "쇼크펀치",
        dmg: 13, range: 195, dur: 0.34, hitAt: 0.10, hitEnd: 0.23,
        knock: 78, superGain: 14, heavy: true, lunge: 470,
        projectile: { kind: "goldShock", speed: 690, radius: 28, color: "#ffd32a", maxDist: 360 },
        sfx: "punchHeavy"
      },
      super: {
        name: "발할라 메가 브레이커",
        shortLabel: "메가브레이커",
        dmg: 39, range: 300, dur: 0.74, hitAt: 0.16, hitEnd: 0.62,
        knock: 162, superGain: 0, heavy: true, invincible: true, lunge: 480,
        superKind: "valkyrieRush", sfx: "superRush"
      }
    }
  }
];

export function getCharacterById(id) {
  return CHARACTERS.find(c => c.id === id) || CHARACTERS[0];
}
