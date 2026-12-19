import io
import json
from datetime import datetime,timedelta
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest
from unittest.mock import patch
from types import SimpleNamespace

from discover import proposal,source_key,collect
from engine.discovery import Gazetteer,propose,shortlist
from horizon import apply_picks
from intake import REPO


class DiscoveryTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.db=Gazetteer()
        cls.home=cls.db.home('Boston','US')

    def sample(self, i, day, point):
        return dict(token=str(i),when=f'2026:03:{day:02d} 12:00:00',point=point)

    def test_year_home_missing_and_gaps(self):
        rows=[self.sample(1,1,[42.36,-71.05]), self.sample(2,2,None),
              self.sample(3,3,[38.72,-9.14]),self.sample(4,4,[41.15,-8.61]),
              self.sample(5,10,[38.72,-9.14]), self.sample(6,10,[42.36,-71.05]),
              self.sample(7,11,[38.72,-9.14]),dict(token='old',when='2025:03:01 10:00:00',point=[0,0])]
        visits,ids,counts=propose(rows,2026,self.home,self.db)
        self.assertEqual([v['journey'] for v in visits],[1,1,2,3])
        self.assertEqual(counts,dict(inYear=7,nearHome=2,missingLocation=1))
        self.assertEqual([v['place']['city'] for v in visits],['Lisbon','Porto','Lisbon','Lisbon'])
        self.assertEqual(ids['1'],['3'])
        self.assertIn('brief stop',visits[0]['flags'])
        self.assertNotIn('point',json.dumps(visits))

    def test_timeline_text(self):
        from discover import timeline_text
        self.assertIn('No stops found',timeline_text(2026,[],{}))
        visits,_,stats=propose([self.sample(1,1,[38.72,-9.14]),self.sample(2,2,[41.15,-8.61])],
                               2026,self.home,self.db)
        self.assertIn('needs two destinations',timeline_text(2026,visits[:1],stats))
        visits[1]['end']='2026-04-02'
        report=timeline_text(2026,visits,stats)
        self.assertEqual(report.count('## Trip '),1)
        for text in ('1. Lisbon','2. Porto','Mar 2 – Apr 2','1 photo to choose from','Keep this short stop?'):
            self.assertIn(text,report)

    def test_ranking(self):
        rows=[dict(stamp=datetime(2026,1,1)+timedelta(minutes=i),token=str(i),favorite=i==88)
              for i in range(100)]
        picks=shortlist(rows)
        self.assertEqual(len(set(picks)),20)
        self.assertIn('88',picks)
        self.assertEqual(shortlist(rows[:7]),[str(i) for i in range(7)])

    def test_large_album_approval(self):
        rows=[self.sample(i,1,[38.72,-9.14]) for i in range(1000)]
        rows.extend(self.sample(1000+i,2,[41.15,-8.61]) for i in range(25))
        rows.append(self.sample(1500,3,[49.28,-123.12]))
        visits,index,_=propose(rows,2026,self.home,self.db)
        plan,mapping=proposal(dict(year=2026,visits=visits,home=self.home),dict(year=2026,index=index),[1,2])
        self.assertEqual(len(mapping),40)
        self.assertNotIn('1500',mapping.values())
        self.assertTrue(plan['discovery'])
        keys=[Path(k).stem for k in mapping]
        picks=dict(review=plan['review'],groups=[keys[:7],keys[20:26]],excluded=keys[7:20]+keys[26:])
        with self.assertRaisesRegex(ValueError,'1–6'):
            apply_picks(plan,picks)
        picks['excluded'].append(picks['groups'][0].pop())
        apply_picks(plan,picks)
        self.assertEqual([len(s['photos']) for s in plan['trips'][0]['stops']],[6,6])

    def test_source_mismatch_blocks_access(self):
        args=SimpleNamespace(album='Chosen',folder=None)
        state=dict(source=source_key(args,'key'),salt='key',year=2026)
        args.album='Another'
        with patch('discover.album') as call:
            with self.assertRaisesRegex(ValueError,'same album'):
                collect(args,state,{},None,640)
            call.assert_not_called()

    def test_local_scan_writes_no_images(self):
        from discover import scan
        args=SimpleNamespace(year=2026,home='Boston',country='US',region=None,radius=40,gap=3,
                             album='Authorized',folder=None)
        with tempfile.TemporaryDirectory() as tmp:
            out=Path(tmp)/'plan'
            args.output=out
            metadata=[dict(id='test-local-id',point=[38.72937,-9.14],when='2026:03:01 01:00:00')]
            with patch('discover.album',return_value=metadata) as call:
                with patch('sys.stdout', new_callable=io.StringIO) as message:
                    scan(args)
                self.assertIn('1 possible stop.', message.getvalue())
                call.assert_called_once_with('Authorized','scan','-','2026')
            self.assertEqual({p.name for p in out.iterdir()},{'timeline.json','Timeline.md','.candidates.json'})
            for p in out.iterdir():
                self.assertNotIn('test-local-id',p.read_text())
                self.assertNotIn('38.72937',p.read_text())

    @unittest.skipUnless(shutil.which('node'),'Node required for simulated Photos')
    def test_album_adapter(self):
        subprocess.run(['node','-e',"""
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs')
const ids=['old','still','movie','missing'], selected=ids.map(id=>({id:()=>id}))
const collection=Object.assign(()=>selected,{id:()=>ids,location:()=>[null,[42,-71],null,[null,null]],
 favorite:()=>[false,true,true,false],filename:()=>['x.jpg','b.heic','c.mov','d.png'],
 date:()=>ids.map((_,i)=>new Date(i?2026:2025,0,1))})
const album={name:()=> 'Chosen',mediaItems:collection}
let writes=[]
const app={albums:{whose:q=>()=>[album]},export:([item],opts)=>writes.push([item.id(),opts.usingOriginals])}
const env={Application:()=>app,Path:x=>x,ObjC:{import:()=>{},unwrap:x=>x},
 $:{NSFileHandle:{fileHandleWithStandardInput:{}},NSString:{alloc:{initWithDataEncoding:()=>'["still"]'}}}}
vm.runInNewContext(fs.readFileSync('engine/album.js','utf8'),env)
const rows=JSON.parse(env.run(['Chosen','-','scan','2026']))
assert.deepEqual(rows.map(r=>r.id),['still','missing'])
assert.equal(rows[0].favorite,true)
assert.equal(rows[1].point,null)
assert.deepEqual(writes,[])
env.run(['Chosen','tmp','export'])
assert.deepEqual(writes,[['still',false]])
"""],cwd=REPO,check=True)
