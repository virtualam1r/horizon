const duration=require('./duration.cjs')
const {cfg,home:hub,month,tuning,countries,continents,miles}=require('./route.cjs')
const {createCanvas,loadImage}=require('@napi-rs/canvas'),fs=require('fs'),encode=require('./encode.cjs')
const {backgrounds}=require('./earth.cjs'),plane=require('./aircraft.cjs')
const {V,legs,H:home}=require('./route.cjs'),{ease,mix,clamp,circle,arc,star}=require('./sky.cjs')
const {line}=require('./type.cjs'),{shots}=require('./timeline.cjs')
const {PI,sin,cos,min,max}=Math,TAU=PI*2
const W=1080,H=1920,can=createCanvas(W,H),c=can.getContext('2d')
const white='#fff9e9',lime='#e6ff4f',red='#ff5736',navy='#0b173a',ice='#87f8ff'
const show=(s,x,y,size,col,w=930,gap=-.035,weight='800')=>line(c,s,x,y,size,w,col,gap,weight,true)
function stroke(color,width,pts){
 c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.lineJoin='round'
 c.beginPath();for(let [x,y] of pts)c.lineTo(x,y);c.stroke()
}
const pop=t=>{let a=clamp(t)-1;return 1+2.15*a**3+1.15*a*a}
const out=t=>1-(1-clamp(t))**3
function sky(m,j){
 let {r,cy}=m
 c.save();c.translate(540,cy);c.rotate(-.32+.047*sin(j*.053))
 const w=r*1.45,h=r*.44,k=Math.acos(Math.sqrt((r*r-h*h)/(w*w-h*h)))
 c.strokeStyle='#9ae7ff8a';c.lineWidth=2.6;c.beginPath();c.ellipse(0,0,w,h,0,PI-k,TAU+k);c.stroke()
 for(let n=0;n<3;n++){
  const a=j*.022+n*TAU/3,x=w*cos(a),y=h*sin(a)
  if(y<0||x*x+y*y>r*r){
   c.shadowBlur=23;c.shadowColor=ice
   circle(c,x,y,6+n*1.5,n?white:lime)
  }
 }
 c.restore()
 const stars=[[102,529,22],[943,483,24],[102,1237,15],[976,1228,19],[65,743,11],[916,1326,10]]
 for(let [x,y,r] of stars)star(c,x,y,r*(.97+.36*cos(.095*j+x)),x===943?lime:white,.26*sin(.05*j))
}
function streaks(m,j){
 const front=j>=0,progress=front?ease((j-79)/37):ease((j+119)/42)
 if(progress<=0||progress>=1)return
 const dir=front?progress:1-progress
 c.save()
 for(let k=0;k<38;k++){
  let a=k*2.39996,ray=370+(k%7)*79+dir*515,dist=sin(progress*PI)
  const at=d=>[540+cos(a)*d*.9,m.cy+sin(a)*d]
  c.globalAlpha=dist*(k%4===0?.75:.45)
  stroke([ice,lime,white,white][k%4],1.5+k%3,[at(ray),at(ray+(40+15*(k%6))*dist)])
 }
 c.restore()
}
function burst(m,f){
 const alpha=1-ease((f-63)/34)
 if(alpha<=0)return
 const [mx,my]=m.project(V[home])
 c.save();c.globalAlpha=alpha
 // The hub pulses first. Flights branch out in waves, with the two connected legs trailing.
 for(let n=0;n<3;n++){
  const q=clamp((f-7*n)/37)
  if(q<=0||q>=1)continue
  c.save();c.globalAlpha=alpha*(1-q)**2
  circle(c,mx,my,21+410*out(q),null,n?white:lime,11-7*q)
  c.restore()
 }
 const plans=legs.filter(l=>l.b!==home)
 for(const {a,b} of plans){
  const depart=a===home?4+(b%5)*2:33
  const dur=a===home?25+b%4*4:20
  const t=clamp((f-depart)/dur),u=1-(1-t)**2.05
  if(t<=0)continue
  const [dx,dy]=[[-85,-100],[55,-173],[89,-213],[80,-120],[-112,-92],[-21,-115],[-28,-159],[-87,-148],[-118,-158],[-85,-120],[45,-98],[130,-157],[28,-100],[-28,-76]][b%14]
  const at=q=>{
   const [x,y,z]=m.project(arc(V[a],V[b],q)),v=sin(q*PI)
   return [x+dx*v,y+dy*v,z]
  }
  const col=[lime,ice,white,'#ff9f6b'][b%4],pts=[]
  for(let k=0;k<=68;k++){
   const p=at(u*k/68)
   if(p[2]<-.015)break
   pts.push(p)
  }
  if(pts.length<2)continue
  c.save()
  c.shadowBlur=16;c.shadowColor=col
  stroke('#061647ac',13,pts)
  c.shadowBlur=0;stroke(col,6.5,pts)
  const [x,y,z]=at(u)
  if(z>0&&t<.98){
   c.shadowBlur=19;c.shadowColor=white
   stroke(white,6,pts.slice(-11));circle(c,x,y,8,white)
   star(c,x,y,17+7*sin(PI*t),white,t)
  }
  const [ex,ey,ez]=at(1)
  if(t>.72&&ez>0){
   const r=clamp((t-.72)/.28),k=pop(r)
   if(r<1)circle(c,ex,ey,9+40*r,null,'rgba(255,255,255,'+(1-r)+')',4)
   circle(c,ex,ey,10*k,red,white,3*k)
  }
  c.restore()
 }
 c.shadowBlur=26;c.shadowColor=lime
 circle(c,mx,my,21+7*sin(PI*clamp(f/24)),lime,navy,6)
 c.shadowBlur=0
 const tx=mx,ty=my-138-23*ease(f/31)
 c.globalAlpha=1-ease((f-42)/12)
 stroke(navy,7,[[mx,my-25],[mx,ty+36]])
 stroke(lime,3,[[mx,my-25],[mx,ty+36]])
 c.save();c.translate(tx,ty)
 const sc=1.13-.15*ease(f/35)+.055*sin(PI*clamp(f/14))
 c.scale(sc,sc);c.fillStyle=navy;c.beginPath();c.roundRect(-200,-43,400,86,43);c.fill();c.strokeStyle=lime;c.lineWidth=3;c.stroke()
 show(hub.city,0,20,56,white,338,-.02);c.restore()
 c.restore()
}
function path(j){
 // A swoop in from below, a bank across the cover and an accelerating climb past camera.
 const q=ease((j+55)/46),bank=ease((j+10)/52),t=clamp((j-65)/48),d=t*t*t
 const x=483-1010*(1-q)+85*bank+1280*d-30*sin(PI*t)
 const y=927+519*(1-q)-58*bank-650*d+52*sin(PI*t)-35*sin(j*.068)
 const yaw=-.38-.13*sin(.07*j)-.31*t
 const roll=-.87-.35*sin(.064*j)+.22*sin(t*PI)
 const length=594-260*(1-q)+37*sin(j*.08)+940*d
 return {x,y,yaw,roll,length,t,d}
}
function fly(j){
 if(j< -55||j>=115)return
 const {x,y,yaw,roll,length,t,d}=path(j)
 const ramp=ease((j+56)/15)*(1-ease((j-91)/22))
 c.save()
 for(let side of [-1,1]){
  const at=p=>{
   const u=p*1620+length*.27
   return [x-u,y-u*Math.tan(yaw)*.68+side*(45+p*128)+135*sin(PI*p)-180*p*p]
  }
  const pts=Array.from({length:110},(_,i)=>at(i/109))
  c.setLineDash([29,19]);c.lineDashOffset=-j*3
  c.globalAlpha=.96*ramp
  c.shadowBlur=13;c.shadowColor=navy
  stroke(side<0?white:lime,6.2,pts)
 }
 c.restore()
 if(j<109){
  c.save();c.translate(x+15,y+51);c.rotate(yaw);c.scale(1,.37)
  c.shadowBlur=44;c.shadowColor='#00063296';circle(c,0,0,length*.35,'#07113739');c.restore()
 }
 plane(c,'B',x,y,length,yaw,roll,j/60)
}
function type(j){
 const exit=ease((j-81)/18)
 const appear=clamp((j+60)/18)
 if(appear<=0||exit>=1)return
 const k=pop(appear)
 c.save()
 c.translate(540,263-500*exit-433*(1-k))
 const s=1+.046*sin(PI*clamp(j/24))
 c.scale(s,s);c.translate(-540,-263)
 c.shadowColor='#07112b80';c.shadowBlur=12
 show(cfg.year+'  YEAR IN REVIEW',540,151,62,lime,840,.089,'bold')
 show(miles.toLocaleString('en-US'),445,370,250,white,776,-.022)
 show('MI',928,361,96,lime,137,-.025)
 c.restore()
}
function ticket(j){
 const k=pop((j+56)/22),exit=ease((j-76)/19)
 if(k<=0||exit>=1)return
 const y=1591-80*(1-k)-145*exit
 c.save();c.translate(540,y);c.rotate(.03*(1-k)-.025*exit)
 const size=(.74+.26*k)*(1-.22*exit)
 c.scale(size,size);c.globalAlpha=ease(k)*(1-exit)
 c.beginPath();c.roundRect(-473,-167,946,334,29);c.clip()
 c.beginPath();c.roundRect(-473,-167,946,334,29)
 for(const side of [-1,1]){
  c.moveTo(side*473+23,0);c.arc(side*473,0,23,0,TAU)
 }
 c.shadowColor='#00091d82';c.shadowBlur=25;c.shadowOffsetY=15;c.fillStyle=white;c.fill('evenodd')
 c.shadowBlur=0;c.shadowOffsetY=0;c.shadowColor='transparent';c.clip('evenodd')
 for(const x of [-155,155]){
  c.save();c.setLineDash([6,12]);stroke('#52627a8a',3,[[x,-166],[x,166]]);c.restore()
  for(let sign of [-1,1])circle(c,x,sign*167,13,'#090f2b')
 }
 for(let [i,[x,num,key]] of [[-305,String(cfg.tripCount),cfg.tripCount===1?cfg.tripLabel.slice(0,-1):cfg.tripLabel],[0,String(countries),countries===1?'COUNTRY':'COUNTRIES'],[305,String(cfg.days),cfg.days===1?'DAY':'DAYS']].entries()){
  c.save()
  c.translate(x,150*(1-pop((j+51-3*i)/16)))
  const bump=1+.065*sin(PI*clamp((j-18-6*i)/17))
  c.scale(bump,bump)
  show(num,0,14,172,navy,245,-.062)
  show(key,0,78,36,'#112554',250,.073,'bold')
  if(i===1)show(continents+(continents===1?' CONTINENT':' CONTINENTS'),0,124,31,'#244977',247,.037,'bold')
  c.restore()
 }
 c.restore()
}
const mapLayer=createCanvas(W,H),mc=mapLayer.getContext('2d')
let cabin
function windowExit(m,f){
 // Continue the original push on the last image while the view opens over the window.
 const t=ease(f/12),ramp=ease(f/8),cx=mix(403,540,ramp),cy=mix(528,m.cy,ramp)
 const left=mix(249,-135,t),top=mix(424,-148,t),ww=mix(298,1350,t),hh=mix(191,2216,t)
 mc.drawImage(can,0,0);mapLayer.data()
 c.save()
 const z=1+.085*ease(f/13)
 c.translate(415,570);c.scale(z,z);c.translate(-415,-570)
 const k=max(W/cabin.width,H/cabin.height)
 c.drawImage(cabin,(W-k*cabin.width)*.5,(H-k*cabin.height)*.5,k*cabin.width,k*cabin.height)
 c.restore()
 for(let [a,b] of [[0,410],[1750,1320]]){
  const g=c.createLinearGradient(0,a,0,b);g.addColorStop(0,'#050d20fa');g.addColorStop(1,'#050d2000')
  c.fillStyle=g;c.fillRect(0,0,W,H)
 }
 c.save()
 c.translate(left+ww*.5,top+hh*.5);c.rotate(-.076*(1-t))
 c.beginPath();c.roundRect(-ww*.5,-hh*.5,ww,hh,82+160*sin(PI*t))
 c.lineWidth=17*(1-t)+.1;c.strokeStyle=white;c.stroke();c.clip()
 c.setTransform(1,0,0,1,0,0)
 c.translate(cx,cy)
 const scale=mix(.44,1,ramp)+.046*sin(PI*t)**2;c.scale(scale,scale);c.translate(-540,-m.cy)
 c.drawImage(mapLayer,0,0);c.restore()
 if(f<7){
  const opacity=1-ease((f+1)/8)
  require('./hud.cjs').calendar(c,month.at(-1),duration.end+f,opacity)
  c.save();c.translate(0,230);require('./titles.cjs')(c,home-1,opacity,22*(1-opacity));c.restore()
 }
}
const overlay=createCanvas(W,H),oc=overlay.getContext('2d')
function draw(j,m,raw){
 c.putImageData(raw,0,0)
 if(j<113){c.save();c.globalAlpha=1-ease((j-93)/19);sky(m,j);c.restore();streaks(m,j)}
 if(j<0)burst(m,max(0,(j+120-6)*1.07))
 if(cfg.windowExit&&j< -108)windowExit(m,j+120)
 type(j);ticket(j);fly(j)
 if(j>100){
  const a=ease((j-100)/19),[x,y]=m.project(V[home])
  oc.clearRect(0,0,W,H)
  require('./pin.cjs')(oc,x,y,pop((j-104)/15),true,0,1,home)
  require('./hud.cjs')(oc,{...shots[0],at:j},0)
  line(oc,'FROM '+hub.city.toUpperCase(),70,1423,33,855,lime,.078,'bold')
  c.save();c.globalAlpha=a;c.drawImage(overlay,0,0);c.restore()
 }
}
const full=process.argv[2]==='full'
async function run(name,frames){
 const proofFooter=full?null:await require('./globe.cjs').init(2)
 const paint=async send=>{
  for(const [j,m,b] of backgrounds(frames)){
   draw(j,m,b)
   if(proofFooter)c.drawImage(proofFooter((j+duration.frames)%duration.frames),0,1656)
   if(send)await send()
   else fs.writeFileSync('work/book'+j+'.jpg',can.toBuffer('image/jpeg',93))
  }
 }
 if(full)await encode(can,name,120,paint);else await paint()
}
async function main(){
 if(cfg.windowExit)cabin=await loadImage(require('./work/pics.json').at(-1).preview)
 if(full){
  if(process.argv[3]!=='end')await run('intro',Array.from({length:120},(_,i)=>i))
  await run('finale',Array.from({length:120},(_,i)=>i-120))
 }else{
  const frames=[-120,-118,-116,-114,-111,-107,-95,-80,-66,-58,-51,-43,-23,-6,0,15,35,88,100,119]
  await run('proof',frames)
  const sheet=createCanvas(5*196,4*348),sc=sheet.getContext('2d')
  for(const [i,j] of frames.entries())sc.drawImage(await loadImage('work/book'+j+'.jpg'),196*(i%5),348*Math.floor(i/5),196,348)
  fs.writeFileSync('work/books.jpg',sheet.toBuffer('image/jpeg',95))
 }
}
main().catch(e=>{console.error(e);process.exit(1)})
