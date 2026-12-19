const {execFileSync}=require('child_process'),{ImageData}=require('@napi-rs/canvas')
const {W,H,arc,ease,clamp,mix,circle,jet}=require('./sky.cjs')
const {V,H:home}=require('./route.cjs')
const {labels,places}=require('./route.cjs')
const {line}=require('./type.cjs')
const hud=require('./hud.cjs'),pin=require('./pin.cjs')
const {sin,cos,PI,atan2,acos,hypot,min,max}=Math
const dot=(a,b)=>a.reduce((k,x,i)=>k+x*b[i],0),unit=a=>a.map(v=>v/hypot(...a))
const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x]
const white='#fffefa',lime='#e5ff54',red='#ff462a',navy='#0b163f'
// Preserve the previous plane speed. Only shorten the pin hold by six frames.
function camera(s,frame){
 const j=frame*89/(s.flight-1)
 const a=V[s.leg.a],b=V[s.leg.b],d=acos(dot(a,b))
 const t=clamp((j-4)/60),p=ease(t),wide=ease((d-.56)/1.02),travel=ease(j/68)
 // Show more coastline at departure. Move in on short hops while the longer flights turn the globe.
 const center=mix(.085,.62+.065*wide,travel)
 const v=arc(a,b,center),east=unit(cross([0,1,0],v)),north=cross(v,east)
 const roll=(s.key%2?1:-1)*.066*sin(2*PI*travel)
 const rt=east.map((x,i)=>x*cos(roll)+north[i]*sin(roll)),up=cross(v,rt)
 const near=min(1610,464/d)
 const R=mix(mix(700,near,ease(j/55)),mix(675,506,travel)-116*sin(travel*PI),wide)
 const cx=540,cy=860
 const point=v=>[cx+R*dot(v,rt),cy-R*dot(v,up),dot(v,front)]
 const front=v,from=point(a),to=point(b)
 const dx=to[0]-from[0],dy=to[1]-from[1],dist=hypot(dx,dy)
 // A transverse arc avoids the northward reversal on southbound flights.
 const sign=[0,5,6,9,12].includes(s.i)?-1:1
 const bend=mix(min(150,dist*([0,4,5,7,12,13].includes(s.i) ? .213 : .34)),d>1.44?35:s.i===1?66:106,wide)
 const nx=sign*dy/dist,ny=-sign*dx/dist
 function path(q){
  let [x,y,z]=point(arc(a,b,q))
  const h=4*q*(1-q)*bend
  return [x+h*nx,y+h*ny,z]
 }
 return {data:[cx,cy,R,...rt,...up,...front],t,p,path,from,to}
}
function draw(c,s,frame,m,raw){
 const j=frame*89/(s.flight-1)
 c.putImageData(new ImageData(new Uint8ClampedArray(raw.buffer,raw.byteOffset,raw.byteLength),W,H),0,0)
 const {path,t,p,from:[ax,ay,az],to:[bx,by,bz]}=m
 if(p>0){
  c.save();c.beginPath();c.lineCap='round';c.lineJoin='round'
  for(let n=0;n<=96;n++){
   const [x,y]=path(n*p/96)
   if(n===0)c.moveTo(x,y);else c.lineTo(x,y)
  }
  c.lineWidth=21;c.strokeStyle='#0b163fe3';c.stroke()
  c.lineWidth=11;c.strokeStyle=white;c.stroke();c.restore()
 }
 circle(c,ax,ay,22,navy,white,5);circle(c,ax,ay,13,lime)
 if(bz>0&&j<69){
  c.save();c.globalAlpha=ease(bz*6)*(1-ease((j-62)/7));circle(c,bx,by,17,red,white,6);c.restore()
 }
 const homeScale=1-ease(j/11)
 if(homeScale>0)pin(c,ax,ay,homeScale,s.leg.a===home,0,1,s.leg.a)
 const [x,y]=path(p),[x1,y1]=path(max(0,p-.006)),[x2,y2]=path(min(1,p+.006))
 const yaw=atan2(y2-y1,x2-x1)
 const size=(98+280*sin(PI*t))*ease((j-3)/12)*(1-ease((j-49)/15))
 if(size>2){
  const bank=Math.tanh(3.3*cos(yaw))*(.46+.30*sin(2*PI*t+.4)),pitch=.08+.13*cos(PI*t)
  c.save();c.globalAlpha=.23;c.translate(x+5,y+11+20*sin(PI*t));c.rotate(yaw)
  c.scale(1,.47);c.shadowColor=navy;c.shadowBlur=31;circle(c,0,0,.30*size,navy);c.restore()
  jet(c,x,y,size,yaw,bank,pitch)
 }
 if(j>=64){
  const land=clamp((j-64)/10)
  const k=(1-(1-land)**3)*(1+.07*sin(PI*clamp((j-68)/12)))
  pin(c,bx,by,k,false,(1-land)*44,ease((j-72)/10),s.i)
 }
 hud(c,s,frame)
 c.save();c.globalAlpha=1-ease((j-55)/14)
 const name=places[s.leg.a].departure_label||labels[s.leg.a][0]
 line(c,'FROM '+name.toUpperCase(),70,1423,33,855,lime,.078,'bold')
 c.restore()
}
function* maps(c,s,frames){
 const length=W*H*4
 for(let start=0;start<frames.length;start+=10){
  const batch=frames.slice(start,start+10),mats=batch.map(j=>camera(s,j))
  const raw=execFileSync('./work/planet',[],{input:mats.map(m=>m.data.join(' ')).join('\n')+'\n',maxBuffer:length*11})
  if(raw.length!==length*mats.length)throw Error('Incomplete globe render')
  for(let [k,j] of batch.entries()){
   draw(c,s,j,mats[k],raw.subarray(k*length,(k+1)*length));yield j
  }
 }
}
module.exports={maps,camera}
