const duration=require('./duration.cjs')
// Budget eighth notes between the cover and finale, five notes per flight.
// Group adjacent images without reordering. Match wide images to wide panels.
const {H,tuning}=require('./route.cjs'),pics=require('./work/pics.json'),picks=require('./Picks.json')
function auto(){
 const budget=duration.body/15-5*H
 const groups=picks.map(s=>pics.filter(p=>p.stop===s.stop))
 let size=1
 while(size<3&&groups.reduce((a,g)=>a+Math.ceil(g.length/size),0)*4>budget)size++
 const pages=groups.map(group=>{
  const stack=[]
  while(group.length){
   const n=group.length===4&&size===3?2:Math.min(size,group.length)
   const items=group.splice(0,n),ratio=p=>p.w/p.h
   const type=n===1?'S':n===2?(items.every(p=>ratio(p)<.94)?'V':'H'):(ratio(items[0])>=ratio(items[2])?'T':'B')
   const seam=({S:0,V:540,H:835,T:805,B:916})[type]
   stack.push([45,type,seam,...items.map(p=>p.id)])
  }
  return stack
 })
 const all=pages.flat(),left=budget-all.length*3
 if(left<0)throw Error('Too many photos for this length. Split this set or trim the selection.')
 for(let k=0;k<left;k++){
  const cost=p=>p[0]/(1+.22*(p.length-4))
  const p=all.reduce((a,b)=>cost(a)<=cost(b)?a:b)
  p[0]+=15
 }
 return pages
}
const pages=tuning.layouts||auto()
if(pages.length!==H)throw Error('One set of layouts per stop required')
for(const p of pages.flat()){
 const [n,t,seam,...items]=p
 if(!Number.isInteger(n)||n%15||n<45||items.length!==({S:1,V:2,H:2,B:3,T:3})[t])throw Error('Check layout '+p)
 if(t!=='S'&&!(seam>120&&seam<(t==='V'?960:1420)))throw Error('Invalid split '+seam)
}
module.exports=pages
