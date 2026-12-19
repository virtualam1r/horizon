// Strip embedded metadata from new working copies. Originals are read only.
const sharp=require('sharp'),fs=require('node:fs')
async function main(){
  const jobs=JSON.parse(fs.readFileSync(0,'utf8'))
  for(const {src,out,edge} of jobs){
    await sharp(src).rotate().resize(edge,edge,{fit:'inside',withoutEnlargement:true})
      .toColourspace('srgb').jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile(out)
  }
}
main().catch(()=>{console.error('Cannot process a candidate. Check local availability and image format.');process.exit(1)})
