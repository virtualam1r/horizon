"""Opt-in yearly discovery. Scan metadata, confirm visits, review thumbnails, then keep picks."""
import argparse
from datetime import date
import hashlib
import json
import os
from pathlib import Path
import secrets
import subprocess as sp
import sys
import tempfile

from assign import ENGINE, STILLS, folder_files, itinerary
from engine.discovery import Gazetteer, propose
from engine.mac_access import FILE_HELP, album
from horizon import apply_picks, new_dir
from intake import check, outside, number, prepare


def write(path, data):
    with path.open('x') as file:
        json.dump(data, file, indent=2, ensure_ascii=False)


def read(path):
    check(path.is_file() and not path.is_symlink(), 'Use the original private files from this run.')
    return json.loads(path.read_text())


def digest(text):
    return hashlib.sha256(text.encode()).hexdigest()


def image_info(requests, temp):
    binary=temp/'metadata'
    if not binary.exists():
        sp.run(['swiftc','-module-cache-path',str(temp/'modules'),str(ENGINE/'metadata.swift'),
                '-o',str(binary)],check=True)
    result=json.loads(sp.check_output([binary],input=json.dumps(requests),text=True))
    check(len(result)==len(requests),'Metadata scan incomplete.')
    return result


def source_key(args, salt):
    if args.album is not None:
        return digest(salt+'album:'+args.album)
    return digest(salt+'folder:'+str(outside(args.folder)))


def records(args, year, salt, temp, metadata=True):
    if args.album is not None:
        for row in album(args.album,'scan','-',str(year)):
            ref=row.pop('id')
            yield dict(row,token=digest(salt+ref+row['when']+str(row.get('point')))),ref
    else:
        folder=outside(args.folder)
        check(folder.is_dir() and not folder.name.endswith('.photoslibrary'),
              'Choose a flat folder of exported photos.')
        files=sorted(p for p in folder.iterdir() if p.suffix.lower() in STILLS
                     and not p.name.startswith('.') and not p.is_symlink() and p.is_file())
        for start in range(0,len(files),256):
            batch=files[start:start+256]
            rows=image_info([dict(file=str(p),skipUnreadable=True) for p in batch],temp) if metadata else [{}]*len(batch)
            for f,row in zip(batch,rows):
                stat=f.stat()
                token=digest(salt+json.dumps([f.name,stat.st_size,stat.st_mtime_ns]))
                yield dict(row,token=token),f


def timeline_text(year, visits, stats):
    def dates(first, last):
        a,b=map(date.fromisoformat,[first,last])
        left=f"{a:%b} {a.day}"
        if a==b:
            return left
        return left+('–'+str(b.day) if a.month==b.month else f" – {b:%b} {b.day}")

    lines=[f'# Your {year} trips','']
    if visits:
        lines.extend(['**Do these trips look right?** '
                      'Dates below come from the photos. Your actual travel dates may differ.', ''])
    else:
        lines.extend(['No stops found away from home. Check the year and whether the photos have locations, '
                      'or tell your agent where you went.', ''])
    last_trip=None
    for v in visits:
        if v['journey']!=last_trip:
            last_trip=v['journey']
            lines.extend([f'## Trip {last_trip}', ''])
        place=', '.join(filter(None,[v['place']['city'],v['place']['region']]))
        notes=[]
        if 'brief stop' in v['flags']:
            notes.append('Keep this short stop?')
        if 'confirm place' in v['flags']:
            notes.append('Check the city name.')
        n=v['options']
        fields=[f"**{v['visit']}. {place}**", dates(v['start'],v['end']),
                f"{n} photo"+('s' if n!=1 else '')+" to choose from"]
        if notes:
            fields.append(' '.join(notes))
        lines.append('- '+' · '.join(fields))
        lines.append('')
    if len(visits)==1:
        lines.extend(['A video needs two destinations. Tell your agent about another place you visited.', ''])
    elif visits:
        lines.extend(['Tell your agent which stops to keep, what to change and how many days each trip lasted. '
                      'Horizon will load photo choices only for the stops you approve.', ''])
    skipped=[]
    for key,why in [('nearHome','near home'),('missingLocation','without a usable location')]:
        if stats.get(key):
            skipped.append(str(stats[key])+' '+why)
    if skipped:
        lines.extend(['Photos left out of this list include '+' and '.join(skipped)+'.',''])
    lines.append('Approximate locations from [GeoNames](https://www.geonames.org/).')
    return '\n'.join(lines)+'\n'


