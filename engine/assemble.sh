set -eu
seconds=$(node -p 'require("./duration.cjs").seconds')
year=$(node -p 'require("./route.cjs").cfg.year')
ffmpeg -v error -nostdin -y -i "$REEL_INPUT/music.wav" -t "$seconds" -ac 2 -ar 48000 -c:a aac -b:a 256k work/mix.m4a
ffmpeg -v error -nostdin -y -i "$REEL_INPUT/music.wav" -t "$seconds" -ac 2 -ar 48000 -c:a aac -b:a 125k work/reels.m4a
node - <<'JS'
const {stops}=require('./timeline.cjs'),fs=require('fs')
const sequence=[['intro',120],...stops.flatMap(({i,flight,n})=>[['flight'+i,flight.n],['photos'+i,n]]),['finale',120]]
for(const dir of ['','reels/']){
 let total=0
 const list=sequence.map(([name,n])=>{
   const file=dir+name+'.mp4'
   if(!fs.existsSync('work/'+file))throw Error('Missing '+file)
   total+=n
   return "file '"+file+"'\nduration "+(n/60).toFixed(6)
 })
 if(total!==require('./duration.cjs').frames)throw Error('Duration')
 fs.writeFileSync('work/'+dir.replace('/','-')+'parts.txt',list.join('\n')+'\n')
}
JS
# Apply Rec.709 signalling to the AVC headers as well as the MP4 color atom.
tags=h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1
ffmpeg -y -v error -nostdin -f concat -safe 0 -i work/parts.txt -i work/mix.m4a -map 0:v -map 1:a -c copy -bsf:v "$tags" -color_primaries bt709 -color_trc bt709 -colorspace bt709 -map_metadata -1 -metadata title="$year Travel Log | Horizon" -movflags +faststart+write_colr Travel-Log.mp4
ffmpeg -y -v error -nostdin -f concat -safe 0 -i work/reels-parts.txt -ss 0 -i work/reels.m4a -map 0:v -map 1:a -c copy -bsf:v "$tags" -color_primaries bt709 -color_trc bt709 -colorspace bt709 -map_metadata -1 -metadata title="$year Travel Log | Horizon" -use_editlist 0 -movflags +faststart+negative_cts_offsets+write_colr Travel-Log-Reels.mp4
