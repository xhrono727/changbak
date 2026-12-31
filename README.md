# 창밖

기차표에 적힌 역과 시각을 넣으면, AI가 추천한 산이 어느 쪽 창으로 몇 시 몇 분에 보이는지 알려 주는 웹앱입니다. 용산~목포와 서울~부산 고속열차를 다룹니다. https://changbak.vercel.app

좌석을 고를 때는 왼쪽과 오른쪽에서 보이는 산을 견줘 보고 시각을 달력에 담습니다. 기차에 타서는 휴대폰 위치로 지금 자리를 맞추고, 산이 나오기 1분 전에 알림을 받습니다. 담아 둔 기차는 다음에 열 때 맨 위에 나옵니다. 안 보이는 산은 어디서 무엇에 가리는지 단면도로 볼 수 있습니다.

## 화면

| 첫 화면 | 노선도 | 안 보이는 산 | 산 목록 | 보이는 산이 없을 때 |
| --- | --- | --- | --- | --- |
| ![첫 화면. 열차 창 안에 앉을 쪽과 창밖 풍경이 나온다](docs/screens/phone-home.png) | ![선로 양쪽에 산의 윤곽과 시각을 놓은 노선도](docs/screens/phone-list.png) | ![덕유산을 가리는 지형 단면](docs/screens/phone-hidden.png) | ![산마다 창에서 보이는 윤곽을 붙인 목록](docs/screens/phone-mountains.png) | ![보이는 산이 0곳이라는 안내와 전체 노선 보기 버튼](docs/screens/phone-empty.png) |

맨 오른쪽은 목록을 비우고 찍은 화면입니다. 12월 27일 주에는 모든 구간에서 산이 한 곳 이상 보입니다. [넓은 화면](docs/screens/desktop.png), [질문 페이지](docs/screens/phone-question.png)

## 데이터에서 찾은 것

2026년 12월 27일 주의 GenRank.com 순위와 선로 100m마다의 지형 계산을 합쳐 나온 결과입니다. 화면의 숫자는 주가 바뀌거나 기차표를 고치면 다시 셉니다.

- 용산에서 목포까지 2시간 14분을 달리는 동안 AI가 추천한 산이 보이는 시간은 왼쪽 창 22분, 오른쪽 창 1분 4초입니다. 돌아올 때는 반대입니다.
- AI가 추천한 산 47곳 가운데 두 노선에서 보이는 산은 21곳입니다. 1,200m가 넘는 12곳은 하나도 안 보이고, 700m가 안 되는 산은 18곳 중 12곳이 보입니다.
- AI가 1위로 꼽은 설악산은 두 노선 모두에서 40km 넘게 떨어져 있습니다.

보이는 시간을 세는 코드는 [`web/lib/line.ts`](web/lib/line.ts)의 `seenMinutes`이고, 건물이 많은 도심 구간은 뺐습니다.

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

순위는 AI 답변을 기준으로 매긴 것이라 산의 품질과는 다릅니다. 저장소에는 GenRank.com 응답을 넣지 않습니다.

## 안 될 때 화면에 나오는 말

| 때 | 화면에 나오는 말 | 코드 |
| --- | --- | --- |
| 보이는 산이 없음 | "○○~○○에서는 보이는 산이 0곳입니다"와 전체 노선 보기 버튼. 구간은 매주 순위에 따라 달라집니다 | `web/components/empty.tsx` |
| 응답이 2.5초 넘게 늦음 | "GenRank.com 응답이 늦어서 추천 목록을 기다리는 중입니다. 받는 대로 산 이름이 나옵니다." 4초마다 세 번 다시 받고, 그래도 늦으면 "다시 받기" 버튼 | 문구 `web/lib/genrank.ts`, 화면 `web/components/notice.tsx` |
| GenRank.com이 답하지 않음 | "GenRank.com이 지금 응답하지 않습니다. 잠시 뒤에 새로 고침 해 주세요." | 같음 |
| 읽을 수 있는 횟수를 다 씀 | "GenRank.com에서 하루에 읽을 수 있는 횟수를 다 썼습니다. 내일 다시 와 주세요." | 같음 |
| 키가 없거나 틀림 | "GenRank.com 접속 키가 없거나 틀려서 추천 목록을 읽지 못했습니다." | 같음 |

추천 목록을 받지 못한 동안에도 창에는 지도에 있는 봉우리 이름이 나옵니다.

## 따로 열리는 주소

주소마다 제목(title), 설명(meta description), 공유 그림(og:image)이 다릅니다. 제목과 설명은 각 `page.tsx`의 `generateMetadata`가, 그림은 같은 폴더의 `opengraph-image.tsx`가 만듭니다.

