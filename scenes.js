import {cutoutQuality} from './quality-core.js';
import {analyze,templateFor} from './engine.js';
import {fitTransform,toScreen,toPixel,zoomAt,nearestRegion,sourceIndex} from './scene-geometry.js';
import {withinCutout,extractNativeROI} from './native-roi.js';
const $=id=>document.getElementById(id);
const kindName={annotated:'Annotated reference',proposal:'Spatial proposal',control:'Unlabeled control'};
const colors={target:'#ffffff',near:'#39c8ff',far:'#c39cff',rgb_matched:'#59e8a0'};
const date=s=>s.match(/(\d{4})(\d{2})(\d{2})T/)?.slice(1).join('-')||s;
const concise=x=>Number.isFinite(x)?Number(x).toPrecision(4):'Unavailable';

export function initSceneExplorer({scenes,cases,reference,baselines,getQuality=()=>null,onOpen,onExtract}){
 const canvas=$('scene-canvas'),ctx=canvas.getContext('2d'),panel=$('scene-viewport');
 const cache=new Map();let data=null,selected=null,transform=null,fitScale=1,token=0,layerToken=0,point=null,selectedPixel=null,drag=null,lastSize='',loading=false,roi=null,pointSelected=false;
 const methodNames={source:'Released MAG1C-SAS',cmf:'Column-wise MF',mag1c:'MAG1C · 10 iterations',diffmf_1:'DiffMF · first derivative',diffmf_2:'DiffMF · second derivative'};
 const sceneSelect=$('scene-select'),regionSelect=$('scene-region');
 const option=(text,value)=>{const o=document.createElement('option');o.textContent=text;o.value=value;return o;};
 scenes.forEach(s=>sceneSelect.append(option(`${date(s.scene)} · ${s.release_difficulty} · ${s.scene.slice(-3)}`,s.scene)));
 function announce(message,error=false){$('scene-status').textContent=message;$('scene-status').classList.toggle('error',error);}
 async function getJSON(url){const r=await fetch(url);if(!r.ok)throw Error('Scene metadata is unavailable. Try selecting it again.');return r.json();}
 async function floatData(file,expected,size){
  const r=await fetch('assets/baselines/'+file);if(!r.ok)throw Error('The selected scientific asset is unavailable.');
  const bytes=await r.arrayBuffer(),hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
  if(hash!==expected)throw Error('The scientific asset failed its SHA-256 check.');
  const raw=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  if(raw.byteLength!==size*4)throw Error('The scientific array shape does not match its metadata.');
  return new Float32Array(raw);
 }
 async function layer(key,current=data){
  if(current.layers.has(key))return current.layers.get(key);
  const p=current.baseline?.products[key];if(!p)throw Error('This detector has not been run for this scene.');
  const values=await floatData(p.file,p.sha256,current.meta.shape[0]*current.meta.shape[1]),heat=document.createElement('canvas');heat.width=current.rgb.width;heat.height=current.rgb.height;
  const result={values,heat,upper:p.display_upper,sha256:p.sha256,key};current.layers.set(key,result);return result;
 }
 async function switchProduct(){
  if(!data)return;const current=data,id=++layerToken,sceneToken=token,key=$('scene-product').value;
  $('scene-export').disabled=true;announce('Loading the selected detector output…');
  try{
   const selectedLayer=await layer(key,current),compareKey=$('scene-compare-product').value;
   const comparison=compareKey==='rgb'?null:await layer(compareKey,current);
   if(data!==current||id!==layerToken||sceneToken!==token)return;
   Object.assign(data,{values:selectedLayer.values,heat:selectedLayer.heat,activeKey:key,activeHash:selectedLayer.sha256,comparison});data.meta.display_upper=selectedLayer.upper;
   $('scene-scale-max').textContent=concise(selectedLayer.upper);
   $('scene-product-note').textContent=key==='source'?'Released enhancement product, supplied with the dataset. Its concentration calibration has not been verified here.':`${methodNames[key]} · 41 native bands · fixed covariance shrinkage 0.01 · complete sensor columns. Generic-LUT diagnostic, not validated methane concentration.`;
   renderHeat();if(roi)measureROI();$('scene-export').disabled=false;
   announce('Ready. All detector comparisons use the same native grid. Colors scale independently by product; compare numeric values with their method labels.');
  }catch(e){if(data!==current||id!==layerToken)return;data.values=null;data.comparison=null;ctx.clearRect(0,0,canvas.width,canvas.height);$('scene-readout').textContent='Detector grid unavailable. Choose another product.';announce(e.message,true);}
 }
 async function image(url){const i=new Image();i.src=url;await i.decode();return i;}
 async function mask(url,color){
  const i=await image(url),c=document.createElement('canvas');c.width=i.width;c.height=i.height;const cx=c.getContext('2d');cx.drawImage(i,0,0);const d=cx.getImageData(0,0,i.width,i.height);
  for(let j=0;j<d.data.length;j+=4){const a=d.data[j]>0;d.data[j]=color[0];d.data[j+1]=color[1];d.data[j+2]=color[2];d.data[j+3]=a?125:0;}cx.putImageData(d,0,0);return c;
 }
 async function load(scene){
  const id=++token;++layerToken;loading=true;data=null;selected=null;point=null;selectedPixel=null;roi=null;pointSelected=false;$('scene-analyze-roi').disabled=true;$('scene-roi-stats').textContent='Choose Rectangle measurement and drag across the scene to summarize enhancement values.';ctx.clearRect(0,0,canvas.width,canvas.height);
  $('scene-open-spectrum').disabled=true;$('scene-export').disabled=true;regionSelect.disabled=true;$('scene-product').disabled=true;$('scene-compare-product').disabled=true;$('scene-product-note').textContent='Loading detector availability…';$('scene-roi-availability').textContent='Loading radiance coverage…';
  regionSelect.replaceChildren();$('scene-region-title').textContent='Measured regions';$('scene-region-scope').textContent='';$('scene-source').textContent='Loading selected observation…';
  $('scene-detail').textContent='Loading the selected observation…';$('scene-readout').textContent='Loading source grid…';$('scene-mini').replaceChildren();
  announce('Loading aligned RGB, enhancement and review layers…');
  try{
   if(!cache.has(scene)){
    const base='assets/visual/'+scene,meta=await getJSON(base+'.json');
    const [rgb,labels,proposals,valid,r]=await Promise.all([image(base+'.jpg'),mask(base+'-labels.png',[238,88,220]),mask(base+'-proposals.png',[255,219,80]),mask(base+'-valid.png',[75,140,188]),fetch(base+'-mf.f32.gz')]);
    if(!r.ok)throw Error('The enhancement grid could not be loaded.');
    const compressed=await r.arrayBuffer(),digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',compressed)),b=>b.toString(16).padStart(2,'0')).join('');
    if(digest!==meta.mf_sha256)throw Error('The enhancement grid failed its source hash check.');
    if(typeof DecompressionStream==='undefined')throw Error('This browser needs gzip stream support to inspect the enhancement grid. Use a current browser.');
    const raw=await new Response(new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    if(raw.byteLength!==meta.shape[0]*meta.shape[1]*4||rgb.width!==meta.shape[1]||rgb.height!==meta.shape[0])throw Error('Scene layers do not share the declared pixel grid.');
    const values=new Float32Array(raw),heat=document.createElement('canvas');heat.width=rgb.width;heat.height=rgb.height;
    const baseline=baselines.scenes.find(s=>s.scene===scene);
    cache.set(scene,{meta,rgb,labels,proposals,valid,values,heat,baseline,activeKey:'source',activeHash:meta.mf_sha256,layers:new Map([['source',{values,heat,upper:meta.display_upper,sha256:meta.mf_sha256,key:'source'}]])});
    // Keep a bounded browser cache: large grids need not accumulate across all scenes.
    if(cache.size>3)cache.delete(cache.keys().next().value);
   }
   if(id!==token)return;
   data=cache.get(scene);syncQuality();loading=false;regionSelect.replaceChildren();$('scene-product').disabled=false;$('scene-compare-product').disabled=false;
   $('scene-product').replaceChildren();Object.entries(methodNames).forEach(([key,name])=>{if(key==='source'||data.baseline?.products[key])$('scene-product').append(option(name,key));});
   $('scene-compare-product').querySelector('[value="cmf"]').disabled=!data.baseline;
   $('scene-product').value='source';$('scene-compare-product').value='rgb';data.comparison=null;
   Object.assign(data,{values:data.layers.get('source').values,heat:data.layers.get('source').heat,activeKey:'source',activeHash:data.meta.mf_sha256});data.meta.display_upper=data.layers.get('source').upper;
   $('scene-product-note').textContent='Released enhancement product supplied with the dataset. New column-wise detector outputs are available in four development scenes.';
   $('scene-roi-availability').textContent=data.baseline?'Cyan rectangle: 128 × 128 native pixels with real radiance available. Draw a smaller selection fully inside it, or click a pixel there, then analyze it.':'Radiance extraction is available in the four scenes with new detector runs. Cached measured-region spectra remain available here.';
   data.meta.regions.forEach(r=>regionSelect.append(option(`${kindName[r.kind]} ${r.id.split('_').at(-1)}`,r.id)));
   regionSelect.disabled=false;$('scene-export').disabled=false;
   $('scene-source').textContent=`${date(scene)} · ${data.meta.shape[1]} columns × ${data.meta.shape[0]} rows · native sensor grid`;
   $('scene-scale-max').textContent=concise(data.meta.display_upper);
   $('scene-quality').textContent=data.meta.quality_note;
   renderHeat();fit();choose(data.meta.regions.find(r=>r.kind==='annotated')||data.meta.regions[0]);
   $('scene-readout').textContent='Move across the image for row, column and source enhancement values.';
   announce('Ready. Drag to pan; scroll or use + / − to zoom. Click a region marker to inspect its spectrum.');
   if(data.baseline){$('scene-product').value='cmf';await switchProduct();}
  }catch(e){if(id!==token)return;data=null;loading=false;announce(e.message,true);$('scene-detail').textContent='No scene analysis is shown until these source layers load successfully.';}
 }
 function syncQuality(){
  const q=data?getQuality(data.meta.scene):null;$('scene-official-quality').disabled=!q;
  if(data&&q&&data.qualityHash!==q.record.reason_sha256){
   const overlay=document.createElement('canvas');overlay.width=data.meta.shape[1];overlay.height=data.meta.shape[0];const cx=overlay.getContext('2d'),im=cx.createImageData(overlay.width,overlay.height);
   for(let i=0;i<q.bytes.length;i++)if(q.bytes[i]!==0){const j=i*4;im.data[j]=255;im.data[j+1]=130;im.data[j+2]=30;im.data[j+3]=130;}
   cx.putImageData(im,0,0);data.qualityOverlay=overlay;data.qualityHash=q.record.reason_sha256;$('scene-official-quality').checked=true;
  }
  $('scene-official-status').textContent=q?'Orange: excluded by imported official quality. New extraction and rectangle summaries apply it; historical maps/cached spectra are unchanged.':'Official cloud/interpolation quality unknown: no matching mask loaded. Release validity is a separate layer.';
 }
 function resize(){
  const rect=panel.getBoundingClientRect();if(rect.width<1)return;
  const dpr=Math.min(devicePixelRatio||1,2),w=Math.round(rect.width),h=Math.round(rect.height),key=`${w},${h},${dpr}`;
  if(key===lastSize)return;lastSize=key;canvas.width=w*dpr;canvas.height=h*dpr;canvas.style.width=w+'px';canvas.style.height=h+'px';ctx.setTransform(dpr,0,0,dpr,0,0);
  if(data)fit();
 }
 function fit(){if(!data)return;const r=panel.getBoundingClientRect();if(r.width<=0||r.height<=0){transform=null;fitScale=1;return;}transform=fitTransform(r.width,r.height,data.meta.shape[1],data.meta.shape[0]);fitScale=transform.scale;draw();}
 function zoom(factor,x,y){if(!transform)return;const r=panel.getBoundingClientRect();transform=zoomAt(transform,factor,x??r.width/2,y??r.height/2,fitScale*.8,fitScale*35);draw();}
 function renderHeat(){
  if(!data?.values)return;
  const signed=$('scene-color-mode').value==='signed',fraction=Number($('scene-cutoff').value)/100;
  function paint(l){
   const cx=l.heat.getContext('2d'),im=cx.createImageData(l.heat.width,l.heat.height),cut=fraction*l.upper;
   for(let i=0;i<l.values.length;i++){
    const v=l.values[i];if(!Number.isFinite(v)||(!signed&&v<=0)||Math.abs(v)<cut)continue;
    const f=Math.log1p(100*Math.min(Math.abs(v)/l.upper,1))/Math.log(101),k=i*4;
    if(signed){const end=v<0?[39,102,199]:[221,55,52];for(let b=0;b<3;b++)im.data[k+b]=Math.round(245*(1-f)+end[b]*f);}
    else{const stops=[[30,70,145],[25,193,211],[255,220,70],[235,57,47]],p=f*3,j=Math.min(2,Math.floor(p)),q=p-j;for(let b=0;b<3;b++)im.data[k+b]=Math.round(stops[j][b]*(1-q)+stops[j+1][b]*q);}
    im.data[k+3]=255;
   }
   cx.putImageData(im,0,0);
  }
  paint(data.layers.get(data.activeKey));if(data.comparison)paint(data.comparison);
  $('scene-cutoff-value').textContent=concise(fraction*data.meta.display_upper);
  $('scene-scale-min').textContent=signed?'−'+concise(data.meta.display_upper):'0';
  $('scene-scale-gradient').style.background=signed?'linear-gradient(to right,#2766c7,#f5f5f5,#dd3734)':'linear-gradient(to right,#1e4691,#19c1d3,#ffdc46,#eb392f)';
  $('scene-comparison-scale').textContent=data.comparison?`Left ${methodNames[data.comparison.key]} upper color limit: ${concise(data.comparison.upper)}. Right ${methodNames[data.activeKey]}: ${concise(data.meta.display_upper)}. Each uses its own display scale.`:'Color values are diagnostic scores. Zero and negative values remain available in the numeric readout.';
  draw();
 }
 function draw(){
  if(!data?.values||!transform)return;const rect=panel.getBoundingClientRect(),W=rect.width,H=rect.height,t=transform;
  ctx.clearRect(0,0,W,H);ctx.fillStyle='#0b1d2c';ctx.fillRect(0,0,W,H);
  const p=toScreen(0,0,t),w=data.rgb.width*t.scale,h=data.rgb.height*t.scale,mode=$('scene-mode').value;
  ctx.imageSmoothingEnabled=false;
  if(mode!=='enhancement')ctx.drawImage(data.rgb,p.x,p.y,w,h);
  if(mode!=='rgb'){
   if(mode==='compare'&&data.comparison){ctx.save();const split=W*Number($('scene-split').value)/100;ctx.beginPath();ctx.rect(0,0,split,H);ctx.clip();ctx.globalAlpha=Number($('scene-opacity').value)/100;ctx.drawImage(data.comparison.heat,p.x,p.y,w,h);ctx.restore();}
   ctx.save();if(mode==='compare'){const split=W*Number($('scene-split').value)/100;ctx.beginPath();ctx.rect(split,0,W-split,H);ctx.clip();}
   ctx.globalAlpha=mode==='enhancement'?1:Number($('scene-opacity').value)/100;ctx.drawImage(data.heat,p.x,p.y,w,h);ctx.restore();
  }
  if($('scene-proposals').checked)ctx.drawImage(data.proposals,p.x,p.y,w,h);
  if($('scene-labels').checked)ctx.drawImage(data.labels,p.x,p.y,w,h);
  if(data.qualityOverlay&&$('scene-official-quality').checked)ctx.drawImage(data.qualityOverlay,p.x,p.y,w,h);
  if($('scene-valid').checked){ctx.save();ctx.globalAlpha=.35;ctx.drawImage(data.valid,p.x,p.y,w,h);ctx.restore();}
  if(data.baseline&&$('scene-cutout').checked){const a=data.baseline.radiance_cutout,q=toScreen(a.origin_column,a.origin_row,t);ctx.strokeStyle='#53dbff';ctx.lineWidth=2;ctx.setLineDash([7,3]);ctx.strokeRect(q.x,q.y,a.columns*t.scale,a.rows*t.scale);ctx.setLineDash([]);}
  if($('scene-samples').checked&&selected){
   for(const [name,points] of Object.entries(selected.samples)){
    ctx.fillStyle=colors[name];for(const index of points){const q=toScreen(index%data.meta.shape[1]+.5,Math.floor(index/data.meta.shape[1])+.5,t);ctx.fillRect(q.x-1.4,q.y-1.4,2.8,2.8);}
   }
  }
  // Markers locate cached measured regions, not an inferred plume boundary.
  if($('scene-markers').checked)for(const r of data.meta.regions){
   const q=toScreen(r.center[1],r.center[0],t);if(q.x<0||q.x>W||q.y<0||q.y>H)continue;
   ctx.beginPath();ctx.arc(q.x,q.y,r===selected?9:6,0,2*Math.PI);ctx.fillStyle=r===selected?'#ffffff':'#102b3ccc';ctx.fill();ctx.strokeStyle=r.kind==='annotated'?'#ef75e3':r.kind==='proposal'?'#ffe16b':'#74e3bf';ctx.lineWidth=2;ctx.stroke();
  }
  if(point){const q=toScreen(point.column+.5,point.row+.5,t);ctx.strokeStyle='white';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(q.x-11,q.y);ctx.lineTo(q.x+11,q.y);ctx.moveTo(q.x,q.y-11);ctx.lineTo(q.x,q.y+11);ctx.stroke();}
  if(roi){const a=toScreen(roi.c0,roi.r0,t),b=toScreen(roi.c1+1,roi.r1+1,t);ctx.fillStyle='#ffffff16';ctx.fillRect(a.x,a.y,b.x-a.x,b.y-a.y);ctx.strokeStyle='#ffffff';ctx.lineWidth=2;ctx.setLineDash([5,4]);ctx.strokeRect(a.x,a.y,b.x-a.x,b.y-a.y);ctx.setLineDash([]);}
  if(mode==='compare'){const x=W*Number($('scene-split').value)/100;ctx.strokeStyle='white';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke();ctx.fillStyle='#102b3cdd';ctx.fillRect(10,10,200,28);ctx.fillRect(W-232,10,222,28);ctx.fillStyle='white';ctx.font='13px system-ui';ctx.fillText(data.comparison?methodNames[data.comparison.key]:'Visible RGB',20,29);ctx.fillText(methodNames[data.activeKey],W-222,29);}
  $('scene-zoom-level').textContent=(t.scale/fitScale).toFixed(1)+'×';
 }
 function choose(region){
  selected=region;regionSelect.value=region?.id||'';const c=cases.find(c=>c.id===region?.id);
  $('scene-open-spectrum').disabled=!c;
  if(!c){$('scene-detail').textContent='No cached radiance spectrum for this location.';$('scene-mini').replaceChildren();return;}
  const bg=Number($('scene-background').value),r=analyze(c.wavelength_nm,c.candidate,c.backgrounds,{template:templateFor(c.wavelength_nm,reference),degree:1});
  $('scene-region-title').textContent=kindName[c.kind]+' '+c.id.split('_').at(-1);
  $('scene-detail').textContent=`${c.sample_counts[0]} measured target pixels; ${c.sample_counts[bg+1]} reference pixels. Full-window template amplitude: ${concise(r.reference_results[bg].full.amplitude)} relative units. Withheld prediction gain: ${(100*r.reference_results[bg].heldout_gain).toFixed(1)}%.`;
  $('scene-region-scope').textContent=c.kind==='annotated'?'Location supplied by a known annotation. This is a conditional spectral check.':c.kind==='control'?'Unlabeled control; absence of methane has not been established.':'Proposal generated without labels from the released enhancement map.';
  miniSpectrum(c,r.reference_results[bg]);draw();
 }
 function miniSpectrum(c,r){
  const svg=$('scene-mini'),W=340,H=172,left=42,right=10,top=18,bottom=30,w=c.wavelength_nm,ys=[...r.log_ratio,...r.trained_prediction].filter(Number.isFinite);
  let lo=Math.min(...ys),hi=Math.max(...ys);if(hi-lo<1e-8){lo-=.01;hi+=.01;}const pad=(hi-lo)*.12;lo-=pad;hi+=pad;
  const x=v=>left+(v-w[0])/(w.at(-1)-w[0])*(W-left-right),y=v=>top+(hi-v)/(hi-lo)*(H-top-bottom),path=a=>{let p='',pen=false;a.forEach((v,i)=>{if(v===null||!Number.isFinite(v)){pen=false;return;}p+=(pen?'L':'M')+x(w[i]).toFixed(2)+','+y(v).toFixed(2);pen=true;});return p;};
  svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
  svg.innerHTML=`<rect x="${x(2330)}" y="${top}" width="${x(2450)-x(2330)}" height="${H-top-bottom}" fill="#fff1dd"/><line x1="${left}" y1="${H-bottom}" x2="${W-right}" y2="${H-bottom}" stroke="#b3c6d2"/><path d="${path(r.log_ratio)}" stroke="#5fd0c4" fill="none" stroke-width="2"/><path d="${path(r.trained_prediction)}" stroke="#6fb3e0" fill="none" stroke-width="2" stroke-dasharray="5 4"/><text x="${left}" y="12">Log(candidate / reference)</text><text x="4" y="${top+5}">${hi.toFixed(2)}</text><text x="4" y="${H-bottom}">${lo.toFixed(2)}</text><text x="${left}" y="${H-7}">${w[0].toFixed(0)}</text><text x="${W-70}" y="${H-7}">${w.at(-1).toFixed(0)} nm</text>`;
 }
 function eventPoint(e){const r=canvas.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top};}
 function inspect(x,y){
  if(!data||!data.values)return;point=toPixel(x,y,transform,data.meta.shape[1],data.meta.shape[0]);
  if(point){const i=sourceIndex(point.row,point.column,data.meta.shape[1]),v=data.values[i],other=data.comparison?.values[i];$('scene-readout').textContent=`Row ${point.row} · Column ${point.column} · ${methodNames[data.activeKey]}: ${Number.isFinite(v)?concise(v):'invalid'}${data.comparison?' · '+methodNames[data.comparison.key]+': '+(Number.isFinite(other)?concise(other):'invalid'):''}${getQuality(data.meta.scene)?' · Official quality: '+(getQuality(data.meta.scene).bytes[i]===0?'usable':'excluded'):' · Official quality: unknown'}`;}
  else $('scene-readout').textContent='Outside the native sensor grid.';
  draw();
 }
 sceneSelect.addEventListener('change',()=>load(sceneSelect.value));regionSelect.addEventListener('change',()=>choose(data.meta.regions.find(r=>r.id===regionSelect.value)));
 $('scene-background').addEventListener('change',()=>selected&&choose(selected));
 ['scene-mode','scene-opacity','scene-labels','scene-proposals','scene-samples','scene-valid','scene-markers','scene-split','scene-cutout','scene-official-quality'].forEach(id=>$(id).addEventListener('input',draw));
 ['scene-product','scene-compare-product'].forEach(id=>$(id).addEventListener('change',switchProduct));
 $('scene-color-mode').addEventListener('change',renderHeat);
 $('scene-cutoff').addEventListener('input',renderHeat);$('scene-fit').addEventListener('click',fit);$('scene-zoom-in').addEventListener('click',()=>zoom(1.6));$('scene-zoom-out').addEventListener('click',()=>zoom(1/1.6));
 $('scene-focus').addEventListener('click',()=>{if(!selected)return;const r=panel.getBoundingClientRect();transform={...transform,scale:Math.min(fitScale*12,Math.min(r.width,r.height)/180),x:r.width/2,y:r.height/2,cx:selected.center[1],cy:selected.center[0]};draw();});
 $('scene-open-spectrum').addEventListener('click',()=>{const c=cases.find(c=>c.id===selected?.id);if(c)onOpen(c);});
 canvas.addEventListener('wheel',e=>{if(!data)return;e.preventDefault();const p=eventPoint(e);zoom(Math.exp(-e.deltaY*.0018),p.x,p.y);},{passive:false});
 function updateROI(a,b){const pa=toPixel(a.x,a.y,transform,data.meta.shape[1],data.meta.shape[0]),pb=toPixel(b.x,b.y,transform,data.meta.shape[1],data.meta.shape[0]);if(!pa||!pb)return;roi={r0:Math.min(pa.row,pb.row),r1:Math.max(pa.row,pb.row),c0:Math.min(pa.column,pb.column),c1:Math.max(pa.column,pb.column)};draw();}
 function selectedRectangle(){return roi||(selectedPixel?{r0:selectedPixel.row,r1:selectedPixel.row,c0:selectedPixel.column,c1:selectedPixel.column}:null);}
 function updateExtractionAvailability(){const rect=selectedRectangle();$('scene-analyze-roi').disabled=!(data?.baseline&&withinCutout(rect,data.baseline.radiance_cutout));}
 function measureROI(){if(!roi||!data.values)return;let count=0,sum=0,min=Infinity,max=-Infinity;for(let r=roi.r0;r<=roi.r1;r++)for(let c=roi.c0;c<=roi.c1;c++){const v=data.values[sourceIndex(r,c,data.meta.shape[1])];if(Number.isFinite(v)&&(!getQuality(data.meta.scene)||getQuality(data.meta.scene).bytes[sourceIndex(r,c,data.meta.shape[1])]===0)){count++;sum+=v;min=Math.min(min,v);max=Math.max(max,v);}}roi.stats={method:data.activeKey,finite_pixels:count,total_pixels:(roi.r1-roi.r0+1)*(roi.c1-roi.c0+1),mean:count?sum/count:null,min:count?min:null,max:count?max:null};$('scene-roi-stats').textContent=`${methodNames[data.activeKey]} · Rows ${roi.r0}–${roi.r1}; columns ${roi.c0}–${roi.c1}. ${count}/${roi.stats.total_pixels} finite${getQuality(data.meta.scene)?' and official-quality-valid':''} pixels. Mean ${concise(roi.stats.mean)}, min ${concise(roi.stats.min)}, max ${concise(roi.stats.max)} diagnostic units. This summarizes the selected map; gas amount is not inferred.`;updateExtractionAvailability();}
 canvas.addEventListener('pointerdown',e=>{if(!data)return;const p=eventPoint(e);drag={...p,ox:transform.x,oy:transform.y,moved:false,id:e.pointerId,roi:$('scene-tool').value==='rectangle'};canvas.setPointerCapture(e.pointerId);});
 canvas.addEventListener('pointermove',e=>{const p=eventPoint(e);if(drag){const dx=p.x-drag.x,dy=p.y-drag.y;if(Math.hypot(dx,dy)>3)drag.moved=true;if(drag.moved){if(drag.roi)updateROI(drag,p);else{transform.x=drag.ox+dx;transform.y=drag.oy+dy;draw();}}}else inspect(p.x,p.y);});
 canvas.addEventListener('pointerup',e=>{if(!drag)return;const p=eventPoint(e);if(drag.roi&&drag.moved){selectedPixel=null;pointSelected=false;updateROI(drag,p);measureROI();}else if(!drag.moved){roi=null;inspect(p.x,p.y);selectedPixel=point?{...point}:null;pointSelected=true;updateExtractionAvailability();const hit=$('scene-markers').checked?nearestRegion(data.meta.regions,p.x,p.y,transform):null;if(hit)choose(hit);else announce('Pixel selected. Inside the cyan cutout, Analyze selected radiance extracts its real spectrum. Elsewhere, use the measured-region markers.');}drag=null;});
 $('scene-analyze-roi').addEventListener('click',async()=>{
  if(!data?.baseline)return;const current=data,rect=selectedRectangle(),meta=data.baseline.radiance_cutout;$('scene-analyze-roi').disabled=true;
  try{if(!current.radiance)current.radiance=await floatData(meta.file,meta.sha256,meta.rows*meta.columns*meta.bands);if(data!==current)return;
   const official=getQuality(data.meta.scene),extracted=extractNativeROI(current.radiance,meta,rect,384,cutoutQuality(official,meta,data.meta.shape[1]));extracted.extraction.official_quality=official?{source_file_sha256:official.record.source_file_sha256,reason_sha256:official.record.reason_sha256,applied_to:'target and both local references'}:{status:'unknown_not_ingested'};onExtract({...extracted,scene:data.meta.scene,source_type:'native_cutout',source_revision:data.meta.source_revision,title:`Drawn EMIT region · rows ${rect.r0}–${rect.r1}, columns ${rect.c0}–${rect.c1}`});
  }catch(e){if(data===current)announce(e.message,true);}finally{if(data===current)updateExtractionAvailability();}
 });
 canvas.addEventListener('pointercancel',()=>{drag=null;});
 canvas.addEventListener('keydown',e=>{if(!data)return;if(['+','=','-','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','0'].includes(e.key)){e.preventDefault();if(e.key==='0')fit();else if(e.key==='+'||e.key==='=')zoom(1.5);else if(e.key==='-')zoom(1/1.5);else{transform.x+=e.key==='ArrowLeft'?35:e.key==='ArrowRight'?-35:0;transform.y+=e.key==='ArrowUp'?35:e.key==='ArrowDown'?-35:0;draw();}}});
 $('scene-export').addEventListener('click',()=>{
  if(!data?.values)return;const saved={scene:data.meta.scene,source_revision:data.meta.source_revision,source_grid:data.meta.shape,active_method:data.activeKey,active_grid_sha256:data.activeHash,comparison_method:data.comparison?.key||'rgb',comparison_grid_sha256:data.comparison?.sha256||null,official_quality:getQuality(data.meta.scene)?{source_file_sha256:getQuality(data.meta.scene).record.source_file_sha256,reason_sha256:getQuality(data.meta.scene).record.reason_sha256,applied_to:'new extraction and rectangle summary; historical grid unchanged'}:{status:'unknown_not_ingested'},source_mf_sha256:data.meta.mf_sha256,selected_region:selected?.id||null,pixel:point,pixel_value:point?data.values[sourceIndex(point.row,point.column,data.meta.shape[1])]:null,selected_pixel:selectedPixel,rectangle:roi,proposal_mask_source:'Historical proposals from released MAG1C-SAS, unchanged by product selection',view:{mode:$('scene-mode').value,color_mode:$('scene-color-mode').value,display_cutoff:Number($('scene-cutoff').value)/100*data.meta.display_upper,display_upper:data.meta.display_upper,opacity:Number($('scene-opacity').value)/100,annotation_overlay:$('scene-labels').checked,proposal_overlay:$('scene-proposals').checked,sample_overlay:$('scene-samples').checked,transform},scope:'Display settings do not rerun a detector. Products retain their method labels and hashes. No calibrated gas concentration or flux is inferred.'};
  const url=URL.createObjectURL(new Blob([JSON.stringify(saved,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='scene-review-'+date(data.meta.scene)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 });
 new ResizeObserver(resize).observe(panel);resize();load(scenes[0].scene);
 return {refreshQuality(){syncQuality();if(roi)measureROI();draw();},openCase(c){if(!c||c.kind==='upload')return;sceneSelect.value=c.scene;const next=()=>{const r=data?.meta.regions.find(r=>r.id===c.id);if(r)choose(r);};if(data?.meta.scene===c.scene)next();else load(c.scene).then(next);}};
}
