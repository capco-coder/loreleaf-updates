const assert=require('node:assert/strict'),fs=require('node:fs');
const data=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
(async()=>{
const {SpectralWave,bandAt}=await import(data(fs.readFileSync(__dirname+'/spectral-wave.js','utf8').replace("'./bars.js'",JSON.stringify(data(fs.readFileSync(__dirname+'/../bars14/bars.js','utf8'))))));
let now=0,id=0,raf=new Map(),feature,owners=[],offs=0,removed=0,arcs=[],strokes=0,points=[],stops=[];
const grad=()=>({addColorStop:(a,b)=>stops.push([a,b])});
const ctx={globalAlpha:1,fillRect(){},createLinearGradient:grad,createRadialGradient:grad,beginPath(){},arc(...args){arcs.push(args)},stroke(){strokes++},moveTo(x,y){points.push([x,y])},lineTo(x,y){points.push([x,y])},closePath(){}};
global.document={createElement:()=>({width:300,height:150,style:{},setAttribute(){},getContext:()=>ctx,remove(){removed++}})};
global.performance={now:()=>now};global.requestAnimationFrame=fn=>(raf.set(++id,fn),id);global.cancelAnimationFrame=n=>raf.delete(n);
const api={enable:async v=>owners.push(v),onFeatures(fn){feature=fn;return()=>offs++},onStatus(){return()=>offs++}};
let palette='aurora';const slot={clientWidth:875,clientHeight:717,append(){}},v=new SpectralWave(slot,{api,getPalette:()=>palette});
const step=()=>{now+=17;const f=[...raf.values()];raf.clear();f.forEach(x=>x(now));};
let bands=Array(64).fill(0);bands[6]=.9;bands[52]=.7;assert.equal(bandAt(bands,6),.9);assert.equal(bandAt(bands,9),0);assert(bandAt(bands,6.5)>0&&bandAt(bands,6.5)<.9);assert.equal(bandAt(bands,64),bandAt(bands,0));
await v.start();for(let i=0;i<30;i++){feature({engine:2,rawRms:.02,bands});step();}
assert(v.level[6]>.85&&v.level[52]>.65&&v.level[10]===0);assert(v.history.length>5);assert(points.length>256);assert(v.rotation>-Math.PI/2);
const activeR=v.rotation;stops=[];palette='solar';step();assert(stops.some(x=>x[1]==='#ff651f'));assert.deepEqual(owners,[true]);
for(let i=0;i<110;i++){feature({engine:2,rawRms:0,bands:Array(64).fill(.99)});step();}
assert(v.level.every(x=>x===0));assert.equal(v.history.length,0);strokes=0;arcs=[];points=[];step();assert.equal(strokes,1);assert.equal(arcs.length,1);assert.equal(points.length,0);const rest=v.rotation;step();assert.equal(v.rotation,rest);assert(rest>=activeR);
slot.clientWidth=2000;slot.clientHeight=1000;step();assert.equal(v.canvas.width,1100);assert.equal(v.canvas.height,550);
await v.destroy();assert.deepEqual(owners,[true,false]);assert.equal(offs,2);assert.equal(removed,1);assert.equal(raf.size,0);
console.log('PASS: band interpolation, actual independent bands, curved spectrum, history, palette changes, exact resting circle, frozen rotation, resize and capture cleanup.');
})().catch(e=>{console.error(e);process.exit(1)})
