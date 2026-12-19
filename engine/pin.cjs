const {circle,ease,clamp}=require('./sky.cjs')
const {H}=require('./route.cjs')
const navy='#10224b',white='#fffff8'
function pin(c,x,y,scale,home,drop,ring=1,idx=-1){
 if(scale<.001)return
 c.save();c.translate(x,y)
 if(ring>0&&ring<1){
  c.save();c.scale(1,.57);c.globalAlpha=.97*(1-ring)
  circle(c,0,0,24+ring*155,null,white,10-5*ring);c.restore()
 }
 c.scale(scale,scale)
 c.save();c.scale(1,.39);circle(c,0,0,42,'#0a194774')
 circle(c,0,0,26,navy,white,6);c.restore()
 c.translate(0,-8-drop)
 function shape(){
  c.beginPath();c.moveTo(0,0)
  c.bezierCurveTo(-8,-4,-65,-73,-65,-106)
  c.bezierCurveTo(-65,-143,-37,-172,0,-172)
  c.bezierCurveTo(37,-172,65,-143,65,-106)
  c.bezierCurveTo(65,-73,8,-4,0,0)
  c.closePath()
 }
 c.lineJoin='round'
 c.save();c.shadowColor='#0517369e';c.shadowBlur=21;c.shadowOffsetY=16
 shape();c.lineWidth=13;c.strokeStyle=white;c.stroke();c.fillStyle=white;c.fill();c.restore()
 const paint=c.createLinearGradient(-36,-154,23,-12)
 paint.addColorStop(0,home?'#fbff99':'#ff8552');paint.addColorStop(.42,home?'#e4ff42':'#ff5129');paint.addColorStop(1,home?'#96c825':'#da183f')
 shape();c.fillStyle=paint;c.fill()
 c.strokeStyle='#ffffff82';c.lineWidth=5;c.lineCap='round';c.beginPath();c.arc(0,-106,54,Math.PI*1.09,Math.PI*1.43);c.stroke()
 circle(c,0,-108,home?42:47,navy)
 if(home){
  c.translate(0,-108);c.fillStyle='#e5ff54';c.beginPath()
  for(let [x,y] of [[-26,-2],[0,-25],[26,-2],[20,-2],[20,19],[5,19],[5,2],[-5,2],[-5,19],[-20,19],[-20,-2]])c.lineTo(x,y)
  c.closePath();c.fill()
 }else {c.translate(0,-108);const symbol=require('./route.cjs').places[idx]?.icon; if(symbol)require('./icons.cjs')(c,+symbol);else circle(c,0,0,20,white)}
 c.restore()
}
module.exports=pin
