const {createCanvas}=require('@napi-rs/canvas'),fs=require('node:fs'),assert=require('node:assert/strict');
const data=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
async function load(p){return (await import(data(fs.readFileSync(p,'utf8').replace("'./bars.js'",JSON.stringify(data(fs.readFileSync(__dirname+'/../bars14/bars.js','utf8'))))))).SpectralWave}
(async()=>{const old=await load(__dirname+'/../wave15/spectral-wave.js'),updated=await load(__dirname+'/spectral-wave.js');
global.document={createElement:()=>{const c=createCanvas(300,150);c.style={};c.setAttribute=()=>{};return c;}};
const w=496,h=400,slot={clientWidth:w,clientHeight:h,append(){}};let palette='aurora';const v=[new old(slot,{getPalette:()=>palette}),new updated(slot,{getPalette:()=>palette})];
const output=createCanvas(w*2,h*3),ctx=output.getContext('2d');
const brightness=canvas=>{const a=canvas.getContext('2d').getImageData(0,0,w,h).data;let sum=0,bright=0;for(let i=0;i<a.length;i+=4){const l=.2126*a[i]+.7152*a[i+1]+.0722*a[i+2];sum+=l;if(l>100)bright++}return {mean:sum/(w*h),bright};};
let row=0;for(palette of ['aurora','solar','moonstone']){const stats=[];for(let c=0;c<v.length;c++){const r=v[c];r.reset();r.resize();for(let i=0;i<64;i++)r.level[i]=.07+.22*Math.abs(Math.sin(i*.23))+.29*Math.pow(Math.abs(Math.sin(i*.58)),4);r.last=1000;r.lastPacket=1000;r.draw();ctx.drawImage(r.canvas,c*w,row*h);stats.push(brightness(r.canvas));}
console.log(palette,stats);assert(stats[1].mean>stats[0].mean*1.15);assert(stats[1].bright>stats[0].bright*2);row++;}
for(const r of v){r.reset();r.draw()}assert.deepEqual(v[0].canvas.toBuffer('image/png'),v[1].canvas.toBuffer('image/png'));console.log('PASS: brighter active waves at actual player size, pixel-identical resting circle');fs.writeFileSync(__dirname+'/comparison.png',output.toBuffer('image/png'));
})().catch(e=>{console.error(e);process.exit(1)})
