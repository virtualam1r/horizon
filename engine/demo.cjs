// Generated local test images, with synthetic EXIF for the mixed-folder path.
const sharp=require('sharp'),fs=require('node:fs'),path=require('node:path')
const route=require('../example.json'),dir=process.argv[2]
const {createCanvas}=require('@napi-rs/canvas')
const colors=[['#ff815f','#ffeba9','#68286e','#402367'],['#87d3fe','#fbe5dc','#5569ca','#153277'],['#22b9ae','#fdffa7','#007476','#003758']]
async function main(){
 const source=path.join(dir,'photos')
 fs.mkdirSync(source)
 let i=0
 for (const [k,stop] of route.trips.flatMap(t=>t.stops).entries()){
  delete stop.photos
  for(let j=0;j<3;j++){
   const count=++i
   const [a,b,d,e]=colors[k],W=900,H=1500
   const canvas=createCanvas(W,H),c=canvas.getContext('2d')
   const g=c.createLinearGradient(0,0,0,1100);g.addColorStop(0,a);g.addColorStop(1,b);c.fillStyle=g;c.fillRect(0,0,W,H)
   c.fillStyle='#fffbd2';c.beginPath();c.arc(185+220*j,650-j*62,149,0,2*Math.PI);c.fill()
   for(let layer=0;layer<4;layer++){
    c.fillStyle=layer%2?e:d;c.globalAlpha=.55+layer*.15
    c.beginPath();c.moveTo(0,H)
    for(let x=0;x<=W;x+=5) c.lineTo(x,765+layer*126+90*Math.sin(x/190+k*5+j*1.6+layer)+32*Math.sin(x/60+layer))
    c.lineTo(W,H);c.fill()
   }
   c.globalAlpha=1;c.fillStyle=e;c.font='bold 24px Helvetica';c.textAlign='center'
   c.fillText('H O R I Z O N    /    0'+count,450,325)
   c.font='bold 88px Helvetica';c.fillText(stop.city,450,435)
   const stamp='2027:'+String(stop.month).padStart(2,'0')+':0'+count+' 12:15:00'
   function dms(n){return Math.floor(Math.abs(n))+'/1 '+Math.round((Math.abs(n)%1)*60000)+'/1000 0/1'}
   await sharp(canvas.toBuffer('image/png')).jpeg({quality:93}).withExif({
     IFD2:{DateTimeOriginal:stamp},
     IFD3:{GPSLatitudeRef:'N',GPSLatitude:dms(stop.latitude),GPSLongitudeRef:'W',GPSLongitude:dms(stop.longitude)}
   }).toFile(path.join(source,'sample-'+(10-count)+'.jpg'))
  }
 }
 fs.writeFileSync(path.join(dir,'route.json'),JSON.stringify(route,null,2))
}
main().catch(e=>{console.error(e);process.exit(1)})
