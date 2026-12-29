"""Build offline county map in local coordinates, 20 display units per mile."""
from pathlib import Path
import json, csv, subprocess
import geopandas as g
from pyproj import Transformer
from shapely import get_parts
root=Path(__file__).resolve().parents[1]
raw=root/'raw'
raw.mkdir(exist_ok=True)
def fetch(name,url):
    f=raw/name
    if not f.exists():
        subprocess.run(['curl','-fLsS','--retry','3',url,'-o',str(f)+'.part'],check=True)
        Path(str(f)+'.part').rename(f)
    return f
tiger='https://www2.census.gov/geo/tiger/TIGER2024/'
tx=fetch('tx.zip',tiger+'TABBLOCK20/tl_2024_48_tabblock20.zip')
roads=g.read_file(fetch('roads.zip',tiger+'ROADS/tl_2024_48121_roads.zip'),where="MTFCC IN ('S1100','S1200')").to_crs(32614)
water=g.read_file(fetch('water.zip',tiger+'AREAWATER/tl_2024_48121_areawater.zip')).to_crs(32614)
blocks=g.read_file(tx,where="COUNTYFP20='121'",bbox=(-97.5,32.95,-96.8,33.46)).to_crs(32614)
assert blocks.POP20.sum()==906422 and blocks.GEOID20.is_unique
def pixel(x,y):
    return [round((x-649000)/80.4672,3),round((3701000-y)/80.4672,3)]
project=Transformer.from_crs(4326,32614,always_xy=True)
def xy(x,y):
    return pixel(*project.transform(float(x),float(y)))
def path(shapes):
    paths=[]
    for s in shapes:
        for p in get_parts(s.simplify(55)):
            line=p.exterior if p.geom_type=='Polygon' else p
            paths.append('M'+' '.join('%g,%g'%tuple(round(v,1) for v in pixel(*pt[:2])) for pt in line.coords))
    return ''.join(paths)
data=dict(border=path([blocks.geometry.union_all()]),roads=path(roads.geometry),water=path(water[water.area>60000].geometry),
          blocks=[[*xy(b.INTPTLON20,b.INTPTLAT20),b.POP20,b.GEOID20] for b in blocks.itertuples() if b.POP20])
places=[('Denton',-97.133,33.215),('Sanger',-97.17,33.36),('Pilot Point',-96.96,33.4),('Aubrey',-96.987,33.305),('Ponder',-97.287,33.183),('Justin',-97.296,33.084),('Little Elm',-96.93,33.16),('Lewisville',-96.995,33.048),('Flower Mound',-97.097,33.015),('Argyle',-97.18,33.12)]
data['labels']=[[name,*xy(x,y)] for name,x,y in places]
cms=fetch('hospitals.csv','https://data.cms.gov/provider-data/sites/default/files/resources/d3bf87c5505155f549d603688414f3c6_1793059553/Hospital_General_Information_2.csv')
with cms.open(encoding='latin1') as f:
    hospitals={h['Facility ID']:h for h in csv.DictReader(f) if h['State']=='TX' and h['Emergency Services']=='Yes'}
data['sites']=[]
with (root/'pipeline/sites.csv').open() as f:
    for r in csv.DictReader(f):
        h=hospitals[r['id']]
        x,y=xy(r['lon'],r['lat'])
        data['sites'].append(dict(id=r['id'],name=' '.join(h['Facility Name'].title().split()),city=h['City/Town'].title(),x=x,y=y))
print(len(data['blocks']),len(data['sites']))
(root/'src/data.json').write_text(json.dumps(data,separators=(',',':')))
