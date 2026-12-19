"""Offline visit proposals. Keep raw coordinates and unselected source IDs in memory."""
from collections import Counter, defaultdict
from datetime import datetime
from functools import lru_cache
import gzip
import json
import math
from pathlib import Path
import unicodedata

from assign import capture_time, distance
from intake import check

CONTINENTS = dict(NA='North America',SA='South America',EU='Europe',AF='Africa',
                  OC='Oceania',AS='Asia',AN='Antarctica')


def normalized(text):
    return ''.join(c for c in unicodedata.normalize('NFKD', text.casefold()) if c.isalnum())


class Gazetteer:
    def __init__(self):
        with gzip.open(Path(__file__).with_name('places.json.gz'),'rt',encoding='utf-8') as f:
            db=json.load(f)
        self.cells=defaultdict(list)
        self.cities=db['cities']
        self.countries=db['countries']
        for row in self.cities:
            self.cells[math.floor(row[4]),math.floor(row[5])].append(row)

    def label(self, row):
        name,ascii_name,code,region,lat,lon,pop=row
        country,continent=self.countries[code]
        return dict(city=name,region=region if code=='US' and region else country,
                    country=country,continent=CONTINENTS[continent],latitude=lat,longitude=lon)

    def home(self, name, country, region=None):
        key=normalized(name)
        matches=[r for r in self.cities if r[2]==country.upper()
                 and (region is None or r[3].upper()==region.upper())
                 and key in (normalized(r[0]),normalized(r[1]))]
        check(len(matches)==1,'Specify a unique home city and country, add the region code, or use a nearby city center.')
        return self.label(matches[0])

    @lru_cache(maxsize=8192)
    def nearest(self,lat,lon):
        options=[]
        radius=min(180,math.ceil(1/max(.001,math.cos(math.radians(lat)))))
        for y in range(math.floor(lat)-1,math.floor(lat)+2):
            for x in range(math.floor(lon)-radius,math.floor(lon)+radius+1):
                for row in self.cells.get((y,(x+180)%360-180),()):
                    d=distance([lat,lon],dict(latitude=row[4],longitude=row[5]))
                    if d<=80:
                        # Prefer a major city over its neighbouring small suburbs.
                        options.append((d-min(16,4*math.log10(max(1,row[6]/10000))),d,row))
        if not options:
            return None, None
        _,km,row=min(options)
        return self.label(row),km


def shortlist(rows):
    """Favor starred shots, suppress bursts and cover dates and time of day."""
    ranked=sorted(rows,key=lambda r:(not r.get('favorite',False),r['stamp'],r['token']))
    by_minute={}
    for r in ranked:
        by_minute.setdefault(r['stamp'].replace(second=0),r)
    pool=list(by_minute.values())
    result=[]
    dates=Counter()
    periods=Counter()
    while pool and len(result)<20:
        def priority(r):
            d=r['stamp']
            return (not r.get('favorite',False),dates[d.date()],periods[d.date(),d.hour//3],d,r['token'])
        best=min(pool,key=priority)
        pool.remove(best)
        result.append(best)
        t=best['stamp']
        dates[t.date()]+=1
        periods[t.date(),t.hour//3]+=1
    # Keep burst alternatives only if there were fewer than twenty distinct minutes.
    chosen={r['token'] for r in result}
    result.extend(r for r in ranked if r['token'] not in chosen and len(result)<20)
    return [r['token'] for r in sorted(result,key=lambda r:r['stamp'])]


def propose(rows, year, home, gazetteer, home_km=40, gap=3):
    counts=Counter()
    samples=[]
    for row in rows:
        stamp=capture_time(row.get('when'))
        if not stamp or stamp.year!=year:
            continue
        counts['inYear']+=1
        pt=row.get('point')
        if (not pt or len(pt)!=2 or pt==[0,0] or
            not all(type(v) in (float,int) and math.isfinite(v) for v in pt)
            or abs(pt[0])>90 or abs(pt[1])>180):
            counts['missingLocation']+=1
            continue
        samples.append(dict(stamp=stamp,point=pt,favorite=row.get('favorite',False),token=row['token']))
    samples.sort(key=lambda r:r['stamp'])
    visits=[]
    current=None
    previous=None
    trip=0
    for row in samples:
        t,p=row['stamp'],row['point']
        if distance(p,home)<=home_km:
            counts['nearHome']+=1
            previous=current=None
            continue
        if previous is None or (t.date()-previous.date()).days>gap:
            current=None
            trip+=1
        previous=t
        if current is None or distance(p,current['center'])>32:
            current=dict(trip=trip,rows=[],center=dict(latitude=p[0],longitude=p[1]))
            visits.append(current)
        current['rows'].append(row)
    timeline=[]
    choices={}
    for n,visit in enumerate(visits,1):
        group=visit['rows']
        # Label a representative point locally. Do not store GPS from the photo.
        lat,lon=group[len(group)//2]['point']
        label,km=gazetteer.nearest(round(lat,2),round(lon,2))
        start,end=group[0]['stamp'].date(),group[-1]['stamp'].date()
        flags=[]
        if len(group)<3 or (group[-1]['stamp']-group[0]['stamp']).total_seconds()<3600:
            flags.append('brief stop')
        if not label or km>25:
            flags.append('confirm place')
        if label is None:
            label=dict(city='Unidentified area '+str(n),region='',country='',continent='')
        candidates=shortlist(group)
        choices[str(n)]=candidates
        timeline.append(dict(visit=n,journey=visit['trip'],start=str(start),end=str(end),
                             observedDays=len({r['stamp'].date() for r in group}),
                             photos=len(group),options=len(candidates),flags=flags,place=label))
    return timeline,choices,dict(counts)
