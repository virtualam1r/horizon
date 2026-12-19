const {count,meter}=require('./meter.cjs')
const {line}=require('./type.cjs'),{mix,ease,clamp,circle}=require('./sky.cjs')
const {cfg,month}=require('./route.cjs')
const lime='#e5ff54',paper='#fffefa',months='JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ')
const city=require('./titles.cjs')

function gradient(c,from,to,dark){
 const g=c.createLinearGradient(0,from,0,to)
 g.addColorStop(0,'rgba(3,11,28,'+dark+')');g.addColorStop(.49,'rgba(3,11,28,'+dark*.82+')');g.addColorStop(1,'rgba(3,11,28,0)')
 c.fillStyle=g;c.fillRect(0,0,1080,1920)
}
function calendar(c,now,frame,alpha=1){
 c.save();c.translate(0,-91);c.globalAlpha=alpha
 let left=89,dx=82
 c.fillStyle='#ffffff60';c.fillRect(64,151,373,2);c.fillRect(643,151,373,2)
 line(c,String(cfg.year),540,172,57,176,paper,.075,'bold',true)
 for(let [i,key] of months.entries()){
  const focus=ease(1-Math.abs(i-now)),x=left+dx*i,col='rgb('+[mix(255,229,focus),mix(254,255,focus),mix(250,84,focus)].map(Math.round).join(',')+')'
  line(c,key,x,240,31+7*focus,76,col,.01,'bold',true)
 }
 c.fillStyle='#ffffff60';c.fillRect(left,264,dx*11,4)
 c.fillStyle=lime;c.fillRect(left,264,dx*now,4)
 circle(c,left+now*dx,266,10,lime)
 c.restore()
}
function position(s,j){
 const {i,map,n}=s,t=j/(n-1)
 const mi=count(s.at+j)
 if(i<0)return {month:0,mi}
 if(s.summary)return {month:9+2*ease(t/.85),mi}
 let m=map?mix(month[Math.max(0,i-1)],month[i],ease((t-.02)/.93)):month[i]
 return {month:m,mi}
}
module.exports=function hud(c,s,j) {
 gradient(c,0,410,.88)
 gradient(c,1856,1175,.94)
 calendar(c,position(s,j).month,s.at+j)
 c.save();c.translate(0,230);city(c,s.i,1,0);c.restore()
}

module.exports.calendar=calendar
