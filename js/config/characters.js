/**
 * 6종 캐릭터 정의 (가라데 / 복싱 / 태권도 / 마법사 / 캥거루 / 호랑이)
 * 각 캐릭터는 고유 체형(archetype), 스탯, 기술명, 프레임 데이터, 투사체/돌진/낙뢰 등 고유 액션 메커니즘을 가짐.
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
    maxHp: 100,
    moveSpeed: 155,
    dodgeSpeed: 560,
    dodgeDur: 0.34,
    dodgeStyle: "step",
    jumpVel: -655,
    gravity: 1750,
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
        dmg: 7, range: 132, dur: 0.30, hitAt: 0.11, hitEnd: 0.20,
        knock: 34, superGain: 9, heavy: false, lunge: 155, sfx: "whoosh"
      },
      kick: {
        name: "돌려차기",
        shortLabel: "돌려차기",
        dmg: 14, range: 162, dur: 0.48, hitAt: 0.18, hitEnd: 0.30,
        knock: 72, superGain: 15, heavy: true, lunge: 210, sfx: "kickWhoosh"
      },
      hadoken: {
        name: "파동권",
        shortLabel: "파동권",
        dmg: 11, range: 0, dur: 0.52, hitAt: 0.22, hitEnd: 0.26,
        knock: 50, superGain: 10, heavy: false,
        projectile: { kind: "energyOrb", speed: 510, radius: 26, color: "#00d2d3" },
        sfx: "hadoken"
      },
      super: {
        name: "진·파동포",
        shortLabel: "진·파동포",
        dmg: 34, range: 440, dur: 0.92, hitAt: 0.34, hitEnd: 0.74,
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
    maxHp: 108,
    moveSpeed: 170,
    dodgeSpeed: 590,
    dodgeDur: 0.30,
    dodgeStyle: "weave",
    jumpVel: -620,
    gravity: 1780,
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
        dmg: 8, range: 122, dur: 0.24, hitAt: 0.08, hitEnd: 0.17,
        knock: 26, superGain: 10, heavy: false, lunge: 195, multiHit: 2, sfx: "punchFast"
      },
      kick: {
        name: "드래곤 어퍼컷",
        shortLabel: "어퍼컷",
        dmg: 17, range: 135, dur: 0.44, hitAt: 0.15, hitEnd: 0.27,
        knock: 92, superGain: 16, heavy: true, lunge: 230, lift: true, sfx: "uppercut"
      },
      hadoken: {
        name: "뎀프시 러시 훅",
        shortLabel: "러시훅",
        dmg: 13, range: 185, dur: 0.46, hitAt: 0.14, hitEnd: 0.32,
        knock: 74, superGain: 13, heavy: true, lunge: 470,
        projectile: { kind: "shockwave", speed: 460, radius: 22, color: "#ff7675", maxDist: 280 },
        sfx: "punchHeavy"
      },
      super: {
        name: "메테오 연타 러시",
        shortLabel: "메테오러시",
        dmg: 38, range: 265, dur: 0.96, hitAt: 0.18, hitEnd: 0.80,
        knock: 155, superGain: 0, heavy: true, invincible: true, lunge: 360,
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
    maxHp: 95,
    moveSpeed: 182,
    dodgeSpeed: 620,
    dodgeDur: 0.31,
    dodgeStyle: "hopStep",
    jumpVel: -710,
    gravity: 1720,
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
        dmg: 7, range: 150, dur: 0.28, hitAt: 0.10, hitEnd: 0.19,
        knock: 42, superGain: 9, heavy: false, lunge: 175, sfx: "kickWhoosh"
      },
      kick: {
        name: "540° 뒤후려차기",
        shortLabel: "회전킥",
        dmg: 15, range: 192, dur: 0.50, hitAt: 0.17, hitEnd: 0.34,
        knock: 88, superGain: 16, heavy: true, lunge: 270, aerial: true, sfx: "spinKick"
      },
      hadoken: {
        name: "나래차기 선풍",
        shortLabel: "선풍각",
        dmg: 11, range: 0, dur: 0.48, hitAt: 0.19, hitEnd: 0.24,
        knock: 56, superGain: 11, heavy: false,
        projectile: { kind: "windCrescent", speed: 580, radius: 28, color: "#18dcff" },
        sfx: "windSlash"
      },
      super: {
        name: "720° 천지회오리",
        shortLabel: "천지회오리",
        dmg: 35, range: 340, dur: 0.94, hitAt: 0.22, hitEnd: 0.78,
        knock: 145, superGain: 0, heavy: true, invincible: true, lunge: 420,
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
    maxHp: 90,
    moveSpeed: 140,
    dodgeSpeed: 760,
    dodgeDur: 0.26,
    dodgeStyle: "blink",
    jumpVel: -610,
    gravity: 1420,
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
        dmg: 7, range: 168, dur: 0.32, hitAt: 0.11, hitEnd: 0.22,
        knock: 40, superGain: 10, heavy: false, lunge: 60, sfx: "magicSpark"
      },
      kick: {
        name: "썬더 스트라이크",
        shortLabel: "낙뢰",
        dmg: 15, range: 265, dur: 0.54, hitAt: 0.21, hitEnd: 0.36,
        knock: 76, superGain: 15, heavy: true, lunge: 0, strikeOffset: 185, sfx: "thunder"
      },
      hadoken: {
        name: "파이어볼",
        shortLabel: "파이어볼",
        dmg: 13, range: 0, dur: 0.50, hitAt: 0.20, hitEnd: 0.25,
        knock: 58, superGain: 11, heavy: false,
        projectile: { kind: "fireball", speed: 540, radius: 30, color: "#ff6b2b" },
        sfx: "fireball"
      },
      super: {
        name: "메테오 스톰",
        shortLabel: "메테오",
        dmg: 37, range: 480, dur: 1.0, hitAt: 0.30, hitEnd: 0.85,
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
    maxHp: 104,
    moveSpeed: 175,
    dodgeSpeed: 640,
    dodgeDur: 0.34,
    dodgeStyle: "springHop",
    jumpVel: -785,
    gravity: 1700,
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
        dmg: 7, range: 134, dur: 0.27, hitAt: 0.09, hitEnd: 0.19,
        knock: 32, superGain: 10, heavy: false, lunge: 180, sfx: "punchFast"
      },
      kick: {
        name: "꼬리 지탱 양발킥",
        shortLabel: "양발킥",
        dmg: 16, range: 178, dur: 0.50, hitAt: 0.18, hitEnd: 0.33,
        knock: 108, superGain: 16, heavy: true, lunge: 250, sfx: "tailKick"
      },
      hadoken: {
        name: "아웃백 부메랑",
        shortLabel: "부메랑",
        dmg: 11, range: 0, dur: 0.48, hitAt: 0.19, hitEnd: 0.24,
        knock: 48, superGain: 11, heavy: false,
        projectile: { kind: "boomerang", speed: 530, radius: 24, color: "#ffd32a", returnable: true },
        sfx: "boomerang"
      },
      super: {
        name: "메가 스프링 스톰프",
        shortLabel: "메가스톰프",
        dmg: 36, range: 350, dur: 0.96, hitAt: 0.36, hitEnd: 0.80,
        knock: 160, superGain: 0, heavy: true, invincible: true, lunge: 390,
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
    maxHp: 106,
    moveSpeed: 186,
    dodgeSpeed: 660,
    dodgeDur: 0.30,
    dodgeStyle: "feralDash",
    jumpVel: -700,
    gravity: 1720,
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
        dmg: 8, range: 142, dur: 0.27, hitAt: 0.09, hitEnd: 0.19,
        knock: 38, superGain: 10, heavy: false, lunge: 215, sfx: "clawSlash"
      },
      kick: {
        name: "맹호 도약 덮치기",
        shortLabel: "도약덮치기",
        dmg: 16, range: 190, dur: 0.48, hitAt: 0.16, hitEnd: 0.34,
        knock: 92, superGain: 16, heavy: true, lunge: 360, pounce: true, sfx: "roarShort"
      },
      hadoken: {
        name: "백수의 포효",
        shortLabel: "포효파",
        dmg: 12, range: 0, dur: 0.50, hitAt: 0.18, hitEnd: 0.24,
        knock: 66, superGain: 11, heavy: false,
        projectile: { kind: "roarWave", speed: 560, radius: 34, color: "#ff9f1a" },
        sfx: "roar"
      },
      super: {
        name: "혈풍 맹호난무",
        shortLabel: "맹호난무",
        dmg: 38, range: 390, dur: 0.96, hitAt: 0.22, hitEnd: 0.82,
        knock: 155, superGain: 0, heavy: true, invincible: true, lunge: 440,
        superKind: "feralRampage", sfx: "superRoar"
      }
    }
  }
];

export function getCharacterById(id) {
  return CHARACTERS.find(c => c.id === id) || CHARACTERS[0];
}
