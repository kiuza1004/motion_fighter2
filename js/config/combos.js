/**
 * MOTION FIGHTER 2 — 캐릭터별 5종 연계 필살기 (총 45종) & 실시간 모션 체인 추적기 (v5.2.0)
 *
 * [5종 공통 연계 공식 — 모든 프리셋(한손/상반신/전신)·키보드·터치 버튼 공통 지원]
 *   1. 약 → 약 → 강     (jab, jab, kick)        : 고속 연타·돌진 필살기
 *   2. 약 → 강 → 특수   (jab, kick, hadoken)    : 초강력 장풍·원거리 필살기
 *   3. 강 → 강 → 특수   (kick, kick, hadoken)   : 대지 강타·낙뢰 필살기
 *   4. 점프 → 강        (jump, kick)            : 공중 강습 필살기
 *   5. 회피 → 약 → 특수 (dodge, jab, hadoken)   : 잔상 카운터 필살기
 *
 * - 모션캡처 입력 속도를 고려해 단계 간 입력 유지 시간은 넉넉한 2.5초(2500ms)로 설정!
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
  karate: [
    {
      id: "karate_c1",
      seq: ["jab", "jab", "kick"],
      emoji: "🐉",
      name: "승룡 열파",
      desc: "연속 정권 후 상승 어퍼컷과 황금 충격파!",
      baseMove: "kick",
      dmg: 22, range: 195, dur: 0.42, hitAt: 0.10, hitEnd: 0.28, knock: 105, lunge: 380,
      color: "#ffa502", vfxKind: "risingWave", sfx: "uppercut", superGain: 14
    },
    {
      id: "karate_c2",
      seq: ["jab", "kick", "hadoken"],
      emoji: "🔥",
      name: "작열 파동권",
      desc: "초고속 화염 파동구를 연속 2발 발사!",
      baseMove: "hadoken",
      dmg: 20, range: 0, dur: 0.40, hitAt: 0.12, hitEnd: 0.20, knock: 85, lunge: 120,
      color: "#ff6b2b", vfxKind: "doubleProj",
      projectile: { kind: "fireball", speed: 820, radius: 34, color: "#ff6b2b", count: 2 },
      sfx: "hadoken", superGain: 14
    },
    {
      id: "karate_c3",
      seq: ["kick", "kick", "hadoken"],
      emoji: "⚡",
      name: "진공 파동쇄",
      desc: "지면을 가르는 초대형 진공 파동 충격파!",
      baseMove: "super",
      dmg: 25, range: 360, dur: 0.48, hitAt: 0.14, hitEnd: 0.36, knock: 120, lunge: 240,
      color: "#00f5ff", vfxKind: "beamBurst", sfx: "super", superGain: 15
    },
    {
      id: "karate_c4",
      seq: ["jump", "kick"],
      emoji: "🌪️",
      name: "용권 선풍각",
      desc: "공중 회전하며 전방을 휩쓰는 회오리 발차기!",
      baseMove: "kick",
      dmg: 20, range: 215, dur: 0.40, hitAt: 0.09, hitEnd: 0.30, knock: 98, lunge: 430,
      color: "#18dcff", vfxKind: "tornadoRush", sfx: "spinKick", superGain: 13
    },
    {
      id: "karate_c5",
      seq: ["dodge", "jab", "hadoken"],
      emoji: "✨",
      name: "섬광 일섬파",
      desc: "회피 직후 잔상을 남기며 관통 섬광 파동 발사!",
      baseMove: "super",
      dmg: 26, range: 400, dur: 0.46, hitAt: 0.12, hitEnd: 0.34, knock: 125, lunge: 310,
      color: "#ffd32a", vfxKind: "beamBurst", sfx: "justGuard", superGain: 16
    }
  ],

  boxing: [
    {
      id: "boxing_c1",
      seq: ["jab", "jab", "kick"],
      emoji: "⚡",
      name: "라이트닝 뎀프시",
      desc: "눈에 보이지 않는 초고속 4연타 훅 피니시!",
      baseMove: "super",
      dmg: 24, range: 195, dur: 0.42, hitAt: 0.08, hitEnd: 0.32, knock: 108, lunge: 420,
      color: "#ffd32a", vfxKind: "rushFlurry", sfx: "superRush", superGain: 15
    },
    {
      id: "boxing_c2",
      seq: ["jab", "kick", "hadoken"],
      emoji: "💥",
      name: "소닉 쇼크 캐논",
      desc: "압축된 공기 충격파를 전방으로 강타 발사!",
      baseMove: "hadoken",
      dmg: 21, range: 210, dur: 0.38, hitAt: 0.10, hitEnd: 0.24, knock: 96, lunge: 480,
      color: "#ff7675", vfxKind: "doubleProj",
      projectile: { kind: "shockwave", speed: 780, radius: 32, color: "#ff7675", count: 2, maxDist: 380 },
      sfx: "punchHeavy", superGain: 14
    },
    {
      id: "boxing_c3",
      seq: ["kick", "kick", "hadoken"],
      emoji: "🔨",
      name: "기가 톤 해머",
      desc: "모든 체중을 실어 대지를 울리는 초강력 훅!",
      baseMove: "kick",
      dmg: 27, range: 220, dur: 0.46, hitAt: 0.14, hitEnd: 0.32, knock: 138, lunge: 390,
      color: "#ff4757", vfxKind: "groundSlam", sfx: "hitHeavy", superGain: 15
    },
    {
      id: "boxing_c4",
      seq: ["jump", "kick"],
      emoji: "☄️",
      name: "슈퍼맨 메테오 펀치",
      desc: "공중에서 몸을 날려 꽂아 넣는 급강하 스트레이트!",
      baseMove: "kick",
      dmg: 21, range: 210, dur: 0.38, hitAt: 0.09, hitEnd: 0.28, knock: 112, lunge: 460,
      color: "#ffa502", vfxKind: "risingWave", sfx: "uppercut", superGain: 13
    },
    {
      id: "boxing_c5",
      seq: ["dodge", "jab", "hadoken"],
      emoji: "👻",
      name: "팬텀 카운터 훅",
      desc: "위빙 회피 직후 순간 파고드는 무적 카운터 강타!",
      baseMove: "super",
      dmg: 26, range: 255, dur: 0.42, hitAt: 0.08, hitEnd: 0.30, knock: 130, lunge: 520,
      color: "#00cec9", vfxKind: "rushFlurry", sfx: "superRush", superGain: 16
    }
  ],

  taekwondo: [
    {
      id: "tkd_c1",
      seq: ["jab", "jab", "kick"],
      emoji: "🦋",
      name: "쌍발 나래연격",
      desc: "번개 같은 연속 앞차기 후 공중 이단 돌려차기!",
      baseMove: "kick",
      dmg: 23, range: 225, dur: 0.42, hitAt: 0.10, hitEnd: 0.30, knock: 108, lunge: 420,
      color: "#18dcff", vfxKind: "tornadoRush", sfx: "spinKick", superGain: 14
    },
    {
      id: "tkd_c2",
      seq: ["jab", "kick", "hadoken"],
      emoji: "🌀",
      name: "태풍 선풍참",
      desc: "거대한 초승달 바람 칼날 2개를 연사!",
      baseMove: "hadoken",
      dmg: 21, range: 0, dur: 0.38, hitAt: 0.11, hitEnd: 0.20, knock: 88, lunge: 200,
      color: "#00d2d3", vfxKind: "doubleProj",
      projectile: { kind: "windCrescent", speed: 840, radius: 34, color: "#18dcff", count: 2 },
      sfx: "windSlash", superGain: 14
    },
    {
      id: "tkd_c3",
      seq: ["kick", "kick", "hadoken"],
      emoji: "⛰️",
      name: "천지 내려찍기",
      desc: "하늘 높이 발을 들어 대지를 가르는 내려차기 충격파!",
      baseMove: "kick",
      dmg: 26, range: 250, dur: 0.46, hitAt: 0.13, hitEnd: 0.32, knock: 132, lunge: 350,
      color: "#70a1ff", vfxKind: "groundSlam", sfx: "superWind", superGain: 15
    },
    {
      id: "tkd_c4",
      seq: ["jump", "kick"],
      emoji: "🌠",
      name: "720° 유성각",
      desc: "공중 2바퀴 회전하며 내리꽂는 유성 발차기!",
      baseMove: "super",
      dmg: 22, range: 245, dur: 0.42, hitAt: 0.10, hitEnd: 0.32, knock: 118, lunge: 470,
      color: "#00f5ff", vfxKind: "tornadoRush", sfx: "superWind", superGain: 14
    },
    {
      id: "tkd_c5",
      seq: ["dodge", "jab", "hadoken"],
      emoji: "⚡",
      name: "신속 번개차기",
      desc: "스텝 회피 직후 전광석화처럼 파고드는 관통 질풍각!",
      baseMove: "super",
      dmg: 25, range: 310, dur: 0.44, hitAt: 0.10, hitEnd: 0.32, knock: 126, lunge: 540,
      color: "#ffd32a", vfxKind: "tornadoRush", sfx: "windSlash", superGain: 16
    }
  ],

  wizard: [
    {
      id: "wiz_c1",
      seq: ["jab", "jab", "kick"],
      emoji: "🔮",
      name: "아케인 블래스트",
      desc: "연쇄 마력 구체가 상대 앞에서 연달아 폭발!",
      baseMove: "kick",
      dmg: 23, range: 280, dur: 0.42, hitAt: 0.11, hitEnd: 0.28, knock: 102, lunge: 80,
      color: "#a29bfe", vfxKind: "thunderBurst", sfx: "magicSpark", superGain: 14
    },
    {
      id: "wiz_c2",
      seq: ["jab", "kick", "hadoken"],
      emoji: "☄️",
      name: "트리플 파이어노바",
      desc: "작열하는 파이어볼 3연발 일제 발사!",
      baseMove: "hadoken",
      dmg: 21, range: 0, dur: 0.40, hitAt: 0.12, hitEnd: 0.22, knock: 90, lunge: 0,
      color: "#ff6b2b", vfxKind: "doubleProj",
      projectile: { kind: "fireball", speed: 780, radius: 32, color: "#ff6b2b", count: 3 },
      sfx: "fireball", superGain: 14
    },
    {
      id: "wiz_c3",
      seq: ["kick", "kick", "hadoken"],
      emoji: "🌩️",
      name: "천둥 심판 낙뢰",
      desc: "전방 전역을 뒤흔드는 초대형 심판의 벼락!",
      baseMove: "kick",
      dmg: 27, range: 360, dur: 0.48, hitAt: 0.14, hitEnd: 0.34, knock: 128, lunge: 0,
      color: "#ffd32a", vfxKind: "thunderBurst", sfx: "thunder", superGain: 15
    },
    {
      id: "wiz_c4",
      seq: ["jump", "kick"],
      emoji: "⭐",
      name: "스타폴 아케인",
      desc: "공중 부유 상태에서 별빛 마법탄을 퍼붓는 폭격!",
      baseMove: "super",
      dmg: 22, range: 340, dur: 0.44, hitAt: 0.12, hitEnd: 0.34, knock: 105, lunge: 60,
      color: "#f9ca24", vfxKind: "thunderBurst", sfx: "superMeteor", superGain: 14
    },
    {
      id: "wiz_c5",
      seq: ["dodge", "jab", "hadoken"],
      emoji: "🌌",
      name: "차원 붕괴 빔",
      desc: "순간이동 회피 후 공간을 가르는 아케인 초광선!",
      baseMove: "super",
      dmg: 28, range: 460, dur: 0.48, hitAt: 0.12, hitEnd: 0.36, knock: 135, lunge: 0,
      color: "#be2edd", vfxKind: "beamBurst", sfx: "superMeteor", superGain: 16
    }
  ],

  kangaroo: [
    {
      id: "roo_c1",
      seq: ["jab", "jab", "kick"],
      emoji: "🥊",
      name: "트리플 바운스 훅",
      desc: "스프링 탄력으로 튕기며 꽂는 3연속 야생 복싱!",
      baseMove: "kick",
      dmg: 23, range: 205, dur: 0.40, hitAt: 0.09, hitEnd: 0.28, knock: 112, lunge: 400,
      color: "#ffd32a", vfxKind: "rushFlurry", sfx: "punchFast", superGain: 14
    },
    {
      id: "roo_c2",
      seq: ["jab", "kick", "hadoken"],
      emoji: "🪃",
      name: "쌍둥이 황금부메랑",
      desc: "되돌아오는 황금 부메랑 2개를 교차 투척!",
      baseMove: "hadoken",
      dmg: 20, range: 0, dur: 0.38, hitAt: 0.11, hitEnd: 0.20, knock: 82, lunge: 140,
      color: "#ffd32a", vfxKind: "doubleProj",
      projectile: { kind: "boomerang", speed: 770, radius: 28, color: "#ffd32a", returnable: true, count: 2 },
      sfx: "boomerang", superGain: 14
    },
    {
      id: "roo_c3",
      seq: ["kick", "kick", "hadoken"],
      emoji: "🌋",
      name: "아웃백 어스퀘이크",
      desc: "강력한 꼬리 지탱 후 대지를 뒤흔드는 지진 스톰프!",
      baseMove: "super",
      dmg: 26, range: 300, dur: 0.48, hitAt: 0.15, hitEnd: 0.36, knock: 140, lunge: 340,
      color: "#ffa502", vfxKind: "groundSlam", sfx: "superStomp", superGain: 15
    },
    {
      id: "roo_c4",
      seq: ["jump", "kick"],
      emoji: "🦘",
      name: "스카이 드롭킥",
      desc: "최고 점프력에서 쏘아 내리는 초고공 양발 드롭킥!",
      baseMove: "kick",
      dmg: 23, range: 235, dur: 0.42, hitAt: 0.10, hitEnd: 0.30, knock: 135, lunge: 470,
      color: "#f7d794", vfxKind: "risingWave", sfx: "tailKick", superGain: 14
    },
    {
      id: "roo_c5",
      seq: ["dodge", "jab", "hadoken"],
      emoji: "💨",
      name: "미라지 부메랑 러시",
      desc: "스프링 회피 직후 잔상 돌진과 고속 부메랑 연격!",
      baseMove: "hadoken",
      dmg: 25, range: 240, dur: 0.44, hitAt: 0.10, hitEnd: 0.28, knock: 120, lunge: 480,
      color: "#ff9f43", vfxKind: "doubleProj",
      projectile: { kind: "boomerang", speed: 860, radius: 30, color: "#ff9f43", returnable: true, count: 2 },
      sfx: "superStomp", superGain: 16
    }
  ],

  tiger: [
    {
      id: "tig_c1",
      seq: ["jab", "jab", "kick"],
      emoji: "🐾",
      name: "쌍조 맹호참",
      desc: "번개 같은 양손 발톱 십자 참격 연타!",
      baseMove: "kick",
      dmg: 24, range: 215, dur: 0.40, hitAt: 0.08, hitEnd: 0.28, knock: 112, lunge: 440,
      color: "#ff4757", vfxKind: "rushFlurry", sfx: "clawSlash", superGain: 14
    },
    {
      id: "tig_c2",
      seq: ["jab", "kick", "hadoken"],
      emoji: "🔥",
      name: "폭염 백수포효",
      desc: "전방을 집어삼키는 초대형 화염 포효파 2연사!",
      baseMove: "hadoken",
      dmg: 22, range: 0, dur: 0.40, hitAt: 0.11, hitEnd: 0.20, knock: 96, lunge: 160,
      color: "#ff9f1a", vfxKind: "doubleProj",
      projectile: { kind: "roarWave", speed: 820, radius: 40, color: "#ff9f1a", count: 2 },
      sfx: "roar", superGain: 14
    },
    {
      id: "tig_c3",
      seq: ["kick", "kick", "hadoken"],
      emoji: "💢",
      name: "대지 붕괴 포효",
      desc: "사족 맹호 도약 후 대지를 진동시키는 충격파 강타!",
      baseMove: "super",
      dmg: 27, range: 320, dur: 0.46, hitAt: 0.14, hitEnd: 0.34, knock: 142, lunge: 480,
      color: "#ff3838", vfxKind: "groundSlam", sfx: "superRoar", superGain: 15
    },
    {
      id: "tig_c4",
      seq: ["jump", "kick"],
      emoji: "🐯",
      name: "천공 맹호 강습",
      desc: "하늘에서 먹잇감을 향해 급강하하는 맹수 덮치기!",
      baseMove: "kick",
      dmg: 23, range: 240, dur: 0.42, hitAt: 0.09, hitEnd: 0.30, knock: 126, lunge: 520,
      color: "#f39c12", vfxKind: "risingWave", sfx: "roarShort", superGain: 14
    },
    {
      id: "tig_c5",
      seq: ["dodge", "jab", "hadoken"],
      emoji: "🌑",
      name: "흑풍 맹호 일섬",
      desc: "저공 질주 회피 직후 적을 관통하는 초속 혈풍 참격!",
      baseMove: "super",
      dmg: 28, range: 380, dur: 0.46, hitAt: 0.10, hitEnd: 0.34, knock: 145, lunge: 580,
      color: "#ff4757", vfxKind: "beamBurst", sfx: "superRoar", superGain: 16
    }
  ],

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
  ]
};

export function getCharacterCombos(charId) {
  return CHARACTER_COMBOS[charId] || CHARACTER_COMBOS.karate;
}

export function formatComboSeq(seq) {
  return seq.map(s => STEP_LABELS_KR[s] || s).join(" → ");
}

/**
 * 실시간 모션 연계 체인 추적기 (전투 엔진 & 모션 테스트 화면 공용)
 * - 각 입력 간 최대 2.5초(windowMs) 이내에 이어서 수행하면 자동으로 캐릭터 고유 연계 필살기 매칭!
 */
