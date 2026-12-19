import json,subprocess as sp,os
from pathlib import Path
def probe(f,*args):
    return json.loads(sp.check_output(['ffprobe','-v','error',*args,'-of','json',str(f)]))
def check(f,reels):
    seconds=json.loads(Path('Summary.json').read_text())['seconds']
    frames=seconds*60
    v,a=probe(f,'-show_streams')['streams']
    assert (v['codec_name'],v['profile'],v['pix_fmt'],v['field_order'])==('h264','High','yuv420p','progressive')
    assert v['color_range']=='tv' and all(v[k]=='bt709' for k in ('color_space','color_transfer','color_primaries'))
    assert (v['width'],v['height'],v['avg_frame_rate'])==(1080,1920,'60/1')
    assert (a['codec_name'],a['profile'],a['sample_rate'],a['channels'])==('aac','LC','48000',2)
    assert all(float(t['start_time'])==0 and float(t['duration'])==seconds for t in (v,a))
    with open(f,'rb') as fp: head=fp.read(1000000)
    assert 0<head.find(b'moov')<head.find(b'mdat')
    pkts=probe(f,'-select_streams','v','-show_packets','-show_entries','packet=size,pts_time,flags')['packets']
    assert len(pkts)==frames
    assert all(abs(t*60-i)<.001 for i,t in enumerate(sorted(float(p['pts_time']) for p in pkts)))
    sizes=[int(p['size']) for p in pkts]
    peak=max(sum(sizes[i:i+60]) for i in range(len(sizes)-59))*8e-6
    if reels:
        keys=[i for i,p in enumerate(pkts) if 'K' in p['flags']]+[frames]
        assert keys[0]==0 and max(j-i for i,j in zip(keys,keys[1:]))<=30
        assert b'elst' not in head[:head.find(b'mdat')]
        assert peak<25 and Path(f).stat().st_size<300000000
    sp.run(['ffmpeg','-nostdin','-v','error','-xerror','-i',f,'-f','null','-'],check=True)
    print(f,f'{frames} frames, {seconds} seconds, full decode OK, peak %.2f Mbps'%peak)
if __name__=='__main__':
    check('Travel-Log.mp4',False)
    check('Travel-Log-Reels.mp4',True)
