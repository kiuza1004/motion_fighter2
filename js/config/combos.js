/**
 * MOTION FIGHTER 2 — 9종 캐릭터별 5종 연계 필살기 (총 45종) & 실시간 모션 체인 추적기 (v6.0.0)
 *
 * [5종 공통 연계 공식 — 모든 프리셋(한손/상반신/전신)·키보드·터치 버튼 공통 지원]
 *   1. 약 → 약 → 강     (jab, jab, kick)        : 고속 연타·돌진 필살기
 *   2. 약 → 강 → 특수   (jab, kick, hadoken)    : 초강력 장풍·원거리 필살기
 *   3. 강 → 강 → 특수   (kick, kick, hadoken)   : 대지 강타·낙뢰·극초필살기
 *   4. 점프 → 강        (jump, kick)            : 공중 강습 필살기
 *   5. 회피 → 약 → 특수 (dodge, jab, hadoken)   : 잔상 카운터 필살기
 */

export const STEP_LABELS_KR = {
  jab: "👊 약",
  kick: "🦵 강",
  hadoken: "🌀 특수",
  jump: "⬆ 점프",
  dodge: "💨 회피"
};

export function normalizeComboStep(action) {
  if (action === "dodgeLeft" || action === "dodgeRight") return "dodge";
  if (action === "jab" || action === "kick" || action === "hadoken" || action === "jump") return action;
  return null;
}

