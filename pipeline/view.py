"""선로에서 어떤 산 정상이 보이는지, 창밖 능선이 어떤 모양인지 계산한다.

입력: <노선>.route.npz, 봉우리 목록(peaks.parquet), 지형 타일(SRTM 계열 1초 격자)
출력: web/data/lines/<노선>.json, web/public/lines/<노선>.bin
"""
import gzip
import json
import math
import os
import re
import subprocess
import sys

import numpy as np
import pyarrow.parquet as pq
import shapely.wkb
from scipy.ndimage import median_filter, uniform_filter1d

EYE = 3.0            # 선로에서 눈높이까지 (m)
R_EFF = 6371 * 1.15  # 대기 굴절을 감안한 지구 반지름 (km)
MAX_KM = 40          # 이보다 먼 산은 맑은 날에도 보기 어렵다고 보고 뺀다
HALF_FOV = 50        # 창으로 볼 수 있는 좌우 각도
SKY_STEP = 5         # 능선은 500 m마다 저장
BINS = 97
LAYERS = [(0.15, 3), (3, 11), (11, 45)]


class Terrain:
    def __init__(self, folder, lats, lons):
        self.la0, self.lo0 = min(lats), min(lons)
        n, m = len(lats), len(lons)
        self.top = max(lats) + 1
        self.grid = np.zeros((n * 3600 + 1, m * 3600 + 1), "f4")
        for la in lats:
            for lo in lons:
                name = f"N{la}E{lo}.hgt.gz"
                path = os.path.join(folder, name)
                if not os.path.exists(path):
                    subprocess.run(["curl", "-sf", "-o", path, f"https://s3.amazonaws.com/elevation-tiles-prod/skadi/N{la}/{name}"])
                try:
                    a = np.frombuffer(gzip.open(path).read(), ">i2").reshape(3601, 3601)
                except (OSError, EOFError):
                    continue
                r, c = (self.top - 1 - la) * 3600, (lo - self.lo0) * 3600
                self.grid[r:r + 3601, c:c + 3601] = np.maximum(a, 0)

    def at(self, lat, lon):
        r = np.clip(((self.top - lat) * 3600).round().astype(int), 0, self.grid.shape[0] - 1)
        c = np.clip(((lon - self.lo0) * 3600).round().astype(int), 0, self.grid.shape[1] - 1)
        return self.grid[r, c]


def drop(d):
    return d * d / (2 * R_EFF) * 1000


