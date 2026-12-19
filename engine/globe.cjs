const duration=require('./duration.cjs')
const {tuning,home:hub}=require('./route.cjs')
const fs=require('fs'),sharp=require('sharp')
const {createCanvas,ImageData}=require('@napi-rs/canvas')
const {V,pins,H,stats}=require('./route.cjs')
const {vec,arc,ease,mix,clamp,circle,poly}=require('./sky.cjs')
const {meter}=require('./meter.cjs')
const {min,max,abs,sin,cos,PI,hypot,sqrt,round}=Math,T=2*PI,D=PI/180
const dot=(x,y)=>x[0]*y[0]+x[1]*y[1]+x[2]*y[2]
const modes=[
 {name:'Orbit',x:890,y:1795,r:93,tilt:23,roll:-.19,left:71,right:700},
 {name:'Compass',x:161,y:1797,r:84,tilt:26,roll:0,left:315,right:1007},
 {name:'Horizon',x:786,y:1929,r:218,tilt:tuning.footerTilt??-21,roll:0,left:71,right:510}
]
const white='#fffbef',lime='#e5ff54',ink='#07122d',coral='#ff4838'
const tw=1024,th=512,period=duration.frames/({15:2,30:3,45:5,59:6}[duration.seconds])
// Build small antialiased equirectangular maps from the reel's July Earth texture.
async function texture(mode){
 const raw=fs.readFileSync('earth.rgb')
 const data=await sharp(raw,{raw:{width:4096,height:2048,channels:3}}).resize(tw,th).raw().toBuffer()
 const tex=new Float32Array(tw*th*4)
 for(let k=0;k<tw*th;k++){
  const [r,g,b]=[data[k*3],data[3*k+1],data[3*k+2]]
  const wet=clamp((b-r-2)/15)*clamp((b-g+2)/10)
  const dry=clamp((r-g+2)*.047+r*.0013)
  const ice=clamp((b-92)/110),depth=clamp(g/116+.055)
  for(let j=0;j<3;j++){
   let water,land
   if(mode===0){
    water=mix([16,47,161][j],[21,182,241][j],depth)
    land=mix(mix([29,210,126][j],[188,247,104][j],clamp(g/141)),[254,192,103][j],dry)
    land=mix(land,[235,254,255][j],ice)
   }else if(mode===1){
    water=[12,34,62][j]+depth*17
    land=[234,243,220][j]
   }else{
    water=mix([5,23,94][j],[21,90,210][j],depth)
    land=mix([45,134,255][j],[85,210,255][j],clamp(g/164))
   }
   tex[k*4+j]=mix(land,water,wet)
  }
  tex[k*4+3]=1-wet
 }
 return tex
}
// Orthographic inversion per screen pixel. Longitude scrolls in texture space, independent of lighting.
async function world(mode,m){
 const tex=await texture(mode),R=m.r,w=2*R+2,h=mode===2?R+1:w
 const canvas=createCanvas(w,h),ctx=canvas.getContext('2d'),im=ctx.createImageData(w,h),pix=im.data
 const table=[],ca=cos(m.tilt*D),sa=sin(m.tilt*D)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const u=(x+.5-R-1)/R,v=(R+1-y-.5)/R,d=hypot(u,v)
  if(d>=1+.5/R)continue
  const z=sqrt(max(0,1-d*d)),lat=Math.asin(max(-1,min(1,sa*z+ca*v)))
  const lon=Math.atan2(u,ca*z-sa*v)
  const U=(lon/T+.5)*tw,W=min(th-1.01,(.5-lat/PI)*th)
  const l=clamp((-.47*u+.51*v+.76*z)*.65+.4),shine=clamp(-.3*u+.27*v+.916*z)**25
  const edge=(1-z)**2
  const k=mode===0?.57+.57*l:mode===1?.72+.31*l:.6+.45*l
  const glow=mode===0?shine*36:mode===1?shine*8:shine*12
  table.push({ix:(y*w+x)*4,U,W,base:Math.floor(W)*tw,wf:W%1,k,edge,glow,z,lat})
  pix[(y*w+x)*4+3]=round(clamp((1-d)*R+.5)*255)
 }
 return lon=>{
  const du=lon/360*tw+2*tw
  for(let i=0;i<table.length;i++){
   const p=table[i],u=p.U+du,ix=u|0,fx=u-ix
   const a=4*(p.base+(ix&1023)),b=4*(p.base+((ix+1)&1023))
   const grid=min(abs((u/tw*12+.5)%1-.5)*cos(p.lat),abs((p.W/th*6+.5)%1-.5))*R*.524
   const gg=clamp(1.06-grid)*(.4+.6*p.z)*(mode===0?19:mode===1?53:45)
   for(let j=0;j<3;j++){
    const top=mix(tex[a+j],tex[b+j],fx),bot=mix(tex[a+4096+j],tex[b+4096+j],fx)
    const value=mix(top,bot,p.wf)*p.k+p.glow+gg
    const edgeColor=mode===1?[89,166,183][j]:[98,237,255][j]
    pix[p.ix+j]=mix(value,edgeColor,p.edge*.91)
   }
  }
  ctx.putImageData(im,0,0)
  return canvas
 }
}
function stroke(c,pts,color,width){
 c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.strokeStyle=color;c.lineWidth=width;c.stroke()
}
function projection(m,lon){
 const right=vec(0,lon+90),up=vec(m.tilt+90,lon),front=vec(m.tilt,lon),R=m.r
 return (v,h=0)=>[dot(right,v)*(R+h),-dot(up,v)*(R+h),dot(front,v)]
}
function outer(c,r,start,end,color,width){
 c.beginPath();c.arc(0,0,r,start,end);c.strokeStyle=color;c.lineWidth=width;c.stroke()
}
function orbit(c,f,front){
 c.save();c.rotate(-.32)
 const w=132,h=37,angle=T*(f/295+.08)
 c.beginPath();c.ellipse(0,0,w,h,0,front?0:PI,front?PI:T)
 c.lineWidth=2.4;c.strokeStyle=front?'#fffdeedc':'#ffffff94';c.stroke()
 if((sin(angle)>=0)===front){
  c.translate(w*cos(angle),h*sin(angle));c.rotate(Math.atan2(h*cos(angle),-w*sin(angle)))
  c.lineJoin='round'
  poly(c,[[18,0],[12,3],[5,3],[-6,15],[-9,15],[-4,3],[-12,3],[-16,7],[-18,7],[-16,0],[-18,-7],[-16,-7],[-12,-3],[-4,-3],[-9,-15],[-6,-15],[5,-3],[12,-3]],lime,ink,1.8)
 }
 c.restore()
}
function dial(c,f,body){
 c.save();circle(c,0,0,107,'#081426','#dae7e8',2.1)
 for(let i=0;i<60;i++){
  const a=i*T/60,major=i%5===0
  stroke(c,[[cos(a)*(major?91:96),sin(a)*(major?91:96)],[cos(a)*101,sin(a)*101]],major?white:'#7c9ab4',major?3:1.5)
 }
 c.save();c.globalAlpha=body;outer(c,111,-PI/2,T*(f/duration.frames)-PI/2,lime,3);c.restore()
 poly(c,[[0,-86],[-9,-111],[9,-111]],lime,ink,1.8)
 c.restore()
}
const paths=stats.slice(0,H).map(({out:{a,b}},i)=>Array.from({length:45},(_,k)=>{
 const t=k/44
 return [arc(V[a],V[b],t),sin(PI*t)*([1,2,8,11].includes(i)?32:20)]
}))
function routes(c,project){
 c.save()
 for(const path of paths){
  c.globalAlpha=ease((max(project(path[0][0])[2],project(path.at(-1)[0])[2])+.02)/.3)
  let part=[]
  for(const [v,h] of path){
   const [x,y,z]=project(v,h)
   if(z>=0||hypot(x,y)>modes[2].r-1)part.push([x,y])
   else if(part.length){stroke(c,part,'#ecfeffab',1.9);part=[]}
  }
  if(part.length)stroke(c,part,'#ecfeffab',1.9)
 }
 c.restore()
}
function markers(c,project,mode){
 const visible=V.map((v,i)=>{const [x,y,z]=project(v);return {i,x,y,z}}).filter(p=>p.z>0).sort((a,b)=>a.z-b.z)
 // Screen offsets separate neighboring stops. Thin stems terminate at the true locations.
 const shifts=tuning.pinOffsets||[]
 for(const {x,y,z,i} of visible){
  const home=i===H,sc=.76+.24*z
  let [dx,dy]=shifts[i]||[i%2?6:-6,-8]
  if(mode===2){dx*=1.2;dy*=1.35}
  const a=mode===1?x+dx*.65:x+dx,b=mode===1?y+dy*.65:y+dy
  c.save();c.globalAlpha*=ease(z/.18)
  c.lineCap='round'
  stroke(c,[[x,y],[a,b]],ink,mode===2?4:3.6)
  stroke(c,[[x,y],[a,b]],white,mode===2?2.1:1.55)
  const rad=(mode===0?6.45:mode===1?5.15:8.3)*sc
  if(mode===2){circle(c,a,b,rad*1.8,home?'#e6ff543d':'#6cd8ff62')}
  if(home){
   c.save();c.translate(a,b)
   poly(c,[[0,-1.37*rad],[rad*1.36,0],[0,rad*1.37],[-rad*1.36,0]],lime,ink,2.4)
   c.restore()
  }else{
   circle(c,a,b,rad+1.65,ink)
   circle(c,a,b,rad,mode===1?'#ff502d':coral,white,mode===1?1.6:2)
   if(mode===0)circle(c,a-1.4,b-1.8,1.9,'#ffc1a8')
   if(mode===2)circle(c,a,b,2.8,white)
  }
  c.restore()
 }
}
const mixIn=f=>ease((f-80)/25)*(1-ease((f-(duration.end+48))/21))
async function init(mode){
 const m=modes[mode],paint=await world(mode,m)
 const cache=new Map(),R=m.r,size=mode===2?568:320,half=size/2
 function globe(f){
  const q=f%period
  if(cache.has(q))return cache.get(q)
  const can=createCanvas(size,mode===2?half:size),c=can.getContext('2d')
  c.translate(half,half); c.lineJoin='round'
  const lon=(tuning.footerStart??hub.lon)+360*q/period,project=projection(m,lon)
  if(mode===0)orbit(c,q,false)
  c.save();c.rotate(m.roll)
  if(mode!==1){
   c.shadowBlur=mode===2?25:16;c.shadowColor='#3cb9ffbc'
   circle(c,0,0,R,'#0c78cd');c.shadowBlur=0
  }
  c.drawImage(paint(lon),-R-1,-R-1)
  outer(c,R,0,T,mode===1?'#a8cddf':'#b5fafa',mode===1?1.7:2.6)
  if(mode===2)routes(c,project)
  markers(c,project,mode)
  c.restore()
  if(mode===0)orbit(c,q,true)
  if(cache.size<period)cache.set(q,can)
  return can
 }
 const footer=createCanvas(1080,264),c=footer.getContext('2d')
 return f=>{
  c.setTransform(1,0,0,1,0,-1656);c.clearRect(0,1656,1080,264)
  const mixBody=mixIn(f),vis=ease((f-100)/19)*(1-ease((f-(duration.end+44))/12))
  if(vis>0){
   c.save()
   const fade=c.createLinearGradient(0,1686,0,1730)
   fade.addColorStop(0,'#050d2000');fade.addColorStop(1,'#050d20')
   c.globalAlpha=vis;c.fillStyle=fade;c.fillRect(0,1686,1080,240)
   meter(c,f,m.left,m.right)
   c.restore()
  }
  const g=globe(f)
  c.save()
  const x=mix(540,m.x,mixBody),y=mix(mode===2?1924:1841,m.y,mixBody)
  const s=mix(mode===1?.56:mode===2?.66:.69,1,mixBody)
  c.translate(x,y);c.scale(s,s)
  if(mode===1)dial(c,f,mixBody)
  c.drawImage(g,-half,-half)
  c.restore()
  return footer
 }
}
module.exports={init,modes,period}
