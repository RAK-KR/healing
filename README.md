# 힐링 (HEALING)

섬을 돌아다니며 모은 것으로 빈 박물관을 채우는 혼자 하는 수집 힐링 게임입니다.

**플레이 주소: https://rak-kr.github.io/healing/**

## 지금 들어 있는 것 (1단계 시험판)

- 섬 하나 (바위 언덕, 들판, 해변, 선착장, 박물관, 텐트)
- 바위 깨기: 바위에 난 결을 보고 칠 자리를 고르기 → 큰 원석 / 작은 원석
- 감정대: 원석을 감정하면 희귀도 색 빛기둥 속에서 광물이 나타남
- 연마대: 보석 원석을 깎기 (흠을 피해 크게 남기면 별 3개, "알아서 깎기"도 있음)
- 광물관: 진열장 10개, 빈 진열장 이름표에 나오는 때와 곳 힌트
- 판매함: 넣어 두면 다음 날 아침에 코인으로 정산
- 하루 16분(아침·낮·저녁·밤), 날씨(맑음·흐림·비), 텐트에서 자기·쉬기
- 자동 저장 (브라우저 localStorage)

## 조작

| | PC | 휴대폰 |
|---|---|---|
| 이동 | 방향키 / WASD | 왼쪽 패드 |
| 달리기 | X 또는 Shift를 누른 채 이동 | X를 누른 채 이동 |
| 조사·고르기 | Z / Space / Enter | Z 버튼 또는 화면 누르기 |
| 취소 | X | X 버튼 |
| 가방 | Tab | 가방 버튼 |
| 메뉴 | Esc / P | 메뉴 버튼 |

## 파일 구조

```
index.html  css/style.css  fonts/(Galmuri)
js/main.js            시작, 화면 크기 맞추기, 매 프레임 돌리기
js/game.js            게임 전체 (지도 이동, 시간, 조사, 창 관리)
js/core/              화면 버퍼, 입력, 글자, 소리, 시간·날씨, 저장, 난수
js/world/             지도 한 장(부딪힘·물건 목록), 지도 그리기
js/gfx/               바닥 그림, 물건 그림, 플레이어, 광물 그림
js/puzzles/           바위 깨기, 보석 깎기
js/museum/            감정대, 진열장 자세히 보기
js/economy/           판매함
js/ui/                글상자, 가방, 화면 위 정보, 전환 효과, 공통 UI
js/vendor/pixelfx/    pixelfx (효과 라이브러리, 쓰는 것만 복사) + fx/topdown(탑다운용 새 효과)
data/minerals.js      광물 목록 (이름, 희귀도, 값, 색, 나오는 조건, 힌트)
data/island.js        섬 지도 (글자 격자) + 바위·나무·건물 자리
data/interiors.js     박물관 안 지도
```

- 광물을 늘리거나 조건·값을 바꿀 때는 `data/minerals.js`만 고치면 됩니다.
- 하루 길이는 `js/core/time.js`의 `DAY_SECONDS` 하나만 바꾸면 됩니다.

## 쓴 것

- 효과: [pixelfx](https://github.com/patch-gg/pixelfx) (MIT, `js/vendor/pixelfx/LICENSE`, `NOTICE.md`)
- 글꼴: [Galmuri](https://github.com/quiple/galmuri) (SIL Open Font License 1.1, `fonts/Galmuri-OFL.md`)
- 그림·소리: 모두 코드로 만듦 (그림 파일·소리 파일 없음)
