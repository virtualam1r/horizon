const {jet,poly}=require('./sky.cjs')
const {sin,cos,PI,hypot}=Math
function plane(c,style,x,y,size,yaw,bank,time){
 if(style==='A')return jet(c,x,y,size,yaw,bank,.14)
 const faces=[],red=[246,59,23],orange=[255,171,21],cream=[255,243,197],ink=[12,52,72],glass=[34,169,181],pink=[255,27,145],purple=[101,45,240],cyan=[55,235,255],silver=[193,198,255],navy=[26,18,81]
 const n=style==='C'
 function face(col,...points){faces.push([col,points])}
 function ring(sections,cols,N=18){
  const point=(i,j)=>{let [a,r,z=0,w=1]=sections[i],angle=j*2*PI/N;return [a,w*r*cos(angle),z+r*sin(angle)]}
  for(let i=0;i<sections.length-1;i++)for(let j=0;j<N;j++)face(typeof cols==='function'?cols(i,j):cols[i],point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1))
 }
 if(!n){
  ring([[-1.22,.012,.11],[-1.03,.086,.09],[-.52,.142,.04],[-.34,.172,.018],[-.25,.19,.012],[.36,.235,0],[.57,.22,0],[.77,.192],[.82,.18],[.82,.002]],(i,j)=>i===3||i===7?cream:i>=8?ink:j===0||j===9?orange:red)
  ring([[-.35,.035,.135],[-.155,.15,.195],[.29,.165,.204],[.47,.12,.185],[.56,.02,.185]],[red,glass,glass,ink])
  for(let d of [-1,1]){
   const wing=([a,b,h,w])=>[a,d*b,h]
   const span=[[.06,-.28,.37,.133],[.62,-.305,.39,.155],[1.09,-.306,.344,.206],[1.24,-.308,.333,.215],[1.37,-.255,.307,.222],[1.47,-.164,.172,.223]]
   for(let i=1;i<span.length;i++){
    const [b,l,r,h]=span[i-1],[bb,ll,rr,hh]=span[i]
    const col=[cream,cream,red,cream,red][i-1]
    face(col,[l,d*b,h],[r,d*b,h],[rr,d*bb,hh],[ll,d*bb,hh])
    face(red,[r,d*b,h],[rr,d*bb,hh],[rr,d*bb,hh-.048],[r,d*b,h-.048])
    face(orange,[l,d*b,h],[ll,d*bb,hh],[ll,d*bb,hh-.037],[l,d*b,h-.037])
   }
   face(cream,[-1.19,0,.132],[-.79,0,.123],[-.88,d*.47,.14],[-1.16,d*.51,.14])
   face(red,[-1.16,d*.51,.14],[-.88,d*.47,.14],[-.98,d*.61,.14],[-1.14,d*.6,.14])
   face(ink,[.03,d*.15,-.09],[.079,d*.15,-.09],[.11,d*.84,.167],[.075,d*.84,.167])
   for(let a of [-.28,.42])face(ink,[a,d*.14,-.117],[a+.052,d*.14,-.117],[a+.1,d*.34,-.41],[a+.044,d*.34,-.41])
   face(cream,[-.64,d*.35,-.37],[.76,d*.35,-.37],[.96,d*.35,-.29],[.78,d*.35,-.46],[-.37,d*.35,-.46])
   face(ink,[-.37,d*.35,-.46],[.78,d*.35,-.46],[.68,d*.35,-.51],[-.35,d*.35,-.51])
   const prop=time*19
   const pp=(r,w)=>[.868,d*r*cos(prop)-w*sin(prop),d*r*sin(prop)+w*cos(prop)]
   face(ink,pp(.03,-.018),pp(.60,-.055),pp(.60,.05),pp(.03,.035))
   face(orange,pp(.6,-.055),pp(.71,-.035),pp(.71,.028),pp(.6,.05))
  }
  face(red,[-1.2,0,.09],[-.74,0,.09],[-1.045,0,.53],[-1.193,0,.485])
  face(cream,[-1.19,-.002,.34],[-.92,-.002,.34],[-.995,-.002,.427],[-1.19,-.002,.427])
  ring([[.82,.108],[.91,.102],[1,.008]],[orange,red])
 }else{
  ring([[-1.12,.125],[-.87,.151],[-.2,.16],[.61,.105],[1.41,.005]],(i,j)=>j<3?[purple,pink,silver,cyan][i]:[navy,navy,purple,navy][i],6)
  for(let d of [-1,1]){
   const p=(a,b,h=0)=>[a,b*d,h]
   face(silver,p(1.18,0,.04),p(-1.07,1.13),p(-.45,.14,.088))
   face(purple,p(-1.07,1.13),p(-.45,.14,.088),p(-1.11,.22))
   face(pink,p(.12,.54,.04),p(-1.28,1.29,.1),p(-1.07,1.13,.02))
   face(cyan,p(-1.28,1.29,.1),p(-1.12,.76,.015),p(-1.07,1.13,.02))
   face(navy,p(-.24,.28,.07),p(-1.14,.34,.09),p(-1.14,.6,.078))
   face(cyan,p(-1.18,.35,.09),p(-1.14,.34,.09),p(-1.14,.6,.078),p(-1.18,.59,.07))
   face(pink,p(-.5,.26,.072),p(-1.04,.35,.53),p(-1.18,.38,.48),p(-1.04,.34,.085))
  }
  ring([[-.12,.02,.155],[.25,.108,.16],[.59,.073,.119],[.77,.013,.085]],[cyan,navy,cyan],9)
 }
 let cb=cos(bank),sb=sin(bank),sy=sin(yaw),cy=cos(yaw)
 const rot=([a,b,z])=>{const h=b*cb-z*sb,v=b*sb+z*cb;return [a*cy+h*sy,a*sy-h*cy,v+.064*a]}
 const tr=faces.map(([col,pts])=>{
  let p=pts.map(rot),mean=p.reduce((a,b)=>a+b[2],0)/p.length
  let v=p[1].map((x,i)=>x-p[0][i]),w=p[2].map((x,i)=>x-p[0][i]),m=[v[1]*w[2]-v[2]*w[1],v[2]*w[0]-v[0]*w[2],v[0]*w[1]-v[1]*w[0]]
  if(m[2]<0)m=m.map(x=>-x)
  const light=.68+.46*Math.max(0,(-.28*m[0]-.54*m[1]+.8*m[2])/(hypot(...m)||1))
  return {z:mean,pts:p.map(([x,y,z])=>[x*(1+.055*z),y*(1+.055*z)]),fill:'rgb('+col.map(k=>Math.min(255,Math.round(k*light))).join(',')+')'}
 }).sort((a,b)=>a.z-b.z)
 c.save();c.translate(x,y);c.rotate(0);c.lineJoin='round';let scale=size/(n?2.68:2.22);c.scale(scale,scale)
 if(!n)for(let item of tr)poly(c,item.pts,'#14354b','#14354b',6/scale)
 for(let item of tr)poly(c,item.pts,item.fill,item.fill,1.25/scale)
 c.restore()
}
module.exports=plane