| 주소 | 제목 | 공유 그림에 적는 말 |
| --- | --- | --- |
| `/` | 창밖: 이 기차, 어느 쪽 창에 앉을까 | AI가 추천한 산이 보이는 쪽과 시각 |
| `/line/seoul-busan` | 서울~부산 기차, 어느 쪽 창에 앉을까 | 창밖으로 ○○산이 보이는 자리(가장 크게 보이는 산) |
| `/line/yongsan-mokpo/yongsan/gwangju-songjeong`처럼 구간마다 | 용산에서 광주송정까지, 어느 쪽 창에 앉을까 | 그 구간에서 앉을 쪽과 보이는 산의 수 |
| `/mountain` | AI가 추천한 산, 기차에서 보일까 | 보이는 산과 앞산에 가리는 산을 나눴습니다 |
| `/mountain/내장산`처럼 산마다 | 내장산, 기차에서 보일까 | 목포 가는 길 왼쪽 창 |
| `/question/mountain-trails-beginners-ko`처럼 질문마다 | 초보자에게 가장 좋은 등산 코스는? AI가 답한 산, 기차에서 보일까 | AI가 답한 산 7곳 중 4곳이 창밖으로 보입니다 |
| `/how` | 계산한 방법 | 선로 100m마다 산 정상까지 직선을 긋습니다 |