def scan(args):
    year=number(args.year,1000,9999,'Year')
    places=Gazetteer()
    home=places.home(args.home,args.country,args.region)
    salt=secrets.token_hex(24)
    if args.folder is not None:
        check(outside(args.folder) not in outside(args.output).parents,'Keep the scan outside your source folder.')
    out=new_dir(args.output)
    with tempfile.TemporaryDirectory(dir=out) as tmp:
        stream=(r for r,_ in records(args,year,salt,Path(tmp)))
        visits,index,stats=propose(stream,year,home,places,args.radius,args.gap)
    write(out/'timeline.json',dict(year=year,home=home,counts=stats,visits=visits))
    write(out/'.candidates.json',dict(year=year,salt=salt,source=source_key(args,salt),index=index))
    (out/'Timeline.md').write_text(timeline_text(year,visits,stats))
    print(f"{len(visits)} possible stop{'s' if len(visits)!=1 else ''}. No pictures exported. Review Timeline.md before requesting any thumbnails.")


def proposal(data, index, ids):
    check(data['year']==index['year'],'Year changed. Scan again.')
    visits=data['visits']
    check(ids and len(set(ids))==len(ids),'Choose distinct visit numbers.')
    chosen=[v for v in visits if v['visit'] in ids]
    check([v['visit'] for v in chosen]==ids,'Use visit numbers in timeline order.')
    check(len(ids)<=27,'More than 27 stops cannot fit. Choose a subset or split the year.')
    trips=[]
    refs=[]
    seen=set()
    for v in chosen:
        group=v['journey']
        start,end=date.fromisoformat(v['start']),date.fromisoformat(v['end'])
        check(start<=end,'Check the proposed dates.')
        if not trips or group!=trips[-1]['journey']:
            check(group not in seen,'Keep connected stops together.')
            seen.add(group)
            trips.append(dict(journey=group,start=v['start'],end=v['end'],stops=[]))
        trip=trips[-1]
        trip['end']=max(trip['end'],v['end'])
        trip['days']=(date.fromisoformat(trip['end'])-date.fromisoformat(trip['start'])).days+1
        place=v['place']
        check(all(place.get(k) not in ('',None) for k in ('region','country','continent','latitude','longitude')),
              'Resolve unnamed locations with the traveler before loading thumbnails.')
        tokens=index['index'][str(v['visit'])]
        check(1<=len(tokens)<=20,'Invalid candidate count.')
        refs.extend(tokens)
        trip['stops'].append(dict(place,month=start.month,start=v['start'],end=v['end']))
    check(len(refs)>=5,'At least five candidates are needed. Include another visit or use a curated set.')
    for trip in trips:
        for a,b in zip(trip['stops'],trip['stops'][1:]):
            check((a['latitude'],a['longitude'])!=(b['latitude'],b['longitude']),
                  'Two connected visits share a city center. Check the trip boundary or choose one visit.')
    plan=dict(home=data['home'],year=data['year'],trips=trips,seconds='auto',discovery=True,
              review=secrets.token_hex(16))
    _,stops,_=itinerary(plan)
    mapping={}
    for stop,visit in zip(stops,chosen):
        for token in index['index'][str(visit['visit'])]:
            name=f'photos/{len(mapping)+1:03d}.jpg'
            stop['photos'].append(name)
            mapping[name]=token
    check(len(set(mapping.values()))==len(mapping),'Duplicate candidate references. Rescan the album.')
    return plan,mapping


