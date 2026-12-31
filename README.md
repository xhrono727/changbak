# 창밖

기차표를 넣으면 AI가 추천한 산이 어느 쪽 창으로, 몇 시 몇 분에 보이는지 알려 주는 웹앱입니다. 지금은 용산–목포와 서울–부산 고속열차를 다룹니다.

- 좌석을 고를 때: 왼쪽 창과 오른쪽 창에서 보이는 산을 비교하고, 시각을 달력에 담습니다.
- 타고 있을 때: 휴대폰 위치로 지금 지점을 맞추고, 산이 보이기 1분 전에 알립니다.
- 다시 열 때: 담아 둔 기차가 맨 위에 남은 날짜와 함께 나옵니다. 이 휴대폰에만 저장합니다.
- 산마다: 보이는 구간을 적고, 안 보이는 산은 무엇에 가리는지 지형 단면으로 보여 줍니다.

## 화면과 디자인

| 첫 화면 | 기차를 따라 내려가는 노선도 | 안 보이는 산 | 산 목록 |
| --- | --- | --- | --- |
| ![첫 화면. 열차 창 안에 앉을 쪽과 창밖 풍경이 나온다](docs/screens/phone-home.png) | ![선로 왼쪽과 오른쪽에 산의 윤곽과 시각을 놓은 노선도](docs/screens/phone-list.png) | ![덕유산을 가리는 지형 단면](docs/screens/phone-hidden.png) | ![산마다 창에서 보이는 윤곽을 붙인 목록](docs/screens/phone-mountains.png) |

휴대폰 화면은 390×844 크기로 찍었습니다. [넓은 화면](docs/screens/desktop.png)과 [질문 페이지](docs/screens/phone-question.png)도 있습니다.

화면은 앉은 자리에서 보이는 차례대로 놓았습니다. 객실 벽에 창이 있고, 창턱 아래 선반에 기차표가 있고, 더 내려가면 선로가 이어집니다.

- 창: 답을 창밖 하늘에 적었습니다. 표를 고치지 않아도 기본 기차의 답이 먼저 나옵니다. 산 이름은 산꼭대기의 표지석처럼 흰 판에 적습니다.
- 풍경: 능선 세 겹은 그 지점의 실제 지형입니다. 하늘은 타는 날의 해 뜨고 지는 시각에 따라, 들은 달에 따라 색이 바뀝니다. 겨울에는 벼를 벤 논, 가을에는 익은 벼입니다. 들과 집, 아파트는 꾸민 그림이고 화면에도 그렇게 적었습니다.
- 기차표: 역 이름을 가장 크게 적고, 그 자리를 누르면 바로 고칩니다.
- 노선도: 시각표 대신 선로를 따라 내려갑니다. 산은 실제로 보이는 쪽에, 지나가는 차례대로 놓았습니다. 산의 윤곽도 그 산이 창에서 가장 잘 드러나는 자리의 실제 능선입니다([`web/lib/shape.ts`](web/lib/shape.ts)).
- 색: 객실의 회색, 표지판의 파랑, 창밖의 초록입니다. 주황은 산이 보이는 구간과 정상처럼 산을 가리킬 때만 씁니다. 그라데이션, 그림자, 이모지, 카드 격자는 쓰지 않았습니다.
- 글꼴: Pretendard 하나를 크기와 굵기로만 나눠 씁니다. 화면에 나온 글자가 든 조각만 받습니다.
- 휴대폰: 620px 이하에서 창이 화면 폭을 거의 다 쓰고, 기차표와 "기차에 탔다면"이 위아래로 놓입니다. 입력 글자는 16px, 버튼과 메뉴의 누르는 높이는 40px 이상입니다.

꾸밈 규칙은 [`web/app/globals.css`](web/app/globals.css)에, 휴대폰 규칙은 [`web/app/phone.css`](web/app/phone.css)에 있습니다. 페이지마다 첫 HTML의 `<style>`에 넣고 글꼴은 맨 뒤에서 받아, 통신이 느린 열차 안에서도 화면이 먼저 나옵니다. 풍경은 [`web/components/scene.ts`](web/components/scene.ts)가 그립니다.

### 휴대폰 첫 화면의 배치

390×844에서 위에서 아래로 이 순서와 크기입니다. 좌우 여백은 18px이고, 열차 창만 8px로 넓혔습니다.

