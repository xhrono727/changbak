# 창밖

기차표를 넣으면 AI가 추천한 산이 어느 쪽 창으로, 몇 시 몇 분에 보이는지 알려 주는 웹앱입니다. 지금은 용산–목포와 서울–부산 고속열차를 다룹니다.

- 좌석을 고를 때: 왼쪽 창과 오른쪽 창에서 보이는 산을 비교하고, 시각을 달력에 담습니다.
- 타고 있을 때: 휴대폰 위치로 지금 지점을 맞추고, 산이 보이기 1분 전에 알립니다.
- 다시 열 때: 담아 둔 기차가 맨 위에 남은 날짜와 함께 나옵니다. 이 휴대폰에만 저장합니다.
- 산마다: 보이는 구간을 적고, 안 보이는 산은 무엇에 가리는지 지형 단면으로 보여 줍니다.

## 화면과 디자인

| 첫 화면 | 보이는 산과 시각 | 안 보이는 산 | 보이는 산이 없을 때 |
| --- | --- | --- | --- |
| ![첫 화면. 기차표 아래에 앉을 쪽과 열차 창이 나온다](docs/screens/phone-home.png) | ![왼쪽 창에서 보이는 산의 시각표](docs/screens/phone-list.png) | ![덕유산을 가리는 지형 단면](docs/screens/phone-hidden.png) | ![경주와 울산 사이에 보이는 산이 없다는 안내](docs/screens/phone-empty.png) |

휴대폰 화면은 390×844 크기로 찍었습니다. [넓은 화면](docs/screens/desktop.png)과 [질문 페이지](docs/screens/phone-question.png)도 있습니다.

- 배치: 기차표, 앉을 쪽, 열차 창 순서입니다. 390×844에서는 셋이 스크롤 없이 한 화면에 들어옵니다. 표를 고치지 않아도 기본 기차의 답이 먼저 나옵니다.
- 색: 기차표 종이색, 산의 먹색, 창틀색을 바탕으로 쓰고, 벽돌색은 답과 지금 보이는 산을 가리킬 때 씁니다.
- 글꼴: 산 이름과 제목은 Hahmlet, 시각과 설명은 IBM Plex Sans KR입니다. 시각은 숫자 폭을 맞춰 줄이 흔들리지 않습니다.
- 나눔: 카드와 그림자를 쓰지 않고 기차표처럼 실선과 점선으로 나눕니다. 능선은 그림이 아니라 지형 자료로 그립니다.
- 휴대폰: 620px 이하에서 기차표가 두 줄로 바뀌고, 창은 화면 폭을 거의 다 쓰며, 좌우 창의 시각표는 한 줄로 이어집니다. 입력 글자는 16px, 버튼과 메뉴의 누르는 높이는 40px 이상입니다.

꾸밈 규칙은 [`web/app/globals.css`](web/app/globals.css)에, 휴대폰 규칙은 [`web/app/phone.css`](web/app/phone.css)에 있습니다. 페이지마다 첫 HTML의 `<style>`에 넣어, 통신이 느린 열차 안에서도 꾸밈 파일을 기다리지 않습니다.

### 휴대폰 첫 화면의 배치

390×844에서 위에서 아래로 이 순서와 크기입니다. 좌우 여백은 20px이고, 열차 창만 10px로 넓혔습니다.

| 위치(위에서부터) | 내용 | 글꼴과 크기 | 색 |
| --- | --- | --- | --- |
| 6~41px | 이름 "창밖"과 메뉴 | Hahmlet 600 24px, 메뉴 15px | 먹색 `#23302f` |
| 67~163px | 제목과 한 줄 설명 | Hahmlet 600 28px, 설명 IBM Plex Sans KR 16px | 먹색, 설명 `#5b6764` |
| 173~217px | 노선 고르기 | 17px, 고른 노선 아래 3px 줄 | 줄만 벽돌색 `#b8330f` |
| 229~387px | 기차표: 역 두 칸, 날짜와 시각 세 칸 | 이름표 13px, 값 600 16px | 위 2px 실선, 칸 사이 점선 `#bfc1b5` |
| 404~437px | 답 "왼쪽 창에 앉으세요" | Hahmlet 600 25px | 벽돌색 |
| 439~509px | 보이는 산의 수, 산 셋의 순위 링크, 출처와 측정 주 | 16px, 15px, 13px | 먹색, 출처 `#5b6764` |
| 517~563px | 이 기차 담아 두기 | 16px, 높이 46px | 1px 먹색 줄, 채움 없음 |
| 577~841px | 열차 창과 능선 | 산 이름 Hahmlet | 창틀 `#2c3938` 7px, 모서리 24px |

