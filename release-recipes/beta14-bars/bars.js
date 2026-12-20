// Original Loreleaf spectrum renderer. Only measured FFT bands drive the bars.
export const BAR_PALETTES=Object.freeze({
 aurora:{label:'Aurora Borealis',colors:['#2348ed','#38eac6','#b58cff']},
 solar:{label:'Solar Flare',colors:['#9b153f','#ff651f','#ffe8a0']},
 moonstone:{label:'Moonstone',colors:['#5834aa','#799bff','#e7f8ff']}
});
const count=64, clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,Number.isFinite(v)?v:0));
const smooth=(a,b,dt,attack,release)=>a+(b-a)*(1-Math.exp(-dt/(b>a?attack:release)));
export class Bars {
 constructor(slot,{api=globalThis.dreamscape,onStatus=()=>{},getPalette=()=> 'aurora'}={}){
  this.slot=slot;this.api=api;this.status=onStatus;this.getPalette=getPalette;this.target=new Float32Array(count);this.level=new Float32Array(count);this.peaks=new Float32Array(count);this.hold=new Float32Array(count);this.off=[];this.running=false;this.captureOwned=false;this.lastPacket=-Infinity;
  this.canvas=document.createElement('canvas');this.canvas.setAttribute('aria-hidden','true');
  Object.assign(this.canvas.style,{position:'absolute',inset:'0',width:'100%',height:'100%',display:'block',pointerEvents:'none',borderRadius:'0',maxWidth:'none',maxHeight:'none'});
  this.ctx=this.canvas.getContext('2d',{alpha:false});
  if(!this.ctx)throw Error('Bars: Canvas 2D is unavailable');
  slot.append(this.canvas);
 }
 async start(){
  if(this.running)return;if(!this.api?.onFeatures||!this.api?.onStatus||!this.api?.enable)throw Error('Audio Engine bridge unavailable');
  this.running=true;this.last=performance.now();this.lastPaint=-Infinity;this.reset();this.resetStatus();
  try{this.off.push(this.api.onFeatures(d=>this.receive(d)),this.api.onStatus(s=>{if(s.state!=='capturing'){this.target.fill(0);this.lastPacket=-Infinity;}this.status(s);}));
   this.captureOwned=true;await this.api.enable(true);if(this.running)this.raf=requestAnimationFrame(this.tick);
  }catch(e){await this.stop();throw e}
 }
 reset(){this.target.fill(0);this.level.fill(0);this.peaks.fill(0);this.hold.fill(0);this.lastPacket=-Infinity;}
 resetStatus(){this.mode='waiting'}
 receive(d){
  const valid=d?.engine===2&&Array.isArray(d.bands)&&d.bands.length===count&&d.bands.every(Number.isFinite);
  if(!valid){this.target.fill(0);this.lastPacket=-Infinity;if(this.mode!=='legacy'){this.mode='legacy';this.status({state:'unavailable',message:'Bars needs Audio Engine 2.0 (64-band spectrum). Legacy capture cannot provide individual frequencies.'});}return;}
  if(this.mode!=='spectrum'){this.mode='spectrum';this.status({state:'capturing',message:'64-band live spectrum'});}
  const silent=Number.isFinite(d.rawRms)&&d.rawRms<=.000035;
  for(let i=0;i<count;i++)this.target[i]=silent?0:clamp(d.bands[i]);
  this.lastPacket=performance.now();
 }
 resize(){
  const w=Math.max(1,this.slot.clientWidth),h=Math.max(1,this.slot.clientHeight),scale=Math.min(Math.max(1,globalThis.devicePixelRatio||1),1100/Math.max(w,h));
  const x=Math.max(1,Math.round(w*scale)),y=Math.max(1,Math.round(h*scale));if(this.canvas.width!==x||this.canvas.height!==y){this.canvas.width=x;this.canvas.height=y;}
 }
 tick=(now)=>{
  if(!this.running)return;this.raf=requestAnimationFrame(this.tick);if(now-this.lastPaint<1000/60-1)return;
  const dt=clamp((now-this.last)/1000,.001,.12);this.last=now;this.lastPaint=now;
  if(now-this.lastPacket>400)this.target.fill(0);
  for(let i=0;i<count;i++){
   this.level[i]=smooth(this.level[i],this.target[i],dt,.025,.16);
   if(this.level[i]<.002&&this.target[i]===0)this.level[i]=0;
   if(this.level[i]>=this.peaks[i]){this.peaks[i]=this.level[i];this.hold[i]=.10;}
   else if(this.hold[i]>0)this.hold[i]-=dt;
   else this.peaks[i]=Math.max(this.level[i],this.peaks[i]-dt*.9);
  }
  this.resize();this.draw();
 };
 draw(){
  const ctx=this.ctx,w=this.canvas.width,h=this.canvas.height;
  const palette=Object.hasOwn(BAR_PALETTES,this.getPalette())?BAR_PALETTES[this.getPalette()]:BAR_PALETTES.aurora;
  const [base,mid,tip]=palette.colors;
  ctx.globalAlpha=1;ctx.fillStyle='#060811';ctx.fillRect(0,0,w,h);
  const floor=Math.round(h*.62),pad=Math.min(5,w*.012),step=(w-2*pad)/count,barWidth=Math.max(.5,step*.78),topHeight=Math.max(0,floor-h*.055),reflectHeight=Math.max(0,(h-floor)*.95);
  const glow=ctx.createRadialGradient(w*.5,floor,0,w*.5,floor,w*.52);glow.addColorStop(0,base+'28');glow.addColorStop(1,base+'00');ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
  // The mirrored image uses exactly the same measured band height, compressed to the floor.
  for(let i=0;i<count;i++){
   const level=this.level[i],x=pad+i*step+(step-barWidth)/2,barH=topHeight*level,mirrorH=reflectHeight*level;
   if(barH<.5)continue;
   const bar=ctx.createLinearGradient(0,floor,0,floor-barH);bar.addColorStop(0,base);bar.addColorStop(.5,mid);bar.addColorStop(1,tip);ctx.fillStyle=bar;ctx.fillRect(x,floor-barH,barWidth,barH);
   ctx.globalAlpha=.22;ctx.fillStyle=tip;ctx.fillRect(x,floor-barH,Math.max(.35,barWidth*.18),barH);ctx.globalAlpha=1;
   if(mirrorH>.5){const reflection=ctx.createLinearGradient(0,floor+1,0,floor+1+mirrorH);reflection.addColorStop(0,base+'a8');reflection.addColorStop(.36,mid+'73');reflection.addColorStop(1,tip+'00');ctx.fillStyle=reflection;ctx.fillRect(x,floor+1,barWidth,mirrorH);}
   const peak=this.peaks[i];if(peak-level>.025&&peak>.05){ctx.globalAlpha=.6;ctx.fillStyle=tip;ctx.fillRect(x,floor-topHeight*peak,barWidth,Math.max(1,h*.0025));ctx.globalAlpha=1;}
  }
  ctx.globalAlpha=.4;ctx.fillStyle=mid;ctx.fillRect(pad,floor,w-pad*2,Math.max(.6,h*.002));ctx.globalAlpha=1;
 }
 async stop(){
  this.running=false;cancelAnimationFrame(this.raf);for(const fn of this.off.splice(0))try{fn();}catch{}
  this.reset();this.resize();this.draw();
  if(this.captureOwned){this.captureOwned=false;await this.api.enable(false);}
 }
 async destroy(){try{await this.stop()}finally{this.canvas.remove()}}
}
