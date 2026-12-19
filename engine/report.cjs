const duration=require('./duration.cjs')
const fs=require('fs'),{H,cfg,countries,continents,journeys,pins,miles,legs}=require('./route.cjs')
const pages=require('./work/layouts.json'),pics=require('./work/pics.json')
const assert=require('node:assert/strict')
assert.deepEqual(pages.flatMap(p=>p.photos.map(a=>a[0])),pics.map(p=>p.id))
assert.equal(pages.at(-1).at+pages.at(-1).n,duration.end)
const csv=(file,rows)=>fs.writeFileSync(file,rows.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\n')+'\n')
csv('Route.csv',[['Journey','From','To','Direct miles','Cumulative miles','Shown'],...legs.map(l=>[l.trip,pins[l.a][2],pins[l.b][2],l.d.toFixed(2),l.to.toFixed(2),l.b===H?'no':'yes'])])
const pos={S:['Full'],V:['Left','Right'],H:['Top','Bottom'],T:['Top','Bottom left','Bottom right'],B:['Top left','Top right','Bottom']}
const rows=[['Photo','City','Stop','Layout','Start seconds','Duration seconds','Position','Source relative to input']]
for(const [i,p] of pages.entries())for(const [j,[id]] of p.photos.entries()){
 const photo=pics[id-1]
 rows.push([id,pins[p.i][2],photo.stop,i+1,p.at/60,p.n/60,pos[p.type][j],photo.source])
}
csv('Photo-order.csv',rows)
const result={year:cfg.year,stops:H,journeys,cardCount:cfg.tripCount,cardLabel:cfg.tripLabel,days:cfg.days,countries,continents,miles,photos:pics.length,layouts:pages.length,seconds:duration.seconds}
fs.writeFileSync('Summary.json',JSON.stringify(result,null,2)+'\n')
console.log(result)
