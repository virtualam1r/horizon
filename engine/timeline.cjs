const duration=require('./duration.cjs')
const {stats,legs,H}=require('./route.cjs'),pics=require('./work/pics.json'),pages=require('./layouts.cjs'),picks=require('./Picks.json')
const shots=[],stops=[]
let at=120,distance=0
for(let i=0;i<H;i++){
 const leg=stats[i].out,key=legs.indexOf(leg),next=legs[key+1],from=distance
 distance=next.b===H?next.to:leg.to
 const flight={map:true,i,key,leg,from,to:distance,at,n:75,flight:81}
 shots.push(flight);at+=75
 const n=pages[i].reduce((s,row)=>s+row[0],0)
 stops.push({i,flight,photos:pics.filter(p=>p.stop===picks[i].stop),at,n})
 at+=n
}
if(at!==duration.end)throw Error('Photo durations must sum to '+(duration.body-75*H)+' frames, got '+(at-120-75*H))
module.exports={shots,total:duration.frames,stops}
