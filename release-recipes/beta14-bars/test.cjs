const assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
let now=0,id=0,raf=new Map(),feature,status,palette='aurora',enable=[],offs=0,removed=0,rects=[],stops=[];
const gradient=()=>({addColorStop:(a,b)=>stops.push([a,b])});
const ctx={globalAlpha:1,fillStyle:'',createLinearGradient:gradient,createRadialGradient:gradient,fillRect(x,y,w,h){rects.push({x,y,w,h,style:this.fillStyle,alpha:this.globalAlpha});}};
global.document={createElement:()=>({width:300,height:150,style:{},setAttribute(){},getContext:()=>ctx,remove(){removed++}})};
global.performance={now:()=>now};global.requestAnimationFrame=fn=>(raf.set(++id,fn),id);global.cancelAnimationFrame=n=>raf.delete(n);
const api={enable:async v=>enable.push(v),onFeatures(fn){feature=fn;return()=>offs++},onStatus(fn){status=fn;return()=>offs++}};
const {Bars,BAR_PALETTES}=await import('data:text/javascript;base64,'+fs.readFileSync(__dirname+'/bars.js').toString('base64'));
const slot={clientWidth:875,clientHeight:717,append(){}};
const events=[],v=new Bars(slot,{api,getPalette:()=>palette,onStatus:s=>events.push(s)});
const step=()=>{now+=17;const f=[...raf.values()];raf.clear();f.forEach(x=>x(now));};
await v.start();const band=Array.from({length:64},(_,i)=>i===6?.9:i===52?.7:0);
for(let i=0;i<25;i++){feature({engine:2,rawRms:.02,bands:band});step();}
assert(v.level[6]>.85&&v.level[52]>.65&&v.level[10]===0);
assert(stops.some(x=>x[1]===BAR_PALETTES.aurora.colors[1]));
assert(rects.some(x=>x.y>v.canvas.height*.62&&x.h>1&&x.w<30),'mirror bars drawn');
stops=[];palette='solar';step();assert(stops.some(x=>x[1]===BAR_PALETTES.solar.colors[1]));assert.deepEqual(enable,[true]);
stops=[];palette='moonstone';step();assert(stops.some(x=>x[1]===BAR_PALETTES.moonstone.colors[1]));
for(let i=0;i<100;i++){feature({engine:2,rawRms:0,bands:Array(64).fill(.9)});step()}assert(v.level.every(x=>x===0));
feature({engine:1,bass:.8,mid:.7,treble:.4});step();assert(v.target.every(x=>x===0)&&events.at(-1).state==='unavailable');
feature({engine:2,rawRms:.02,bands:band});step();assert(events.at(-1).state==='capturing');
slot.clientWidth=2000;slot.clientHeight=1000;step();assert(v.canvas.width===1100&&v.canvas.height===550);
await v.destroy();assert.deepEqual(enable,[true,false]);assert.equal(offs,2);assert.equal(removed,1);assert.equal(raf.size,0);
console.log('PASS: true independent bars, mirror geometry, live color switching, silence, legacy fallback, resize and cleanup.');
})().catch(e=>{console.error(e);process.exit(1)})
