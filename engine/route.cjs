const {vec}=require('./sky.cjs'),{home,stops, ...meta}=require('./work/project.json')
const H=stops.length, places=[...stops,home]
const labels=places.map(s=>[s.city,s.region]),month=stops.map(s=>s.month-1)
const pins=places.map(s=>[s.lat,s.lon,s.city])
const V=pins.map(p=>vec(...p)),names=pins.map(p=>p[2]),legs=[],stats=[]
let acc=0,trip=0
function leg(a,b){
 const cosine=V[a].reduce((k,x,i)=>k+x*V[b][i],0)
 if(Math.abs(cosine)>1-1e-12)throw Error('Choose distinct, non-antipodal endpoints for '+names[a]+' / '+names[b])
 const d=3958.7613*Math.acos(cosine)
 const ob={trip,a,b,d,from:acc,to:acc+d};legs.push(ob);acc+=d;return ob
}
for(let i=0;i<=H;i++){
 const through=i===H||stops[i].from==='previous'
 const back=i&&!through?leg(i-1,H):null
 if(!through)trip++
 const out=leg(through?i-1:H,i)
 stats.push({i,trip,back,out})
}
const miles=Math.round(acc)
if(!miles)throw Error('Route must cover at least one mile')
module.exports={pins,V,stats,legs,miles,names,H,labels,month,places,home,...meta}