산 옆에는 순위와 측정 주를 적고 GenRank.com 원문으로 연결합니다. 전체 주소는 [sitemap.xml](https://changbak.vercel.app/sitemap.xml)에 있습니다.

## 화면 구성

맨 위에는 열차 창을 두고 답을 창밖 하늘에 적었습니다. 표를 고치지 않아도 기본 기차의 답이 먼저 나옵니다. 창턱 아래는 탭으로 나눠, 필요한 것만 골라 봅니다([`web/components/tabs.tsx`](web/components/tabs.tsx)).

| 탭 | 내용 |
| --- | --- |
| 기차표 | 노선, 날짜, 역, 시각, 담아 두기, 타고 있을 때 알림 |
| 보이는 산 | 선로 양쪽에 산과 시각을 놓은 노선도, 달력에 담기, 일행에게 보내기 |
| 역별 자리 | 내리는 역마다 왼쪽과 오른쪽에서 보이는 산의 수 |
| AI 추천 | AI가 가장 먼저 꼽은 산, AI에게 물은 질문, 가까워도 안 보이는 산 |

고른 탭은 주소 끝에 `#mountains`처럼 남아서 그 탭이 열린 채로 보낼 수 있습니다. 안 고른 탭의 글도 첫 HTML에 모두 들어 있습니다. 산 목록도 보이는 산, 안 보이는 산, 질문으로 나눴습니다.

창밖의 능선 세 겹은 그 지점의 실제 지형입니다. 하늘은 타는 날의 해 뜨고 지는 시각에 맞춰 바뀌고, 논은 달마다 다릅니다. 겨울 논에는 하얀 볏짚 뭉치가 놓이고 가을 논은 노랗습니다. 논과 마을, 아파트는 꾸민 그림이라 화면에도 그렇게 적어 두었습니다. 그리는 코드는 [`web/components/scene.ts`](web/components/scene.ts)입니다.

노선도에서는 산을 실제로 보이는 쪽에 놓고, 창에서 크게 보이는 산일수록 크게 그렸습니다. 윤곽은 그 산이 창에서 가장 잘 드러나는 자리의 능선을 오려 낸 것입니다([`web/lib/shape.ts`](web/lib/shape.ts)).

색은 객실의 회색, 표지판의 파랑, 창밖의 초록이고, 산이 보이는 구간과 정상에만 주황을 씁니다. 답과 역 이름, 산 이름은 손으로 자른 간판 글씨에서 온 도현체로, 나머지는 Pretendard로 적었습니다.

본문은 17px에 줄 간격 1.6이고, 출처처럼 작은 글자도 14px 아래로 내리지 않았습니다. 창 그림 위의 글자를 뺀 나머지는 바탕과의 명암비가 모두 6:1을 넘습니다.

꾸밈 규칙은 [`web/app/globals.css`](web/app/globals.css), 휴대폰 규칙은 [`web/app/phone.css`](web/app/phone.css)에 있습니다. 둘 다 첫 HTML에 넣고 글꼴은 맨 뒤에서 받습니다. 통신이 느린 열차 안에서도 화면이 먼저 뜨게 하려는 것입니다.

### 휴대폰 첫 화면의 배치

390×844에서 잰 자리입니다. 좌우 여백은 18px이고 열차 창만 8px입니다.

| 위치(위에서부터) | 내용 | 글자 | 색 |
| --- | --- | --- | --- |
| 0~48px | 이름과 메뉴 | 도현 28px, 메뉴 16px | 객실 벽 `#e6e9eb`, 글자 `#14202b` |
| 48~107px | 제목과 한 줄 설명 | 도현 23px, 설명 15px | 설명 `#3a4650` |
| 107~429px | 열차 창과 풍경 | 산 이름 도현 23px | 창틀 `#aeb6bd` |
| 137~263px | 창 안의 답과 보이는 산의 수 | 도현 46px, 16px | 흰색 |
| 355~403px | 창 방향, 달려 보기 | 15px, 높이 42px 이상 | 흰 바탕, 고른 쪽 `#14202b` |
| 439~499px | 산이 보이는 구간과 터널 | 역 이름 14px | 산 `#e8421a`, 터널 `#1c252c` |
| 503~602px | 지금 보이는 산, 시각, 순위 링크, 출처와 측정 주 | 도현 24px, 15px, 14px | 출처 `#3a4650` |
| 610~666px | 탭 네 개 | 15px, 높이 42px | 바탕 `#cbd2d7`, 고른 탭은 아래 내용과 같은 색 |
| 678~903px | 기차표. 노선과 날짜, 역, 시각, 담아 두기 | 역 이름 도현 31px, 시각 18px | 선반 `#46525c`, 표 머리 `#0a58a8` |

```css
/* web/app/phone.css에서 */
@media (max-width: 620px) {
  .window { padding-inline: 8px; }
  .pane canvas { height: 306px; border-width: 4px; border-radius: 42px; }
  .answer h2 { max-width: 6em; font-size: 46px; }
  .tray .in { grid-template-columns: minmax(0, 1fr); }
  .hill { width: calc(50% - 26px); }
}
```

### 휴대폰에서 잰 값

[`web/test/phone.cjs`](web/test/phone.cjs)가 화면 여덟 개(첫 화면, 서울~부산, 경주~울산, 용산~광주송정, 질문, 산 목록, 산 설명, 계산한 방법)를 일곱 가지 크기로 열고 탭도 하나씩 눌러 가며 잽니다. 2026년 12월 31일 Chromium에서 쟀고, 실제 휴대폰으로 잰 값은 아닙니다.

| 화면 | 가로 넘침 | 잘린 칸 | 앉을 쪽 아래 끝 | 열차 창 아래 끝 | 기차표 시각 아래 끝 | 가장 낮은 버튼 | 가장 작은 글자 | 입력 글자 | 다시 열었을 때 담아 둔 기차 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 320×568 | 0px | 0곳 | 231px | 421px | 881px | 42px | 14px | 16px | 남음 |
| 360×640 | 0px | 0곳 | 231px | 421px | 877px | 42px | 14px | 16px | 남음 |
| 375×667 | 0px | 0곳 | 231px | 421px | 832px | 42px | 14px | 16px | 남음 |
| 390×844 | 0px | 0곳 | 231px | 421px | 832px | 42px | 14px | 16px | 남음 |
| 412×915 | 0px | 0곳 | 231px | 421px | 832px | 42px | 14px | 16px | 남음 |
| 768×1024 | 0px | 0곳 | 209px | 571px | 1015px | 42px | 14px | 16px | 남음 |
| 1440×900 | 0px | 0곳 | 231px | 447px | 891px | 42px | 14px | 16px | 남음 |

답과 열차 창은 일곱 크기에서 모두 첫 화면 안에 들어옵니다. 390×844와 1440×900에서는 기차표의 역과 날짜, 시각까지 보입니다.

## 다시 열 때

"이 기차 담아 두기"를 누르면 역, 날짜, 시각, 앉을 쪽을 브라우저의 `localStorage`에 적습니다([`web/components/saved.tsx`](web/components/saved.tsx)). 창을 닫았다가 어느 노선을 열어도 맨 위에 "담아 둔 기차"가 남은 날짜와 함께 나오고, 누르면 그 기차로 돌아갑니다. 여섯 편까지 담고, 로그인은 없습니다.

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
# 서울~부산은 gyeongbu.json, seoul-busan으로 바꿔 한 번 더 실행합니다
python pipeline/gazetteer.py work/peaks.parquet web/data/gazetteer.json
```

## 출처와 도구

- 추천 데이터 출처: [GenRank.com](https://www.genrank.com)
- 철도와 봉우리: [Overture Maps Foundation](https://overturemaps.org), © OpenStreetMap contributors (ODbL)
- 지형: [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) (SRTM 등)
- 글꼴: [도현](https://fonts.google.com/specimen/Do+Hyeon), [Pretendard](https://github.com/orioncactus/pretendard) (SIL Open Font License)
- 기획은 참가자가 골랐고, 코드와 문구는 Claude Code(Claude Opus 5.6)로 작성했습니다.
