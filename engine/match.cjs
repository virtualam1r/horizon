// Compare each photographic region at its midpoint in the encoded file to the source composite.
const sharp=require('sharp'),assert=require('node:assert/strict'),pages=require('./work/layouts.json')
const image=f=>sharp(f).resize(252,448).removeAlpha().greyscale().raw().toBuffer()
async function main(){
 let diffs=[]
 for(const [i,s] of pages.entries()){
  const [a,b]=await Promise.all([image('work/view'+s.photos[0][0]+'.jpg'),image('work/review-'+String(i+1).padStart(2,'0')+'.png')])
  const y=s.seam,x=require('./route.cjs').tuning.split?.[s.i]??540,w=1080,end=1480
  const zones=({
   S:[[0,200,w,end]],V:[[0,200,y,end],[y,200,w,end]],H:[[0,200,w,y],[0,y,w,end]],
   T:[[0,200,w,y],[0,y,x,end],[x,y,w,end]],B:[[0,200,x,y],[x,200,w,y],[0,y,w,end]]
  })[s.type]
  for(let [l,t,r,d] of zones){
    let sum=0,n=0
    for(let yy=Math.ceil(t*7/30)+4;yy<d*7/30-4;yy++)
     for(let xx=Math.ceil(l*7/30)+4;xx<r*7/30-4;xx++){
       const p=yy*252+xx;sum+=Math.abs(a[p]-b[p]);n++
     }
    assert(n>2000);diffs.push(sum/n)
  }
 }
 console.log('Verified panel count:',diffs.length,'Worst mean luma error:',Math.max(...diffs).toFixed(2))
 assert(diffs.length===require('./work/pics.json').length&&Math.max(...diffs)<10)
}
main().catch(e=>{console.error(e);process.exit(1)})
