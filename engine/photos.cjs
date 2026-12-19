const {tuning,cfg}=require('./route.cjs')
const {createCanvas,loadImage}=require('@napi-rs/canvas')
const fs=require('fs'),assert=require('node:assert/strict')
const {ease,clamp,mix}=require('./sky.cjs')
const {stops}=require('./timeline.cjs'),hud=require('./hud.cjs'),encode=require('./encode.cjs')
const pages=require('./layouts.cjs'),pics=require('./work/pics.json')
const {min,max,round,cos,PI}=Math
const W=1080,H=1920,base=1540,gap=6
const can=createCanvas(W,H),c=can.getContext('2d')

const mode=process.argv[2]||'proof',chosen=process.argv.slice(3).map(Number)
const sheet=createCanvas(7*195,Math.ceil(pages.flat().length/7)*365),cc=sheet.getContext('2d')
const list=[],asArray=a=>Array.isArray(a)?a:[a,.5,.5]
function frames(s){
 const a=pages[s.i]
 assert.equal(a.reduce((v,p)=>v+p[0],0),s.n)
 assert.deepEqual(a.flatMap(p=>p.slice(3).map(x=>asArray(x)[0])),s.photos.map(p=>p.id))
 let at=s.at
 return a.map(([n,type,seam,...photos],k)=>{
  let info={n,type,seam,at,k,i:s.i,photos:photos.map(asArray)}
  at+=n;list.push(info);return info
 })
}
const chapters=stops.map(frames)
assert.deepEqual(list.flatMap(s=>s.photos.map(x=>x[0])),Array.from({length:pics.length},(_,i)=>i+1))
fs.writeFileSync('work/layouts.json',JSON.stringify(list))
function areas(s){
 const a=s.seam,b=tuning.split?.[s.i]??540
 switch(s.type){
  case 'S':return [[0,0,W,base]]
  case 'V':return [[0,0,a-3,base],[a+3,0,W-a-3,base]]
  case 'H':return [[0,0,W,a-3],[0,a+3,W,base-a-3]]
  case 'T':return [[0,0,W,a-3],[0,a+3,b-3,base-a-3],[b+3,a+3,W-b-3,base-a-3]]
  case 'B':return [[0,0,b-3,a-3],[b+3,0,W-b-3,a-3],[0,a+3,W,base-a-3]]
 }
}
function drawPanel(pic,s,k,j){
 const [id,ax,ay,z=1]=s.photos[k]
 const [x,y,w,h]=areas(s,j)[k]
 const bottom=y+h===base
 // Motion extends over the cut at both ends. Every region uses its final size from frame one.
 const inward=(s.i+k+s.k)%2===0
 const t=id===pics.length?clamp((j+4)/(s.n+4)):clamp((j+4)/(s.n+8))
 // Modulate velocity through each kick, without a scale reversal or a freeze.
 const pulse=.21*30/(2*PI*(s.n+8))*Math.sin(2*PI*(s.at+j)/30)
 const travel=clamp(.8*t+.2*ease(t)+pulse)
 const u=clamp((j+4-.65*k)/13),settle=(1-u)**3
 const wide=s.type==='S',sensitive=tuning.sensitive?.includes(id)
 const zoom=(wide?.091:sensitive?.051:.069)*Math.sqrt(min(s.n,135)/65)
 const extra=id===pics.length?.09*(1-t)**1.09:
    inward?zoom*travel+.012*(1-settle):zoom*(1-travel)+.033*settle
 const pad=tuning.padding?.[id]||0
 const ph=s.type==='S'?1920-pad:h-pad
 const scale=max(w/pic.width,ph/pic.height)*z*(1+extra)
 const rw=pic.width*scale,rh=pic.height*scale
 // Keep faces near their approved anchors. Move inside safe crop margins only.
 const dir=(s.i+s.k)%2?1:-1
 const dx=id===pics.length||tuning.fixed?.includes(id)?0:(travel-.5)*dir*min(wide?39:28,(rw-w)*.44)
 const dy=id===pics.length?0:(travel-.5)*(inward?-1:1)*min(26,(rh-ph)*.29)
 const left=x-min(rw-w,max(0,(rw-w)*ax+dx))
 const top=y+pad-min(rh-ph,max(0,(rh-ph)*ay+dy))
 c.save();c.beginPath();c.rect(x,y,w,bottom?H-y:h);c.clip()
 // Carry edge colours behind the calendar or the mileage footer when a wide photo needs room.
 if(top>y+.01||top+rh<(bottom?H:y+h)-.01){
  const s2=max((w+60)/pic.width,(h+100)/pic.height)
  const bh=pic.height*s2,bw=pic.width*s2
  c.save();c.filter='blur(23px)'
  if(top>y+.01){c.beginPath();c.rect(x-10,y-35,w+20,top+1-y+35);c.clip();c.drawImage(pic,x+w/2-bw/2,y-34,bw,bh);c.restore();c.save();c.filter='blur(23px)'}
  if(top+rh<(bottom?H:y+h)-.01){c.beginPath();c.rect(x-10,top+rh-1,w+20,H-(top+rh)+35);c.clip();c.drawImage(pic,x+w/2-bw/2,H+35-bh,bw,bh)}
  c.restore()
 }
 c.drawImage(pic,left,top,rw,rh)
 c.restore()
}
// A wipe is centered on the musical cut. Only the mask moves, never the divider.
function paint(s,images,j){
 c.fillStyle='#fffdf2';c.fillRect(0,0,W,H)
 for(let k=0;k<images.length;k++)drawPanel(images[k],s,k,j)
}
function handoff(before,after,t){
 const s=after.s,dir=(s.i+s.k)%2?1:-1
 const split=s.type!=='S'
 const frames=split?7:6
 if(t>=3){paint(s,after.ims,t);return}
 if(t< -3){paint(before.s,before.ims,before.s.n+t);return}
 paint(before.s,before.ims,before.s.n+t)
 const zones=areas(s)
 for(const [k,[x,y,w,h]] of zones.entries()){
  const u=clamp((t+.5+frames/2-k*.72)/(frames-(zones.length-1)*.72))
  if(u<=0)continue
  const d=dir*(k%2?-1:1),hh=y+h===base?H-y:h
  const advance=ease(u)
  const skew=s.type==='V'?0:(s.type==='S'?90:24)
  c.save()
  c.beginPath();c.rect(x-(x?3:0),y-(y?3:0),w+(x?3:0)+(x+w<W?3:0),hh+(y?3:0)+(y+h<base?3:0));c.clip()
  c.beginPath()
  if(s.type==='V'){
   const edge=y-6+(hh+12)*advance
   c.rect(x-5,d>0?y-5:y+hh-(edge-y),w+10,edge-y+5)
  }else{
   const dist=(w+2*skew+12)*advance-skew-6
   const a=d>0?x-6:x+w+6
   const b=d>0?x+dist:x+w-dist
   c.moveTo(a,y-6);c.lineTo(b+skew,y-6);c.lineTo(b-skew,y+hh+6);c.lineTo(a,y+hh+6)
   c.closePath()
  }
  c.clip()
  c.fillStyle='#fffdf2';c.fillRect(0,0,W,H)
  drawPanel(after.ims[k],s,k,t)
  c.restore()
 }
}
function compose(s,group,j){
 const self=group[s.k],prev=group[s.k-1],next=group[s.k+1]
 if(prev&&j<4)handoff(prev,self,j)
 else if(next&&j>=s.n-4)handoff(self,next,j-s.n)
 else paint(s,self.ims,j)
 const shade=c.createLinearGradient(0,1360,0,1680)
 shade.addColorStop(0,'#050d2000');shade.addColorStop(.6,'#050d20ac');shade.addColorStop(1,'#050d20ff')
 c.fillStyle=shade;c.fillRect(0,1350,W,570)
 hud(c,s,j)
}
async function main(){
 const proofFooter=mode==='proof'?await require('./globe.cjs').init(2):null
 for(const stop of stops){
  if(chosen.length&&!chosen.includes(stop.i+1))continue
  const seq=chapters[stop.i]
  const group=await Promise.all(seq.map(async s=>({s,ims:await Promise.all(s.photos.map(([id])=>loadImage(pics[id-1].preview)))})))
  const render=async(send)=>{
   for(const s of seq){

    const middle=round((s.n-1)*.5)
    for(let j=0;j<s.n;j++){
     if(!send&&j!==middle)continue
     compose(s,group,j)
     if(proofFooter)c.drawImage(proofFooter(s.at+j),0,1656)
     if(j===middle){
      const pos=list.indexOf(s),x=pos%7*195,y=Math.floor(pos/7)*365
      cc.drawImage(can,x,y,193,343)
      cc.font='bold 14px Menlo';cc.fillStyle='#e5ff54';cc.fillText(s.photos.map(x=>x[0]).join(' + '),x+4,y+359)
      if(!send)fs.writeFileSync('work/view'+s.photos[0][0]+'.jpg',can.toBuffer('image/jpeg',90))
     }
     if(send)await send()
    }
   }
  }
  if(mode==='full'){console.log('Stop',stop.i+1);await encode(can,'photos'+stop.i,stop.n,render)}
  else await render()
 }
 fs.writeFileSync('work/'+mode+'.jpg',sheet.toBuffer('image/jpeg',96))
}
main().catch(e=>{console.error(e);process.exit(1)})
