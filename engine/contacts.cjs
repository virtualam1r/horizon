const checkPhoto=require('./reference-check.cjs')
// Only numbered working copies are shown. No original paths, GPS or EXIF.
const {createCanvas,loadImage}=require('@napi-rs/canvas')
const sharp=require('sharp'),fs=require('fs'),path=require('path')
const dir=process.argv[2],thumbs=process.argv[3]
const read=name=>JSON.parse(fs.readFileSync(path.join(dir,name),'utf8'))
const plan=read('trips.json')
const stops=plan.trips.flatMap(t=>t.stops)
const photos=[]
const matches=read('matches.json').sort((a,b)=>Number(a.stop!==null)-Number(b.stop!==null))
async function render(){
  const cols=Math.min(5,matches.length),w=240,h=286
  const paper=thumbs?createCanvas(1,1):createCanvas(cols*w+28,100+Math.ceil(matches.length/cols)*h)
  const c=paper.getContext('2d')
  c.fillStyle='#091532';c.fillRect(0,0,paper.width,paper.height)
  c.fillStyle='#f7fbff';c.font='bold 31px "Helvetica Neue"'
  c.fillText('Horizon   /   Photo assignments',24,49)
  c.font='18px "Helvetica Neue"';c.fillStyle='#d5deec'
  c.fillText('Check amber labels first. Use the photo number for corrections.',24,78)
  for (const [i,entry] of matches.entries()){
    const x=20+w*(i%cols),y=100+h*Math.floor(i/cols)
    const file=thumbs?path.join(thumbs,path.basename(entry.file)):path.join(dir,entry.file)
    await checkPhoto(file,path.parse(entry.file).name)
    const img=await sharp(file).rotate().resize(222,208,{fit:'contain',background:'#101f41'}).png().toBuffer()
    photos.push({id:path.parse(entry.file).name,stop:entry.stop,reason:entry.reason,
      thumb:'data:image/jpeg;base64,'+(await sharp(img).jpeg({quality:90}).toBuffer()).toString('base64')})
    if(thumbs)continue
    c.drawImage(await loadImage(img),x,y)
    c.fillStyle=entry.stop===null||entry.reason==='date only'?'#ffbe58':'#d9ff63'
    c.font='bold 19px "Helvetica Neue"'
    const label=entry.stop===null?'Choose stop':stops[entry.stop-1].city+' · '+entry.stop
    c.fillText('#'+path.parse(entry.file).name+'   '+label,x,y+234,221)
    c.fillStyle='#c3cee1';c.font='15px "Helvetica Neue"'
    c.fillText(entry.reason,x,y+256,221)
  }
  const months='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')
  const payload=JSON.stringify({discovery:!!plan.discovery,year:plan.year,review:plan.review,photos,
     stops:stops.map((s,i)=>(i+1)+' · '+s.city+' · '+months[s.month-1])}).replaceAll('<','\\u003c')
  const html=fs.readFileSync(path.join(__dirname,'picker.html'),'utf8').replace('__HORIZON_DATA__',()=>payload)
  fs.writeFileSync(path.join(dir,'Review.html'),html)
  if(!thumbs)fs.writeFileSync(path.join(dir,'Review.jpg'),paper.toBuffer('image/jpeg',92))
}
render().catch(e=>{console.error(e);process.exit(1)})
