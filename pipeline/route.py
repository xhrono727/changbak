"""역과 역 사이를 실제 선로로 잇고, 터널 구간을 표시한다.

입력: Overture Maps 철도 구간(rail.parquet)
출력: <노선>.route.npz  (100 m 간격 지점의 위도, 경도, 누적 거리, 터널 여부)
"""
import json
import math
import sys
from collections import defaultdict

import numpy as np
import pyarrow.parquet as pq
import shapely.wkb
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import dijkstra

STEP_KM = 0.1
# 지도에는 있지만 아직 열차가 다니지 않는 선로
NOT_OPEN = {"수색-광명 고속철도"}
FAST = {"경부고속선", "호남고속선", "수서평택고속선"}


def km(a, b):
    k = math.cos(math.radians((a[0] + b[0]) / 2))
    return math.hypot((a[0] - b[0]) * 110.95, (a[1] - b[1]) * 111.32 * k)


def load_graph(path):
    nodes, xy, edges = {}, [], []

    def node(lat, lon):
        key = (round(lat, 6), round(lon, 6))
        if key not in nodes:
            nodes[key] = len(xy)
            xy.append(key)
        return nodes[key]

    for row in pq.read_table(path).to_pylist():
        flags = row["rail_flags"] or []
        name = (row["names"] or {}).get("primary") or ""
        if row["class"] != "standard_gauge" and row["class"] != "unknown":
            continue
        if any("is_abandoned" in (f["values"] or []) or "is_disused" in (f["values"] or []) for f in flags):
            continue
        if name in NOT_OPEN:
            continue
        tunnels = [f["between"] or [0, 1] for f in flags if "is_tunnel" in (f["values"] or [])]
        cost = 1.0 if name in FAST else 1.25 if name else 1.6
        pts = [(p[1], p[0]) for p in shapely.wkb.loads(row["geometry"]).coords]
        seg = [km(a, b) for a, b in zip(pts, pts[1:])]
        total, run = sum(seg) or 1, 0
        for a, b, d in zip(pts, pts[1:], seg):
            mid = (run + d / 2) / total
            run += d
            tun = any(lo <= mid <= hi for lo, hi in tunnels)
            edges.append((node(*a), node(*b), max(d, 1e-6), max(d, 1e-6) * cost, tun, name))
    return np.array(xy), edges


def trace(xy, edges, stations):
    info, best = {}, {}
    for u, v, d, w, tun, name in edges:
        for k in ((u, v), (v, u)):
            if k not in best or w < best[k]:
                best[k] = w
                info[k] = (d, tun, name)
    keys = np.array(list(best))
    g = csr_matrix((list(best.values()), (keys[:, 0], keys[:, 1])), shape=(len(xy), len(xy)))
    path = []
    snapped = []
    for s in stations:
        d = np.hypot((xy[:, 0] - s["lat"]) * 111, (xy[:, 1] - s["lon"]) * 89)
        near = np.where(d < 0.25)[0]
        snapped.append(near if len(near) else np.array([d.argmin()]))
    # 역마다 여러 승강장 후보가 있으므로, 단계별로 가장 짧은 조합을 고른다.
    cost = {int(n): (0.0, None) for n in snapped[0]}
    stages = []
    for nxt in snapped[1:]:
        src = np.array(list(cost))
        dist, pred = dijkstra(g, indices=src, return_predecessors=True)
        new = {}
        for n in nxt:
            c = dist[:, n] + np.array([cost[int(s)][0] for s in src])
            i = int(c.argmin())
            if np.isfinite(c[i]):
                new[int(n)] = (float(c[i]), (int(src[i]), pred[i]))
        if not new:
            raise SystemExit("선로가 이어지지 않습니다: " + stations[len(stages) + 1]["name"])
        stages.append(new)
        cost = new
    end = min(cost, key=lambda n: cost[n][0])
    legs = []
    for new in reversed(stages):
        start, pred = new[end][1]
        leg = [end]
        while leg[-1] != start:
            leg.append(int(pred[leg[-1]]))
        legs.append(leg[::-1])
        end = start
    legs.reverse()
    path = legs[0][:]
    marks = [0, len(path) - 1]
    for leg in legs[1:]:
        path += leg[1:]
        marks.append(len(path) - 1)
    return path, marks, info


def main(cfg_path, rail, out):
    cfg = json.load(open(cfg_path))
    xy, edges = load_graph(rail)
    path, marks, info = trace(xy, edges, cfg["stations"])
    dist, tun, names = [0.0], [], defaultdict(float)
    for a, b in zip(path, path[1:]):
        d, t, n = info[(a, b)]
        dist.append(dist[-1] + d)
        tun.append(t)
        names[n] += d
    dist = np.array(dist)
    s = np.arange(0, dist[-1], STEP_KM)
    lat = np.interp(s, dist, xy[path, 0])
    lon = np.interp(s, dist, xy[path, 1])
    idx = np.clip(np.searchsorted(dist, s, side="right") - 1, 0, len(tun) - 1)
    np.savez(out, s=s, lat=lat, lon=lon, tunnel=np.array(tun)[idx], station_km=dist[marks])
    print(f"{dist[-1]:.1f} km, 터널 {np.array(tun)[idx].mean():.0%}")
    print({k or "(이름 없음)": round(v, 1) for k, v in sorted(names.items(), key=lambda x: -x[1])})
    for st, m in zip(cfg["stations"], marks):
        print(f"  {st['name']} {dist[m]:.1f} km")
    h = np.degrees(np.unwrap(np.arctan2(np.diff(lon) * np.cos(np.radians(lat[1:])), np.diff(lat))))
    turn = np.abs(h[5:] - h[:-5])
    print("500 m 안에서 가장 크게 꺾인 각도", round(float(turn.max())), "도, 지점", round(float(s[turn.argmax()]), 1), "km")


if __name__ == "__main__":
    main(*sys.argv[1:4])
