"""산 이름마다 전국에서 어느 봉우리를 가리키는지 정한 지명 사전을 만든다.

같은 이름의 산이 여럿이면 가장 높은 곳을 고르고, 널리 알려진 곳이 따로 있으면 좌표로 고른다.
순위나 추천 정보는 여기에 넣지 않는다. 추천 목록은 GenRank.com API에서만 읽는다.
"""
import json
import math
import re
import sys

import pyarrow.parquet as pq
import shapely.wkb

# 산 이름: 대표 봉우리 근처 좌표
WELL_KNOWN = {
    "남산": (37.5512, 126.9882), "청계산": (37.4290, 127.0430), "응봉산": (37.5483, 127.0299),
    "백암산": (35.4497, 126.8700), "영취산": (34.8190, 127.6960), "장산": (35.1960, 129.1440),
    "안산": (37.5767, 126.9456), "도봉산": (37.6988, 127.0155), "용마산": (37.5717, 127.0950),
    "인왕산": (37.5849, 126.9577), "아차산": (37.5713, 127.1036), "강천산": (35.4035, 127.0600),
    "지리산": (35.3370, 127.7306), "덕유산": (35.8600, 127.7465), "설악산": (38.1194, 128.4656),
    "한라산": (33.3617, 126.5292), "소백산": (36.9575, 128.4847), "치악산": (37.3650, 128.0556),
    "오대산": (37.7983, 128.5433), "속리산": (36.5432, 127.8709), "월악산": (36.8850, 128.1060),
    "북한산": (37.6587, 126.9779), "태백산": (37.0956, 128.9153), "무등산": (35.1244, 127.0091),
    "마니산": (37.6160, 126.4300), "마이산": (35.7600, 127.4130), "주왕산": (36.3920, 129.1660), "선운산": (35.4960, 126.5780),
}

# 널리 알려진 곳이 봉우리 자료에 없어, 같은 이름의 다른 산에 잘못 붙는 것
MISSING = {"장태산"}

# 산이 아니라 도시 이름인 것
CITIES = {"부산", "서산", "군산", "익산", "울산", "아산", "마산", "논산", "양산", "경산", "괴산", "예산", "금산", "오산"}


def main(peaks, out):
    rows, best = [], {}
    for p in pq.read_table(peaks).to_pylist():
        name, elev = (p["names"] or {}).get("primary"), p["elevation"]
        if p["class"] not in ("peak", "volcano") or not name or not elev:
            continue
        c = shapely.wkb.loads(p["geometry"]).centroid
        r = {"name": name, "elev": int(elev), "lat": round(c.y, 4), "lon": round(c.x, 4)}
        rows.append(r)
        m = re.match(r"([가-힣]{1,6}산)", name.replace(" ", ""))
        for base in ({m.group(1)} if m else set()) - CITIES - MISSING:
            if elev >= 200 and elev > best.get(base, {"elev": 0})["elev"]:
                best[base] = r
    for base, (la, lo) in WELL_KNOWN.items():
        near = [r for r in rows if math.hypot((r["lat"] - la) * 111, (r["lon"] - lo) * 89) < 1.6]
        same = [r for r in near if r["name"].replace(" ", "").startswith(base)] or near
        if same:
            best[base] = max(same, key=lambda r: r["elev"])
            print(base, "→", best[base]["name"], best[base]["elev"])
        else:
            best.pop(base, None)
            print(base, "→ 지도에 없음")
    json.dump(best, open(out, "w"), ensure_ascii=False, separators=(",", ":"))
    print(len(best), "곳")


if __name__ == "__main__":
    main(*sys.argv[1:3])
