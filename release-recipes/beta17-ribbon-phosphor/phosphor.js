// Original angular CRT phosphor visualization, adapted from the approved concept.
// Real measured spectrum shapes the geometry; the mono waveform drives interior detail.
import { Bars } from './bars.js';
export const PHOSPHOR_PALETTES=Object.freeze({
 green:{label:'Classic Green',beam:[0,255,143],core:[207,255,230],glass:[0,82,78]},
 amber:{label:'Amber Terminal',beam:[255,168,29],core:[255,246,203],glass:[77,42,9]},
 blue:{label:'Ice Blue',beam:[37,184,255],core:[218,248,255],glass:[13,48,78]},
 magenta:{label:'Hot Magenta',beam:[255,47,191],core:[255,219,251],glass:[69,13,55]},
 white:{label:'Classic White',beam:[202,231,235],core:[255,255,255],glass:[44,56,61]}
});
const W=680,H=540,cap=(v,a=0,b=1)=>Math.max(a,Math.min(b,Number.isFinite(v)?v:0)),rgba=(c,a)=>'rgba('+c.join(',')+','+cap(a)+')';
const noise=Array.from({length:1400},(_,i)=>[((Math.sin(i*127.1+45.7)*43758.5453%1)+1)%1*W,((Math.sin(i*32.7)*12998.1%1)+1)%1*H,i%5===0?.08:.035]);
export class Phosphor extends Bars{
 constructor(slot,options={}){super(slot,{...options,onStatus:s=>options.onStatus?.({...s,message:s.message?.replace('Bars needs','Phosphor needs')})});this.reduce=!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;this.glass=document.createElement('canvas');this.glassKey='';this.reset();}
 reset(){super.reset();this.history=[];this.lastHistory=-Infinity;this.wave=new Float32Array(128);}
 receive(d){super.receive(d);const valid=this.mode==='spectrum'&&d.rawRms>.000035&&Array.isArray(d.waveform)&&d.waveform.length===128&&d.waveform.every(Number.isFinite);this.wave=valid?Float32Array.from(d.waveform,x=>cap(x,-1,1)):new Float32Array(128);}
 background(p,key,w,h){
  const cache=this.glass;if(this.glassKey===key&&cache.width===w&&cache.height===h)return;
  cache.width=w;cache.height=h;this.glassKey=key;const c=cache.getContext('2d');
  c.scale(w/W,h/H);
  c.fillStyle='#081316';c.fillRect(0,0,W,H);
  const bg=c.createRadialGradient(W*.48,H*.48,30,W*.48,H*.48,W*.68);
  bg.addColorStop(0,rgba(p.glass,.72));bg.addColorStop(.72,rgba(p.glass,.45));bg.addColorStop(1,'#050c0d');c.fillStyle=bg;c.fillRect(0,0,W,H);
  c.strokeStyle='rgba(0,0,0,.43)';c.lineWidth=1.5;c.beginPath();
  for(let x=27;x<W-15;x+=63){c.moveTo(x,13);c.lineTo(x,H-13);}
  for(let y=23;y<H-13;y+=63){c.moveTo(13,y);c.lineTo(W-13,y);}c.stroke();
  c.strokeStyle='rgba(0,0,0,.56)';c.lineWidth=1.4;c.beginPath();c.moveTo(W/2,15);c.lineTo(W/2,H-15);c.moveTo(15,H/2);c.lineTo(W-15,H/2);c.stroke();
  c.lineWidth=1;c.beginPath();for(let x=25;x<W-25;x+=12.6){c.moveTo(x,H/2-3);c.lineTo(x,H/2+3);}for(let y=23;y<H-23;y+=12.6){c.moveTo(W/2-3,y);c.lineTo(W/2+3,y);}c.stroke();
  for(const [x,y,a] of noise){c.fillStyle='rgba(210,230,225,'+a+')';c.fillRect(x,y,1,1);}
  c.fillStyle='rgba(0,0,0,.045)';for(let y=15;y<H-15;y+=3)c.fillRect(13,y,W-26,1);
  const v=c.createRadialGradient(W*.5,H*.48,160,W*.5,H*.48,385);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(0,0,0,.7)');c.fillStyle=v;c.fillRect(0,0,W,H);
  c.strokeStyle='#101b1b';c.lineWidth=12;c.strokeRect(6,6,W-12,H-12);
 }
 draw(){
  const c=this.ctx,w=this.canvas.width,h=this.canvas.height,key=this.getPalette(),p=PHOSPHOR_PALETTES[key]||PHOSPHOR_PALETTES.green,beam=p.beam,core=p.core;
  const now=Number.isFinite(this.last)?this.last:performance.now(),max=Math.max(...this.level),amp=cap(max*1.65),layers=this.reduce?5:12;
  this.background(p,key,w,h);c.globalAlpha=1;c.globalCompositeOperation='source-over';c.drawImage(this.glass,0,0,w,h);
  if(max<.002){this.history=[];this.lastHistory=-Infinity;c.fillStyle=rgba(core,.65);c.beginPath();c.arc(w/2,h/2,Math.max(1,Math.min(w,h)*.004),0,Math.PI*2);c.fill();return;}
  const rms=(lo,hi)=>Math.sqrt(this.level.slice(lo,hi).reduce((s,v)=>s+v*v,0)/(hi-lo));
  const live={bass:rms(0,18),mid:rms(18,42),high:rms(42,64),wave:Array.from(this.wave)};
  if(now-this.lastHistory>=34){this.history.unshift(live);if(this.history.length>layers)this.history.pop();this.lastHistory=now;}
  c.save();const scale=Math.min(w/W,h/H);c.translate((w-W*scale)/2,(h-H*scale)/2);c.scale(scale,scale);
  c.globalCompositeOperation='screen';const stack=[];
  for(let k=0;k<layers;k++){
   const z=k/(layers-1),a=this.history[Math.min(k,this.history.length-1)]||live,depth=z*74*amp,x=184-depth*.35,y=458-depth,sz=1-.16*z;
   const peak1=(160+130*a.bass+36*a.mid)*amp,peak2=(230+95*a.mid+38*a.high)*amp,valley=(25+40*a.high)*amp;
   stack.push({pts:[[x,y],[x+102*sz,y-peak1],[x+184*sz,y-valley],[x+222*sz,y-peak2],[x+306*sz,y-(22+30*a.high)*amp]],sz,a});
  }
  const trace=s=>{c.beginPath();s.pts.forEach((v,i)=>i?c.lineTo(...v):c.moveTo(...v));};
  for(let k=layers-1;k>=0;k--){
   const s=stack[k],a=s.pts,weight=1-k/layers;
   trace(s);c.lineWidth=10;c.strokeStyle=rgba(beam,(.08+.12*weight)*amp);c.stroke();
   c.lineWidth=4.5;c.strokeStyle=rgba(beam,(.15+.26*weight)*amp);c.stroke();
   c.lineWidth=2.1;c.strokeStyle=rgba(beam,(.27+.65*weight)*amp);c.stroke();
   c.lineWidth=.85;c.strokeStyle=rgba(core,(.30+.68*weight)*amp);c.stroke();
   c.beginPath();c.moveTo(a[0][0]+11*s.sz,a[0][1]-25*amp);c.bezierCurveTo(a[1][0]-8,a[0][1]-30*amp,a[1][0]+13,a[0][1]-100*amp,a[1][0],a[1][1]);
   c.moveTo(...a[2]);c.bezierCurveTo(a[3][0]+45*s.sz,a[2][1]-12*amp,a[4][0]-9*s.sz,a[2][1]-50*amp,a[4][0]-7*s.sz,a[4][1]-65*amp);
   c.moveTo(...a[1]);c.lineTo(a[3][0]-20*s.sz,a[1][1]);c.moveTo(...a[3]);c.lineTo(a[3][0]+7*s.sz,a[3][1]+57*amp);
   // Fine interior waveform uses actual signed PCM samples, not an invented oscillator.
   c.moveTo(a[2][0],a[2][1]-58*amp);
   for(let j=0;j<128;j+=4)c.lineTo(a[2][0]+(a[4][0]-a[2][0])*j/127,a[2][1]-(58+42*(s.a.wave[j]||0))*amp);
   c.lineWidth=1.65;c.strokeStyle=rgba(beam,(.18+.37*weight)*amp);c.stroke();
  }
  for(let j=1;j<5;j++){c.beginPath();stack.forEach((s,k)=>k?c.lineTo(...s.pts[j]):c.moveTo(...s.pts[j]));c.lineWidth=1.7;c.strokeStyle=rgba(beam,.63*amp);c.stroke();}
  if(!this.reduce)for(const point of stack[0].pts){const r=c.createRadialGradient(...point,0,...point,11);r.addColorStop(0,rgba(core,.9*amp));r.addColorStop(.27,rgba(beam,.49*amp));r.addColorStop(1,rgba(beam,0));c.fillStyle=r;c.fillRect(point[0]-11,point[1]-11,22,22);}
  c.restore();c.globalCompositeOperation='source-over';c.globalAlpha=1;
 }
}