export const CHARACTER_COMBOS = {
  elena: [
    {
      id: "elena_c1",
      seq: ["jab", "jab", "kick"],
      emoji: "🪭",
      name: "비취 연풍참",
      desc: "부채 2연격 직후 비취색 열풍으로 적을 쓸어버리는 3연참!",
      baseMove: "kick",
      dmg: 22, range: 215, dur: 0.40, hitAt: 0.09, hitEnd: 0.28, knock: 104, lunge: 390,
      color: "#1dd1a1", vfxKind: "tornadoRush", sfx: "windSlash", superGain: 14
    },
    {
      id: "elena_c2",
      seq: ["jab", "kick", "hadoken"],
      emoji: "🍃",
      name: "쌍룡 풍진파",
      desc: "황금 부채에서 초고속 비취 바람칼날 2연사!",
      baseMove: "hadoken",
      dmg: 21, range: 0, dur: 0.38, hitAt: 0.11, hitEnd: 0.20, knock: 88, lunge: 130,
      color: "#00f5d4", vfxKind: "doubleProj",
      projectile: { kind: "jadeFanWave", speed: 830, radius: 34, color: "#1dd1a1", count: 2 },
      sfx: "windSlash", superGain: 14
    },
    {
      id: "elena_c3",
      seq: ["kick", "kick", "hadoken"],
      emoji: "🌪️",
      name: "태풍 와류진",
      desc: "거대한 비취색 태풍 와류로 전방 전체를 휩쓰는 대지 강타!",
      baseMove: "super",
      dmg: 26, range: 370, dur: 0.48, hitAt: 0.13, hitEnd: 0.36, knock: 128, lunge: 310,
      color: "#1dd1a1", vfxKind: "tornadoRush", sfx: "superWind", superGain: 15
    },
    {
      id: "elena_c4",
      seq: ["jump", "kick"],
      emoji: "🕊️",
      name: "비연 선풍격",
      desc: "공중 도약 후 우아하게 급강하하며 베어내는 부채 강습!",
      baseMove: "kick",
      dmg: 21, range: 225, dur: 0.40, hitAt: 0.09, hitEnd: 0.28, knock: 102, lunge: 440,
      color: "#f7c948", vfxKind: "risingWave", sfx: "spinKick", superGain: 13
    },
    {
      id: "elena_c5",
      seq: ["dodge", "jab", "hadoken"],
      emoji: "✨",
      name: "환영 질풍섬",
      desc: "바람 스텝 회피 직후 적을 관통하는 황금 비취 일섬파!",
      baseMove: "super",
      dmg: 27, range: 410, dur: 0.46, hitAt: 0.11, hitEnd: 0.34, knock: 132, lunge: 360,
      color: "#00f5d4", vfxKind: "beamBurst", sfx: "justGuard", superGain: 16
    }
  ],

  haruka: [
    {
      id: "haruka_c1",
      seq: ["jab", "jab", "kick"],
      emoji: "🥷",
      name: "영영 3연섬",
      desc: "보라빛 잔상과 함께 3연속 쿠나이 난무 돌격!",
      baseMove: "super",
      dmg: 23, range: 210, dur: 0.38, hitAt: 0.08, hitEnd: 0.28, knock: 106, lunge: 470,
      color: "#a55eea", vfxKind: "rushFlurry", sfx: "clawSlash", superGain: 15
    },
    {
      id: "haruka_c2",
      seq: ["jab", "kick", "hadoken"],
      emoji: "🗡️",
      name: "폭풍 쿠나이 난사",
      desc: "초고속 홍련 쿠나이를 3연속 투척해 원거리 봉쇄!",
      baseMove: "hadoken",
      dmg: 21, range: 0, dur: 0.36, hitAt: 0.10, hitEnd: 0.20, knock: 82, lunge: 110,
      color: "#ff4757", vfxKind: "doubleProj",
      projectile: { kind: "kunai", speed: 920, radius: 24, color: "#ff4757", count: 3 },
      sfx: "whoosh", superGain: 14
    },
    {
      id: "haruka_c3",
      seq: ["kick", "kick", "hadoken"],
      emoji: "🔥",
      name: "홍련 뇌격인",
      desc: "붉은 스카프 섬광을 두르고 전방을 관통하는 비술 일격!",
      baseMove: "super",
      dmg: 26, range: 360, dur: 0.44, hitAt: 0.11, hitEnd: 0.32, knock: 126, lunge: 520,
      color: "#ee5253", vfxKind: "beamBurst", sfx: "superRush", superGain: 15
    },
    {
      id: "haruka_c4",
      seq: ["jump", "kick"],
      emoji: "🦅",
      name: "비천 낙하참",
      desc: "공중 도약에서 번개처럼 꽂아 넣는 쿠나이 급강하 돌격!",
      baseMove: "kick",
      dmg: 21, range: 230, dur: 0.38, hitAt: 0.08, hitEnd: 0.28, knock: 108, lunge: 510,
      color: "#ff4757", vfxKind: "risingWave", sfx: "spinKick", superGain: 14
    },
    {
      id: "haruka_c5",
      seq: ["dodge", "jab", "hadoken"],
      emoji: "🌑",
      name: "분신 암습 일섬",
      desc: "그림자 회피 직후 사각에서 베어 가르는 치명적 닌자 카운터!",
      baseMove: "super",
      dmg: 28, range: 390, dur: 0.44, hitAt: 0.10, hitEnd: 0.32, knock: 138, lunge: 560,
      color: "#a55eea", vfxKind: "beamBurst", sfx: "justGuard", superGain: 16
    }
  ],

  valkyria: [
    {
      id: "valk_c1",
      seq: ["jab", "jab", "kick"],
      emoji: "⚡",
      name: "발키리 더블 브레이크",
      desc: "강철 잽 연타 후 황금빛 폭발 스트레이트 피니시!",
      baseMove: "super",
      dmg: 25, range: 205, dur: 0.42, hitAt: 0.09, hitEnd: 0.30, knock: 118, lunge: 430,
      color: "#ffd32a", vfxKind: "rushFlurry", sfx: "superRush", superGain: 15
    },
    {
      id: "valk_c2",
      seq: ["jab", "kick", "hadoken"],
      emoji: "💥",
      name: "골든 소닉 블래스트",
      desc: "초압축 황금 충격파 2연속 발사!",
      baseMove: "hadoken",
      dmg: 22, range: 210, dur: 0.38, hitAt: 0.10, hitEnd: 0.24, knock: 102, lunge: 460,
      color: "#ffd32a", vfxKind: "doubleProj",
      projectile: { kind: "goldShock", speed: 790, radius: 32, color: "#ffd32a", count: 2, maxDist: 400 },
      sfx: "punchHeavy", superGain: 14
    },
    {
      id: "valk_c3",
      seq: ["kick", "kick", "hadoken"],
      emoji: "🏆",
      name: "챔피언 그랜드 슬램",
      desc: "헤비급 여왕의 모든 체중을 실어 링을 울리는 대지 강타!",
      baseMove: "kick",
      dmg: 28, range: 230, dur: 0.46, hitAt: 0.14, hitEnd: 0.32, knock: 146, lunge: 410,
      color: "#ff9f43", vfxKind: "groundSlam", sfx: "hitHeavy", superGain: 15
    },
    {
      id: "valk_c4",
      seq: ["jump", "kick"],
      emoji: "☄️",
      name: "슈퍼맨 메테오 펀치",
      desc: "공중 도약에서 전속력으로 꽂아 넣는 황금 강타 스트레이트!",
      baseMove: "kick",
      dmg: 23, range: 220, dur: 0.40, hitAt: 0.09, hitEnd: 0.28, knock: 122, lunge: 470,
      color: "#ffd32a", vfxKind: "risingWave", sfx: "uppercut", superGain: 14
    },
    {
      id: "valk_c5",
      seq: ["dodge", "jab", "hadoken"],
      emoji: "👑",
      name: "발할라 카운터 크로스",
      desc: "위빙 회피 직후 폭발하는 챔피언 황금 카운터 크로스!",
      baseMove: "super",
      dmg: 29, range: 340, dur: 0.46, hitAt: 0.11, hitEnd: 0.34, knock: 152, lunge: 490,
      color: "#ffa502", vfxKind: "groundSlam", sfx: "justGuard", superGain: 16
    }
  ],

  mage: [
    {
      id: "mage_c1",
      seq: ["jab", "jab", "kick"],
      emoji: "🔮",
      name: "아케인 체인 볼트",
      desc: "스파크 연타 직후 수정 지팡이에서 3연쇄 전격 작렬!",
      baseMove: "kick",
      dmg: 23, range: 280, dur: 0.42, hitAt: 0.10, hitEnd: 0.28, knock: 102, lunge: 120, strikeOffset: 180,
      color: "#a29bfe", vfxKind: "thunderBurst", sfx: "thunder", superGain: 14
    },
    {
      id: "mage_c2",
      seq: ["jab", "kick", "hadoken"],
      emoji: "⚡",
      name: "트리플 라이트닝 노바",
      desc: "고압 아케인 전격탄을 3연속으로 난사하는 원거리 폭격!",
      baseMove: "hadoken",
      dmg: 21, range: 0, dur: 0.40, hitAt: 0.11, hitEnd: 0.22, knock: 88, lunge: 60,
      color: "#00f5ff", vfxKind: "doubleProj",
      projectile: { kind: "arcaneBolt", speed: 860, radius: 30, color: "#00f5ff", count: 3 },
      sfx: "fireball", superGain: 14
    },
    {
      id: "mage_c3",
      seq: ["kick", "kick", "hadoken"],
      emoji: "🌩️",
      name: "제우스 천벌 뇌우",
      desc: "하늘을 가르는 초대형 자청색 번개 기둥 연속 낙하!",
      baseMove: "super",
      dmg: 27, range: 430, dur: 0.48, hitAt: 0.14, hitEnd: 0.36, knock: 132, lunge: 0,
      color: "#00f5ff", vfxKind: "thunderBurst", sfx: "superMeteor", superGain: 16
    },
    {
      id: "mage_c4",
      seq: ["jump", "kick"],
      emoji: "☄️",
      name: "스타폴 아케인 드롭",
      desc: "공중 부양에서 지상을 향해 수정 마력 폭풍 투하!",
      baseMove: "kick",
      dmg: 22, range: 260, dur: 0.42, hitAt: 0.10, hitEnd: 0.28, knock: 112, lunge: 210,
      color: "#a29bfe", vfxKind: "groundSlam", sfx: "magicSpark", superGain: 14
    },
    {
      id: "mage_c5",
      seq: ["dodge", "jab", "hadoken"],
      emoji: "🌌",
      name: "공간 왜곡 카운터 빔",
      desc: "순간이동 회피 직후 시공간을 가르는 아케인 관통 광선!",
      baseMove: "super",
      dmg: 28, range: 440, dur: 0.46, hitAt: 0.11, hitEnd: 0.34, knock: 138, lunge: 160,
      color: "#00f5ff", vfxKind: "beamBurst", sfx: "blink", superGain: 16
    }
  ],

  roo: [
    {
      id: "roo_c1",
      seq: ["jab", "jab", "kick"],
      emoji: "🔥",
      name: "아웃백 파이어 어퍼",
      desc: "초고속 원투 직후 불꽃을 두르고 치솟는 승룡 어퍼컷!",
      baseMove: "kick",
      dmg: 24, range: 205, dur: 0.40, hitAt: 0.09, hitEnd: 0.28, knock: 118, lunge: 390,
      color: "#ff6b2b", vfxKind: "risingWave", sfx: "uppercut", superGain: 15
    },
    {
      id: "roo_c2",
      seq: ["jab", "kick", "hadoken"],
      emoji: "🪃",
      name: "트윈 파이어 부메랑",
      desc: "돌아오는 화염 부메랑 2개를 연속 투척해 사방 봉쇄!",
      baseMove: "hadoken",
      dmg: 21, range: 0, dur: 0.38, hitAt: 0.11, hitEnd: 0.20, knock: 86, lunge: 140,
      color: "#ff9f43", vfxKind: "doubleProj",
      projectile: { kind: "boomerang", speed: 800, radius: 28, color: "#ff9f43", count: 2, returnable: true },
      sfx: "boomerang", superGain: 14
    },
    {
      id: "roo_c3",
      seq: ["kick", "kick", "hadoken"],
      emoji: "🌋",
      name: "볼케이노 스프링 슬램",
      desc: "강력한 뒷다리 반동으로 대지를 뒤흔드는 화염 충격 강타!",
      baseMove: "super",
      dmg: 27, range: 320, dur: 0.46, hitAt: 0.13, hitEnd: 0.34, knock: 142, lunge: 430,
      color: "#ff4757", vfxKind: "groundSlam", sfx: "superStomp", superGain: 15
    },
    {
      id: "roo_c4",
      seq: ["jump", "kick"],
      emoji: "🦘",
      name: "스카이 하이 드롭 어퍼",
      desc: "스프링 도약 최고점에서 폭발하는 공중 화염 강습!",
      baseMove: "kick",
      dmg: 22, range: 220, dur: 0.40, hitAt: 0.09, hitEnd: 0.28, knock: 118, lunge: 460,
      color: "#ffd32a", vfxKind: "risingWave", sfx: "tailKick", superGain: 14
    },
    {
      id: "roo_c5",
      seq: ["dodge", "jab", "hadoken"],
      emoji: "⚡",
      name: "카운터 블레이즈 크로스",
      desc: "스프링 회피 직후 화염 장갑으로 꿰뚫는 초속 카운터!",
      baseMove: "super",
      dmg: 28, range: 360, dur: 0.46, hitAt: 0.11, hitEnd: 0.34, knock: 146, lunge: 490,
      color: "#ff9f43", vfxKind: "rushFlurry", sfx: "justGuard", superGain: 16
    }
  ],

  ballerina: [
    {
      id: "bal_c1",
      seq: ["jab", "jab", "kick"],
      emoji: "🩰",
      name: "피루엣 3연 각무",
      desc: "우아한 3회전 연속 발차기로 적을 공중으로 띄우는 검무!",
      baseMove: "kick",
      dmg: 23, range: 220, dur: 0.40, hitAt: 0.08, hitEnd: 0.28, knock: 108, lunge: 430,
      color: "#ff4757", vfxKind: "tornadoRush", sfx: "spinKick", superGain: 14
    },
    {
      id: "bal_c2",
      seq: ["jab", "kick", "hadoken"],
      emoji: "🪶",
      name: "홍련 깃털 폭우",
      desc: "날카로운 홍련 깃털 칼날을 3연속으로 쏟아내는 원거리 연사!",
      baseMove: "hadoken",
      dmg: 21, range: 0, dur: 0.36, hitAt: 0.10, hitEnd: 0.20, knock: 86, lunge: 130,
      color: "#ff4757", vfxKind: "doubleProj",
      projectile: { kind: "petalBlade", speed: 880, radius: 28, color: "#ff4757", count: 3 },
      sfx: "windSlash", superGain: 14
    },
    {
      id: "bal_c3",
      seq: ["kick", "kick", "hadoken"],
      emoji: "🌹",
      name: "블랙 스완 크레센도",
      desc: "붉은 깃털 회오리를 일으키며 전방을 갈라버리는 피날레 강타!",
      baseMove: "super",
      dmg: 26, range: 370, dur: 0.46, hitAt: 0.12, hitEnd: 0.34, knock: 130, lunge: 460,
      color: "#ffd32a", vfxKind: "tornadoRush", sfx: "superWind", superGain: 15
    },
    {
      id: "bal_c4",
      seq: ["jump", "kick"],
      emoji: "🦢",
      name: "그랑 주테 유성각",
      desc: "하늘을 가로지르는 완벽한 발레 도약 스플릿 강습 킥!",
      baseMove: "kick",
      dmg: 22, range: 245, dur: 0.38, hitAt: 0.08, hitEnd: 0.28, knock: 114, lunge: 520,
      color: "#ff4757", vfxKind: "risingWave", sfx: "spinKick", superGain: 14
    },
    {
      id: "bal_c5",
      seq: ["dodge", "jab", "hadoken"],
      emoji: "💫",
      name: "황금 앙코르 일섬",
      desc: "우아한 스텝 회피 직후 황금 궤적으로 베어내는 카운터 일섬!",
      baseMove: "super",
      dmg: 27, range: 400, dur: 0.44, hitAt: 0.10, hitEnd: 0.32, knock: 136, lunge: 510,
      color: "#ffd32a", vfxKind: "beamBurst", sfx: "justGuard", superGain: 16
    }
  ],

  panda: [
    {
      id: "panda_c1",
      seq: ["jab", "jab", "kick"],
      emoji: "☯️",
      name: "태극 연환장",
      desc: "부드러운 장저 2연격 후 강력한 철산고 기공 파열!",
      baseMove: "kick",
      dmg: 24, range: 200, dur: 0.42, hitAt: 0.10, hitEnd: 0.28, knock: 118, lunge: 380,
      color: "#18dcff", vfxKind: "risingWave", sfx: "punchHeavy", superGain: 15
    },
    {
      id: "panda_c2",
      seq: ["jab", "kick", "hadoken"],
      emoji: "🌊",
      name: "쌍극 기공파",
      desc: "거대한 청백색 태극 기공 충격파를 2연속 발사!",
      baseMove: "hadoken",
      dmg: 22, range: 0, dur: 0.40, hitAt: 0.12, hitEnd: 0.20, knock: 92, lunge: 110,
      color: "#18dcff", vfxKind: "doubleProj",
      projectile: { kind: "chiWave", speed: 800, radius: 34, color: "#18dcff", count: 2 },
      sfx: "hadoken", superGain: 14
    },
    {
      id: "panda_c3",
      seq: ["kick", "kick", "hadoken"],
      emoji: "⛰️",
      name: "태산 대지 진각",
      desc: "무림 대사부의 기운을 모아 바닥을 강타하는 초중량 충격파!",
      baseMove: "super",
      dmg: 28, range: 350, dur: 0.48, hitAt: 0.14, hitEnd: 0.36, knock: 146, lunge: 280,
      color: "#00f5ff", vfxKind: "groundSlam", sfx: "super", superGain: 16
    },
    {
      id: "panda_c4",
      seq: ["jump", "kick"],
      emoji: "🐼",
      name: "천강 팬더 프레스",
      desc: "공중 도약에서 묵직한 기공과 함께 내려찍는 대지 강습!",
      baseMove: "kick",
      dmg: 23, range: 215, dur: 0.42, hitAt: 0.10, hitEnd: 0.28, knock: 124, lunge: 420,
      color: "#18dcff", vfxKind: "groundSlam", sfx: "hitHeavy", superGain: 14
    },
    {
      id: "panda_c5",
      seq: ["dodge", "jab", "hadoken"],
      emoji: "💠",
      name: "무극 반격 기공포",
      desc: "적의 공격을 흘린 직후 전방을 관통하는 극대 태극 빔!",
      baseMove: "super",
      dmg: 28, range: 430, dur: 0.46, hitAt: 0.11, hitEnd: 0.34, knock: 142, lunge: 260,
      color: "#00f5ff", vfxKind: "beamBurst", sfx: "justGuard", superGain: 16
    }
  ],

  taekwon: [
    {
      id: "tkd_c1",
      seq: ["jab", "jab", "kick"],
      emoji: "🦵",
      name: "삼단 번개 연차기",
      desc: "눈 깜짝할 사이 3연속 하이킥으로 적을 날려버리는 국가대표 콤보!",
      baseMove: "kick",
      dmg: 23, range: 225, dur: 0.40, hitAt: 0.08, hitEnd: 0.28, knock: 112, lunge: 420,
      color: "#18dcff", vfxKind: "tornadoRush", sfx: "spinKick", superGain: 14
    },
    {
      id: "tkd_c2",
      seq: ["jab", "kick", "hadoken"],
      emoji: "🌀",
      name: "쌍풍 나래참",
      desc: "초고속 푸른 선풍 바람칼날을 연속 2발 발사!",
      baseMove: "hadoken",
      dmg: 21, range: 0, dur: 0.36, hitAt: 0.10, hitEnd: 0.20, knock: 88, lunge: 130,
      color: "#18dcff", vfxKind: "doubleProj",
      projectile: { kind: "windCrescent", speed: 850, radius: 32, color: "#18dcff", count: 2 },
      sfx: "windSlash", superGain: 14
    },
    {
      id: "tkd_c3",
      seq: ["kick", "kick", "hadoken"],
      emoji: "🌪️",
      name: "청룡 승천 회오리",
      desc: "거대한 푸른 태권도 토네이도로 전방 적을 휩쓰는 회전 강타!",
      baseMove: "super",
      dmg: 26, range: 370, dur: 0.46, hitAt: 0.12, hitEnd: 0.34, knock: 134, lunge: 450,
      color: "#00f5ff", vfxKind: "tornadoRush", sfx: "superWind", superGain: 15
    },
    {
      id: "tkd_c4",
      seq: ["jump", "kick"],
      emoji: "⚡",
      name: "유성 내려차기",
      desc: "공중 최고점에서 수직으로 내리꽂는 번개 찍기 발차기!",
      baseMove: "kick",
      dmg: 22, range: 235, dur: 0.38, hitAt: 0.08, hitEnd: 0.28, knock: 116, lunge: 480,
      color: "#ffd32a", vfxKind: "risingWave", sfx: "kickWhoosh", superGain: 14
    },
    {
      id: "tkd_c5",
      seq: ["dodge", "jab", "hadoken"],
      emoji: "💨",
      name: "질풍 뒤돌려 일섬",
      desc: "가벼운 스텝 회피 직후 적의 빈틈을 꿰뚫는 초속 선풍각!",
      baseMove: "super",
      dmg: 27, range: 400, dur: 0.44, hitAt: 0.10, hitEnd: 0.32, knock: 138, lunge: 510,
      color: "#18dcff", vfxKind: "beamBurst", sfx: "justGuard", superGain: 16
    }
  ],

  tigerking: [
    {
      id: "tking_c1",
      seq: ["jab", "jab", "kick"],
      emoji: "🐯",
      name: "맹호 연타 래리어트",
      desc: "양손 클로 찹 직후 링을 가로지르는 폭풍 래리어트 돌격!",
      baseMove: "super",
      dmg: 25, range: 220, dur: 0.42, hitAt: 0.09, hitEnd: 0.30, knock: 124, lunge: 470,
      color: "#ff9f1a", vfxKind: "rushFlurry", sfx: "punchHeavy", superGain: 15
    },
    {
      id: "tking_c2",
      seq: ["jab", "kick", "hadoken"],
      emoji: "📢",
      name: "쌍룡 백수 포효파",
      desc: "고막을 울리는 맹호 초음파 포효를 2연속으로 발사!",
      baseMove: "hadoken",
      dmg: 22, range: 0, dur: 0.38, hitAt: 0.11, hitEnd: 0.20, knock: 96, lunge: 130,
      color: "#ff9f1a", vfxKind: "doubleProj",
      projectile: { kind: "roarWave", speed: 820, radius: 36, color: "#ff9f1a", count: 2 },
      sfx: "roar", superGain: 14
    },
    {
      id: "tking_c3",
      seq: ["kick", "kick", "hadoken"],
      emoji: "💥",
      name: "챔피언 타이거 밤",
      desc: "챔피언 벨트의 투혼을 실어 대지를 부수는 초중량 강타!",
      baseMove: "super",
      dmg: 29, range: 320, dur: 0.48, hitAt: 0.14, hitEnd: 0.34, knock: 152, lunge: 430,
      color: "#ff3838", vfxKind: "groundSlam", sfx: "superRoar", superGain: 16
    },
    {
      id: "tking_c4",
      seq: ["jump", "kick"],
      emoji: "🔥",
      name: "플라잉 타이거 스플래시",
      desc: "공중 도약에서 전속력으로 덮치는 프로레슬링 다이빙 강습!",
      baseMove: "kick",
      dmg: 24, range: 235, dur: 0.42, hitAt: 0.09, hitEnd: 0.28, knock: 130, lunge: 510,
      color: "#f39c12", vfxKind: "risingWave", sfx: "roarShort", superGain: 14
    },
    {
      id: "tking_c5",
      seq: ["dodge", "jab", "hadoken"],
      emoji: "👑",
      name: "혈풍 맹호 카운터",
      desc: "야수의 회피 직후 적을 관통하는 황금·적색 맹호 X참격!",
      baseMove: "super",
      dmg: 29, range: 390, dur: 0.46, hitAt: 0.10, hitEnd: 0.34, knock: 152, lunge: 560,
      color: "#ff4757", vfxKind: "beamBurst", sfx: "superRoar", superGain: 16
    }
  ]
};