export class ComboChainTracker {
  constructor(windowMs = 2500, cooldownMs = 1500) {
    this.windowMs = windowMs;
    this.cooldownMs = cooldownMs;
    this.buffer = []; // [{ step, t }]
    this.lastComboTime = -99999;
  }

  reset() {
    this.buffer = [];
    this.lastComboTime = -99999;
  }

  /**
   * 새 모션 입력을 버퍼에 추가하고, 완성된 연계 필살기가 있으면 반환!
   */
  push(charId, rawAction, nowMs) {
    const step = normalizeComboStep(rawAction);
    if (!step) return null;

    // Clear stale chain if user paused longer than windowMs
    if (this.buffer.length > 0 && (nowMs - this.buffer[this.buffer.length - 1].t > this.windowMs)) {
      this.buffer = [];
    }
    this.buffer.push({ step, t: nowMs });
    if (this.buffer.length > 5) this.buffer.shift();

    if (nowMs - this.lastComboTime < this.cooldownMs) return null;

    const combos = getCharacterCombos(charId);
    const steps = this.buffer.map(b => b.step);

    // Match longest sequence first so 3-step chains take priority cleanly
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
        this.buffer = []; // Reset chain after firing finisher
        return combo;
      }
    }
    return null;
  }

  /**
   * 현재 입력 버퍼가 각 콤보 공식의 몇 단계까지 진행됐는지 반환 (테스트 화면 실시간 하이라이트용)
   */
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
