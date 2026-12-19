"""Build a private, reviewable itinerary from one album or mixed folder on macOS."""
import argparse
from datetime import date, datetime
import json
import math
import os
from pathlib import Path
import secrets
import shutil
import subprocess as sp
import tempfile

from intake import REPO, check, labels, number, outside
from engine.pacing import destinations
from engine.mac_access import FILE_HELP, album

ENGINE = REPO / 'engine'
STILLS = {'.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif'}


def distance(point, stop):
    lat, lon, y, x = map(math.radians, [*point, stop['latitude'], stop['longitude']])
    a = math.sin((y-lat)/2)**2 + math.cos(lat)*math.cos(y)*math.sin((x-lon)/2)**2
    return 12742*math.asin(math.sqrt(min(1, a)))


def time_ok(stop, captured, year):
    if not captured:
        return True
    if stop.get('start') or stop.get('end'):
        return date.fromisoformat(stop['start']) <= captured <= date.fromisoformat(stop['end'])
    return captured.year == year and captured.month == stop['month']


def match(stops, home, year, captured, point):
    possible = [i for i,s in enumerate(stops) if time_ok(s, captured, year)]
    if point is None:
        if captured and len(possible) == 1:
            return possible[0], 'date only'
        return None, 'date missing or inconclusive'
    distances = [distance(point,s) for s in stops]
    nearest = min(distances)
    if nearest > 40 or distance(point, home) <= nearest + 5:
        return None, 'location outside the route or near home'
    near = [i for i,d in enumerate(distances) if d <= 40 and d < nearest+10]
    matches = [i for i in near if i in possible]
    if len(matches) == 1:
        return matches[0], 'location and date' if captured else 'location only'
    return None, 'multiple nearby stops' if matches else 'location and date disagree'


def folder_files(directory):
    check(directory.is_dir(), 'Choose a folder of selected photos.')
    entries = sorted((f for f in directory.iterdir() if not f.name.startswith('.')),
                     key=lambda f: f.name.casefold())
    check(all(f.is_file() and not f.is_symlink() and f.suffix.lower() in STILLS for f in entries),
          'Use one flat folder containing only still photos. Remove subfolders, links, movies or unsupported files from the selection.')
    return entries


def album_files(title, scratch):
    check(title.strip() and not title.startswith('-'), 'Supply the exact album name.')
    for n in range(1, 71):
        (scratch/str(n)).mkdir()
    info = album(title, 'curated', scratch)
    files = []
    for n in range(1, len(info)+1):
        group = folder_files(scratch/str(n))
        check(len(group)==1, f'Expected one photo for album item {n}. Try a folder export.')
        files.append(group[0])
    return files, info


def capture_time(raw):
    try:
        return datetime.strptime(raw, '%Y:%m:%d %H:%M:%S')
    except (ValueError, TypeError):
        return None


def read_photos(files, info, out, scratch):
    number(len(files), 5, 70, 'Selected photo count')
    media = out/'photos'
    media.mkdir()
    requests, copies = [], []
    for n, f in enumerate(files, 1):
        convert = f.suffix.lower() in ('.heic', '.heif')
        target = media/(f'{n:03d}'+('.jpg' if convert else f.suffix.lower()))
        requests.append({'file':str(f), 'jpeg':str(target) if convert else None})
        copies.append(target)
        if not convert:
            shutil.copyfile(f, target)
    binary = scratch/'metadata'
    sp.run(['swiftc','-module-cache-path',str(scratch/'modules'),str(ENGINE/'metadata.swift'),
            '-o',str(binary)],check=True)
    values = json.loads(sp.check_output([binary],input=json.dumps(requests),text=True))
    check(len(values)==len(files), 'Incomplete metadata scan.')
    for request,value in zip(requests,values):
        request['size'] = value.get('size')
    if any(r['jpeg'] for r in requests):
        sp.run(['node',str(ENGINE/'check-heic.cjs')],input=json.dumps(requests),text=True,check=True)
    for n, (f, meta) in enumerate(zip(copies,values)):
        library = info[n] if info else {}
        # Prefer original, local camera time to a date displayed in another time zone.
        captured = capture_time(meta.get('when')) or capture_time(library.get('when'))
        point = library.get('point') or meta.get('point')
        if not point or point == [0,0]:
            point = None
        yield f.relative_to(out).as_posix(), captured, point


