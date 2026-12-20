const visualizerPresets={bars:{label:'Bars',load:()=>import('./bars.js'),type:'Bars',idle:false},'spectral-wave':{label:'Spectral Wave',load:()=>import('./spectral-wave.js'),type:'SpectralWave',idle:false}};
function selectedVisualizer(){const id=db.dashboard.visualizerPreset;return Object.hasOwn(visualizerPresets,id)?id:'bars'}
function selectedBarsPalette(){const id=db.dashboard.barsPalette;return ['aurora','solar','moonstone'].includes(id)?id:'aurora'}
function openVisualizerMenu(){
 if($('.dashboard-editing'))return;
 const m=modal('<section class="visualizer-picker"><h2>Select Visualizer</h2><button type="button" class="ll-bars-choice" data-preset="bars" aria-pressed="false"><span>Bars</span><span data-check aria-hidden="true"></span></button><button type="button" class="ll-bars-choice" data-preset="spectral-wave" aria-pressed="false"><span>Spectral Wave</span><span data-check aria-hidden="true"></span></button><div id="ll-bars-palette" class="ll-bars-palette"><label for="ll-bars-color">Color palette</label><select id="ll-bars-color" data-bars-palette><option value="aurora">Aurora Borealis</option><option value="solar">Solar Flare</option><option value="moonstone">Moonstone</option></select><div data-swatches aria-hidden="true"><i></i><i></i><i></i></div></div><div class="ll-spectrum-controls"><h3>Audio Engine</h3><div class="ll-sensitivity"><label for="ll-bars-sensitivity">Visual sensitivity</label><output data-sens-label></output></div><input id="ll-bars-sensitivity" data-sens type="range" min="25" max="200" step="5"><canvas data-spectrum width="320" height="90" style="width:100%;height:90px;background:#101b2b;border-radius:4px" aria-label="Live audio spectrum"></canvas><p data-audio-status></p></div></section>');
 const slider=m.querySelector('[data-sens]'),label=m.querySelector('[data-sens-label]'),canvas=m.querySelector('[data-spectrum]'),ctx=canvas.getContext('2d'),status=m.querySelector('[data-audio-status]'),select=m.querySelector('[data-bars-palette]'),swatches=m.querySelectorAll('[data-swatches] i');
 const colors={aurora:['#2348ed','#38eac6','#b58cff'],solar:['#9b153f','#ff651f','#ffe8a0'],moonstone:['#5834aa','#799bff','#e7f8ff']};
 const paintPalette=()=>colors[selectedBarsPalette()].forEach((c,i)=>swatches[i].style.backgroundColor=c);
 select.value=selectedBarsPalette();paintPalette();
 const choices=m.querySelectorAll('[data-preset]');
 const paintSelection=()=>choices.forEach(b=>{const active=b.dataset.preset===selectedVisualizer();b.setAttribute('aria-pressed',String(active));b.querySelector('[data-check]').textContent=active?'✓':'';});
 paintSelection();
 choices.forEach(b=>b.onclick=()=>{db.dashboard.visualizerPreset=b.dataset.preset;paintSelection();vortexRetryAt=0;save();syncVortex()});
 select.onchange=()=>{db.dashboard.barsPalette=select.value;paintPalette();save();};
 slider.value=Math.max(25,Math.min(200,Number(db.dashboard.audioSensitivity)||100));label.textContent=slider.value+'%';
 slider.oninput=()=>{db.dashboard.audioSensitivity=Number(slider.value);label.textContent=slider.value+'%'};slider.onchange=()=>save();
 let last=0;const off=window.dreamscape.onFeatures(d=>{if(!m.isConnected)return;last=Date.now();ctx.clearRect(0,0,320,90);
  if(d.engine===2&&Array.isArray(d.bands)&&d.bands.length===64){
   const palette=colors[selectedBarsPalette()];const g=ctx.createLinearGradient(0,90,0,0);g.addColorStop(0,palette[0]);g.addColorStop(.5,palette[1]);g.addColorStop(1,palette[2]);ctx.fillStyle=g;
   d.bands.forEach((x,i)=>{const h=Math.max(0,Math.min(85,85*(Number(x)||0)*Number(slider.value)/100));ctx.fillRect(i*5,90-h,4,h)});
   status.textContent='64-band live spectrum • Input: '+Math.round((d.rawRms||0)*1000)/10+'% • Auto gain: '+Math.round(d.gain*10)/10+'×';
  }else status.textContent='Legacy fallback: three bands only. These visualizers require the 64-band audio engine.';
 });
 const watch=setInterval(()=>{if(!m.isConnected){clearInterval(watch);off();return}if(Date.now()-last>750){ctx.clearRect(0,0,320,90);status.textContent='Play music with the visualizer enabled to see live audio.';}},300);
 status.textContent='Play music with the visualizer enabled to see live audio.';
}
