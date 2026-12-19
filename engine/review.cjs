const duration=require('./duration.cjs')
const {cfg,H}=require('./route.cjs')
const {execFileSync:run}=require('child_process'),fs=require('fs')
const {createCanvas,loadImage}=require('@napi-rs/canvas')
const {line}=require('./type.cjs'),{count}=require('./meter.cjs')
const {stops}=require('./timeline.cjs')
const pages=require('./work/layouts.json'),picks=require('./Picks.json')
const frames=pages.map(s=>s.at+Math.floor(s.n/2))
for(let j=121;j<=duration.end;j++)if(count(j)<count(j-1))throw Error('Stalled mile counter near '+j)
run('ffmpeg',['-y','-nostdin','-v','error','-xerror','-i','Travel-Log.mp4','-vf',"select='"+frames.map(j=>'eq(n,'+j+')').join('+')+"',scale=252:448:flags=lanczos:in_range=tv:in_color_matrix=bt709:out_range=full,format=rgb24",'-fps_mode','vfr','work/review-%02d.png'])
const pad=n=>(''+n).padStart(2,'0')
async function main(){
 const sheet=createCanvas(1960,126+503*Math.ceil(pages.length/7)+15),c=sheet.getContext('2d')
 const ink='#0a101e',lime='#e5ff54',white='#fffefa'
 c.fillStyle=ink;c.fillRect(0,0,1960,126+503*Math.ceil(pages.length/7)+15)
 line(c,cfg.year+' Travel Log',36,83,72,925,white,-.043)
 line(c,require('./work/pics.json').length+' PHOTOS    /    '+H+' STOPS    /    '+duration.seconds+' SEC',1295,76,28,640,lime,.038,'bold')
 for(let [j,s] of pages.entries()){
  const x=36+j%7*272,y=126+Math.floor(j/7)*503
  const im=await loadImage('work/review-'+pad(j+1)+'.png')
  c.drawImage(im,x,y)
  const ids=s.photos.map(p=>p[0]),caption=ids.length===1?pad(ids[0]):pad(ids[0])+'–'+pad(ids.at(-1))
  line(c,caption,x,y+479,20,64,lime,.015,'bold')
  line(c,picks[s.i].location.split(',')[0],x+73,y+479,20,178,white,-.012,'bold')
 }
 fs.writeFileSync('Photo-sheet.jpg',sheet.toBuffer('image/jpeg',95))
 console.log('Sampled '+pages.length+' layouts from the encoded video. Mileage is nondecreasing.')
}
main().catch(e=>{console.error(e);process.exit(1)})