def collect(args,state,outputs,target,edge):
    check(state['source']==source_key(args,state['salt']),'Use the same album or folder as the scan.')
    with tempfile.TemporaryDirectory(dir=target) as tmp:
        root=Path(tmp)
        required=set(outputs.values())
        available={r['token']:ref for r,ref in records(args,state['year'],state['salt'],root,False)
                   if r['token'] in required}
        check(set(available)==required,'A selected item changed or left the source. Review a fresh scan.')
        pairs=list(outputs.items())
        for offset in range(0,len(pairs),10):
            batch=pairs[offset:offset+10]
            with tempfile.TemporaryDirectory(dir=root) as work:
                temp=Path(work)
                files=[available[token] for _,token in batch]
                if args.album is not None:
                    for n in range(len(files)):
                        (temp/str(n+1)).mkdir()
                    status=album(args.album,'export',str(temp),json.dumps(files))
                    check(status['count']==len(files),'Incomplete export. Try again.')
                    groups=[folder_files(temp/str(n+1)) for n in range(len(files))]
                    check(all(len(g)==1 for g in groups),'Expected one still for each selection.')
                    files=[g[0] for g in groups]
                heic=[]
                jobs=[]
                for i,((name,_),f) in enumerate(zip(batch,files)):
                    check(Path(name).parent==Path('photos') and Path(name).stem.isdecimal()
                          and Path(name).suffix=='.jpg','Invalid candidate path.')
                    check(f.is_file() and not f.is_symlink(),'Missing still or link.')
                    src=f
                    if f.suffix.lower() in ('.heic','.heif'):
                        src=temp/f'copy-{i}.jpg'
                        heic.append(dict(file=str(f),jpeg=str(src)))
                    jobs.append(dict(src=str(src),out=str(target/Path(name).name),edge=edge))
                if heic:
                    for req,meta in zip(heic,image_info(heic,root)):
                        req['size']=meta.get('size')
                    sp.run(['node',ENGINE/'check-heic.cjs'],input=json.dumps(heic),text=True,check=True)
                sp.run(['node',ENGINE/'copies.cjs'],input=json.dumps(jobs),text=True,check=True)
            print(f'Prepared {offset+len(batch)} of {len(pairs)}',flush=True)


def review(args):
    root=outside(args.scan)
    state=read(root/'.candidates.json')
    data=read(root/'timeline.json')
    ids=[int(x) for x in args.visits.split(',')]
    plan,mapping=proposal(data,state,ids)
    out=new_dir(args.output)
    write(out/'trips.json',plan)
    write(out/'.shortlist.json',dict(year=state['year'],salt=state['salt'],source=state['source'],mapping=mapping))
    report=[]
    for i,stop in enumerate(s for trip in plan['trips'] for s in trip['stops']):
        report.extend(dict(file=f,reason='suggested',stop=i+1) for f in stop['photos'])
    write(out/'matches.json',report)
    with tempfile.TemporaryDirectory(dir=out) as tmp:
        thumbs=Path(tmp)
        collect(args,state,mapping,thumbs,480)
        sp.run(['node',ENGINE/'contacts.cjs',out,thumbs],check=True)
    print('Use Review.html to pick 1–6 per stop. Save picks before closing.')


def select(args):
    root=outside(args.review)
    plan=read(root/'trips.json')
    state=read(root/'.shortlist.json')
    check(plan.get('discovery') is True,'Use a discovery review.')
    apply_picks(plan,read(outside(args.picks)))
    chosen={f:state['mapping'][f] for t in plan['trips'] for s in t['stops'] for f in s['photos']}
    out=new_dir(args.output)
    dest=out/'photos'
    dest.mkdir()
    collect(args,state,chosen,dest,4096)
    write(out/'trips.json',plan)
    prepare(out/'trips.json')
    print('Check trip days and connections, then use this selection folder for the preview.')


def main():
    os.umask(0o077)
    parser=argparse.ArgumentParser(description=__doc__)
    commands=parser.add_subparsers(dest='step',required=True)
    for name in ('scan','review','select'):
        p=commands.add_parser(name)
        source=p.add_mutually_exclusive_group(required=True)
        source.add_argument('--album')
        source.add_argument('--folder')
        if name=='scan':
            p.add_argument('--year',type=int,required=True)
            p.add_argument('--home',required=True)
            p.add_argument('--country',required=True,help='Two-letter home country code')
            p.add_argument('--region')
            p.add_argument('--radius',type=int,default=40,choices=range(1,501),metavar='HOME_KM')
            p.add_argument('--gap',type=int,default=3,choices=range(1,32),metavar='DAYS')
        if name=='review':
            p.add_argument('scan')
            p.add_argument('--visits',required=True,help='Approved visit numbers in order, e.g. 1,2,4')
        if name=='select':
            p.add_argument('review')
            p.add_argument('--picks',required=True)
        p.add_argument('output')
    args=parser.parse_args()
    {'scan':scan,'review':review,'select':select}[args.step](args)


if __name__=='__main__':
    try:
        main()
    except PermissionError:
        raise SystemExit(FILE_HELP) from None
    except (ValueError,KeyError,TypeError,OSError,sp.CalledProcessError) as exc:
        sys.exit('Discovery stopped — '+str(exc) if not isinstance(exc,sp.CalledProcessError)
                 else 'Discovery stopped. Check the source files and setup. Use a fresh output to retry.')
