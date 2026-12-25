"""Overture Maps에서 한국의 철도 구간과 봉우리를 받는다."""
import os
import sys

import pyarrow.dataset as ds
import pyarrow.fs as fs
import pyarrow.parquet as pq

RELEASE = "2026-12-16.0"
f = ds.field
SETS = {
    "rail": ("theme=transportation/type=segment", f("subtype") == "rail", ["id", "names", "class", "rail_flags", "geometry"]),
    "peaks": ("theme=base/type=land", f("class").isin(["peak", "volcano"]), ["names", "class", "elevation", "geometry"]),
}


def main(out):
    os.makedirs(out, exist_ok=True)
    s3 = fs.S3FileSystem(anonymous=True, region="us-west-2", proxy_options=os.environ.get("HTTPS_PROXY"))
    box = (f("bbox", "xmin") > 126) & (f("bbox", "xmax") < 129.7) & (f("bbox", "ymin") > 34.2) & (f("bbox", "ymax") < 38.7)
    for name, (path, only, columns) in SETS.items():
        table = ds.dataset(f"overturemaps-us-west-2/release/{RELEASE}/{path}/", filesystem=s3, format="parquet").to_table(columns=columns, filter=box & only)
        pq.write_table(table, os.path.join(out, name + ".parquet"))
        print(name, table.num_rows)


if __name__ == "__main__":
    main(sys.argv[1])
