"""Build the tract context layer from Census table-based summary files."""
import csv
import io
import json
from pathlib import Path
import subprocess

import geopandas as gpd
from shapely import coverage_simplify
from shapely.geometry import mapping

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / 'raw' / 'acs'
CACHE.mkdir(parents=True, exist_ok=True)
BASE = 'https://www2.census.gov/programs-surveys/acs/summary_file/2024/table-based-SF/data/5YRData/'


def get(name, url):
    path = CACHE / name
    if not path.exists():
        temp = path.with_suffix('.part')
        subprocess.run(['curl', '-fsSL', '--retry', '3', url, '-o', str(temp)], check=True)
        temp.replace(path)
    return path


def read(table):
    path = get(table.lower()+'.dat', BASE+'acsdt5y2024-'+table.lower()+'.dat')
    with path.open('rb') as stream:
        header = next(stream)
        lines = [line for line in stream if line.startswith(b'1400000US48121')]
    records = csv.DictReader(io.StringIO((header+b''.join(lines)).decode()), delimiter='|')
    return {row['GEO_ID'][-11:]:row for row in records}


def estimate(row, table, col):
    value = int(row[f'{table}_E{col:03}'])
    if value < 0:
        raise ValueError(f'Unavailable estimate in {table} {row["GEO_ID"]}')
    return value


def share(table, row, cols):
    n = sum(estimate(row, table, c) for c in cols)
    denom = estimate(row, table, 1)
    assert 0 <= n <= denom and denom > 0
    return round(n*100/denom, 5)


def rounded(obj):
    if isinstance(obj, (list,tuple)):
        return [rounded(i) for i in obj]
    return round(obj,6)


if __name__ == '__main__':
    path = get('tracts.zip', 'https://www2.census.gov/geo/tiger/TIGER2024/TRACT/tl_2024_48_tract.zip')
    tracts = gpd.read_file(path, where="COUNTYFP='121'").sort_values('GEOID').to_crs(32614)
    data = json.loads((ROOT/'src/data.json').read_text())
    ids = {block[3][:11] for block in data['blocks']}
    assert set(tracts.GEOID) == ids and len(ids) == len(tracts) == 193
    tables = {key:read(key) for key in ['B19013','B08201','B01001','B18101']}
    assert all(set(t)==ids for t in tables.values())
    tracts.geometry = coverage_simplify(tracts.geometry.values, 20)
    tracts = tracts.to_crs(4326)
    output = []
    for t in tracts.itertuples():
        key = t.GEOID
        row = tables['B19013'][key]
        income = estimate(row,'B19013',1)
        moe = int(row['B19013_M001'])
        geo = mapping(t.geometry)
        output.append(dict(id=key, name=t.NAME, income=min(250000,income),
                           capped=income == 250001, incomeMoe=moe if moe>=0 else None,
                           vehicle=share('B08201',tables['B08201'][key],[2]),
                           senior=share('B01001',tables['B01001'][key],[*range(20,26),*range(44,50)]),
                           disability=share('B18101',tables['B18101'][key],[*range(4,20,3),*range(23,39,3)]),
                           geometry=dict(type=geo['type'],coordinates=rounded(geo['coordinates']))))
    (ROOT/'src/tracts.json').write_text(json.dumps(output,separators=(',',':'))+'\n')
