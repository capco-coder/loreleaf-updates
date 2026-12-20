const assert=require('node:assert/strict'),fs=require('node:fs'),{createCanvas}=require('@napi-rs/canvas');
const data=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64'),base=data(fs.readFileSync(__dirname+'/../beta14-bars/bars.js','utf8'));
let now=0,id=0,raf=new Map(),feature,owners=[],offs=0,removed=0;
global.document={createElement:()=>{const c=createCanvas(300,150);c.style={};c.setAttribute=()=>{};c.remove=()=>removed++;c.addEventListener=()=>{};c.removeEventListener=()=>{};const orig=c.getContext.bind(c);c.getContext=(type,...args)=>type==='webgl2'?null:orig(type,...args);return c;}};
global.performance={now:()=>now};global.requestAnimationFrame=fn=>(raf.set(++id,fn),id);global.cancelAnimationFrame=n=>raf.delete(n);
const api={enable:async v=>owners.push(v),onFeatures(fn){feature=fn;return()=>offs++},onStatus(){return()=>offs++}};
const step=()=>{now+=17;const f=[...raf.values()];raf.clear();f.forEach(x=>x(now));};
(async()=>{
const {Ribbon,RIBBON_PALETTES,paletteKey}=await import(data(fs.readFileSync(__dirname+'/ribbon.js','utf8').replace("'./bars.js'",JSON.stringify(base))));
assert.equal(Object.keys(RIBBON_PALETTES).length,8);assert.deepEqual(['cobalt','silver','rose','bad','toString'].map(paletteKey),['aurora','white','magenta','aurora','aurora']);
let palette='aurora';const slot={clientWidth:496,clientHeight:400,append(){}},v=new Ribbon(slot,{api,getPalette:()=>palette});
await v.start();assert.equal(v.mesh,null);assert.equal(v.gpu.style.display,'none');
const frame={engine:2,rawRms:.004,bands:Array.from({length:64},(_,i)=>.10+.45*Math.abs(Math.sin(i*.21))),beat:.5};
for(let i=0;i<60;i++){feature(frame);step();}
assert(v.gate>.85);assert(v.motion[0]>.1);const phase=v.phase.slice(),frames=[];for(palette of Object.keys(RIBBON_PALETTES)){feature(frame);step();frames.push(v.canvas.toBuffer('image/png').toString('base64'))}assert.equal(new Set(frames).size,8);assert(v.phase[0]>phase[0]);
// A sudden packet must not snap the deformation; inertia keeps bounded changes.
const b=v.motion[0];feature({...frame,bands:Array(64).fill(1)});step();assert(Math.abs(v.motion[0]-b)<.1);
for(let i=0;i<160;i++){feature({...frame,rawRms:0});step();}
assert.equal(v.gate,0);assert(v.canvas.getContext('2d').getImageData(0,0,v.canvas.width,v.canvas.height).data.every((x,i)=>i%4===3?x===255:x===0));
const rest=v.phase.slice();step();assert.deepEqual(v.phase,rest);
slot.clientWidth=2000;slot.clientHeight=1000;step();assert.equal(v.canvas.width,1100);assert.equal(v.canvas.height,550);
await v.destroy();assert.deepEqual(owners,[true,false]);assert.equal(offs,2);assert.equal(removed,2);assert.equal(raf.size,0);
console.log('PASS: 8 palettes and migration, audio/inertial response, canvas fallback, silence, resize and cleanup.');
})().catch(e=>{console.error(e);process.exit(1)});
