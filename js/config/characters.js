/**
 * MOTION FIGHTER 2 — 9종 아케이드 픽셀아트 스프라이트 캐릭터 정의 (v6.0.0)
 * 1. 엘레나 (풍술사) / 2. 하루카 (쿠노이치) / 3. 발키리아 (복서)
 * 4. 제피르 (배틀 메이지) / 5. 잭 (복싱 캥거루) / 6. 오데트 (발레리나)
 * 7. 포우 (쿵푸 팬더) / 8. 건우 (태권도) / 9. 타이거 킹 (레슬러)
 */

export const CHARACTERS = [
  {
    id: "elena",
    name: "엘레나 (풍술사)",
    shortName: "엘레나",
    style: "풍술 부채",
    archetype: "sprite",
    sprite: {
      key: "elena",
      idleSrc: "./assets/fighters/elena_idle.png?v=6.0.0",
      attackSrc: "./assets/fighters/elena_attack.png?v=6.0.0",
      height: 178,
      attackHeight: 184,
      idleOffsetX: 24,
      attackOffsetX: 46,
      idleStyle: "graceful",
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
      idleSrc: "./assets/fighters/haruka_idle.png?v=6.0.0",
      attackSrc: "./assets/fighters/haruka_attack.png?v=6.0.0",
      height: 172,
      attackHeight: 166,
      idleOffsetX: -8,
      attackOffsetX: 16,
      attackLiftY: -10,
      idleStyle: "agile",
      vfxStyle: "shadowKunai"
    },
    emoji: "🥷",
    tagline: "초고속 닌자 돌격과 쿠나이 연사 · 자홍 잔상 암살자",
    stats: { power: 4, speed: 5, range: 4 },
    maxHp: 168,
    moveSpeed: 268,
    dodgeSpeed: 845,
    dodgeDur: 0.20,
    dodgeStyle: "blink",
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
      idleSrc: "./assets/fighters/valkyria_idle.png?v=6.0.0",
      attackSrc: "./assets/fighters/valkyria_attack.png?v=6.0.0",
      height: 176,
      attackHeight: 180,
      idleOffsetX: 4,
      attackOffsetX: 50,
      idleStyle: "boxer",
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
  },
  {
    id: "mage",
    name: "제피르 (배틀 메이지)",
    shortName: "제피르",
    style: "전격 마도",
    archetype: "sprite",
    aiStyle: "ranged",
    sprite: {
      key: "mage",
      idleSrc: "./assets/fighters/mage_idle.png?v=6.0.0",
      attackSrc: "./assets/fighters/mage_attack.png?v=6.0.0",
      height: 192,
      attackHeight: 180,
      idleOffsetX: 34,
      attackOffsetX: 54,
      idleStyle: "mystic",
      vfxStyle: "arcaneStorm"
    },
    emoji: "🧙",
    tagline: "수정 지팡이 뇌전술 · 낙뢰·아케인 전격 원거리 지배자",
    stats: { power: 5, speed: 3, range: 5 },
    maxHp: 168,
    moveSpeed: 205,
    dodgeSpeed: 870,
    dodgeDur: 0.20,
    dodgeStyle: "blink",
    jumpVel: -725,
    gravity: 1920,
    palette: {
      primary: "#4834d4",
      secondary: "#30336b",
      accent: "#f9ca24",
      glove: "#a29bfe",
      skin: "#e8b892",
      hair: "#dff9fb",
      energy: "#00f5ff",
      superColor: "#a29bfe"
    },
    altPalette: {
      primary: "#c0392b",
      secondary: "#4a192c",
      accent: "#ffd32a",
      glove: "#ff6b6b",
      skin: "#e8b892",
      hair: "#ffeaa7",
      energy: "#ff9f43",
      superColor: "#ff4757"
    },
    moves: {
      jab: {
        name: "아케인 스파크",
        shortLabel: "스파크",
        dmg: 7, range: 172, dur: 0.21, hitAt: 0.07, hitEnd: 0.15,
        knock: 40, superGain: 11, heavy: false, lunge: 110, sfx: "magicSpark"
      },
      kick: {
        name: "썬더 스트라이크",
        shortLabel: "낙뢰",
        dmg: 15, range: 265, dur: 0.36, hitAt: 0.12, hitEnd: 0.25,
        knock: 78, superGain: 16, heavy: true, lunge: 0, strikeOffset: 185, sfx: "thunder"
      },
      hadoken: {
        name: "아케인 라이트닝",
        shortLabel: "전격탄",
        dmg: 13, range: 0, dur: 0.34, hitAt: 0.12, hitEnd: 0.18,
        knock: 58, superGain: 12, heavy: false,
        projectile: { kind: "arcaneBolt", speed: 750, radius: 28, color: "#00f5ff" },
        sfx: "fireball"
      },
      super: {
        name: "천벌·아케인 스톰",
        shortLabel: "아케인스톰",
        dmg: 38, range: 480, dur: 0.76, hitAt: 0.20, hitEnd: 0.65,
        knock: 148, superGain: 0, heavy: true, invincible: true,
        superKind: "arcaneStorm", sfx: "superMeteor"
      }
    }
  },
  {
    id: "roo",
    name: "잭 (복싱 캥거루)",
    shortName: "잭",
    style: "야생 복싱",
    archetype: "sprite",
    sprite: {
      key: "roo",
      idleSrc: "./assets/fighters/roo_idle.png?v=6.0.0",
      attackSrc: "./assets/fighters/roo_attack.png?v=6.0.0",
      height: 178,
      attackHeight: 186,
      idleOffsetX: -3,
      attackOffsetX: 22,
      idleStyle: "boxer",
      vfxStyle: "infernoUpper"
    },
    emoji: "🦘",
    tagline: "불꽃 어퍼컷 & 스프링 도약 · 아웃백 챔피언 캥거루",
    stats: { power: 4, speed: 5, range: 4 },
    maxHp: 186,
    moveSpeed: 248,
    dodgeSpeed: 790,
    dodgeDur: 0.24,
    dodgeStyle: "springHop",
    jumpVel: -885,
    gravity: 2260,
    palette: {
      primary: "#d63031",
      secondary: "#8c5120",
      accent: "#ffd32a",
      glove: "#e84118",
      skin: "#d89248",
      hair: "#6e3b14",
      energy: "#ff9f43",
      superColor: "#ff6b2b"
    },
    altPalette: {
      primary: "#0984e3",
      secondary: "#5d351d",
      accent: "#00f5d4",
      glove: "#1e90ff",
      skin: "#d89248",
      hair: "#4a2713",
      energy: "#18dcff",
      superColor: "#00d2d3"
    },
    moves: {
      jab: {
        name: "아웃백 원투 펀치",
        shortLabel: "원투펀치",
        dmg: 8, range: 138, dur: 0.19, hitAt: 0.06, hitEnd: 0.14,
        knock: 32, superGain: 11, heavy: false, lunge: 255, sfx: "punchFast"
      },
      kick: {
        name: "플레임 어퍼컷",
        shortLabel: "화염어퍼",
        dmg: 16, range: 164, dur: 0.33, hitAt: 0.10, hitEnd: 0.22,
        knock: 102, superGain: 17, heavy: true, lunge: 330, lift: true, sfx: "uppercut"
      },
      hadoken: {
        name: "파이어 부메랑",
        shortLabel: "부메랑",
        dmg: 12, range: 0, dur: 0.34, hitAt: 0.12, hitEnd: 0.17,
        knock: 50, superGain: 12, heavy: false,
        projectile: { kind: "boomerang", speed: 720, radius: 25, color: "#ff9f43", returnable: true },
        sfx: "boomerang"
      },
      super: {
        name: "인페르노 메가 어퍼",
        shortLabel: "인페르노",
        dmg: 37, range: 360, dur: 0.74, hitAt: 0.20, hitEnd: 0.62,
        knock: 160, superGain: 0, heavy: true, invincible: true, lunge: 470,
        superKind: "infernoUpper", sfx: "superStomp"
      }
    }
  },
  {
    id: "ballerina",
    name: "오데트 (발레리나)",
    shortName: "오데트",
    style: "컴뱃 발레",
    archetype: "sprite",
    sprite: {
      key: "ballerina",
      idleSrc: "./assets/fighters/ballerina_idle.png?v=6.0.0",
      attackSrc: "./assets/fighters/ballerina_attack.png?v=6.0.0",
      height: 174,
      attackHeight: 146,
      idleOffsetX: -14,
      attackOffsetX: 28,
      attackLiftY: -24,
      idleStyle: "graceful",
      vfxStyle: "swanFinale"
    },
    emoji: "🩰",
    tagline: "공중 비상 회전발차기 & 홍련 깃털검무 · 흑조의 무희",
    stats: { power: 4, speed: 5, range: 5 },
    maxHp: 170,
    moveSpeed: 262,
    dodgeSpeed: 820,
    dodgeDur: 0.22,
    dodgeStyle: "hopStep",
    jumpVel: -865,
    gravity: 2180,
    palette: {
      primary: "#b31237",
      secondary: "#1e1a24",
      accent: "#f7c948",
      glove: "#ff4757",
      skin: "#eab68d",
      hair: "#1a1820",
      energy: "#ff4757",
      superColor: "#ffd32a"
    },
    altPalette: {
      primary: "#6c5ce7",
      secondary: "#130f40",
      accent: "#00f5ff",
      glove: "#a29bfe",
      skin: "#eab68d",
      hair: "#2d3436",
      energy: "#a29bfe",
      superColor: "#00f5ff"
    },
    moves: {
      jab: {
        name: "포인테 연속차기",
        shortLabel: "포인테킥",
        dmg: 7, range: 154, dur: 0.19, hitAt: 0.06, hitEnd: 0.14,
        knock: 38, superGain: 10, heavy: false, lunge: 255, sfx: "kickWhoosh"
      },
      kick: {
        name: "그랑 주테 비상각",
        shortLabel: "비상각",
        dmg: 15, range: 198, dur: 0.33, hitAt: 0.10, hitEnd: 0.23,
        knock: 92, superGain: 17, heavy: true, lunge: 390, aerial: true, sfx: "spinKick"
      },
      hadoken: {
        name: "홍련 깃털 칼날",
        shortLabel: "깃털칼날",
        dmg: 11, range: 0, dur: 0.32, hitAt: 0.11, hitEnd: 0.17,
        knock: 52, superGain: 12, heavy: false,
        projectile: { kind: "petalBlade", speed: 790, radius: 26, color: "#ff4757" },
        sfx: "windSlash"
      },
      super: {
        name: "흑조 피날레 왈츠",
        shortLabel: "흑조왈츠",
        dmg: 36, range: 390, dur: 0.74, hitAt: 0.16, hitEnd: 0.60,
        knock: 150, superGain: 0, heavy: true, invincible: true, lunge: 495,
        superKind: "swanFinale", sfx: "superWind"
      }
    }
  },
  {
    id: "panda",
    name: "포우 (쿵푸 팬더)",
    shortName: "포우",
    style: "태극 쿵푸",
    archetype: "sprite",
    sprite: {
      key: "panda",
      idleSrc: "./assets/fighters/panda_idle.png?v=6.0.0",
      attackSrc: "./assets/fighters/panda_attack.png?v=6.0.0",
      height: 168,
      attackHeight: 168,
      idleOffsetX: 11,
      attackOffsetX: 24,
      idleStyle: "grounded",
      vfxStyle: "taijiBeam"
    },
    emoji: "🐼",
    tagline: "태극 기공 장풍 & 묵직한 철산고 · 대사부 쿵푸 마스터",
    stats: { power: 5, speed: 3, range: 4 },
    maxHp: 192,
    moveSpeed: 215,
    dodgeSpeed: 690,
    dodgeDur: 0.26,
    dodgeStyle: "step",
    jumpVel: -745,
    gravity: 2360,
    palette: {
      primary: "#222630",
      secondary: "#eef2f7",
      accent: "#e84118",
      glove: "#18dcff",
      skin: "#eef2f7",
      hair: "#1a1d24",
      energy: "#18dcff",
      superColor: "#00f5ff"
    },
    altPalette: {
      primary: "#8c1d40",
      secondary: "#f7f1e3",
      accent: "#ffd32a",
      glove: "#ffa502",
      skin: "#f7f1e3",
      hair: "#2d141c",
      energy: "#ffa502",
      superColor: "#ffd32a"
    },
    moves: {
      jab: {
        name: "태극 장저",
        shortLabel: "태극장저",
        dmg: 8, range: 142, dur: 0.21, hitAt: 0.07, hitEnd: 0.14,
        knock: 38, superGain: 10, heavy: false, lunge: 220, sfx: "whoosh"
      },
      kick: {
        name: "강철 철산고",
        shortLabel: "철산고",
        dmg: 16, range: 170, dur: 0.35, hitAt: 0.12, hitEnd: 0.23,
        knock: 104, superGain: 17, heavy: true, lunge: 335, sfx: "punchHeavy"
      },
      hadoken: {
        name: "태극 기공파",
        shortLabel: "태극기공",
        dmg: 12, range: 0, dur: 0.35, hitAt: 0.13, hitEnd: 0.18,
        knock: 56, superGain: 12, heavy: false,
        projectile: { kind: "chiWave", speed: 715, radius: 30, color: "#18dcff" },
        sfx: "hadoken"
      },
      super: {
        name: "진·태극 성진포",
        shortLabel: "태극성진포",
        dmg: 37, range: 460, dur: 0.74, hitAt: 0.22, hitEnd: 0.60,
        knock: 152, superGain: 0, heavy: true, invincible: true,
        superKind: "taijiBeam", sfx: "super"
      }
    }
  },
  {
    id: "taekwon",
    name: "건우 (태권도)",
    shortName: "건우",
    style: "정통 태권도",
    archetype: "sprite",
    sprite: {
      key: "taekwon",
      idleSrc: "./assets/fighters/taekwon_idle.png?v=6.0.0",
      attackSrc: "./assets/fighters/taekwon_attack.png?v=6.0.0",
      height: 178,
      attackHeight: 178,
      idleOffsetX: 12,
      attackOffsetX: 42,
      idleStyle: "agile",
      vfxStyle: "dragonCyclone"
    },
    emoji: "🥋",
    tagline: "전광석화 옆차기 & 720° 천지회오리 · 국가대표 사범",
    stats: { power: 4, speed: 5, range: 5 },
    maxHp: 174,
    moveSpeed: 254,
    dodgeSpeed: 775,
    dodgeDur: 0.23,
    dodgeStyle: "hopStep",
    jumpVel: -825,
    gravity: 2300,
    palette: {
      primary: "#f4f6fc",
      secondary: "#1e272e",
      accent: "#00a8ff",
      glove: "#0097e6",
      skin: "#f0be8d",
      hair: "#1a1c22",
      energy: "#18dcff",
      superColor: "#00f5ff"
    },
    altPalette: {
      primary: "#2f3542",
      secondary: "#ff4757",
      accent: "#ffd32a",
      glove: "#ff4757",
      skin: "#f0be8d",
      hair: "#2d3436",
      energy: "#ff6b81",
      superColor: "#ffa502"
    },
    moves: {
      jab: {
        name: "번개 앞차기",
        shortLabel: "앞차기",
        dmg: 7, range: 156, dur: 0.19, hitAt: 0.06, hitEnd: 0.14,
        knock: 42, superGain: 10, heavy: false, lunge: 250, sfx: "kickWhoosh"
      },
      kick: {
        name: "540° 돌려차기",
        shortLabel: "회전킥",
        dmg: 15, range: 198, dur: 0.34, hitAt: 0.11, hitEnd: 0.23,
        knock: 90, superGain: 17, heavy: true, lunge: 365, aerial: true, sfx: "spinKick"
      },
      hadoken: {
        name: "나래 선풍각",
        shortLabel: "선풍각",
        dmg: 11, range: 0, dur: 0.33, hitAt: 0.12, hitEnd: 0.17,
        knock: 56, superGain: 12, heavy: false,
        projectile: { kind: "windCrescent", speed: 770, radius: 28, color: "#18dcff" },
        sfx: "windSlash"
      },
      super: {
        name: "720° 천지회오리",
        shortLabel: "천지회오리",
        dmg: 36, range: 370, dur: 0.72, hitAt: 0.16, hitEnd: 0.60,
        knock: 148, superGain: 0, heavy: true, invincible: true, lunge: 520,
        superKind: "dragonCyclone", sfx: "superWind"
      }
    }
  },
  {
    id: "tigerking",
    name: "타이거 킹 (레슬러)",
    shortName: "타이거킹",
    style: "파워 레슬링",
    archetype: "sprite",
    sprite: {
      key: "tigerking",
      idleSrc: "./assets/fighters/tigerking_idle.png?v=6.0.0",
      attackSrc: "./assets/fighters/tigerking_attack.png?v=6.0.0",
      height: 184,
      attackHeight: 180,
      idleOffsetX: 13,
      attackOffsetX: 28,
      idleStyle: "heavy",
      vfxStyle: "championSplash"
    },
    emoji: "🐯",
    tagline: "버닝 래리어트 & 백수의 포효 · 무적의 맹호 챔피언",
    stats: { power: 5, speed: 4, range: 4 },
    maxHp: 195,
    moveSpeed: 238,
    dodgeSpeed: 760,
    dodgeDur: 0.24,
    dodgeStyle: "feralDash",
    jumpVel: -790,
    gravity: 2340,
    palette: {
      primary: "#f39c12",
      secondary: "#1e1e1e",
      accent: "#ff3838",
      glove: "#ff4757",
      skin: "#f39c12",
      hair: "#2c2c2c",
      energy: "#ff9f1a",
      superColor: "#ff3838"
    },
    altPalette: {
      primary: "#ecf0f1",
      secondary: "#2c3e50",
      accent: "#1e90ff",
      glove: "#00d2d3",
      skin: "#dfe4ea",
      hair: "#1e272e",
      energy: "#18dcff",
      superColor: "#00f5ff"
    },
    moves: {
      jab: {
        name: "맹호 클로 찹",
        shortLabel: "맹호찹",
        dmg: 8, range: 146, dur: 0.20, hitAt: 0.06, hitEnd: 0.14,
        knock: 38, superGain: 11, heavy: false, lunge: 270, sfx: "clawSlash"
      },
      kick: {
        name: "버닝 래리어트",
        shortLabel: "래리어트",
        dmg: 17, range: 188, dur: 0.34, hitAt: 0.11, hitEnd: 0.23,
        knock: 108, superGain: 17, heavy: true, lunge: 435, pounce: true, sfx: "punchHeavy"
      },
      hadoken: {
        name: "백수의 포효",
        shortLabel: "포효파",
        dmg: 12, range: 0, dur: 0.35, hitAt: 0.12, hitEnd: 0.17,
        knock: 66, superGain: 12, heavy: false,
        projectile: { kind: "roarWave", speed: 745, radius: 34, color: "#ff9f1a" },
        sfx: "roar"
      },
      super: {
        name: "타이거 챔피언 스플래시",
        shortLabel: "챔피언스플래시",
        dmg: 39, range: 390, dur: 0.74, hitAt: 0.16, hitEnd: 0.62,
        knock: 162, superGain: 0, heavy: true, invincible: true, lunge: 520,
        superKind: "championSplash", sfx: "superRoar"
      }
    }
  }
];

export function getCharacterById(id) {
  return CHARACTERS.find(c => c.id === id) || CHARACTERS[0];
}
