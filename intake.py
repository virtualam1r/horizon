"""Turn a confirmed conversation into local, numbered render inputs."""
import calendar
import csv
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

from engine.mac_access import FILE_HELP
from engine.media import traveler_digest
from engine.pacing import LIMITS, capacity, destinations, recommend
REPO = Path(__file__).resolve().parent
FIELDS = 'folder city region latitude longitude month country continent from departure_label icon'.split()


def check(ok, text):
    if not ok:
        raise ValueError(text)


def outside(path):
    path = Path(path).expanduser().resolve()
    check(not any(part.casefold().endswith('.photoslibrary') for part in path.parts),
          'Use a named album or an exported folder outside the Photos library package.')
    check(path != REPO and REPO not in path.parents, 'Use a private folder outside the code repository.')
    return path


def number(n, low, high, label):
    check(type(n) is int and low <= n <= high, f'{label} must be a whole number from {low} to {high}.')
    return n


def labels(place, home=False):
    for key in (['city', 'region'] if home else ['city', 'region', 'country', 'continent']):
        text = place[key]
        check(isinstance(text, str) and text.strip() and text.strip()[0] not in '=+-@'
              and text.isprintable(), f'Check the {key} label.')
    for name, limit in [('latitude', 89.999999), ('longitude', 180)]:
        check(type(place[name]) in (int, float) and abs(place[name]) <= limit, f'Check {name}.')


def suggest(*counts):
    sizes = [int(n) for n in counts]
    print(f'Recommended {recommend(sizes)}s · {len(sizes)} stops · {sum(sizes)} photos')


def source(root, name, extensions):
    check(isinstance(name, str) and name and not Path(name).is_absolute(), 'Use relative filenames in the private folder.')
    path = (root/name).resolve()
    check(root in path.parents and path.is_file() and path.suffix.lower() in extensions, f'Check file or format for {name}.')
    return outside(path)


def prepare(plan, dest=None):
    plan = outside(plan)
    data = json.loads(plan.read_text())
    root = plan.parent
    check(not data.get("pending"), "Resolve the unassigned photo numbers before preparing a reel.")
    year = number(data['year'], 1000, 9999, 'Year')
    seconds = data.get('seconds', 'auto')
    home = data['home']
    labels(home, True)
    rows = [dict(home, folder='home')]
    days = month = 0
    sizes, photos, seen = [], [], set()
    check(data['trips'], 'Include at least one trip.')
    for i, trip in enumerate(data['trips'], 1):
        days += number(trip['days'], 1, 366, f'Days for trip {i}')
        check(trip['stops'], f'Add a stop to trip {i}.')
        print(f"Trip {i} · {trip['days']} days")
        for j, stop in enumerate(trip['stops']):
            labels(stop)
            month = number(stop['month'], max(1, month), 12, 'Month in travel order')
            picks = stop['photos']
            check(isinstance(picks, list) and 1 <= len(picks) <= 8, f"{stop['city']} needs 1–8 selected photos.")
            check(not data.get('discovery') or len(picks)<=6, 'Discovery allows six photos per stop.')
            sizes.append(len(picks))
            code = f'{len(sizes):02d}'
            row = dict(stop, folder=code)
            row['from'] = 'previous' if j else 'home'
            rows.append(row)
            print(f"  {code}  {calendar.month_abbr[month]}  {stop['city']} · {len(picks)} photos")
            for k, name in enumerate(picks, 1):
                f = source(root, name, ('.jpg', '.jpeg', '.png', '.webp'))
                digest = traveler_digest(f)
                check(digest not in seen, f'Duplicate photo at stop {code}, position {k}. Confirm a replacement.')
                seen.add(digest)
                photos.append((f, Path('photos')/code/f'{k:03d}{f.suffix.lower()}'))
    number(days, 1, 365+calendar.isleap(year), 'Total days in year')
    destinations(home, rows[1:])
    suggested = recommend(sizes)
    if seconds == 'auto':
        seconds = suggested
    capacity(seconds, sizes)
    print(f'Recommended {suggested}s · selected {seconds}s')
    journeys = len(data['trips'])
    trip_label = 'trip' if journeys == 1 else 'trips'
    print(f'{seconds}s · {journeys} {trip_label} · {len(sizes)} stops · {days} days · {len(photos)} photos')
    if dest is None:
        return
    dest = outside(dest)
    dest.mkdir(mode=0o700, parents=True, exist_ok=False)
    with (dest/'locations.csv').open('w', newline='') as f:
        w = csv.DictWriter(f, FIELDS, extrasaction='ignore')
        w.writeheader()
        for r in rows:
            w.writerow({k:r[k] for k in FIELDS[:9] if k in r})
    settings = dict(year=year, days=days, seconds=seconds, windowExit=False)
    (dest/'settings.json').write_text(json.dumps(settings, indent=2))
    for f, rel in photos:
        (dest/rel).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(f, dest/rel)


def verify_audio(wav, seconds):
    duration = subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration',
                                       '-of','csv=p=0',str(wav)])
    check(float(duration) >= seconds, 'Song excerpt too short. Choose an earlier start or longer recording.')


def audio(folder):
    folder = outside(folder)
    settings = json.loads((folder/'settings.json').read_text())
    check(settings['seconds'] in LIMITS, 'Invalid release length.')
    wav = source(folder, 'music.wav', ('.wav',))
    verify_audio(wav, settings['seconds'])


def music(folder, song, offset='0', bpm='120'):
    folder = outside(folder)
    song = outside(song)
    check(song.is_file() and song.suffix.lower() in ('.wav','.mp3','.m4a','.aac','.flac'), 'Choose a local audio file.')
    seconds = json.loads((folder/'settings.json').read_text())['seconds']
    start, speed = float(offset), 120/float(bpm) if float(bpm)>0 else 0
    check(seconds in LIMITS and 0 <= start < 86400 and 0.5 <= speed <= 2, 'Check offset and BPM (60–240).')
    out = folder/'music.wav'
    check(not out.exists() and not out.is_symlink(), 'Use a fresh input folder for a new track.')
    # Even atempo=1 can drop samples. Allow only small codec rounding errors.
    tempo = '' if speed == 1 else f',atempo={speed}'
    filters = (f'aresample=48000{tempo},apad=pad_len=2400,atrim=end_sample={seconds*48000},'
               f'afade=t=out:st={seconds-0.65}:d=0.65')
    with tempfile.TemporaryDirectory(dir=folder) as tmp:
        candidate = Path(tmp)/'mix.wav'
        subprocess.run(['ffmpeg','-nostdin','-n','-v','error','-protocol_whitelist','file,pipe',
                        '-ss',str(start),'-i',str(song),'-map','0:a:0','-vn','-map_metadata','-1',
                        '-af',filters,'-ac','2','-ar','48000','-c:a','pcm_s16le',str(candidate)], check=True)
        verify_audio(candidate, seconds)
        os.link(candidate,out)


if __name__ == '__main__':
    os.umask(0o077)
    try:
        command, *args = sys.argv[1:]
        {'recommend':suggest, 'check':lambda plan: prepare(plan), 'prepare':prepare, 'music':music, 'audio':audio}[command](*args)
    except PermissionError:
        raise SystemExit(FILE_HELP) from None
    except (OSError, ValueError, TypeError, KeyError, subprocess.CalledProcessError) as exc:
        sys.exit(f'Check the input or command — {exc}')
