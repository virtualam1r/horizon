"""Preview, finish and smoke-test a local Horizon installation."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess as sp
import sys
import tempfile

from intake import REPO, check, music, outside, prepare
from engine.mac_access import FILE_HELP
from engine.pacing import recommend


def apply_picks(plan, picks):
    check(plan.get('review') and picks.get('review') == plan['review'],
          'These picks came from another review. Save picks in the matching Review.html.')
    stops = [s for t in plan['trips'] for s in t['stops']]
    source = [file for s in stops for file in s['photos']] + plan.get('pending', [])
    files = {Path(f).stem: f for f in source}
    groups = picks['groups']
    check(len(groups)==len(stops), 'The number of stops changed. Review the route again.')
    submitted = [i for group in groups for i in group]+picks['excluded']
    check(len(submitted)==len(source) and len(set(submitted))==len(source)
          and set(submitted)==set(files), 'Every photo must be selected or excluded exactly once.')
    if plan.get('discovery'):
        check(all(1<=len(g)<=6 for g in groups),'Discovery needs 1–6 picks per stop.')
    recommend([len(g) for g in groups])
    for stop, ids in zip(stops,groups):
        stop['photos'] = [files[i] for i in ids]
    plan['pending'] = []


def signature(root):
    digest = hashlib.sha256()
    for file in sorted(root.rglob('*')):
        check(not file.is_symlink(), 'Preview input contains a link. Prepare a fresh preview.')
        if file.is_file() and not file.name.startswith('.'):
            digest.update(file.relative_to(root).as_posix().encode())
            digest.update(hashlib.sha256(file.read_bytes()).digest())
    return digest.hexdigest()


def new_dir(dest):
    dest=outside(dest)
    check(not dest.exists(), 'Choose a fresh output folder. Earlier results have been preserved.')
    dest.mkdir(parents=True,mode=0o700,exist_ok=False)
    return dest


def preview(review, dest, picks=None):
    review=outside(review)
    plan=json.loads((review/'trips.json').read_text())
    if picks:
        apply_picks(plan,json.loads(outside(picks).read_text()))
    dest=outside(dest)
    check(not dest.exists(), 'Choose a new preview folder.')
    with tempfile.NamedTemporaryFile(mode='w',dir=review,suffix='.json') as temp:
        json.dump(plan,temp)
        temp.flush()
        prepare(temp.name, dest/'input')
    sp.run(['bash',REPO/'run.sh','proof',dest/'input',dest/'preview'],check=True)
    (dest/'approved-input.sha256').write_text(signature(dest/'input'))
    print('Review Cards.jpg, Photo-layouts.jpg, Route.csv and Summary.json in',dest/'preview')


def finish(proof, dest, song, start='0', bpm='120'):
    proof, dest = outside(proof), outside(dest)
    check(not dest.exists(), 'Use a new delivery folder.')
    src=proof/'input'
    check((proof/'approved-input.sha256').read_text()==signature(src),
          'The pictures or route changed after preview. Make a fresh preview first.')
    check(src not in dest.parents, 'Choose an output outside the preview input.')
    dest.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(dir=dest.parent) as temp:
        staged=Path(temp)/'input'
        shutil.copytree(src,staged)
        music(staged,song,start,bpm)
        sp.run(['bash',REPO/'run.sh','render',staged,dest],check=True)
    check(json.loads((dest/'Summary.json').read_text())==json.loads((proof/'preview/Summary.json').read_text()),
          'The delivery differs from the preview. Review before sharing.')


def demo(directory):
    root=new_dir(directory)
    sp.run(['node',REPO/'engine/demo.cjs',root],check=True)
    sp.run([sys.executable,REPO/'assign.py',root/'route.json',root/'review','--folder',root/'photos'],check=True)
    preview(root/'review',root/'proof')
    summary=json.loads((root/'proof/preview/Summary.json').read_text())
    expected=dict(photos=9,journeys=2,stops=3,days=12,miles=11504,seconds=15)
    check(all(summary[k]==v for k,v in expected.items()), 'Demo itinerary or photo assignment mismatch.')
    # Generate a quiet 120 BPM test signal, without a music download.
    sp.run(['ffmpeg','-nostdin','-v','error','-n','-f','lavfi','-i',
            'aevalsrc=0.1*sin(2*PI*220*t)*exp(-14*mod(t\\,0.5)):s=48000:d=15',root/'beat.wav'],check=True)
    finish(root/'proof',root/'delivery',root/'beat.wav')
    print('Demo passed. Open',root/'delivery/Travel-Log.mp4')


def main():
    os.umask(0o077)
    parser=argparse.ArgumentParser(description=__doc__)
    commands=parser.add_subparsers(dest='command',required=True)
    commands.add_parser('demo').add_argument('folder')
    proof=commands.add_parser('preview')
    proof.add_argument('review')
    proof.add_argument('output')
    proof.add_argument('--picks')
    render=commands.add_parser('finish')
    render.add_argument('proof')
    render.add_argument('output')
    render.add_argument('--song',required=True)
    render.add_argument('--start',default='0')
    render.add_argument('--bpm',default='120')
    args=parser.parse_args()
    if args.command=='demo':
        demo(args.folder)
    elif args.command=='preview':
        preview(args.review,args.output,args.picks)
    else:
        finish(args.proof,args.output,args.song,args.start,args.bpm)


if __name__=='__main__':
    try:
        main()
    except PermissionError:
        raise SystemExit(FILE_HELP) from None
    except (OSError,ValueError,KeyError,TypeError,sp.CalledProcessError) as exc:
        sys.exit(f'Horizon stopped — {exc}')
