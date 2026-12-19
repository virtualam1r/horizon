const checkPhoto=require('./reference-check.cjs')
const sharp=require('sharp'),fs=require('fs'),path=require('path')
const selected=require('./work/input.json')
async function main(){
 const todo=selected.slice()
 async function load(){
  while(todo.length){
   const s=todo.shift()
   const m=await sharp(path.join(process.env.REEL_INPUT,s.source)).rotate().resize(2580,2580,{fit:'inside',withoutEnlargement:true}).toColourspace('srgb').jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile(s.preview)
   await checkPhoto(s.preview,s.id)
   s.w=m.width;s.h=m.height
  }
 }
 await Promise.all(Array.from({length:4},load))
 fs.writeFileSync('work/pics.json',JSON.stringify(selected))
}
main().catch(e=>{console.error(e);process.exit(1)})