def write_public(line, path):
    """휴대폰으로 내려보내는 가벼운 파일. 창에 이름을 붙일 만한 봉우리만 남긴다."""
    peaks = []
    for p in sorted((p for p in line["peaks"] if p["spans"]), key=lambda p: -p["elev"]):
        spans = [x for x in p["spans"] if x["rise"] >= 0.8]
        # 같은 산의 작은 봉우리는 더 높은 봉우리 하나로 대신한다
        near = any(abs(p["lat"] - q[1]) < 0.018 and abs(p["lon"] - q[2]) < 0.022 for q in peaks)
        if spans and not near:
            peaks.append([p["name"], p["lat"], p["lon"], p["elev"], [[x["from"], x["to"], x["side"]] for x in spans]])
    json.dump({**{k: v for k, v in line.items() if k != "peaks"}, "peaks": peaks}, open(path, "w"), ensure_ascii=False, separators=(",", ":"))
    print("휴대폰용 봉우리", len(peaks), "곳,", os.path.getsize(path) // 1024, "KB")


def main(cfg_path, route, peaks, tiles, out_json, out_bin):
    cfg = json.load(open(cfg_path))
    z = np.load(route)
    s, lat, lon, tun = z["s"], z["lat"], z["lon"], z["tunnel"]
    pad = 0.45
    t = Terrain(tiles, range(int(lat.min() - pad), int(lat.max() + pad) + 1), range(int(lon.min() - pad), int(lon.max() + pad) + 1))
    ground = median_filter(t.at(lat, lon), 9)
    eye = uniform_filter1d(ground, 9) + EYE
    kx = 111.32 * np.cos(np.radians(lat))
    sl, so = uniform_filter1d(lat, 9), uniform_filter1d(lon, 9)
    head = np.degrees(np.unwrap(np.arctan2(np.gradient(so) * kx, np.gradient(sl) * 110.95)))
    head = uniform_filter1d(head, 5)

    # 1. 봉우리마다 보이는 구간
    found, seen = [], set()
    for p in pq.read_table(peaks).to_pylist():
        name = (p["names"] or {}).get("primary")
        elev = p["elevation"]
        if p["class"] != "peak" or not name or not elev or not re.search("[가-힣]", name):
            continue
        c = shapely.wkb.loads(p["geometry"]).centroid
        if (name, round(c.y, 2), round(c.x, 2)) in seen:
            continue
        seen.add((name, round(c.y, 2), round(c.x, 2)))
        dn, de = (c.y - lat) * 110.95, (c.x - lon) * kx
        d = np.hypot(dn, de)
        # 멀수록 높은 산만 살핀다 (시야각 0.4도 미만은 이름을 붙일 만큼 보이지 않는다)
        rise = np.degrees(np.arctan2(elev - eye - drop(d), d * 1000))
        rel = (np.degrees(np.arctan2(de, dn)) - head + 180) % 360 - 180
        ok = (~tun) & (d < MAX_KM) & (d > 0.3) & (rise > 0.4) & (np.abs(np.abs(rel) - 90) < HALF_FOV)
        idx = np.where(ok)[0]
        entry = {"name": name, "elev": int(elev), "lat": round(c.y, 4), "lon": round(c.x, 4), "nearest_km": round(float(d.min()), 1), "spans": []}
        if len(idx):
            f = np.linspace(0, 1, 260)[None, :] ** 1.5
            dd = d[idx, None] * f
            use = (dd > 0.1) & (dd < d[idx, None] - 0.35)
            h = t.at(lat[idx, None] + (c.y - lat[idx, None]) * f, lon[idx, None] + (c.x - lon[idx, None]) * f)
            ang = np.where(use, (h - eye[idx, None] - drop(dd)) / np.maximum(dd, 1e-6), -1e9)
            vis = idx[ang.max(1) < (elev - eye[idx] - drop(d[idx])) / d[idx]]
            if len(vis):
                side = np.sign(rel[vis])
                cut = np.where((np.diff(vis) > 4) | (np.diff(side) != 0))[0] + 1
                for g in np.split(vis, cut):
                    if len(g) >= 5:
                        b = g[rise[g].argmax()]
                        entry["spans"].append({"from": round(float(s[g[0]]), 1), "to": round(float(s[g[-1]] + 0.1), 1),
                                               "side": "R" if rel[b] > 0 else "L", "best": round(float(s[b]), 1),
                                               "km": round(float(d[b]), 1), "rise": round(float(rise[b]), 1)})
        entry["spans"] = [x for x in entry["spans"] if x["to"] - x["from"] >= 0.5]
        if entry["spans"] or entry["nearest_km"] < MAX_KM:
            if not entry["spans"]:
                # 왜 안 보이는지: 가장 가까운 지점에서 무엇이 가리는가
                j = int(np.where(tun, 1e9, d).argmin())
                f = np.linspace(0, 1, 120)
                prof = t.at(lat[j] + (c.y - lat[j]) * f, lon[j] + (c.x - lon[j]) * f)
                dd = d[j] * f
                a = np.where((dd > 0.1) & (dd < d[j] - 0.35), (prof - eye[j] - drop(dd)) / np.maximum(dd, 1e-6), -1e9)
                w = int(a.argmax())
                # 가리는 땅이 정말 있을 때만 적는다 (작거나 앞뒤로 비껴 있어 뺀 산도 있다)
                if a[w] >= (elev - eye[j] - drop(d[j])) / d[j]:
                    entry["blocked"] = {"at": round(float(s[j]), 1), "km": round(float(d[j]), 1), "eye": int(eye[j]),
                                        "by_km": round(float(dd[w]), 1), "by_m": int(prof[w]), "profile": [int(x) for x in prof]}
            found.append(entry)

    # 2. 창밖 능선 (앞, 중간, 먼 산 세 겹)
    k = np.arange(0, len(s), SKY_STEP)
    az = np.linspace(-HALF_FOV, HALF_FOV, BINS)
    sky = np.zeros((len(k), 2, len(LAYERS), BINS), "u1")
    for si, sign in enumerate((-1, 1)):
        a = np.radians(head[k][:, None] + sign * 90 + az[None, :])
        for li, (lo, hi) in enumerate(LAYERS):
            top = np.zeros((len(k), BINS), "f4")
            for d in np.geomspace(lo, hi, 90):
                h = t.at(lat[k][:, None] + d * np.cos(a) / 110.95, lon[k][:, None] + d * np.sin(a) / kx[k][:, None])
                top = np.maximum(top, np.degrees(np.arctan2(h - eye[k][:, None] - drop(d), d * 1000)))
            sky[:, si, li] = np.clip(top / 0.08, 0, 255)
    os.makedirs(os.path.dirname(out_json), exist_ok=True)
    os.makedirs(os.path.dirname(out_bin), exist_ok=True)
    sky.tofile(out_bin)

    edges = np.flatnonzero(np.diff(np.r_[0, tun.astype(int), 0]))
    tunnels = [[round(float(s[a]), 1), round(float(s[b - 1] + 0.1), 1)] for a, b in zip(edges[::2], edges[1::2])]
    line = {"slug": cfg["slug"], "name": cfg["name"], "speeds": cfg["speeds"], "urban": cfg.get("urban", []), "length": round(float(s[-1]), 1),
            "stations": [dict(slug=x["slug"], name=x["name"], km=round(float(q), 1)) for x, q in zip(cfg["stations"], z["station_km"])],
            "tunnels": tunnels, "sky": {"stepKm": SKY_STEP / 10, "bins": BINS, "halfFov": HALF_FOV, "unit": 0.08, "layers": len(LAYERS), "count": len(k)},
            "track": [[round(float(a), 4), round(float(b), 4)] for a, b in zip(lat[k], lon[k])],
            "heading": [round(float(h) % 360, 1) for h in head[k]],
            "eye": [int(e) for e in eye[k]],
            "peaks": found}
    write_public(line, out_bin.replace(".bin", ".json"))
    json.dump(line, open(out_json, "w"), ensure_ascii=False, separators=(",", ":"))
    v = [p for p in found if p["spans"]]
    print(f"봉우리 {len(found)}곳 가운데 {len(v)}곳이 보임, 능선 파일 {sky.nbytes // 1024} KB, json {os.path.getsize(out_json) // 1024} KB")
    for p in sorted(v, key=lambda p: -p["elev"])[:25]:
        b = max(p["spans"], key=lambda x: x["rise"])
        print(f"  {p['name']} {p['elev']}m  {b['side']} {b['best']}km 지점, {b['km']}km 거리, 구간 {len(p['spans'])}개, 합계 {sum(x['to'] - x['from'] for x in p['spans']):.1f}km")
    for n in ("무등산(천왕봉)", "내장산(신선봉)", "덕유산 향적봉", "월출산(천황봉)", "모악산", "관악산"):
        for p in found:
            if p["name"] == n and p["elev"] > 500:
                print("  확인", n, p["elev"], "보임" if p["spans"] else "안 보임 " + str({k: v for k, v in p["blocked"].items() if k != "profile"}))


if __name__ == "__main__":
    main(*sys.argv[1:7])
