'use strict';
// Local stereo PCM -> bounded visualization features. No recording or networking.
const N=4096, B=64, W=128, clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const hann=Float64Array.from({length:N},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/(N-1)));
function fft(re,im){
 for(let i=1,j=0;i<N;i++){let b=N>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]];}}
 for(let len=2;len<=N;len*=2){let c=Math.cos(-2*Math.PI/len),s=Math.sin(-2*Math.PI/len);for(let i=0;i<N;i+=len){let wr=1,wi=0;for(let j=0;j<len/2;j++){let a=i+j,b=a+len/2,r=re[b]*wr-im[b]*wi,z=re[b]*wi+im[b]*wr;re[b]=re[a]-r;im[b]=im[a]-z;re[a]+=r;im[a]+=z;[wr,wi]=[wr*c-wi*s,wr*s+wi*c];}}}
}
class AudioAnalyzer{
 constructor(rate=48000){this.rate=rate;this.l=new Float32Array(N);this.r=new Float32Array(N);this.cursor=0;this.count=0;this.level=0;this.gain=1;this.last=new Float64Array(B);this.envelope=0;this.cooldown=0;this.smooth=new Float64Array(B);this.history=[];}
 push(l,r){for(let i=0;i<l.length;i++){this.l[this.cursor]=clamp(Number.isFinite(l[i])?l[i]:0,-1,1);this.r[this.cursor]=clamp(Number.isFinite(r[i])?r[i]:0,-1,1);this.cursor=(this.cursor+1)%N;this.count++;}}
 analyze(dt=.033,sensitivity=1){
  const lr=new Float64Array(N),li=new Float64Array(N),rr=new Float64Array(N),ri=new Float64Array(N),wave=[];let lp=0,rp=0;
  for(let i=0;i<N;i++){const l=this.l[(this.cursor+i)%N],r=this.r[(this.cursor+i)%N];lp+=l*l;rp+=r*r;lr[i]=l*hann[i];rr[i]=r*hann[i];if(i%(N/W)===0)wave.push((l+r)/2);}
  let raw=Math.sqrt((lp+rp)/(2*N));const audible=raw>0.000035;
  if(audible){this.level=this.level?this.level+(raw-this.level)*(1-Math.exp(-dt/(raw>this.level?.3:2))):raw;this.gain=clamp(.16/Math.max(.00004,this.level),.15,512);}
  fft(lr,li);fft(rr,ri);
  // Log-spaced frequency samples with linear interpolation at low bins;
  // adjacent low bands share FFT resolution, not invented detail.
  const top=Math.min(20000,this.rate*.47),levels=[],freqs=[];let flux=0,weighted=0,total=0;
  for(let i=0;i<B;i++){let f=30*Math.pow(top/30,(i+.5)/B),lo=30*Math.pow(top/30,i/B),hi=30*Math.pow(top/30,(i+1)/B);freqs.push(f);let a=Math.max(1,Math.ceil(lo*N/this.rate)),b=Math.min(N/2-1,Math.floor(hi*N/this.rate));
   const mag=k=>Math.sqrt((lr[k]**2+li[k]**2+rr[k]**2+ri[k]**2)/2)*4/N;
   let p=0;if(a<=b){for(let k=a;k<=b;k++)p+=mag(k)**2;p=Math.sqrt(p);}else{let x=Math.max(1,f*N/this.rate),k=Math.floor(x),q=x-k;p=mag(k)*(1-q)+mag(k+1)*q;}
   const v=audible?clamp(Math.log1p(p*this.gain*sensitivity*18)/Math.log(5)):0;
   flux+=Math.max(0,v-this.last[i]);this.last[i]=v;weighted+=v*f;total+=v;this.smooth[i]+=(v-this.smooth[i])*(1-Math.exp(-dt/(v>this.smooth[i]?.035:.18)));levels.push(this.smooth[i]);
  }
  flux/=B;let beat=0;this.cooldown=Math.max(0,this.cooldown-dt);
  if(audible&&this.cooldown===0&&flux>Math.max(.025,this.envelope*1.8)){beat=clamp(flux*8);this.cooldown=.14;}this.envelope+=(flux-this.envelope)*.08;
  const range=(a,b)=>{let sum=0,n=0,peak=0;for(let i=0;i<B;i++)if(freqs[i]>=a&&freqs[i]<b){sum+=levels[i]**2;n++;peak=Math.max(peak,levels[i]);}return clamp(.55*peak+.45*Math.sqrt(sum/Math.max(1,n)));};
  const rms=audible?clamp(raw*this.gain*sensitivity*3):0;
  return {rms,bass:range(30,220),mid:range(220,2500),treble:range(2500,20001),beat,bands:levels.map(x=>+x.toFixed(4)),waveform:wave.map(x=>+clamp(audible?x*this.gain*sensitivity:0,-1,1).toFixed(4)),left:clamp(Math.sqrt(lp/N)*this.gain*sensitivity*3),right:clamp(Math.sqrt(rp/N)*this.gain*sensitivity*3),brightness:total?clamp(weighted/total/10000):0,rawRms:raw,gain:this.gain,engine:2};
 }
}
module.exports={AudioAnalyzer};
