const {shots,total}=require('./timeline.cjs')
const {miles}=require('./route.cjs')
const {line}=require('./type.cjs')
const {ease,clamp,mix,poly}=require('./sky.cjs')
const flights=shots.filter(s=>s.map&&s.leg)
const stops=flights.map((s,i)=>[i?s.at:0,s.from])
stops.push([total-1,miles])
// Integrate a smooth boost in each chapter above a continuous minimum velocity.
function count(f){
 const n=stops.findIndex(([time])=>time>f)
 if(n===-1)return miles
 const [t0,a]=stops[n-1],[t1,b]=stops[n],duration=t1-t0,x=(f-t0)/duration
 const rise=n===1?ease(x):1-(1-x)**4*(1+4*x)
 const speed=Math.min(3,(b-a)/duration)
 return Math.round(a+speed*(f-t0)+(b-a-speed*duration)*rise)
}
const lime='#e5ff54',cream='#fffefa'
function meter(c,f,left,right){
 let mi=f>=total-120?Math.round(mix(count((total-121)),miles,clamp((f-(total-121))/56))):count(f),p=mi/miles
 let y=1850
 c.save()
 const digit=43,comma=18,txt=mi.toLocaleString('en-US')
 c.font='bold 76px "Helvetica Neue"';c.fillStyle=lime
 let x=left
 for(let ch of txt){
  let w=ch===','?comma:digit
  c.fillText(ch,x+(w-c.measureText(ch).width)/2,1797)
  x+=w
 }
 const partial=(limit,span)=>ease((mi+span-limit)/span)
 const smoothed=left+digit*(1+partial(10,10)+partial(100,88)+partial(1000,420)+partial(10000,1300))+comma*partial(1000,420)
 line(c,'MI',Math.max(x,smoothed)+13,1796,38,77,lime,.01,'bold')
 const x0=mix(left,right,p)
 c.fillStyle='#ffffff59';c.fillRect(left,y-2,right-left,4)
 c.fillStyle=lime;c.fillRect(left,y-3,x0-left,6)
 const ticks=right-left<550?20:30
 for(let k=0;k<=ticks;k++){
  const X=mix(left,right,k/ticks),h=k%5===0?14:6
  c.fillStyle=X<x0?lime:'#ffffffa0';c.fillRect(X-1,y-h,2,2*h)
 }
 c.translate(x0,y);c.rotate(-.12+.07*Math.sin(f/24))
 c.shadowBlur=9;c.shadowColor='#00143c'
 const pts=[[32,0],[25,5],[8,6],[-9,26],[-15,26],[-7,5],[-22,4],[-29,12],[-33,11],[-30,0],[-33,-11],[-29,-12],[-22,-4],[-7,-5],[-15,-26],[-9,-26],[8,-6],[25,-5]]
 poly(c,pts,lime,'#0c183c',3);c.restore()
}
module.exports={meter,count,stops}
