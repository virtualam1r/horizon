// Some sandboxed ImageIO decoders report success but return an all-black frame.
const fs=require('node:fs'),sharp=require('sharp'),{execFileSync}=require('node:child_process')
async function usable(name, expected){
  try {
    if(expected){
      const {width,height}=await sharp(name).metadata()
      const ratio=(a,b)=>Math.max(a,b)/Math.min(a,b)
      if(Math.abs(ratio(width,height)-ratio(...expected))>0.015 ||
         Math.max(width,height)+2<Math.min(4096,Math.max(...expected))) return false
    }
    const {channels}=await sharp(name).stats()
    return channels.slice(0,3).some(c=>c.max>c.min)
  } catch {return false}
}
async function main(){
  for(const [index,request] of JSON.parse(fs.readFileSync(0,'utf8')).entries()){
    const {file,jpeg}=request
    if (!jpeg || await usable(jpeg,request.size)) continue
    const fallback=jpeg+'.alternate.jpg'
    // Automatic stream selection reconstructs the whole HEIC tile grid.
    execFileSync('ffmpeg',['-nostdin','-n','-v','error','-protocol_whitelist','file,pipe',
        '-i',file,'-frames:v','1','-map_metadata','-1','-q:v','2',fallback])
    if (!await usable(fallback,request.size)) throw Error('Re-export photo '+(index+1)+' as a JPEG copy.')
    fs.renameSync(fallback,jpeg)
  }
}
main().catch(()=>{console.error('HEIC decoding failed. Supply a JPEG export or import the selected album.');process.exit(1)})