def itinerary(data):
    year = number(data['year'],1000,9999,'Year')
    labels(data['home'], True)
    stops, windows = [], []
    for trip in data['trips']:
        number(trip['days'], 1, 366, 'Days away')
        check(trip['stops'], 'Each trip needs a stop.')
        for stop in trip['stops']:
            labels(stop)
            number(stop['month'],1,12,'Month')
            check(not stop.get('photos'), 'Use a fresh route without previous picks. Existing selections are preserved.')
            stop['photos'] = []
            stops.append(stop)
            window = dict(stop)
            dates = stop if 'start' in stop or 'end' in stop else trip
            if 'start' in dates or 'end' in dates:
                check('start' in dates and 'end' in dates and
                      date.fromisoformat(dates['start']) <= date.fromisoformat(dates['end']),
                      'Use both start and end dates in YYYY-MM-DD order.')
                window.update(start=dates['start'],end=dates['end'])
            windows.append(window)
    destinations(data['home'], stops)
    return year, stops, windows


def assign(data, records, itinerary_parts):
    year, stops, windows = itinerary_parts
    report = []
    data['pending'] = []
    for file, captured, point in sorted(records,key=lambda x:(x[1] or datetime.max,x[0])):
        idx, reason = match(windows,data['home'],year,captured.date() if captured else None,point)
        if idx is None:
            data['pending'].append(file)
        else:
            stops[idx]['photos'].append(file)
        report.append(dict(file=file,stop=idx+1 if idx is not None else None,reason=reason))
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('route')
    parser.add_argument('output')
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--album',help='One named album in Photos on this Mac')
    mode.add_argument('--folder',help='Folder of chosen stills')
    args = parser.parse_args()
    data = json.loads(outside(args.route).read_text())
    parts = itinerary(data)
    out = outside(args.output)
    check(not out.exists(), 'Choose a fresh private output folder.')
    if args.folder is not None:
        folder = outside(args.folder)
        check(folder not in out.parents, 'Keep output separate from your source photos.')
        files, info = folder_files(folder), []
    out.mkdir(parents=True, mode=0o700, exist_ok=False)
    with tempfile.TemporaryDirectory(dir=out) as tmp:
        scratch = Path(tmp)
        if args.album is not None:
            files, info = album_files(args.album,scratch)
        records = list(read_photos(files,info,out,scratch))
    data["review"] = secrets.token_hex(16)
    report = assign(data,records,parts)
    (out/'trips.json').write_text(json.dumps(data,indent=2,ensure_ascii=False)+'\n')
    (out/'matches.json').write_text(json.dumps(report,indent=2)+'\n')
    sp.run(['node',str(ENGINE/'contacts.cjs'),str(out)],check=True)
    if any(len(s['photos'])>8 or not s['photos'] for s in parts[1]):
        print('Check the stop counts in Review.html. Each stop needs 1–8 photos.')
    for i,s in enumerate(parts[1],1):
        print(f"{i}. {s['city']} · {len(s['photos'])} photos")
    print(f"{len(data['pending'])} unresolved · {sum(r['reason']=='date only' for r in report)} matched by date alone. Check Review.html or Review.jpg.")


if __name__=='__main__':
    os.umask(0o077)
    try:
        main()
    except PermissionError:
        raise SystemExit(FILE_HELP) from None
    except (OSError, ValueError, TypeError, KeyError, sp.CalledProcessError) as exc:
        raise SystemExit(f'Photo import stopped — {exc}')
