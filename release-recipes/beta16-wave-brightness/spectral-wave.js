// Loreleaf original circular spectrum, rendered from 64 measured audio bands.
// Shares Bars' capture, gain, silence, resize and cleanup lifecycle.
import { Bars, BAR_PALETTES } from './bars.js';
const N=64, LAYERS=13, STEPS=256, TAU=Math.PI*2;
const cap=(x,min=0,max=1)=>Math.max(min,Math.min(max,Number.isFinite(x)?x:0));
// Keep the palette hue, but lift dark colors toward a luminous neon core.
const luminous=(hex,amount)=>'#'+[1,3,5].map(i=>{const c=parseInt(hex.slice(i,i+2),16);return Math.round(c+(255-c)*amount).toString(16).padStart(2,'0')}).join('');
// Smooth periodic Catmull-Rom interpolation, clamped to the two real adjacent bands.
export function bandAt(bands,index){
 const i=Math.floor(index),t=index-i,at=k=>bands[(k%N+N)%N]||0;
 const a=at(i-1),b=at(i),c=at(i+1),d=at(i+2);
 return cap(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t),Math.min(b,c),Math.max(b,c));
}
export class SpectralWave extends Bars {
 constructor(slot,options={}){
  super(slot,{...options,onStatus:s=>options.onStatus?.({...s,message:s.message?.replace('Bars needs','Spectral Wave needs')})});
  this.history=[];this.rotation=-Math.PI/2;this.lastHistory=-Infinity;this.drawTime=null;
  this.reduce=!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 }
 reset(){super.reset();this.history=[];this.rotation=-Math.PI/2;this.lastHistory=-Infinity;this.drawTime=null;}
 draw(){
  const ctx=this.ctx,w=this.canvas.width,h=this.canvas.height,d=Math.min(w,h),cx=w/2,cy=h/2;
  ctx.globalAlpha=1;ctx.fillStyle='#050711';ctx.fillRect(0,0,w,h);
  const key=this.getPalette(),[base,mid,tip]=(BAR_PALETTES[key]||BAR_PALETTES.aurora).colors;
  const now=Number.isFinite(this.last)?this.last:performance.now();
  const dt=this.drawTime===null?0:cap((now-this.drawTime)/1000,0,.10);this.drawTime=now;
  let max=0,power=0,bass=0;for(let i=0;i<N;i++){const x=this.level[i];max=Math.max(max,x);power+=x*x;if(i<16)bass+=x*x;}
  const active=now-this.lastPacket<450 && max>.002;
  const energy=Math.sqrt(power/N);bass=Math.sqrt(bass/16);
  if(active&&!this.reduce)this.rotation=(this.rotation+dt*(.13+.42*energy+.16*bass))%TAU;
  if(now-this.lastHistory>=28){this.history.unshift(Float32Array.from(this.level));if(this.history.length>LAYERS+4)this.history.pop();this.lastHistory=now;}
  if(max<.002){this.history=[];this.lastHistory=-Infinity;}
  const radius=d*.255,range=d*.176;
  const wash=ctx.createRadialGradient(cx,cy,radius*.58,cx,cy,d*.49);
  wash.addColorStop(0,'#05071100');wash.addColorStop(.48,base+'27');wash.addColorStop(1,'#05071100');ctx.fillStyle=wash;ctx.fillRect(0,0,w,h);
  const gradient=ctx.createLinearGradient(cx-radius,cy-radius,cx+radius,cy+radius);gradient.addColorStop(0,base);gradient.addColorStop(.48,mid);gradient.addColorStop(1,tip);
  // A crisp, stable inner circle is the resting state. No autonomous idle waves.
  ctx.beginPath();ctx.arc(cx,cy,radius,0,TAU);ctx.strokeStyle=gradient;ctx.lineWidth=Math.max(.75,d*.002);ctx.globalAlpha=.85;ctx.stroke();ctx.globalAlpha=1;
  if(max<.002)return;
  // Each strand interpolates measured band values, including short spectral history.
  // When silence arrives, the live envelope gates prior frames so ALL echoes contract.
  const ampGate=cap(max/.10);const lw=Math.max(1.25,d*.0029);
  // Active strands get their own brighter gradient; the resting circle remains unchanged.
  const neon=ctx.createLinearGradient(cx-radius,cy-radius,cx+radius,cy+radius);
  neon.addColorStop(0,luminous(base,.32));neon.addColorStop(.48,luminous(mid,.17));neon.addColorStop(1,luminous(tip,.13));
  const intensity=cap(max/.025);
  ctx.globalCompositeOperation='screen';
  for(let k=0;k<LAYERS;k++){
   const mix=k/(LAYERS-1),lag=this.history[Math.min(k+1,this.history.length-1)]||this.level;
   const weight=.19+.81*mix;
   ctx.beginPath();
   for(let j=0;j<=STEPS;j++){
    const b=j*N/STEPS,angle=this.rotation+j*TAU/STEPS;
    const actual=bandAt(this.level,b),past=bandAt(lag,b);
    // Low bands use locally averaged energy for broad swells, high bands keep detail.
    const idx=Math.floor(b)%N,low=cap(1-idx/25);
    const broad=(bandAt(this.level,b-1.2)+actual*2+bandAt(this.level,b+1.2))/4;
    const signal=actual+(broad-actual)*low*.65;
    const shaped=signal*.79+past*.21;
    const r=radius+range*weight*shaped*ampGate;
    const x=cx+Math.cos(angle)*r,y=cy+Math.sin(angle)*r;
    if(j===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
   }
   ctx.closePath();ctx.strokeStyle=neon;
   // A wide soft stroke gives each distinct strand a visible halo at normal player size.
   if(!this.reduce){ctx.lineWidth=lw*(k===LAYERS-1?5:2.8);ctx.globalAlpha=(.08+.12*mix)*intensity;ctx.stroke();}
   ctx.lineWidth=lw*(k===LAYERS-1?1.6:.90);
   ctx.globalAlpha=(.34+.54*mix)*intensity;
   if(k===LAYERS-1&&!this.reduce){ctx.shadowColor=luminous(mid,.24);ctx.shadowBlur=Math.min(14,d*.025);}
   ctx.stroke();ctx.shadowBlur=0;
  }
  ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
 }
}
