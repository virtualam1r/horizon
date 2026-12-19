const {createCanvas}=require('@napi-rs/canvas')
const {stops}=require('./timeline.cjs'),{maps}=require('./flight.cjs')
const encode=require('./encode.cjs')
const canvas=createCanvas(1080,1920),c=canvas.getContext('2d')
async function main(){
 for(const {i,flight:s} of stops){
  console.log('Flight',i+1,'at',s.at/60)
  await encode(canvas,'flight'+i,s.n,async send=>{
   for(const j of maps(c,s,Array.from({length:s.n},(_,j)=>j)))await send()
  })
 }
}
main().catch(e=>{console.error(e);process.exit(1)})
