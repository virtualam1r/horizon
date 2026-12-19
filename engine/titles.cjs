const {labels}=require('./route.cjs')
const {line}=require('./type.cjs')
function sizeFor(c,str,size,weight,spacing){
 c.font=weight+' '+size+'px "Helvetica Neue"'
 return Array.from(str).reduce((a,ch)=>a+c.measureText(ch).width+spacing*size,0)-spacing*size
}
function city(c,idx,opacity,offset){
 if(idx<0||opacity<=0)return
 const [name,region]=labels[idx]
 c.save();c.globalAlpha=opacity;c.translate(65,1426+offset)
 const main=124,sub=62
 const w=sizeFor(c,name,main,'800',-.041),r=sizeFor(c,region,sub,'500',-.016)
 const factor=Math.min(1,889/(w+51+r))
 c.scale(factor,factor)
 line(c,name,0,0,main,w+1,'#fffefa',-.041,'800')
 line(c,',',w-4,-1,main,36,'#e5ff54',0,'bold')
 line(c,region,w+45,-2,sub,r+1,'#f7faff',-.016,'500')
 c.restore()
}
module.exports=city