바탕은 기차표 종이색 `#ece9de` 하나입니다. 그라데이션, 그림자, 이모지, 카드 격자는 쓰지 않았습니다.

```css
/* web/app/phone.css에서 */
@media (max-width: 620px) {
  .ticket { grid-template-columns: repeat(6, 1fr); }       /* 역은 3칸씩, 날짜와 시각은 2칸씩 */
  .ticket select, .ticket input { font-size: 16px; }       /* iPhone에서 화면이 확대되지 않는 크기 */
  .window { margin-left: -10px; margin-right: -10px; }     /* 창은 화면 폭을 더 쓴다 */
  .window canvas { height: 264px; border-width: 7px; border-radius: 24px; }
  .table { grid-template-columns: 1fr; }                   /* 좌우 창의 시각표를 한 줄로 */
}
```

### 휴대폰에서 잰 값

[`web/test/phone.cjs`](web/test/phone.cjs)가 일곱 화면(첫 화면, 서울–부산, 보이는 산이 없는 구간, 용산–광주송정, 산 목록, 산 설명, 계산한 방법)을 일곱 가지 크기로 열어 잽니다. 2026년 12월 26일 Chromium에서 잰 값이며, 실제 휴대폰 기기로 잰 값은 아닙니다.

| 화면 | 가로 넘침 | 잘린 칸 | 앉을 쪽 아래 끝 | 열차 창 아래 끝 | 가장 낮은 버튼 | 가장 작은 글자 | 입력 글자 | 다시 열었을 때 담아 둔 기차 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 320×568 | 0px | 0곳 | 473px | 898px | 40px | 13px | 16px | 남음 |
| 360×640 | 0px | 0곳 | 473px | 877px | 40px | 13px | 16px | 남음 |
| 375×667 | 0px | 0곳 | 437px | 841px | 40px | 13px | 16px | 남음 |
| 390×844 | 0px | 0곳 | 437px | 841px | 40px | 13px | 16px | 남음 |
| 412×915 | 0px | 0곳 | 437px | 841px | 40px | 13px | 16px | 남음 |
| 768×1024 | 0px | 0곳 | 390px | 883px | 40px | 13px | 18px | 남음 |
| 1440×900 | 0px | 0곳 | 403px | 1013px | 40px | 13px | 18px | 남음 |

앉을 쪽은 일곱 크기 모두 첫 화면 안에 나옵니다.

## 다시 열 때

"이 기차 담아 두기"를 누르면 역, 날짜, 시각, 앉을 쪽을 브라우저의 `localStorage`에 적습니다([`web/components/saved.tsx`](web/components/saved.tsx)). 창을 닫았다가 어느 노선을 열어도 맨 위에 "담아 둔 기차"가 남은 날짜와 함께 나오고, 누르면 그 기차로 돌아갑니다. 여섯 편까지 담고, 로그인은 없습니다.

## 안 될 때 화면에 나오는 말

| 때 | 화면에 나오는 말 | 코드 |
| --- | --- | --- |
| 보이는 산이 없음 | "경주–울산에서는 보이는 산이 0곳입니다"와 전체 노선 보기 버튼 | `web/components/ride.tsx` |
| 응답이 2.5초 넘게 늦음 | "GenRank.com 응답이 늦어 추천 목록을 기다리고 있습니다. 받는 대로 산 이름을 채웁니다." 4초마다 세 번 다시 받고, 그래도 늦으면 "다시 받기" 버튼 | 문구 `web/lib/genrank.ts`, 화면 `web/components/notice.tsx` |
| GenRank.com이 답하지 않음 | "GenRank.com이 지금 답하지 않습니다. 잠시 뒤 새로 고쳐 주세요." | 같음 |
| 읽을 수 있는 횟수를 다 씀 | "GenRank.com에서 오늘 읽을 수 있는 횟수를 다 썼습니다. 내일 다시 열어 주세요." | 같음 |
| 키가 없거나 틀림 | "GenRank.com 접속 키가 없거나 맞지 않아 추천 목록을 읽지 못했습니다." | 같음 |

추천 목록을 받지 못한 동안에도 창에는 지도에 있는 봉우리 이름이 나옵니다.

## 따로 열리는 주소

