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

휴대폰 화면은 390×844 크기로 찍었습니다. [넓은 화면](docs/screens/desktop.png)도 있습니다.

- 배치: 기차표, 앉을 쪽, 열차 창 순서입니다. 390×844에서는 셋이 스크롤 없이 한 화면에 들어옵니다. 표를 고치지 않아도 기본 기차의 답이 먼저 나옵니다.
- 색: 기차표 종이색, 산의 먹색, 창틀색을 바탕으로 쓰고, 벽돌색은 답과 지금 보이는 산을 가리킬 때 씁니다.
- 글꼴: 산 이름과 제목은 Hahmlet, 시각과 설명은 IBM Plex Sans KR입니다. 시각은 숫자 폭을 맞춰 줄이 흔들리지 않습니다.
- 나눔: 카드와 그림자를 쓰지 않고 기차표처럼 실선과 점선으로 나눕니다. 능선은 그림이 아니라 지형 자료로 그립니다.
- 휴대폰: 620px 이하에서 기차표가 두 줄로 바뀌고, 창은 화면 폭을 거의 다 쓰며, 좌우 창의 시각표는 한 줄로 이어집니다. 입력 글자는 16px, 버튼과 메뉴의 누르는 높이는 40px 이상입니다.

320, 360, 375, 390, 412, 768, 1440px 폭에서 첫 화면, 산 목록, 산 설명, 계산한 방법을 열어 가로로 넘치는 곳과 잘린 입력란이 없는지 쟀습니다. 규칙은 [`web/app/globals.css`](web/app/globals.css) 한 파일에 있고, 휴대폰 규칙은 맨 아래 `@media`에 모여 있습니다.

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