| 위치(위에서부터) | 내용 | 글자 | 색 |
| --- | --- | --- | --- |
| 0~48px | 이름 "창밖"과 메뉴 | 800 23px, 메뉴 600 15px | 객실 벽 `#e6e9eb`, 글자 `#14202b` |
| 48~104px | 제목과 한 줄 설명 | 800 20px, 설명 14px | 설명 `#4b5863` |
| 104~486px | 열차 창과 풍경 | 산 이름 800 20px | 창틀 `#aeb6bd` 8px, 모서리 50px |
| 134~256px | 창 안의 답 "왼쪽 창가에 앉으세요"와 보이는 산의 수 | 800 42px, 600 16px | 흰색 |
| 412~460px | 창 방향과 달려 보기 | 700 15px, 높이 42px 이상 | 흰 바탕, 고른 쪽 `#14202b` |
| 496~556px | 산이 보이는 구간과 터널, 손잡이 | 역 이름 600 13px | 산 `#e8421a`, 터널 `#1c252c` |
| 558~649px | 지금 보이는 산, 시각, 순위 링크, 출처와 측정 주 | 800 20px, 14px, 13px | 출처 `#4b5863` |
| 675~981px | 노선 고르기와 기차표 | 역 이름 800 27px, 시각 700 18px | 선반 `#46525c`, 표 머리 `#0a58a8` |

```css
/* web/app/phone.css에서 */
@media (max-width: 620px) {
  .window { padding-inline: 8px; }                         /* 창은 화면 폭을 더 쓴다 */
  .pane canvas { height: 366px; border-width: 4px; border-radius: 42px; }
  .answer h2 { max-width: 6em; font-size: 42px; }          /* 답은 하늘에 두 줄로 */
  .tray .in { grid-template-columns: minmax(0, 1fr); }     /* 기차표와 탑승 안내를 위아래로 */
  .hill { width: calc(50% - 26px); }                       /* 선로 양쪽에 산을 놓는다 */
}
```

### 휴대폰에서 잰 값

[`web/test/phone.cjs`](web/test/phone.cjs)가 여덟 화면(첫 화면, 서울–부산, 경주–울산, 용산–광주송정, 질문, 산 목록, 산 설명, 계산한 방법)을 일곱 가지 크기로 열어 잽니다. 2026년 12월 31일 Chromium에서 잰 값이며, 실제 휴대폰 기기로 잰 값은 아닙니다.

| 화면 | 가로 넘침 | 잘린 칸 | 앉을 쪽 아래 끝 | 열차 창 아래 끝 | 기차표 역 아래 끝 | 가장 낮은 버튼 | 가장 작은 글자 | 입력 글자 | 다시 열었을 때 담아 둔 기차 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 320×568 | 0px | 0곳 | 225px | 478px | 881px | 42px | 13px | 16px | 남음 |
| 360×640 | 0px | 0곳 | 225px | 478px | 839px | 42px | 13px | 16px | 남음 |
| 375×667 | 0px | 0곳 | 225px | 478px | 839px | 42px | 13px | 16px | 남음 |
| 390×844 | 0px | 0곳 | 225px | 478px | 839px | 42px | 13px | 16px | 남음 |
| 412×915 | 0px | 0곳 | 225px | 478px | 839px | 42px | 13px | 16px | 남음 |
| 768×1024 | 0px | 0곳 | 201px | 620px | 1011px | 42px | 13px | 16px | 남음 |
| 1440×900 | 0px | 0곳 | 221px | 570px | 961px | 42px | 13px | 16px | 남음 |

앉을 쪽과 열차 창은 일곱 크기 모두 첫 화면 안에 나오고, 390×844에서는 기차표의 역까지 나옵니다.

## 다시 열 때

"이 기차 담아 두기"를 누르면 역, 날짜, 시각, 앉을 쪽을 브라우저의 `localStorage`에 적습니다([`web/components/saved.tsx`](web/components/saved.tsx)). 창을 닫았다가 어느 노선을 열어도 맨 위에 "담아 둔 기차"가 남은 날짜와 함께 나오고, 누르면 그 기차로 돌아갑니다. 여섯 편까지 담고, 로그인은 없습니다.

## 안 될 때 화면에 나오는 말

| 때 | 화면에 나오는 말 | 코드 |
| --- | --- | --- |
| 보이는 산이 없음 | "○○–○○에서는 보이는 산이 0곳입니다"와 전체 노선 보기 버튼. 구간은 매주 순위에 따라 달라집니다 | `web/components/ride.tsx` |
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
- 글꼴: [Pretendard](https://github.com/orioncactus/pretendard) (SIL Open Font License)
- 기획은 참가자가 골랐고, 코드와 문구는 Claude Code(Claude Opus 5.6)로 작성했습니다.
