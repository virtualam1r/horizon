const {W}=require('./sky.cjs')
function line(c,s,x,y,sz,w,color,tracking=-.032,style='800',center=false){
 c.save()
 c.font=style+' '+sz+'px "Helvetica Neue"'
 const widths=Array.from(s,ch=>c.measureText(ch).width+tracking*sz)
 const length=widths.reduce((a,b)=>a+b,0)-tracking*sz,scale=Math.min(1,w/length)
 c.translate(x-(center?scale*length/2:0),y);c.scale(scale,scale);c.fillStyle=color
 let at=0
 for(const [i,ch] of Array.from(s).entries()){c.fillText(ch,at,0);at+=widths[i]}
 c.restore()
}
module.exports={line}
