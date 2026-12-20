const assert=require('node:assert/strict'),fs=require('node:fs'),{createCanvas}=require('@napi-rs/canvas');
const data=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const base=data(fs.readFileSync(__dirname+'/../beta14-bars/bars.js','utf8'));
let now=0,id=0,raf=new Map(),feature,owners=[],offs=0,removed=0;
global.document={createElement:()=>{const c=createCanvas(300,150);c.style={};c.setAttribute=()=>{};c.remove=()=>removed++;return c;}};
global.performance={now:()=>now};global.requestAnimationFrame=fn=>(raf.set(++id,fn),id);global.cancelAnimationFrame=n=>raf.delete(n);
const api={enable:async v=>owners.push(v),onFeatures(fn){feature=fn;return()=>offs++},onStatus(){return()=>offs++}};
const step=()=>{now+=34;const f=[...raf.values()];raf.clear();f.forEach(x=>x(now));};
const pixels=c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data;
(async()=>{
 const all=createCanvas(496*3,400*3),out=all.getContext('2d');
 for(const [file,klass,keys] of [['ribbon.js','Ribbon',['cobalt','silver','rose']],['phosphor.js','Phosphor',['green','amber','blue','magenta','white']]]){
  const mod=await import(data(fs.readFileSync(__dirname+'/'+file,'utf8').replace("'./bars.js'",JSON.stringify(base))));let palette=keys[0];
  const slot={clientWidth:496,clientHeight:400,append(){}},v=new mod[klass](slot,{api,getPalette:()=>palette});
  await v.start();
  const frame={engine:2,rawRms:.004,bands:Array.from({length:64},(_,i)=>.10+.45*Math.abs(Math.sin(i*.21))+.18*Math.abs(Math.sin(i*.51))),waveform:Array.from({length:128},(_,i)=>.5*Math.sin(i*.3)),beat:.5};
  for(let i=0;i<18;i++){feature(frame);step();}
  const original=v.canvas.toBuffer('image/png');
  assert(v.level[5]>.1);assert(v.wave.some(x=>x!==0));
  let index=0;for(palette of keys){feature(frame);step();const b=v.canvas.toBuffer('image/png');if(index)assert.notDeepEqual(b,original);out.drawImage(v.canvas,(index%3)*496,(klass==='Ribbon'?0:1+Math.floor(index/3))*400);index++}
  if(klass==='Ribbon'){const a=pixels(v.canvas);assert.deepEqual([...a.slice(0,4)],[0,0,0,255]);}
  for(let i=0;i<45;i++){feature({...frame,rawRms:0});step();}
  assert(v.level.every(v=>v===0));assert(v.wave.every(v=>v===0));
  if(klass==='Ribbon'){assert(pixels(v.canvas).every((x,i)=>i%4===3?x===255:x===0));}else assert.equal(v.history.length,0);
  slot.clientWidth=2000;slot.clientHeight=1000;step();assert.equal(v.canvas.width,1100);assert.equal(v.canvas.height,550);
  await v.destroy();assert.equal(raf.size,0);
 }
 assert.deepEqual(owners,[true,false,true,false]);assert.equal(offs,4);assert.equal(removed,2);
 fs.writeFileSync(__dirname+'/preview.png',all.toBuffer('image/png'));console.log('PASS: both renderers, all eight palettes, measured waveform, quiet capture, silence, true black ribbon background, resize, listener and capture cleanup');
})().catch(e=>{console.error(e);process.exit(1)});
