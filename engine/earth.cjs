const {home,tuning}=require('./route.cjs')
const {execFileSync}=require('child_process'),{createCanvas,ImageData}=require('@napi-rs/canvas')
const {vec,ease,mix,clamp}=require('./sky.cjs')
const {cos,sin,PI}=Math,W=1080,H=1920,L=W*H*4
const {camera:start}=require('./flight.cjs'),{shots}=require('./timeline.cjs')
const first=start(shots[0],0).data
const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0)
const endLon=Math.atan2(first[9],first[11])*180/PI,endLat=Math.asin(first[10])*180/PI
function camera(j){
 const f=j+120,turn=ease((f-5)/65),exit=ease((j-87)/31)
 const lon=tuning.longitude??home.lon,lat=tuning.latitude??home.lat
 const longitude=j<0?mix(home.lon,lon,turn):mix(lon-11*ease(j/78),endLon,exit)
 const latitude=j<0?mix(home.lat,lat,turn):mix(lat+3*ease(j/78),endLat,exit)
 const zoom=j<0?451+838*(1-ease(f/49))**2-42*Math.sin(PI*ease(f/64)):451+13*sin(PI*ease(j/82))+249*exit
 const cy=j<0?mix(968,895,turn):mix(895,860,exit)
 const right=vec(0,longitude+90),up=vec(latitude+90,longitude),front=vec(latitude,longitude)
 const project=a=>[540+zoom*dot(a,right),cy-zoom*dot(a,up),dot(a,front)]
 return {data:[540,cy,zoom,...right,...up,...front],r:zoom,cy,project}
}
function* backgrounds(frames){
 for(let q=0;q<frames.length;q+=10){
  const batch=frames.slice(q,q+10),mats=batch.map(camera)
  const raw=execFileSync('./work/planet',[],{input:mats.map(m=>m.data.join(' ')).join('\n')+'\n',maxBuffer:L*11})
  for(const [i,m] of mats.entries())yield [batch[i],m,new ImageData(new Uint8ClampedArray(raw.buffer,raw.byteOffset+i*L,L),W,H)]
 }
}
module.exports={camera,backgrounds}