export function getCharacterCombos(charId) {
  return CHARACTER_COMBOS[charId] || CHARACTER_COMBOS.elena;
}

export function formatComboSeq(seq) {
  return seq.map(s => STEP_LABELS_KR[s] || s).join(" → ");
}

/**
 * 실시간 모션 연계 체인 추적기 (전투 엔진 & 모션 테스트 화면 공용)
 * - 각 입력 간 최대 2.5초(windowMs) 이내에 이어서 수행하면 자동으로 캐릭터 고유 연계 필살기 매칭!
 */
export class ComboChainTracker {
  constructor(windowMs = 2500, cooldownMs = 1400) {
    this.windowMs = windowMs;
    this.cooldownMs = cooldownMs;
    this.buffer = [];
    this.lastComboTime = -99999;
  }

  reset() {
    this.buffer = [];
    this.lastComboTime = -99999;
  }

  push(charId, rawAction, nowMs) {
    const step = normalizeComboStep(rawAction);
    if (!step) return null;

    if (this.buffer.length > 0 && (nowMs - this.buffer[this.buffer.length - 1].t > this.windowMs)) {
      this.buffer = [];
    }
    this.buffer.push({ step, t: nowMs });
    if (this.buffer.length > 5) this.buffer.shift();

    if (nowMs - this.lastComboTime < this.cooldownMs) return null;

    const combos = getCharacterCombos(charId);
    const steps = this.buffer.map(b => b.step);

    const sorted = [...combos].sort((a, b) => b.seq.length - a.seq.length);
    for (const combo of sorted) {
      const len = combo.seq.length;
      if (steps.length < len) continue;
      let ok = true;
      for (let i = 0; i < len; i++) {
        if (steps[steps.length - len + i] !== combo.seq[i]) {
          ok = false;
          break;
        }
      }
      if (ok) {
        this.lastComboTime = nowMs;
        this.buffer = [];
        return combo;
      }
    }
    return null;
  }

  getMatchedPrefixLen(seq, nowMs) {
    if (this.buffer.length === 0) return 0;
    if (nowMs - this.buffer[this.buffer.length - 1].t > this.windowMs) return 0;
    const steps = this.buffer.map(b => b.step);
    const maxLen = Math.min(steps.length, seq.length - 1);
    for (let len = maxLen; len >= 1; len--) {
      let ok = true;
      for (let i = 0; i < len; i++) {
        if (steps[steps.length - len + i] !== seq[i]) {
          ok = false;
          break;
        }
      }
      if (ok) return len;
    }
    return 0;
  }

  getActiveSteps(nowMs) {
    if (this.buffer.length === 0) return [];
    if (nowMs - this.buffer[this.buffer.length - 1].t > this.windowMs) return [];
    return this.buffer.map(b => b.step);
  }
}
