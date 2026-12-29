"""Regenerate regional screening statistics, independent of the Denton routing matrix."""
import csv
import json
import subprocess
from pathlib import Path
from zipfile import ZipFile

import geopandas as g
import numpy as np
from pyproj import Transformer
from shapely import coverage_simplify, get_parts

root = Path(__file__).resolve().parents[1]
raw = root / 'raw'
tiger = 'https://www2.census.gov/geo/tiger/TIGER2024/'
counties = {'085':'Collin','113':'Dallas','121':'Denton','439':'Tarrant'}
where = " IN ('085','113','121','439')"


def fetch(name, url):
    target = raw / name
    target.parent.mkdir(exist_ok=True, parents=True)
    if not target.exists():
        temp = target.with_suffix('.part')
        subprocess.run(['curl','-fsSL','--retry','3',url,'-o',str(temp)],check=True)
        temp.replace(target)
    return target


with ZipFile(fetch('tx.zip', tiger+'TABBLOCK20/tl_2024_48_tabblock20.zip')) as z:
    dbf = z.extract('tl_2024_48_tabblock20.dbf', raw)
blocks = g.read_file(dbf,where='COUNTYFP20'+where+' AND POP20>0',ignore_geometry=True)
assert blocks.GEOID20.is_unique and len(blocks)==69904
assert blocks.groupby('COUNTYFP20').POP20.sum().to_list()==[1064465,2613539,906422,2110640]
tracts = g.read_file(fetch('acs/tracts.zip',tiger+'TRACT/tl_2024_48_tract.zip'),
                     where='COUNTYFP'+where).to_crs(32614).sort_values('GEOID')
ids = blocks.GEOID20.str[:11]
assert set(ids)<=set(tracts.GEOID)
tracts.geometry = coverage_simplify(tracts.geometry.values, 65)
cms = fetch('hospitals.csv','https://data.cms.gov/provider-data/sites/default/files/resources/d3bf87c5505155f549d603688414f3c6_1793059553/Hospital_General_Information_2.csv')
with cms.open(encoding='latin1') as f:
    records={r['Facility ID']:r for r in csv.DictReader(f) if r['State']=='TX' and
             r['County/Parish'].title() in counties.values() and r['Hospital Type']=='Acute Care Hospitals'
             and r['Emergency Services']=='Yes'}
proj = Transformer.from_crs(4326,32614,always_xy=True)
def pixel(x,y):
    return [round((x-630000)/115,1),round((3710000-y)/115,1)]
def path(geom):
    return ''.join('M'+' '.join('%g,%g'%tuple(pixel(x,y)) for x,y in r.coords)+'Z'
                   for p in get_parts(geom) for r in [p.exterior,*p.interiors])
def bounds(geom):
    l,b,r,t=geom.bounds
    return [*pixel(l,t),*pixel(r,b)]
sites=[]
xy=[]
for row in csv.DictReader((root/'pipeline/region-sites.csv').open()):
    key=row['id']
    r=records.pop(key)
    x,y=proj.transform(float(row['lon']),float(row['lat']))
    xy.append((x,y))
    sites.append(dict(id=key,name=' '.join(r['Facility Name'].title().split()),
                      city=r['City/Town'].title(),pt=pixel(x,y)))
assert set(records)=={'670090','670309','670321','670340','670346'}
x,y=proj.transform(blocks.INTPTLON20.astype(float).values,blocks.INTPTLAT20.astype(float).values)
dist=np.hypot(x[:,None]-np.array(xy)[:,0],y[:,None]-np.array(xy)[:,1])/1609.344
radii=[3,5,10,15]
pop=blocks.POP20.values
nearest=dist.argmin(axis=1)
out=[]
for t in tracts.itertuples():
    idx=np.flatnonzero(ids.values==t.GEOID)
    stats=[]
    for radius in radii:
        counts=(dist[idx]<=radius).sum(axis=1)
        only=idx[counts==1]
        loss=np.bincount(nearest[only],weights=pop[only])
        stats.append([int(pop[idx[counts>0]].sum()),{sites[i]['id']:int(loss[i]) for i in np.nonzero(loss)[0]}])
    out.append(dict(id=t.GEOID,name=t.NAME,county=counties[t.COUNTYFP],d=path(t.geometry),pop=int(pop[idx].sum()),stats=stats))
areas=[]
for code,name in counties.items():
    geom=tracts[tracts.COUNTYFP==code].geometry.union_all()
    areas.append(dict(name=name,d=path(geom),bounds=bounds(geom)))
result=dict(sites=sites,areas=areas,tracts=out,radii=radii,bounds=bounds(tracts.geometry.union_all()))
for i,r in enumerate(radii):
    assert sum(t['stats'][i][0] for t in out)==int(pop[dist.min(axis=1)<=r].sum())
    for j,s in enumerate(sites):
        lost=(dist[:,j]<=r)&((dist<=r).sum(axis=1)==1)
        assert sum(t['stats'][i][1].get(s['id'],0) for t in out)==int(pop[lost].sum())
    print(r,int(pop[dist.min(axis=1)<=r].sum()))
(root/'src/region.json').write_text(json.dumps(result,separators=(',',':'))+'\n')
