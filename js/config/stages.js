/**
 * 4종 스테이지 정의 (석양 도장 / 복싱 링 / 마법 신전 / 대자연 사바나)
 */

export const STAGES = [
  {
    id: "dojo",
    name: "석양의 무술 도장",
    emoji: "🏯",
    desc: "붉은 노을과 흔들리는 등불 아래 전통 목조 도장",
    themeColor: "#d65a31"
  },
  {
    id: "ring",
    name: "챔피언 복싱 링",
    emoji: "🥊",
    desc: "열광하는 관중과 스포트라이트가 교차하는 특설 링",
    themeColor: "#1e90ff"
  },
  {
    id: "sanctum",
    name: "고대 마법 신전",
    emoji: "🔮",
    desc: "부유하는 룬 석주와 빛나는 마법진이 펼쳐진 별빛 성소",
    themeColor: "#8e44ad"
  },
  {
    id: "savanna",
    name: "대자연 사바나 절벽",
    emoji: "🌅",
    desc: "광활한 아웃백 노을과 야생의 바람이 부는 바위 고원",
    themeColor: "#e67e22"
  }
];

export function getStageById(id) {
  return STAGES.find(s => s.id === id) || STAGES[0];
}
