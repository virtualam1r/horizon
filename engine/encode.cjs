const {spawn}=require('node:child_process'),{once}=require('node:events')
const fs=require('node:fs')
const {stops,total}=require('./timeline.cjs')
const {init}=require('./globe.cjs')
const start={intro:0,finale:total-120}
for(const stop of stops){
 start['flight'+stop.i]=stop.flight.at
 start['photos'+stop.i]=stop.at
}
let footer
module.exports=async function encode(canvas,name,n,render){
 if(!footer)footer=await init(2)
 const at=start[name],ctx=canvas.getContext('2d')
 if(at===undefined)throw Error(name)
 const files=['work/'+name,'work/reels/'+name]
 const config=['-an','-c:v','libx264','-profile:v','high','-level:v','4.2','-pix_fmt','yuv420p','-threads','4','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-color_range','tv','-bf','2']
 const args=['-nostdin','-v','error','-y','-f','rawvideo','-pixel_format','rgba','-video_size','1080x1920','-framerate','60','-i','pipe:0','-filter_complex_threads','2','-filter_complex','[0:v]scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p,setsar=1,split=2[m][r]',
 '-map','[m]',...config,'-crf','14','-preset','medium',files[0]+'.tmp.mp4',
 '-map','[r]',...config,'-crf','15','-preset','medium','-g','30','-maxrate','21500k','-bufsize','3000k','-x264-params','open-gop=0:vbv-init=0.78',files[1]+'.tmp.mp4']
 const proc=spawn('ffmpeg',args,{stdio:['pipe','inherit','inherit']})
 const done=once(proc,'close')
 let j=0
 await render(async()=>{
  const f=at+j
  ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.drawImage(footer(f),0,1656);ctx.restore()
  if(f===0)fs.writeFileSync('Travel-Log-Cover.jpg',canvas.toBuffer('image/jpeg',99))
  if(!proc.stdin.write(Buffer.from(canvas.data())))await once(proc.stdin,'drain')
  j++
 })
 proc.stdin.end()
 const [code]=await done
 if(code!==0||j!==n)throw Error('Encoding '+name+' failed at '+j+' of '+n)
 for(const file of files)fs.renameSync(file+'.tmp.mp4',file+'.mp4')
}
