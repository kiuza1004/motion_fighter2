# MOTION FIGHTER 2 — 외부 캐릭터 & 배경음악(BGM) 추가 규격 안내서

> 본 프로젝트는 **정적 웹앱(GitHub Pages · 운영비 0원)** 구조이므로, 모든 외부 캐릭터 이미지와 배경음악 파일은 브라우저에서 직접 로딩 가능한 표준 웹 포맷으로 준비해야 합니다.

---

## 1. 외부 캐릭터 추가 양식

### 1-1. 폴더 및 파일 구성 (샘플: `samples/character_sample/`)
```text
character_sample/
├── character.json          # 캐릭터 능력치·기술 프레임·스프라이트 매핑 (필수)
├── spritesheet.png         # 투명 배경 10포즈 스프라이트 시트 (필수)
├── portrait.png            # 캐릭터 선택 카드용 초상화 (권장)
└── spritesheet_guide.svg   # 제작 참고용 5×2 격자·발기준점 템플릿
```

### 1-2. 이미지(스프라이트 시트) 필수 규격
| 항목 | 권장 규격 | 주의사항 |
|---|---|---|
| **파일 포맷** | **PNG (32-bit RGBA, 투명 배경)** | WebP도 가능하나 구형 브라우저 호환성은 PNG가 가장 우수 |
| **전체 해상도** | **`1280 × 512 px`** (가로 5칸 × 세로 2칸 = 10포즈) | 셀 1칸당 `256 × 256 px` 고정 권장 (고해상도 원할 시 `2560 × 1024`, 셀 `512 × 512`) |
| **기본 시선 방향** | **오른쪽(`+X`)을 바라보는 자세** | 게임 엔진이 2P/방향 전환 시 자동으로 좌우 반전(`scale(-1, 1)`) 처리 |
| **발바닥 기준점(Anchor)** | 셀 내부 **`(128, 236)`** (하단 중앙, 바닥 여백 20px) | 10개 포즈 모두 발바닥 기준점을 동일하게 맞춰야 공중 부양·미끄러짐이 없음 |
| **초상화 (`portrait.png`)** | **`256 × 256 px`** 투명 PNG | 캐릭터 선택 카드 및 HUD 아이콘용 |
| **파일 용량** | `spritesheet.png` **500 KB 이하** 권장 | GitHub Pages 로딩 속도 및 모바일 GPU 메모리 절약 |

### 1-3. 10개 필수 포즈 슬롯 (`5 × 2` 순서)
`battleEngine.js`의 실제 전투 상태(`Idle`, `Attack`, `Guard`, `Dodge`, `Hitstun`, `KO` + 공중 `Jump`)와 1:1로 대응합니다.

| 인덱스 | 위치 (열, 행) | 상태 키 | 용도 |
|---|---|---|---|
| `0` | (0, 0) | `Idle` | 기본 대기 및 이동 자세 |
| `1` | (1, 0) | `jab` | 약공격 (빠른 펀치·베기·앞차기) |
| `2` | (2, 0) | `kick` | 강공격 (강력한 발차기·어퍼컷·강타) |
| `3` | (3, 0) | `hadoken` | 특수기 (장풍·투사체 발사·돌진) |
| `4` | (4, 0) | `Guard` | 가드 방어 자세 |
| `5` | (0, 1) | `super` | 필살기 (초필살 연출) |
| `6` | (1, 1) | `Dodge` | 좌/우 회피 대시 자세 |
| `7` | (2, 1) | `Jump` | 공중 점프 자세 |
| `8` | (3, 1) | `Hitstun` | 피격 경직 자세 |
| `9` | (4, 1) | `KO` | 쓰러짐(다운) 자세 |

> **다프레임 애니메이션이 필요한 경우**: 한 동작당 2~4프레임으로 늘려 가로 줄(예: 1행=Idle 4프레임, 2행=jab 4프레임...)로 구성하고 `character.json`의 `states`에 `row`, `frames`, `fps`만 지정하면 그대로 확장 가능합니다.

