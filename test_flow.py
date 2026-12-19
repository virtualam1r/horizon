from pathlib import Path
import json
import shutil
import subprocess as sp
import tempfile
import unittest

from horizon import apply_picks, signature
from intake import music, REPO


class FlowTests(unittest.TestCase):
    def setUp(self):
        self.plan=json.loads((REPO/'example.json').read_text())
        self.plan['review']='abc'
        self.groups=[]
        n=0
        for trip in self.plan['trips']:
            for stop in trip['stops']:
                self.groups.append([str(i) for i in range(n,n+3)])
                stop['photos']=['photos/'+i+'.jpg' for i in self.groups[-1]]
                n+=3

    def test_picks(self):
        self.plan['pending']=['photos/9.jpg']
        apply_picks(self.plan,dict(review='abc',groups=[['9','5','1'],['2','4'],['6','7','8']],excluded=['0','3']))
        self.assertEqual(self.plan['trips'][0]['stops'][0]['photos'],['photos/9.jpg','photos/5.jpg','photos/1.jpg'])
        self.assertFalse(self.plan['pending'])

    def test_wrong_or_lost_selection(self):
        with self.assertRaisesRegex(ValueError,'another review'):
            apply_picks(self.plan,dict(review='wrong'))
        self.groups[0].pop()
        for excluded in [[],['8'],['unknown']]:
            with self.assertRaisesRegex(ValueError,'exactly once'):
                apply_picks(self.plan,dict(review='abc',groups=self.groups,excluded=excluded))

    def test_change_detection(self):
        with tempfile.TemporaryDirectory() as temp:
            p=Path(temp)/'item.jpg'
            p.write_bytes(b'one')
            before=signature(p.parent)
            p.write_bytes(b'two')
            self.assertNotEqual(before,signature(p.parent))

    @unittest.skipUnless(shutil.which('ffmpeg') and shutil.which('ffprobe'),'Requires FFmpeg')
    def test_audio_length_and_retry(self):
        with tempfile.TemporaryDirectory() as temp:
            folder=Path(temp)
            (folder/'settings.json').write_text('{"seconds":15}')
            song=folder/'exact.wav'
            sp.run(['ffmpeg','-nostdin','-v','error','-f','lavfi','-i','sine=duration=15:sample_rate=48000',song],check=True)
            with self.assertRaisesRegex(ValueError,'too short'):
                music(folder,song,1)
            self.assertFalse((folder/'music.wav').exists())
            music(folder,song)
            with self.assertRaisesRegex(ValueError,'fresh'):
                music(folder,song)
