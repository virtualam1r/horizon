const {circle}=require('./sky.cjs')
const lime='#e5ff54',w='#fffefa',night='#10224b'
function icon(c,i){
 c.save();c.lineJoin='round';c.lineCap='round'
 function path(color,width,...pts){
  c.beginPath();for(let j=0;j<pts.length;j+=2)c.lineTo(pts[j],pts[j+1])
  c.strokeStyle=color;c.lineWidth=width;c.stroke()
 }
 function shape(col,pts,width=0){
  c.beginPath();for(let j=0;j<pts.length;j+=2)c.lineTo(pts[j],pts[j+1]);c.closePath()
  if(width){c.strokeStyle=col;c.lineWidth=width;c.stroke()}else{c.fillStyle=col;c.fill()}
 }
 function arc(x,y,r,a,b,col,l){c.beginPath();c.arc(x,y,r,a*Math.PI,b*Math.PI);c.strokeStyle=col;c.lineWidth=l;c.stroke()}
 function semicup(){
  arc(-4,2,18,0,1,w,5);path(w,5,-22,3,-22,-5,14,-5,14,2);arc(17,1,8,-.5,.5,w,4)
  for(let p of [-12,0])path(lime,4,p,-13,p+3,-19,p,-25)
  path(lime,4,-23,26,21,26)
 }
 switch(i){
 case 0:
  circle(c,0,2,18,lime);c.fillStyle=night;c.fillRect(-23,3,46,17)
  path(w,5,-28,5,28,5);path(w,4,-19,15,17,15);path(w,4,-8,24,7,24)
  for(let j=0;j<=4;j++){let a=j*Math.PI/4;path(lime,4,23*Math.cos(a),2-23*Math.sin(a),29*Math.cos(a),2-29*Math.sin(a))}break
 case 1:
  shape(w,[-30,-11,-22,-17,22,-17,30,-11,30,9,21,16,10,16,0,8,-10,16,-21,16,-30,9])
  c.beginPath();c.roundRect(-23,-10,46,17,8);c.fillStyle=night;c.fill()
  for(let x of [-10,10])circle(c,x,-1,5,lime)
  break
 case 2:
  path(w,4,-24,19,23,19);shape(lime,[-11,17,-11,-4,-6,-4,-6,-16,-2,-16,1,-32,5,-8,10,-8,10,17])
  path(w,6,19,15,19,-3);path(w,6,-20,15,-20,1);break
 case 3:
  c.beginPath();c.moveTo(0,25);c.bezierCurveTo(-55,-7,-15,-34,0,-14);c.bezierCurveTo(15,-34,55,-7,0,25);c.strokeStyle=w;c.lineWidth=4;c.stroke()
  path(lime,4,-29,2,-10,2,-4,-6,3,9,9,2,29,2);break
 case 4:
  circle(c,14,6,11,'#ff905c')
  path(w,5,-10,21,-5,9,-4,-8);path(w,4,-19,24,17,24)
  for(let k=0;k<5;k++){const ang=.57+k*.97;c.beginPath();c.moveTo(-4,-9);c.quadraticCurveTo(-4+16*Math.cos(ang),-27+10*Math.sin(ang),-4+23*Math.cos(ang),-9+18*Math.sin(ang));c.strokeStyle=lime;c.lineWidth=5;c.stroke()}
  break
 case 5:
  shape(w,[-28,-4,-22,-15,-9,-23,9,-23,22,-15,28,-4,8,19,-8,19])
  for(let x of [-17,-6,6,17])path(night,3,x*.25,12,x,-15)
  path(lime,4,-8,24,8,24);break
 case 6:case 13:
  circle(c,i===6?13:-16,-13,9,i===6?lime:'#ff905c')
  shape(w,[-31,17,-5,-22,10,3,17,-6,31,17],4)
  path(lime,4,-14,-5,-7,-3,-2,-8,3,-4)
  if(i===13)path(w,4,-18,24,14,24)
  break
 case 7:
  for(let j=0;j<4;j++)arc(0,12,28-6*j,1,2,['#ff6752',lime,'#69ebfb',w][j],4)
  path(w,4,-22,18,22,18);break
 case 8:
  path(w,4,0,-31,0,20);for(let y of [-18,-6,6])shape(lime,[-13,y,13,y,9,y+9,-9,y+9])
  path(w,4,-14,24,-10,17,10,17,14,24);break
 case 9:
  semicup();break
 case 10:{
  circle(c,0,0,29,w)
  function pent(x,y,r,a){let xy=[];for(let j=0;j<5;j++)xy.push(x+r*Math.cos(a+j*2*Math.PI/5),y+r*Math.sin(a+j*2*Math.PI/5));shape(night,xy)}
  pent(0,0,11,-Math.PI/2)
  for(let k=0;k<5;k++){let a=-Math.PI/2+k*2*Math.PI/5,x=Math.cos(a),y=Math.sin(a);path(night,2,10*x,10*y,24*x,24*y);pent(29*x,29*y,9,a+Math.PI)}break}
 case 11:
  c.rotate(.53);c.beginPath();c.ellipse(0,0,18,30,0,0,Math.PI*2);c.fillStyle=lime;c.fill()
  c.beginPath();c.moveTo(0,-31);c.bezierCurveTo(23,-8,-22,10,0,31);c.strokeStyle=night;c.lineWidth=5;c.stroke();break
 case 12:
  shape(w,[-14,21,-14,-5,-9,-5,-9,-15,-4,-15,0,-32,4,-15,9,-15,9,-5,14,-5,14,21])
  for(let x of [-6,5])path(night,3,x,17,x,-1)
  path(lime,6,-22,15,-22,2);path(lime,6,22,15,22,-4);break
 }
 c.restore()
}
module.exports=icon
