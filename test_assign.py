from datetime import date, datetime
import io
import json
from contextlib import redirect_stderr
from unittest.mock import patch
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

from assign import album_files, assign, folder_files, itinerary, match
from intake import outside, prepare, REPO
from engine.mac_access import album, photos_error


class AssignmentTests(unittest.TestCase):
    def setUp(self):
        self.data = json.loads((REPO/'example.json').read_text())
        for trip in self.data['trips']:
            for stop in trip['stops']:
                stop.pop('photos')
        self.parts = itinerary(self.data)
        self.year, self.stops, self.windows = self.parts

    def pick(self, point=None, day=None):
        return match(self.windows, self.data['home'], self.year, day, point)[0]

    def test_gps(self):
        self.assertEqual(self.pick([41.15,-8.62]), 1)
        self.assertIsNone(self.pick([42.36,-71.05]))
        self.assertIsNone(self.pick([-20, 80]))

    def test_date_fallback_and_conflicts(self):
        self.assertEqual(self.pick(None,date(2027,8,9)), 2)
        self.assertIsNone(self.pick(None,date(2027,3,4)))
        self.assertIsNone(self.pick(None,date(2025,8,9)))
        self.assertIsNone(self.pick([41.15,-8.62],date(2027,8,9)))
        self.assertIsNone(self.pick())

    def test_repeated_destination(self):
        self.windows.append(dict(self.windows[0],month=10))
        self.assertIsNone(self.pick([38.72,-9.14]))
        self.assertEqual(self.pick([38.72,-9.14],date(2027,10,1)),3)

    def test_trip_and_stop_date_ranges(self):
        self.data['trips'][0].update(start='2027-03-01',end='2027-03-08')
        self.stops[0].update(start='2027-03-01',end='2027-03-04')
        self.stops[1].update(start='2027-03-05',end='2027-03-08')
        self.windows=itinerary(self.data)[2]
        self.assertEqual(self.pick(None,date(2027,3,4)),0)
        self.assertEqual(self.pick(None,date(2027,3,5)),1)
        self.assertIsNone(self.pick(None,date(2027,3,9)))

    def test_preserve_order_and_unresolved(self):
        records=[('003.jpg',datetime(2027,3,3),[38.72,-9.14]),
                 ('001.jpg',datetime(2027,3,1),[38.72,-9.14]),
                 ('002.jpg',None,None)]
        report=assign(self.data,records,self.parts)
        self.assertEqual(self.stops[0]['photos'],['001.jpg','003.jpg'])
        self.assertEqual(self.data['pending'],['002.jpg'])
        self.assertNotIn('38.72',json.dumps(report))
        with tempfile.TemporaryDirectory() as tmp:
            p=Path(tmp)/'p.json'
            p.write_text(json.dumps(self.data))
            with self.assertRaisesRegex(ValueError,'unassigned'):
                prepare(p)
        with self.assertRaisesRegex(ValueError,'preserved'):
            itinerary(self.data)

    def test_explicit_folder_only(self):
        with tempfile.TemporaryDirectory() as tmp:
            p=Path(tmp)
            (p/'one.heic').touch()
            self.assertEqual(folder_files(p),[p/'one.heic'])
            (p/'two.jpg').symlink_to(p/'one.heic')
            with self.assertRaises(ValueError):
                folder_files(p)

    def test_album_denied_once_and_redacted(self):
        title = 'Private album title'
        for stage in ('curated', 'scan', 'export'):
            error = subprocess.CalledProcessError(1, ['osascript', title],
                stderr=title + ' Not authorized to send Apple events to Photos. (-1743)')
            log = io.StringIO()
            with tempfile.TemporaryDirectory() as tmp, redirect_stderr(log), \
                    patch('subprocess.check_output', side_effect=error) as call:
                with self.assertRaisesRegex(ValueError, 'Automation') as stopped:
                    if stage == 'curated':
                        album_files(title, Path(tmp))
                    else:
                        album(title, stage, tmp, '2026' if stage == 'scan' else '["private-id"]')
                call.assert_called_once()
                self.assertEqual(call.call_args.kwargs['stderr'], subprocess.PIPE)
                self.assertNotIn(title, log.getvalue() + str(stopped.exception))
                self.assertIn('folder', str(stopped.exception))
                self.assertEqual('control Photos' in log.getvalue(), stage != 'export')

    def test_photos_errors_have_distinct_next_steps(self):
        for error, help_text in [
                ('(-1743)', 'Automation'), ('(-1744)', 'Automation'), ('(-128)', 'canceled'),
                ('(-1712)', 'timed out'), ('Use a unique album name', 'unique album'),
                ('This album contains videos', 'still photos'), ('5–70 selected photos', 'discovery'),
                ('Album changed', 'new scan'), ('Permission denied', 'Files & Folders'),
                ('unrecognized response', 'exported folder')]:
            result = photos_error('private path ' + error)
            self.assertIn(help_text, result)
            self.assertNotIn('private path', result)

    def test_photos_command_shapes(self):
        with patch('subprocess.check_output', return_value='[]') as call, redirect_stderr(io.StringIO()):
            album('Album', 'curated', 'out')
            self.assertEqual(call.call_args.args[0][-2:], ['Album', 'out'])
            album('Album', 'scan', '-', '2026')
            self.assertEqual(call.call_args.args[0][-4:], ['Album', '-', 'scan', '2026'])
            album('Album', 'export', 'out', '["private-id"]')
            self.assertEqual(call.call_args.args[0][-3:], ['Album', 'out', 'export'])
            self.assertEqual(call.call_args.kwargs['input'], '["private-id"]')

    def test_reject_library_package_and_alias(self):
        with tempfile.TemporaryDirectory() as tmp:
            package = Path(tmp)/'Mock.PhotosLibrary'
            package.mkdir()
            alias = Path(tmp)/'Alias'
            alias.symlink_to(package)
            for path in (package, package/'resources', alias/'originals'):
                with self.assertRaisesRegex(ValueError, 'exported folder'):
                    outside(path)

    @unittest.skipUnless(shutil.which('node'),'Node needed for the mock Photos adapter')
    def test_named_album_only(self):
        # No Photos access. Run the JavaScript adapter with a fake Photos app.
        subprocess.run(['node','-e',"""
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs')
const items=Array.from({length:5},()=>({filename:()=> 'IMG.jpg',location:()=> [1,2],date:()=>new Date(2027,2,3)}))
let hits=[], writes=[]
const album={name:()=> 'Year',mediaItems:()=>items}
const app={albums:{whose:q=>()=>{assert.equal(q.name._contains||q.name,'Year');return hits}},
           export:(list,opts)=>{assert.equal(opts.usingOriginals,false);writes.push(opts.to)}}
const env={Application:name=>{assert.equal(name,'Photos');return app},Path:x=>x}
vm.runInNewContext(fs.readFileSync('engine/album.js','utf8'),env)
const read=()=>JSON.parse(env.run(['Year','export']))
assert.throws(read,/unique album/)
hits=[album,album];assert.throws(read,/unique album/);assert.equal(writes.length,0)
hits=[album];assert.equal(read().length,5)
assert.deepEqual(writes,[1,2,3,4,5].map(n=>'export/'+n))
"""],cwd=REPO,check=True)
