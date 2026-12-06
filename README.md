# 헌터 연대기 리버스

브라우저에서 즐기는 한국어 2D 액션 RPG입니다. 성진우 13장과 차해인·최종인·백윤호 각 10장의 독립 캠페인, 반복 게이트, 영구 성장 및 전직을 제공합니다. 공개 사이트의 루트는 클래식이며 개편판은 `/rebirth/`입니다.

네 헌터의 Q1~R5 기술은 `dist/art/atlasfx/`의 투명 PNG 80종을 사용합니다. 검격, 돌진, 도약, 착지 연출은 실제 전투 이벤트에 맞춰 표시됩니다.

[개편판 플레이](https://hunter-chronicle-gate-records.agreeablecoast3.chatgpt.site/rebirth/) · [기존판 플레이](https://hunter-chronicle-gate-records.agreeablecoast3.chatgpt.site/) · [시스템 명세와 전체 이미지 목록](https://hunter-chronicle-gate-records.agreeablecoast3.chatgpt.site/rebirth/manual.html) · [현재 공개본의 고정 소스 및 시험 기록 찾기](https://hunter-chronicle-gate-records.agreeablecoast3.chatgpt.site/rebirth/submission.html)

## 플레이와 배포

- 게임·캠페인 대사·아트 도감·스킬·장비 데이터를 포함한 소스는 `dist/`에 있습니다. 게임은 외부 계정이나 API 키 없이 동작합니다.
- Python 3에서 소스 루트의 `python -m http.server 8080 --bind 127.0.0.1 --directory dist`를 실행해 `http://localhost:8080/`로 접속하면 개편판이 시작됩니다.
- 기본 입력은 방향키 이동, Q/W/E/R 기술, Space 회피, F 상호작용, C 포션, Tab 상태 조회, Esc 일시정지입니다. 본부 설정에서 키, 조준 방식, 음악과 효과음, 연출을 조절할 수 있습니다.
- 최상단의 `README.md`, `.openai/hosting.json`, `.codex/agents/`, `dist/`, `checks/`가 각각 문서·사이트 설정·32개 협업 역할·플레이 파일·검증과 패키징 스크립트를 담습니다.
- Classic이 포함된 전체 이력에서는 `classic-v1` 태그로 기존 작업을 복구할 수 있습니다. 고정 소스 웹페이지의 별도 복구 저장소에는 해당 게임 소스 트리 전체가 들어 있습니다. `checks/build-release.py`는 원래 배포 커밋이 없는 경우 공개 클래식 복구 저장소의 고정 커밋을 사용합니다.
- 소스 전용 복제본에서 배포 자료를 만들 때는 비어 있는 새 출력 경로를 지정해 `python checks/build-release.py HEAD HEAD ../hunter-publish`를 실행합니다. `.openai/hosting.json`과 `out/`을 함께 게시하면 기존 버전과 개편 버전이 각각의 주소에서 열립니다. 각 버전 단독 배포 시에는 해당 버전의 정적 파일 폴더를 사용하세요. Python 3.12+와 Git, 클래식 소스가 없는 경우 네트워크가 필요합니다.
- 독립 HTML은 `python checks/offline.py --dist dist --output ../hunter-rebirth.html`로 만들 수 있습니다. 공개 배포용 빌드는 파일 크기 제한에 맞춰 Pillow로 독립 HTML에 포함된 이미지를 경량화합니다.
- 배포 소스와 동일한 파일 트리가 공개 GitHub 커밋에 있으면 해당 커밋을 가져온 뒤 `--github-source <전체 커밋 ID>`를 배포 명령에 추가할 수 있습니다. 제출 안내는 그 고정 커밋으로 연결됩니다.

## 게임 데이터와 시스템별 변경

| 파일 | 역할 |
| --- | --- |
| `dist/app.js`, `index.html`, `rebirth.css` | 본부·출격·입력·정지·강화 선택·임무 결산 연결 |
| `dist/progression.js`, `rpg-data.js` | 영구 XP, 레벨, 직업 분기와 각성, 특성, 장비·강화·판매·분해, 그림자 편성·퀘스트·개인 기록 |
| `dist/skills.js`, `adventure-run.js` | 수동 기술 80종과 자동 기술 24종·패시브 16종, QWER·자원·상태 이상, 6개 조합 진화, 강화 3택 |
| `dist/engine.js`, `enemy-tactics.js`, `gates.js` | 고정 시간 간격 전투, 보스 체력 구간과 예고, 일반 적의 아홉 가지 역할, 네 난이도와 16개 게이트 선택지 |
| `dist/hub.js`, `battle-ui.js` 및 CSS | 본부의 정비·게이트·설정, 전장 바깥의 방향·체력·자원·쿨타임 HUD, 터치 조작 |
| `dist/renderer.js`, `audio.js` | 캐릭터별 색·오라·컷인·타격 이펙트, 장면별 합성 음악과 이벤트 효과음 |
| `dist/data.js`, `art/`, `library.js`, `story-journal.js` | 기존 43장, 대사·일러스트, 모든 222개 이미지와 도감 |
| `dist/manual.html` | 실제 코드로부터 생성되는 스킬·진화·전직·특성·장비·난이도·보스와 에셋 목록 |
| `dist/submission.html`, `dist/evidence/` | 과제 확인 방법, AI에 맡긴 일과 사용자의 요청 사항, 재현 가능한 수치와 개별 시험 결과 |

### 성장과 데이터 보존

각 헌터의 레벨·XP·속성·기술 레벨·진화·편성·전직·장비·특성·스토리·그림자·퀘스트·최고 기록을 `gatechronicles.save.v2`의 `profiles`에 보관합니다. 다음 레벨 요구량은 `floor(22 + 7L + 0.28L²)`, 레벨 상한은 100입니다. 저장 로직은 소모 자원과 해금 조건을 검증합니다. 동일 출격 보상은 한 번만 정산합니다. 직업과 능력치를 새로 적용할 때 원본 수치를 기준으로 계산합니다. 전투 중 콤보와 쿨타임은 다음 판에서 새로 시작합니다. 스토리 도중 새로고침하거나 정산에서 여러 레벨이 한꺼번에 올라도 미선택 강화는 헌터별로 저장합니다. 결과 화면의 성장 보상에서 레벨별로 하나씩 수령합니다. 다음 챕터·같은 작전 재도전·본부에서 출격할 때마다 미선택 보상이 있으면 선택하거나 명시적으로 보류할 수 있습니다. 새 액티브는 습득과 장착을 구분합니다.

v2 저장 → v2 백업 → v1 기록 → 새 프로필 순서로 검사합니다. 기존판은 v1 키를 계속 사용하므로 같은 출처에서 두 버전을 번갈아 플레이할 수 있습니다. 진행은 이 브라우저의 저장 공간에 귀속됩니다. 다른 기기와는 동기화되지 않습니다.

| 저장 위치 | 내용 |
| --- | --- |
| `gatechronicles.save.v2` | JSON의 `version`, 마지막으로 선택한 `lastHunter`, 헌터 ID별 `profiles` |
| `profiles[헌터 ID]` | `level`·`xp`·`cleared`는 성장과 진행 장, `pendingTraining`은 미수령 훈련, `loadout`·`inventory`·`gear`는 편성과 장비, `activeRun`은 출격 정산 상태 |
| `gatechronicles.save.v2.backup` | 다음 저장으로 교체하기 전의 v2 기록. 기본 기록을 읽지 못하면 복구에 사용 |
| `gatechronicles.save.v1` | 기존판 원본. 같은 사이트·브라우저 프로필에서 개편판을 열면 헌터별 진행을 읽고, 다음 저장 시 v2를 작성 |
| `gatechronicles.settings.v2` | 키 배치, 음소거, 음악·효과음 음량과 연출 설정 |

전투가 끝났을 때 지급하는 영구 경험치는 승리 보너스, 첫 스토리 클리어 보너스, 반복 게이트 처치 보너스를 합친 뒤 난이도 보상 배율을 곱하고 내림합니다. 승리 보너스는 `45 + 보스 처치 수 × 13`, 반복 게이트 처치 보너스는 `처치 수 × 3`입니다. 첫 장 보너스는 93 XP, 2장 이후 첫 스토리 클리어 보너스는 `round(3.6 × xpNeeded(min(100, 2 + 4 × 챕터 번호)))`입니다. 스토리 도중 주운 보석은 습득 시 별도로 영구 경험치가 됩니다.

### 수정한 플레이 경험

- 성진우 프롤로그에서 동료를 지키고 제단에서 시스템을 수락하는 행동이 결과 기록으로 이어집니다.
- 조작 안내가 변경한 키와 일치합니다. 가로 휴대전화에서도 회피·스킬이 한 화면에 남고 정지·강화 선택에서 키보드로 선택한 뒤 전장으로 돌아갑니다.
- 일반 피해·자원·쿨타임·보스 페이즈·그림자 연출을 구분합니다. 스토리 강화와 게이트 내부 임시 강화를 분리했습니다.
- 임무별 최고 등급, 최소 피해, 생존 기록 등을 저장합니다. 보유 장비·스킬을 바꿔 재도전할 수 있습니다.
- 전투 도중 새로고침하거나 정산에서 여러 레벨을 한꺼번에 올린 뒤 미수령 훈련이 사라지는 문제를 고쳤습니다. 저장 복구 후 수령하고 같은 훈련을 두 번 받지 않는지 확인했습니다. [훈련 복구 검사](dist/evidence/rebirth-training.json)

### 키보드와 전투 개편

- 메뉴는 방향키·Tab·Shift+Tab, Enter 확정, Esc 뒤로 가기로 조작합니다. 전투 중 누른 키는 보상·결과 화면으로 넘어갈 때 해제 후 다시 눌러야 작동합니다. 새 스킬을 획득하면 선택한 슬롯에서 교체하거나 보관합니다.
- 성진우는 초반 단검·집중 공격을 사용하고 스토리·전직 조건을 채워 그림자 교환·군단 기술을 엽니다. 차해인은 돌진 후 검격을 연계하고, 백윤호는 밀치기와 지속 변신, 최종인은 화염 투사체·지속 장판과 폭발로 적을 상대합니다.
- 보통 E급 게이트의 권장 숙련은 Lv.5입니다. 봉인 보급함을 열면 호위 정예가 등장합니다. 정예를 쓰러뜨리고 보급함으로 돌아온 뒤 작전에서 승리하면 재료 3개를 추가로 받습니다. 난이도에 따라 일반 게이트 지원 병력의 구성과 출현 간격이 달라집니다.
- `dist/keyboard.js`는 화면별 탐색과 입력 해제를, `dist/reward-flow.js`는 누적 보상 선택·보관·장착과 목적지 복귀를 담당합니다. 전투 중 자동 조준은 유효한 적을 추적하며 이동 방향 조준, 회피와 돌진은 마지막 이동 방향을 사용합니다.

## 검증 및 제한

`checks/`의 새 테스트는 일반 입력과 생산 코드를 사용합니다. Node.js 22+, Chromium, Playwright가 필요합니다. 브라우저 경로는 `BROWSER_BIN`으로 설정할 수 있습니다. `checks/progression-v2.mjs`, `checks/hub-v2.cjs`, `checks/battle-ui-v2.cjs`, `checks/rebirth-qa.mjs`, `checks/rebirth-qa-browser.cjs`, `checks/rebirth-endurance.cjs`에서 기능·난이도·장시간 검사를 재현할 수 있습니다. 키보드만 사용하는 실전 경로는 `checks/integration-keyboard.cjs`, 헌터별 공격·표적은 `checks/keyboard-combat.mjs`, 피해 표시와 예고는 `checks/presentation-v3.mjs`, 보급함과 저난도 E급은 `checks/rebirth-missions.mjs`에서 확인할 수 있습니다. 기존판의 검사와 결과도 보존되어 있습니다.

실제 이용자 집단의 첫 도전 성공률을 측정하지 않았습니다. 난이도별 목표와 자동 조작 성공률은 다릅니다. 60 FPS는 목표이며 여러 보스·그림자와 140마리가 모인 장면은 하드웨어에 따라 더 낮아집니다. 전직 외형은 기존 스프라이트와 직업별 오라·기술 연출을 활용합니다. 팬게임 프로젝트이며 원작 지식재산의 상업 라이선스 취득은 확인하지 않았습니다.