### 1-4. `character.json` 핵심 필드 규격
- `id`: 영문 소문자+언더스코어 고유 키 (예: `"ninja_kage"`)
- `stats`: `power`, `speed`, `range` 각 `1 ~ 5` 정수
- `maxHp`: `85 ~ 120` 권장 (기본 100)
- `moves` (`jab` / `kick` / `hadoken` / `super`):
  - `dur`: 전체 모션 시간(초), `hitAt` ~ `hitEnd`: 타격 판정 구간(초)
  - `dmg`: 데미지, `range`: 근접 리치(px, 투사체 전용은 `0`), `knock`: 넉백
  - `sfx`: 기존 `soundEngine.js` 효과음 키 재사용 가능 (`whoosh`, `punchFast`, `punchHeavy`, `uppercut`, `kickWhoosh`, `spinKick`, `windSlash`, `magicSpark`, `thunder`, `fireball`, `tailKick`, `boomerang`, `clawSlash`, `roar`, `super`, `superRush`)
  - `projectile` (선택): `{ kind: "energyOrb" | "fireball" | "boomerang" | "roarWave" | "windBlade" | "shockwave", speed, radius, color }`

---

## 2. 외부 배경음악(BGM) 추가 양식

### 2-1. 폴더 및 파일 구성 (샘플: `samples/bgm_sample/`)
```text
bgm_sample/
├── bgm_manifest.json       # 장면별 BGM 매핑·루프 구간·볼륨 설정
└── sample_dojo_theme.wav   # 실제 재생 가능한 128 BPM 7.5초 심리스 루프 BGM 샘플
```

### 2-2. 오디오 파일 필수 규격
| 항목 | 권장 규격 | 이유 |
|---|---|---|
| **권장 배포 포맷** | **MP3 (128~192 kbps CBR)** — 최우선 권장 | iOS Safari / Android Chrome / Windows·Mac 모든 브라우저 100% 호환 + 용량 최소 |
| **보조/대체 포맷** | **OGG (Vorbis)** 또는 **M4A (AAC)** / **WAV (16-bit PCM)** | WAV는 무손실·무지연 루프에 좋으나 용량이 커서 짧은 루프(5~15초) 또는 원본 보관용 권장 |
| **샘플레이트 / 채널** | **`44,100 Hz` (44.1kHz) · 스테레오 (2ch)** | Web Audio API 기본 재생 환경과 일치해 리샘플링 부하 제거 |
| **음량 정규화 (중요)** | **-14 ~ -16 LUFS / 피크 -1.0 dBTP 이하** | 격투 효과음(SFX)이 묻히지 않도록 게임 기본 볼륨 `0.30 ~ 0.40` 기준에 맞춤 |
| **심리스 루프(Loop)** | **정확한 마디 단위 끝맺음 + 시작/끝 0-크로싱 페이드(5ms)** | 반복 시 '틱' 잡음 방지 (MP3는 앞뒤 무음 패딩이 생기므로 Web Audio `loopStartSec`/`loopEndSec` 또는 OGG/WAV 루프 권장) |
| **파일 용량** | 트랙당 **1.5 ~ 3.0 MB 이하** (1~2분 루프 기준) | GitHub 저장소 용량 제한 및 모바일 초기 로딩 속도 확보 |
| **저작권** | 자작곡 또는 상업·비상업 무료(CC0 / Royalty-Free) 음원 | GitHub Pages 공개 배포 시 저작권 분쟁 방지 |

### 2-3. 장면(Scene) 매핑 키 (`bgm_manifest.json`)
- `title`: 메인 타이틀 화면
- `select`: 캐릭터·스테이지 선택 화면
- `dojo`: 석양의 무술 도장 전투
- `ring`: 챔피언 복싱 링 전투
- `sanctum`: 고대 마법 신전 전투
- `savanna`: 대자연 사바나 절벽 전투
- `training`: 혼자 연습장
- `victory`: 경기 종료·승리 결과 화면

---

## 3. 게임 본체에 실제로 연동하고 싶을 때
현재 `samples/` 폴더는 기존 게임 코드를 수정하지 않고 **양식 확인 및 제작 참고용**으로만 생성되어 있습니다.
직접 만든 캐릭터 PNG/JSON이나 MP3/OGG/WAV 파일을 준비한 뒤 연동을 지시하시면:
1. `fighterRenderer.js`에 외부 스프라이트 시트 로더 & 캐시 렌더러 추가
2. `soundEngine.js`에 Web Audio API 기반 BGM 루프 플레이어(페이드 인/아웃·볼륨 슬라이더·동영상 녹화 오디오 믹싱 포함) 추가
작업을 바로 적용할 수 있습니다.
