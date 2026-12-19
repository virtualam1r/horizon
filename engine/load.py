import csv, json, re, sys
from media import traveler_digest
from pacing import capacity, destinations
from pathlib import Path
root=Path(sys.argv[1]).resolve()
def check(ok,why):
    if not ok: raise SystemExit(why)
def read(name): return json.loads((root/name).read_text())
def write(name,value): Path(name).write_text(json.dumps(value,ensure_ascii=False,indent=2)+'\n')
settings=read('settings.json')
for k in ['year','days']:
    check(type(settings.get(k)) is int and settings[k]>0,'Missing or invalid '+k)
check(1000<=settings['year']<=9999 and settings['days']<=366,'Check dates')
rows=list(csv.DictReader((root/'locations.csv').open(encoding='utf-8-sig',newline='')))
check(len(rows)>=3 and rows[0]['folder']=='home','Start with home and at least 2 destinations.')
stops=rows[1:]
seen=set()
picks=[];photos=[];folders=set();lastMonth=0
for i,row in enumerate(rows):
    check(None not in row and None not in row.values(),'Check columns in row '+str(i+2))
    for key in row: row[key]=row[key].strip()
    code=row['folder']
    check(row['city'] and row['region'] and re.fullmatch(r'[a-zA-Z0-9_-]+',code) and code not in folders,'Check city, region and unique folder on row '+str(i+2))
    folders.add(code)
    row['lat']=float(row['latitude']);row['lon']=float(row['longitude'])
    check(abs(row['lat'])<90 and abs(row['lon'])<=180,'Check coordinates for '+code)
    if not i: continue
    row['month']=int(row['month'])
    check(1<=row['month']<=12 and row['month']>=lastMonth,'Check chronological month for '+code)
    lastMonth=row['month']
    check(row['country'] and row['continent'],'Missing country or continent in '+code)
    check(row['from']=='home' or (i>1 and row['from']=='previous'),'Invalid origin in '+code)
    check(not row.get('icon') or row['icon'] in map(str,range(14)),'Invalid icon in '+code)
    folder=root/'photos'/code
    check(folder.is_dir(),'Missing '+str(folder))
    files=sorted((p for p in folder.iterdir() if p.is_file() and not p.name.startswith('.')),key=lambda p:p.name.casefold())
    check(files,'No photos in '+code)
    pick=dict(stop=code,location=row['city']+', '+row['region'],photos=[])
    for j,f in enumerate(files,1):
        check(f.suffix.lower() in ['.jpeg','.jpg','.png','.webp'],'Supply a JPG, PNG or WebP copy of '+f.name)
        try:
            digest=traveler_digest(f)
        except ValueError as exc:
            raise SystemExit(str(exc)) from None
        check(digest not in seen,'Use a different photo for each selection.')
        seen.add(digest)
        pick['photos'].append(dict(order=j,selected=f.name))
        photos.append(dict(id=len(photos)+1,stop=code,order=j,file=f.name,source=f.relative_to(root).as_posix(),preview='work/p'+str(len(photos)+1)+'.jpg'))
    picks.append(pick)
seconds=settings['seconds']
try:
    destinations(rows[0], stops)
    capacity(seconds,[len(p['photos']) for p in picks])
except ValueError as exc:
    raise SystemExit(str(exc))
def distinct(key): return len({r[key].casefold() for r in stops})
n=sum(s['from']=='home' for s in stops)
settings.setdefault('tripCount',n)
settings.setdefault('tripLabel','TRIPS')
check(isinstance(settings['tripCount'],int) and settings['tripCount']>0 and settings['tripLabel'] in ('TRIPS','STOPS'),'Check tripCount or tripLabel')
tuning=read('tuning.json') if (root/'tuning.json').exists() else {}
write('work/project.json',dict(cfg=settings,home=rows[0],stops=stops,countries=distinct('country'),continents=distinct('continent'),tuning=tuning,journeys=n))
write('work/input.json',photos)
write('Picks.json',picks)
print(len(photos),'photos,',len(stops),'stops,',n,'journeys,',distinct('country'),'countries,',distinct('continent'),'continents')
