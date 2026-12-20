// Original Loreleaf reactive metallic ribbon. Inherits the tested 64-band lifecycle.
import { Bars } from './bars.js';
export const RIBBON_PALETTES=Object.freeze({
 cobalt:{label:'Cobalt & Gold',colors:['#14143e','#3c55ed','#e8bd67']},
 silver:{label:'Liquid Silver',colors:['#151d2a','#839ab7','#f5fcff']},
 rose:{label:'Rose Gold',colors:['#381223','#c65976','#ffd6af']}
});
const cap=(v,a=0,b=1)=>Math.max(a,Math.min(b,Number.isFinite(v)?v:0));
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const css=c=>'rgb('+c.map(v=>Math.round(cap(v,0,255))).join(',')+')';
const interp=(a,i)=>{let x=cap(i,0,63),j=Math.floor(x);return a[j]+((a[Math.min(63,j+1)]||0)-a[j])*(x-j)};
export class Ribbon extends Bars{
 constructor(slot,options={}){super(slot,{...options,onStatus:s=>options.onStatus?.({...s,message:s.message?.replace('Bars needs','Ribbon needs')})});this.reset();this.reduce=!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;}
 reset(){super.reset();this.phase=0;this.lastDraw=null;this.wave=new Float32Array(128);this.beat=0;}
 receive(d){super.receive(d);const valid=this.mode==='spectrum'&&d.rawRms>.000035&&Array.isArray(d.waveform)&&d.waveform.length===128&&d.waveform.every(Number.isFinite);this.wave=valid?Float32Array.from(d.waveform,x=>cap(x,-1,1)):new Float32Array(128);this.beat=valid?cap(d.beat):0;}
 draw(){
  const c=this.ctx,w=this.canvas.width,h=this.canvas.height,d=Math.min(w,h),now=Number.isFinite(this.last)?this.last:performance.now();
  const dt=this.lastDraw===null?0:cap((now-this.lastDraw)/1000,0,.1);this.lastDraw=now;
  c.globalAlpha=1;c.globalCompositeOperation='source-over';c.fillStyle='#000000';c.fillRect(0,0,w,h);
  const max=Math.max(...this.level);if(max<.002){this.phase=0;return;}
  const rms=(lo,hi)=>Math.sqrt(this.level.slice(lo,hi).reduce((s,v)=>s+v*v,0)/(hi-lo));
  const bass=rms(0,16),mid=rms(16,40),high=rms(40,64),energy=rms(0,64);
  const gate=cap(max/.17),amp=cap(max*1.5);if(!this.reduce&&now-this.lastPacket<450)this.phase=(this.phase+dt*(.42+mid*1.6+bass*.7))%(Math.PI*2);
  const [dark,base,accent]=(RIBBON_PALETTES[this.getPalette()]||RIBBON_PALETTES.cobalt).colors.map(rgb);
  const white=[255,255,255],segments=88,strands=22,rows=[];
  for(let i=0;i<=segments;i++){
   const t=i/segments,f=interp(this.level,t*63),waveIndex=Math.round(t*127),wave=Array.from({length:9},(_,j)=>this.wave[Math.max(0,Math.min(127,waveIndex+j-4))]||0).reduce((a,b)=>a+b,0)/9;
   const x=w*(-.10+1.20*t),y=h*(.50+.30*amp*Math.sin(t*7.35+this.phase)+.060*amp*Math.sin(t*13-this.phase*.8))+d*.025*wave*gate;
   const twist=t*8.8+this.phase*.85+mid*1.1,angle=Math.cos(twist),perspective=.80+.19*Math.sin(twist);
   const width=d*(.20+.20*bass+.05*f)*gate*perspective;
   rows.push({x,y,angle,twist,width,f,points:Array.from({length:strands+1},(_,j)=>{const u=j/strands-.5;return [x+u*width*Math.sin(twist)*.72,y+u*width*angle]})});
  }
  // Continuous longitudinal strips, with moving specular reflection and gold edge trim.
  for(let i=0;i<segments;i++){
   const a=rows[i],b=rows[i+1];
   for(let j=0;j<strands;j++){
    const u=(j+.5)/strands,light=cap(.50+.5*Math.sin(a.twist+u*5.6)),ridge=.60+.40*Math.cos(j*1.7);
    const shine=Math.pow(light,10)*(.66+.34*high),trim=j===0||j===strands-1,metal=trim?accent:mix(dark,base,.15+.78*light*ridge);
    const color=mix(metal,white,shine*(trim?.58:.91));c.fillStyle=css(mix([0,0,0],color,gate));
    c.beginPath();c.moveTo(...a.points[j]);c.lineTo(...b.points[j]);c.lineTo(...b.points[j+1]);c.lineTo(...a.points[j+1]);c.closePath();c.fill();
   }
  }
  for(let j=0;j<=strands;j++){
   c.beginPath();rows.forEach((r,i)=>i?c.lineTo(...r.points[j]):c.moveTo(...r.points[j]));
   c.strokeStyle=css(j===0||j===strands?accent:mix(base,white,.62));c.lineWidth=Math.max(.35,d*.0014);c.globalAlpha=gate*(j===0||j===strands?.75:.16+.18*high);c.stroke();
  }
  c.globalAlpha=1;
 }
}
