// Loreleaf Ribbon: continuous 3-D chrome surface, analytic studio reflections,
// real 64-band envelopes and inertial motion. No textures or external assets.
import { Bars, BAR_PALETTES } from './bars.js';
export const RIBBON_PALETTES=Object.freeze({...BAR_PALETTES,
 green:{label:'Classic Green',colors:['#00524e','#00ff8f','#cfffe6']},
 amber:{label:'Amber Terminal',colors:['#4d2a09','#ffa81d','#fff6cb']},
 blue:{label:'Ice Blue',colors:['#0d304e','#25b8ff','#daf8ff']},
 magenta:{label:'Hot Magenta',colors:['#450d37','#ff2fbf','#ffdbfb']},
 white:{label:'Classic White',colors:['#2c383d','#cae7eb','#ffffff']}
});
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,Number.isFinite(x)?x:0));
const ease=(a,b,dt,t)=>a+(b-a)*(1-Math.exp(-dt/t));
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const old={cobalt:'aurora',silver:'white',rose:'magenta'};
export const paletteKey=id=>Object.hasOwn(RIBBON_PALETTES,id)?id:Object.hasOwn(old,id)?old[id]:'aurora';
const vertex=`#version 300 es
precision highp float;
in vec2 aUV;
out vec3 vPos,vNorm;
out vec2 vUV;
uniform vec4 uMotion;
uniform vec3 uPhase;
uniform vec2 uAspect;
uniform float uGate;
vec3 center(float s){
 float p=uPhase.x,q=uPhase.y,r=uPhase.z;
 float amp=.44+.52*uMotion.x;
 float x=s*1.54*uAspect.x+.18*sin(3.5*s+q)+.08*sin(7.*s-r);
 float y=(amp*sin(s*3.8+p)+(.18+.15*uMotion.y)*sin(s*6.2-q)+.11*sin(s*2.0+r))*uAspect.y;
 float z=.49*sin(s*3.4-q*.7)+.25*cos(s*5.3+r)+.13*uMotion.x*cos(s*4.4+p);
 return vec3(x,y,z);
}
vec3 surf(vec2 uv){
 float s=uv.x*2.-1.,v=uv.y*2.-1.;
 vec3 pos=center(s),t=normalize(center(s+.002)-center(s-.002));
 vec3 a=normalize(cross(vec3(0.,0.,1.),t)),b=normalize(cross(t,a));
 float twist=2.3*s+uPhase.y+.72*sin(3.4*s+uPhase.z)+.65*uMotion.y*sin(5.*s-uPhase.x);
 vec3 side=a*cos(twist)+b*sin(twist),normal=normalize(cross(t,side));
 float width=(.39+.095*uMotion.x+.045*cos(s*3.+uPhase.z))*uGate;
 // A curved, polished cross section; fine shallow longitudinal channels.
 float crown=(.095*(1.-v*v)+.0011*cos(v*15.))*uGate;
 return pos+side*v*width+normal*crown;
}
void main(){
 vec3 pos=surf(aUV),ds=surf(aUV+vec2(.001,0.))-surf(aUV-vec2(.001,0.)),dv=surf(aUV+vec2(0.,.001))-surf(aUV-vec2(0.,.001));
 vPos=pos;vNorm=normalize(cross(ds,dv));vUV=aUV;
 float w=3.65-pos.z;
 gl_Position=vec4(pos.x*2.65/uAspect.x,pos.y*2.65/uAspect.y,w*.64-.8,w);
}`;
const fragment=`#version 300 es
precision highp float;
in vec3 vPos,vNorm;
in vec2 vUV;
out vec4 frag;
uniform vec3 uBase,uMid,uTip;
uniform vec4 uMotion;
uniform vec3 uPhase;
uniform float uGate;
float band(float x,float center,float width){return exp(-pow((x-center)/width,2.));}
void main(){
 vec3 eye=normalize(vec3(0.,0.,3.65)-vPos),n=normalize(vNorm);
 if(dot(n,eye)<0.)n=-n;
 vec3 refl=reflect(-eye,n);
 float theta=atan(refl.x,refl.z),h=refl.y;
 // Broad colored studio environment, sharp white softboxes, deep black intervals.
 float broad=.52+.48*sin(theta*2.4+h*2.8+.20*sin(uPhase.z));
 float cobalt=band(h,.14,.40)*(.30+.70*broad);
 float white1=band(sin(theta-.51+h*.85),.0,.145)*band(h,.22,.78);
 float white2=band(sin(theta+1.35-h*.35),.0,.24)*band(h,-.42,.62);
 float streak=band(sin(theta-1.72+h*.25),.0,.032)*band(h,.2,.78);
 float edge=pow(1.-abs(dot(eye,n)),3.);
 vec3 hue=mix(uBase,uMid,.10+.70*broad);
 vec3 col=hue*(.17+1.05*cobalt)+uTip*(.32*band(h,-.28,.35));
 col+=vec3(1.)*(white1*(1.12+.24*uMotion.z)+white2*.92+streak*.68);
 col+=mix(uTip,vec3(1.),.52)*edge*.24;
 // The surface is continuous, not a fabric or wire mesh. Light follows real normals.
 float rim=pow(abs(vUV.y*2.-1.),75.);
 col+=mix(uTip,vec3(1.),.35)*rim*.28;
 col=clamp(col,0.,1.);
 frag=vec4(col*uGate,1.);
}`;
function shader(gl,type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const error=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(error)}return s;}
function buildGL(gl){
 const p=gl.createProgram();let vs,fs,vao,vbo,ibo;
 try{
  vs=shader(gl,gl.VERTEX_SHADER,vertex);fs=shader(gl,gl.FRAGMENT_SHADER,fragment);
  gl.attachShader(p,vs);gl.attachShader(p,fs);gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
  const rows=180,cols=32,uv=[],indices=[];
  for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++)uv.push(i/rows,j/cols);
  for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){let a=i*(cols+1)+j,b=a+cols+1;indices.push(a,b,a+1,a+1,b,b+1);}
  vao=gl.createVertexArray();gl.bindVertexArray(vao);vbo=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(uv),gl.STATIC_DRAW);
  const loc=gl.getAttribLocation(p,'aUV');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
  ibo=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
  const u=Object.fromEntries(['uMotion','uPhase','uAspect','uGate','uBase','uMid','uTip'].map(k=>[k,gl.getUniformLocation(p,k)]));
  gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.clearColor(0,0,0,1);
  return {p,vao,vbo,ibo,u,count:indices.length};
 }catch(e){if(vao)gl.deleteVertexArray(vao);if(vbo)gl.deleteBuffer(vbo);if(ibo)gl.deleteBuffer(ibo);gl.deleteProgram(p);throw e;}
 finally{if(vs)gl.deleteShader(vs);if(fs)gl.deleteShader(fs);}
}
const css=(rgb)=>'rgb('+rgb.map(v=>Math.round(clamp(v)*255)).join(',')+')';
const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
export class Ribbon extends Bars{
 constructor(slot,options={}){
  super(slot,{...options,onStatus:s=>options.onStatus?.({...s,message:s.message?.replace('Bars needs','Ribbon needs')})});
  this.reset();this.reduce=!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  this.gpu=document.createElement('canvas');this.gpu.setAttribute('aria-hidden','true');
  Object.assign(this.gpu.style,{position:'absolute',inset:'0',width:'100%',height:'100%',display:'none',pointerEvents:'none',borderRadius:'0',maxWidth:'none',maxHeight:'none'});
  this.gl=null;this.mesh=null;
  this.lost=e=>{e.preventDefault();this.mesh=null;this.showGPU(false);};
  this.restore=()=>this.initGPU();
  this.gpu.addEventListener('webglcontextlost',this.lost);this.gpu.addEventListener('webglcontextrestored',this.restore);
  slot.append(this.gpu);this.initGPU();
 }
 initGPU(){try{this.gl=this.gpu.getContext('webgl2',{alpha:false,antialias:true,depth:true,preserveDrawingBuffer:false});if(!this.gl)throw Error('WebGL2 unavailable');this.mesh=buildGL(this.gl);this.showGPU(true);}catch(e){this.mesh=null;this.showGPU(false);console.warn('Loreleaf Ribbon uses smooth canvas fallback:',e.message);}}
 showGPU(on){this.canvas.style.display=on?'none':'block';this.gpu.style.display=on?'block':'none';}
 reset(){super.reset();this.motion=[0,0,0,0];this.phase=[.22,1.03,2.11];this.lastDraw=null;this.gate=0;this.beat=0;}
 receive(d){super.receive(d);if(this.mode==='spectrum'&&d.rawRms>.000035)this.beat=Math.max(this.beat,clamp(d.beat));}
 update(now){
  const dt=this.lastDraw===null?1/60:clamp((now-this.lastDraw)/1000,0,.075);this.lastDraw=now;
  const max=Math.max(...this.level),range=(lo,hi)=>{let s=0,m=0;for(let i=lo;i<hi;i++){s+=this.level[i]**2;m=Math.max(m,this.level[i]);}return clamp(Math.sqrt(s/(hi-lo))*.68+.32*m);};
  const active=now-this.lastPacket<430&&max>.002;const values=[range(0,18),range(18,43),range(43,64),active?this.beat:0];
  for(let i=0;i<4;i++)this.motion[i]=ease(this.motion[i],active?values[i]:0,dt,[.32,.46,.24,.26][i]);
  this.beat*=Math.exp(-dt*7);
  this.gate=ease(this.gate,active?clamp(max/.13):0,dt,active?.20:.23);
  if(this.gate<.002&&!active){this.gate=0;return;}
  if(!this.reduce){const [b,m,,beat]=this.motion,speed=this.gate;this.phase[0]=(this.phase[0]+dt*speed*(.48+.36*b+.18*beat))%(Math.PI*2);this.phase[1]=(this.phase[1]+dt*speed*(.27+.46*m))%(Math.PI*20);this.phase[2]=(this.phase[2]+dt*speed*(.19+.12*m))%(Math.PI*2);}
 }
 draw(){
  const w=this.canvas.width,h=this.canvas.height,now=Number.isFinite(this.last)?this.last:performance.now();this.update(now);
  const colors=(RIBBON_PALETTES[paletteKey(this.getPalette())]).colors.map(rgb);
  if(this.mesh&&this.gl&&!this.gl.isContextLost()){
   const gl=this.gl,m=this.mesh;if(this.gpu.width!==w||this.gpu.height!==h){this.gpu.width=w;this.gpu.height=h;}
   gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   if(this.gate===0)return;
   gl.useProgram(m.p);gl.bindVertexArray(m.vao);gl.uniform4fv(m.u.uMotion,this.motion);gl.uniform3fv(m.u.uPhase,this.phase);
   const min=Math.min(w,h);gl.uniform2f(m.u.uAspect,w/min,h/min);gl.uniform1f(m.u.uGate,this.gate);
   gl.uniform3fv(m.u.uBase,colors[0]);gl.uniform3fv(m.u.uMid,colors[1]);gl.uniform3fv(m.u.uTip,colors[2]);gl.drawElements(gl.TRIANGLES,m.count,gl.UNSIGNED_SHORT,0);
  }else this.drawFallback(colors,w,h);
 }
 drawFallback(colors,w,h){
  const c=this.ctx,d=Math.min(w,h),[base,mid,tip]=colors,[p,q,r]=this.phase,[bass,middle,high]=this.motion,g=this.gate;
  c.globalAlpha=1;c.fillStyle='#000';c.fillRect(0,0,w,h);if(!g)return;
  // Smooth projected strip with broad reflective gradients; no per-bin deformation.
  const rows=[],N=100;for(let i=0;i<=N;i++){const s=i/N*2-1,z=.49*Math.sin(s*3.4-q*.7)+.25*Math.cos(s*5.3+r);
   const y=(.44+.52*bass)*Math.sin(s*3.8+p)+(.18+.15*middle)*Math.sin(s*6.2-q)+.11*Math.sin(s*2+r);
   const perspective=3.65/(3.65-z),x=(s*1.54*w/d+.18*Math.sin(3.5*s+q)+.08*Math.sin(7*s-r))*d*.36*perspective;
   const cy=y*h*.36*perspective,twist=2.3*s+q+.72*Math.sin(3.4*s+r)+.65*middle*Math.sin(5*s-p),width=d*(.39+.095*bass+.045*Math.cos(s*3+r))*g*.36*perspective;
   rows.push({x:w/2+x,y:h/2-cy,dx:Math.sin(twist)*width*.6,dy:Math.cos(twist)*width,twist,z});
  }
  // Draw broad segments back-to-front; single gradient across the width (no mesh).
  const order=Array.from({length:N},(_,i)=>i).sort((i,j)=>rows[i].z-rows[j].z);
  for(const i of order){const a=rows[i],b=rows[i+1];if(Math.hypot(a.dx,a.dy)<.01)continue;
   const grad=c.createLinearGradient(a.x-a.dx,a.y-a.dy,a.x+a.dx,a.y+a.dy);
   const glint=.5+.22*Math.sin(a.twist+q);
   grad.addColorStop(0,css(mix(base,tip,.32).map(v=>v*g)));grad.addColorStop(.18,css(base.map(v=>v*g*.25)));grad.addColorStop(Math.max(.2,glint-.12),css(mid.map(v=>v*g*.68)));grad.addColorStop(glint,css(mix(tip,[1,1,1],.65+high*.25).map(v=>v*g)));grad.addColorStop(Math.min(.95,glint+.12),css(mid.map(v=>v*g*.55)));grad.addColorStop(1,css(base.map(v=>v*g*.5)));
   c.fillStyle=grad;c.beginPath();c.moveTo(a.x-a.dx,a.y-a.dy);c.lineTo(b.x-b.dx,b.y-b.dy);c.lineTo(b.x+b.dx,b.y+b.dy);c.lineTo(a.x+a.dx,a.y+a.dy);c.closePath();c.fill();
  }
 }
 async destroy(){try{await super.destroy();}finally{
  this.gpu.removeEventListener('webglcontextlost',this.lost);this.gpu.removeEventListener('webglcontextrestored',this.restore);
  if(this.mesh&&this.gl&&!this.gl.isContextLost()){const m=this.mesh,gl=this.gl;gl.deleteVertexArray(m.vao);gl.deleteBuffer(m.vbo);gl.deleteBuffer(m.ibo);gl.deleteProgram(m.p);}
  this.mesh=null;this.gpu.remove();
 }}
}
