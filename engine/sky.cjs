const {createCanvas,ImageData,GlobalFonts}=require('@napi-rs/canvas')
const {sin,cos,sqrt,PI,min,max,pow,abs,acos,atan2,hypot}=Math, τ=2*PI
const W=1080,H=1920, white='#fffdeb',sun='#ffeb40',ink='#122457',red='#ff5027'
const clamp=t=>min(1,max(0,t)),ease=t=>clamp(t)**2*(3-2*clamp(t)),mix=(a,b,t)=>a+(b-a)*t
const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,t)=>a.map(x=>x*t),dot=(a,b)=>a.reduce((r,x,i)=>r+x*b[i],0),cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x],unit=a=>mul(a,1/(hypot(...a)||1))
const vec=(lat,lon)=>[sin(lon*PI/180)*cos(lat*PI/180),sin(lat*PI/180),cos(lon*PI/180)*cos(lat*PI/180)]
const arc=(a,b,t)=>{let ang=acos(max(-1,min(1,dot(a,b))));return ang<.0001?a:unit(add(mul(a,sin((1-t)*ang)),mul(b,sin(t*ang))))}
function circle(c,x,y,r,f,s,w=2){c.beginPath();c.arc(x,y,r,0,τ);if(f){c.fillStyle=f;c.fill()}if(s){c.lineWidth=w;c.strokeStyle=s;c.stroke()}}
function poly(c,pts,fill,stroke,width=1){
 c.beginPath();pts.forEach(([x,y],i)=>c[i?'lineTo':'moveTo'](x,y));c.closePath();if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
}
const cream=[255,250,235],orange=[228,255,43],navy=[16,46,111],yellow=[255,82,40],silver=[167,188,240],glass=[13,31,80]
const mesh=[]
function face(v,col){const n=unit(cross(sub(v[1],v[0]),sub(v[2],v[0])));mesh.push({v,col,n})}
function tube(prof,y,z,clr,N=24){
 let p=(i,j)=>[prof[i][0],y+prof[i][1]*cos(j*τ/N),z+(prof[i][2]||0)+prof[i][1]*sin(j*τ/N)]
 for(let i=0;i<prof.length-1;i++)for(let j=0;j<N;j++)face([p(i,j),p(i,j+1),p(i+1,j+1),p(i+1,j)],typeof clr==='function'?clr(i,j):clr)
}
tube([[-1.16,.012,.155],[-1.07,.069,.13],[-.76,.147,.05],[-.49,.193,.005],[-.35,.205],[-.31,.205],[-.23,.205],[.57,.205],[.69,.204],[.78,.195,-.008],[.86,.17,-.025],[.94,.145,-.047],[1.02,.091,-.058],[1.055,.047,-.06],[1.07,.001,-.06]],0,0,(i,j)=>{
 if(i<3||i===5)return orange
 if(i===4)return yellow
 if(i>=8&&i<=10&&j>=1&&j<=14&&j!=7&&j!=8)return glass
 return j>=17&&j<31?navy:j==0||j==15?yellow:cream
},32)
for(let side of [-1,1]){
 for(let i=0;i<7;i++){
  let x=.57-.122*i
  let ring=Array.from({length:12},(_,j)=>[x+.032*cos(τ*j/12),side*.190,.105+.046*sin(τ*j/12)])
  face(ring,navy);mesh.at(-1).window=side
 }
 function foil(rows,colors,vertical=false){
  let sec=([y,x1,x2,z,th],dy=0)=>[[x1,z],[x1+.45*(x2-x1),z+th],[x2,z],[x2-.19*(x2-x1),z-th*.65]].map(([x,t])=>vertical?[x,t,y]:[x,side*y,t])
  for(let j=0;j<rows.length-1;j++){let a=sec(rows[j]),b=sec(rows[j+1]);for(let k=0;k<4;k++){let l=(k+1)%4;face([a[k],b[k],b[l],a[l]],colors[j]||cream)}}
  face(sec(rows.at(-1)),orange)
 }
 foil([[.11,-.425,.22,-.07,.07],[.48,-.505,.034,-.046,.058],[.83,-.635,-.204,.004,.047],[1.02,-.713,-.34,.053,.034],[1.085,-.74,-.395,.07,.033],[1.2,-.787,-.48,.1,.026],[1.235,-.84,-.626,.276,.016]],[cream,cream,navy,yellow,orange,orange])
 foil([[.035,-1.138,-.655,.12,.045],[.42,-1.195,-.93,.159,.034],[.55,-1.218,-1.04,.184,.016]],[cream,orange])
 if(side===1)foil([[.09,-1.14,-.58,0,.057],[.44,-1.18,-.82,0,.037],[.5,-1.194,-.866,0,.03],[.63,-1.217,-1.006,0,.02]],[orange,yellow,orange],true)
 tube([[-.21,.053],[-.145,.089],[-.06,.112],[.167,.133],[.21,.129],[.236,.115],[.236,.096],[.201,.087],[.205,.002]],side*.568,-.14,(i,j)=>[navy,silver,yellow,yellow,cream,silver,navy,glass][i],20)
}
function jet(c,x,y,length,yaw,bank,pitch,shadow=false){
 let cb=cos(bank),sb=sin(bank),cp=cos(pitch),sp=sin(pitch),cy=cos(yaw),sy=sin(yaw)
 function rot([a,b,d]){
  let h=b*cb-d*sb,v=b*sb+d*cb,u=a*cp-v*sp
  return [u*cy+h*sy,u*sy-h*cy,a*sp+v*cp]
 }
 let transformed=mesh.filter(obj=>!obj.window||obj.window*sb>0).map(({v,col,n,window})=>{let p=v.map(rot),z=p.reduce((a,b)=>a+b[2],0)/p.length+(window?.048:0),N=rot(n);if(N[2]<0)N=mul(N,-1)
 let lum=max(0,dot(N,[-.45,-.61,.65])),gloss=pow(max(0,dot(N,[-.24,-.33,.91])),18),sh=.62+.43*lum
 let fill=shadow?'#0c2866':'rgb('+col.map((k,i)=>Math.round(min(255,k*sh+(1-lum)*[1,9,27][i]+50*gloss))).join(',')+')'
 return {z,p:p.map(([x,y,z])=>[x/(1-.095*z),y/(1-.095*z)]),fill}})
 c.save();c.translate(x,y);c.scale(length/2.22,length/2.22);c.lineJoin='round'
 transformed.sort((a,b)=>a.z-b.z).forEach(({p,fill})=>poly(c,p,fill,fill,1.95/length))
 c.restore()
}
function cloud(c,x,y,r){
 c.save();c.translate(x,y);c.scale(r/100,r/100)
 let p=c.createLinearGradient(0,-65,5,39);p.addColorStop(0,'#fffef4');p.addColorStop(.46,'#fbfcff');p.addColorStop(1,'#a6d8ff')
 c.beginPath();c.moveTo(-62,38);c.bezierCurveTo(-122,33,-106,-40,-54,-24);c.bezierCurveTo(-42,-91,39,-83,40,-35);c.bezierCurveTo(64,-41,76,-21,74,-9);c.bezierCurveTo(115,-6,105,37,62,38);c.closePath();c.fillStyle=p;c.fill();c.restore()
}
function star(c,x,y,r,color,a=0){c.save();c.translate(x,y);c.rotate(a);c.beginPath();c.moveTo(0,-r);c.quadraticCurveTo(.07*r,-.07*r,r,0);c.quadraticCurveTo(.07*r,.07*r,0,r);c.quadraticCurveTo(-.07*r,.07*r,-r,0);c.quadraticCurveTo(-.07*r,-.07*r,0,-r);c.closePath();c.fillStyle=color;c.fill();c.restore()}
const font='1px Impact',mono='bold 1px Menlo',bold='900 1px "Helvetica Neue"'
function text(c,s,x,y,size,f,col,width=W*.9,outline=0){
 c.save();c.translate(x,y);c.font=f.replace('1px',size+'px');c.textAlign='center';c.textBaseline='alphabetic';let k=min(1,width/c.measureText(s).width);c.scale(k,1);c.lineJoin='round'
 if(outline){c.lineWidth=outline;c.strokeStyle=ink;c.strokeText(s,0,outline*.35);c.fillStyle=ink;c.fillText(s,0,outline*.35)}
 c.fillStyle=col;c.fillText(s,0,0);c.restore()
}
module.exports={W,H,ease,clamp,mix,star,circle,cloud,jet,poly,text,white,sun,red,ink,bold,font,mono,arc,vec}