| 주소 | 내용 |
| --- | --- |
| `/line/yongsan-mokpo`, `/line/seoul-busan` | 노선마다 앉을 쪽과 시각 |
| `/line/yongsan-mokpo/yongsan/gwangju-songjeong`처럼 출발역과 도착역마다 하나 | "용산에서 광주송정까지, 어느 쪽 창에 앉을까"에 바로 답함 |
| `/mountain` | GenRank.com 산 카테고리의 산 가운데 보이는 산과 안 보이는 산 |
| `/question/mountain-trails-beginners-ko`처럼 질문마다 하나 | "초보자에게 가장 좋은 등산 코스는?"처럼 AI에게 물은 질문, 답에 나온 산 가운데 기차에서 보이는 산, AI 답변 원문 링크 |
| `/mountain/덕유산`처럼 산마다 하나 | 그 산이 보이는 구간, 또는 가리는 지형의 단면 |
| `/how` | 계산한 방법 |

주소마다 제목, 설명, 공유 그림(og:image)을 따로 만듭니다. 산 옆에는 순위와 측정 주를 적고 GenRank.com 원문으로 연결합니다.

## 실행

Node.js 22 이상이 필요합니다.

```sh
cd web
npm install
cp .env.example .env.local   # GENRANK_API_KEY에 https://www.genrank.com/api-key 에서 받은 키를 넣습니다
npm run dev                  # http://localhost:3000
npm test
```

키가 없어도 화면은 열립니다. 추천한 산 대신 지도에 있는 봉우리 이름만 나오고, 그 까닭을 화면에 적습니다.

## 쓴 GenRank.com API

서버에서만 부르고, 키는 환경 변수로만 읽습니다(`web/lib/genrank.ts`).

| 경로 | 쓰는 곳 | 저장 |
| --- | --- | --- |
| `GET /api/v2/runs` | 끝난 측정 주 확인 | 6시간 |
| `GET /api/v2/categories/places-travel-mountains/rankings` | AI가 추천한 산 | 주가 바뀔 때까지 (최대 30일) |
| `GET /api/v2/categories/places-travel-parks/rankings` | 국립공원으로 추천한 산 | 같음 |
| `GET /api/v2/categories/places-travel-mountains/questions` | 산 순위를 만든 질문 | 6시간 |
| `GET /api/v2/questions/results` | 질문마다 AI가 답한 산. 이름과 답한 AI의 수만 남기고, 답변 글은 저장하지 않고 원문으로 연결합니다 | 주가 바뀔 때까지 (최대 30일) |

순위는 AI 답변에 나온 순서일 뿐, 산의 품질이 아닙니다. 저장소에는 GenRank.com 응답을 넣지 않습니다.

## 보이는지 계산한 방법

`pipeline/`의 Python 코드가 미리 계산합니다.

1. `route.py`: 철도 구간을 이어 역과 역 사이의 실제 선로를 만들고 터널을 표시합니다.
2. `view.py`: 선로 100m마다 산 정상까지 직선을 긋고, 사이의 지형이 가리는지 봅니다. 500m마다 창밖 능선도 뽑습니다.
3. `gazetteer.py`: 산 이름이 어느 봉우리를 가리키는지 정한 지명 사전을 만듭니다.

건물, 방음벽, 나무, 날씨는 계산에 없습니다. 열차 시각은 표에 적힌 출발과 도착 사이를 구간별 속도로 나눈 어림값입니다.

입력 자료는 Overture Maps `2026-12-16.0`의 철도 구간과 봉우리입니다.

```sh
pip install numpy scipy pyarrow shapely
python pipeline/fetch.py work                      # rail.parquet, peaks.parquet
python pipeline/route.py pipeline/lines/honam.json work/rail.parquet work/route.npz
python pipeline/view.py pipeline/lines/honam.json work/route.npz work/peaks.parquet work web/data/lines/yongsan-mokpo.json web/public/lines/yongsan-mokpo.bin
# 서울–부산은 gyeongbu.json, seoul-busan으로 바꿔 한 번 더 실행합니다
python pipeline/gazetteer.py work/peaks.parquet web/data/gazetteer.json
```

## 출처와 도구

- 추천 데이터 출처: [GenRank.com](https://www.genrank.com)
- 철도와 봉우리: [Overture Maps Foundation](https://overturemaps.org), © OpenStreetMap contributors (ODbL)
- 지형: [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) (SRTM 등)
- 글꼴: Hahmlet, IBM Plex Sans KR (SIL Open Font License)
- 기획은 참가자가 골랐고, 코드와 문구는 Claude Code(Claude Opus 5.6)로 작성했습니다.
