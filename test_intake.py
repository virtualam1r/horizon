import io
import json
import subprocess
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from intake import prepare, REPO
from engine.pacing import capacity, recommend


class IntakeTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.data = json.loads((REPO/'example.json').read_text())
        self.stops = [s for t in self.data['trips'] for s in t['stops']]
        for stop in self.stops:
            for file in stop['photos']:
                p = self.root/file
                p.parent.mkdir(exist_ok=True)
                p.write_text(file)

    def go(self):
        p = self.root/'trips.json'
        p.write_text(json.dumps(self.data))
        with redirect_stdout(io.StringIO()):
            prepare(p, self.root/'input')

    def test_connected(self):
        self.go()
        self.assertEqual(json.loads((self.root/'input/settings.json').read_text())['days'], 12)
        self.assertEqual((self.root/'input/locations.csv').read_text().count(',previous,'), 1)
        self.assertEqual((self.root/'input/photos/02/001.jpg').read_text(), 'Porto/1.jpg')
        with self.assertRaises(FileExistsError):
            self.go()

    def test_limits(self):
        for seconds, count in [(15,10),(30,30),(45,50),(59,70)]:
            groups = [5]*(count//5)
            capacity(seconds,groups)
            with self.assertRaises(ValueError):
                capacity(seconds,groups+[1])
        with self.assertRaisesRegex(ValueError,'layouts'):
            capacity(30,[1]*14)

    def test_renamed_documentation_frames_are_blocked(self):
        photos = sorted((REPO/'docs/reference').glob('*.jpg'))
        self.assertEqual(len(photos), 6)
        target = self.root/self.stops[0]['photos'][0]
        for photo in photos:
            with self.subTest(photo=photo.name):
                target.write_bytes(photo.read_bytes())
                with self.assertRaisesRegex(ValueError,'Documentation frame'):
                    self.go()
                self.assertFalse((self.root/'input').exists())

    def test_reencoded_reference_guard(self):
        subprocess.run(['node','-e',r"""
const assert=require('node:assert/strict'),fs=require('node:fs'),sharp=require('sharp')
const checkPhoto=require('./engine/reference-check.cjs')
;(async()=>{
  for(const name of fs.readdirSync('docs/reference').filter(s=>s.endsWith('.jpg'))){
    const file='docs/reference/'+name
    await assert.rejects(checkPhoto(file,1),/documentation frame/)
    const copy=await sharp(file).resize(222).jpeg({quality:72}).toBuffer()
    await assert.rejects(checkPhoto(copy,2),/documentation frame/)
  }
  const other=await sharp({create:{width:360,height:640,channels:3,background:'#55aabb'}}).png().toBuffer()
  await checkPhoto(other,3)
})().catch(e=>{console.error(e);process.exitCode=1})
"""],cwd=REPO,check=True)

    def test_duplicate(self):
        self.stops[1]['photos'] = self.stops[0]['photos']
        with self.assertRaisesRegex(ValueError,'Duplicate'):
            self.go()

    def test_days(self):
        self.data['trips'][0]['days'] = 0
        with self.assertRaisesRegex(ValueError,'Days'):
            self.go()

    def test_missing_or_too_many(self):
        for picks in [[],['a.jpg']*9]:
            self.stops[0]['photos'] = picks
            with self.assertRaisesRegex(ValueError,'1–8'):
                self.go()

    def test_path(self):
        self.stops[0]['photos'] = ['../outside.jpg']
        with self.assertRaisesRegex(ValueError,'Check file'):
            self.go()

    def test_minimum(self):
        self.data['trips'] = self.data['trips'][:1]
        self.stops[1]['photos'].pop()
        self.go()
        cfg = json.loads((self.root/'input/settings.json').read_text())
        self.assertEqual((cfg['days'], cfg['seconds']), (8, 15))

    def test_distinct_stops(self):
        self.data['trips'] = self.data['trips'][:1]
        self.stops[1].update(city=' LISBON ',region='portugal')
        with self.assertRaisesRegex(ValueError, 'distinct'):
            self.go()
        self.stops[1].update(city='Some other name',latitude=38.7223,longitude=-9.1393)
        with self.assertRaisesRegex(ValueError, 'distinct'):
            self.go()

    def test_home_excluded(self):
        self.stops[1].update(self.data['home'])
        with self.assertRaisesRegex(ValueError, 'Home'):
            self.go()

    def test_too_small(self):
        for counts, message in [([5],'destinations'),([2,2],'5 photos'),([0,5],'1–8')]:
            with self.assertRaisesRegex(ValueError, message):
                recommend(counts)

    def test_recommendation(self):
        for counts, expected in [([3]*3,15), ([3,2,2,2],30), ([5,5],15), ([5,6],30),
                                 ([5]*6,45), ([5]*10,59), ([5]*14,59)]:
            self.assertEqual(recommend(counts), expected)
            capacity(expected, counts)
        for counts in [[1]*28,[5]*15]:
            with self.assertRaisesRegex(ValueError,'split'):
                recommend(counts)

    def test_override(self):
        self.data['seconds'] = 45
        self.go()
        self.assertEqual(json.loads((self.root/'input/settings.json').read_text())['seconds'],45)

    def test_unavailable_override(self):
        self.data['seconds'] = 16
        with self.assertRaisesRegex(ValueError,'15, 30'):
            self.go()
