// Learning lab: plant a controlled methane-like absorption in real EMIT radiance,
// score it with the fixed teaching matched filter, and show where alarms fire.
// The alarm layer is drawn through the same Web Mercator overlay grid as the
// scene image, so it sits on the basemap exactly where the EMIT pixels are.
import {drawObservedMap} from './map-display.js';
import {fetchJSON,fetchArray,loadImage} from './data-loader.js';
import {transmissionAt,injectedScore} from './learning-core.js';
import {spectrumSVG,fingerprintSVG,overlayCell} from './spectrum-chart.js';

const $=id=>document.getElementById(id),base='assets/learning/',geo='assets/geometry/';
const fmt=n=>Math.round(n).toLocaleString('en-GB');
$('lab-retry').onclick=()=>location.reload();
$('lab-dose').disabled=true;$('lab-threshold').disabled=true;

function strengthWord(d){if(d<=0)return'None';if(d<1500)return'Very faint';if(d<4000)return'Faint';if(d<8000)return'Moderate';if(d<12000)return'Strong';return'Very strong'}

try{
 $('lab-status').textContent='Loading teaching metadata…';
 const m=await fetchJSON(base+'learning.json'),id=m.scene_id;
 const array=(name,type)=>fetchArray(base+m.files[name].file,type,m.files[name].shape.reduce((a,b)=>a*b,1)*type.BYTES_PER_ELEMENT);
 $('lab-status').textContent='Loading real EMIT radiance and map data…';
 const [cube,table,coeff,baseline,lookup,ov]=await Promise.all([array('radiance',Float32Array),array('transmission',Float64Array),array('coefficients',Float64Array),array('baseline',Float64Array),fetchJSON(geo+id+'.lookup.json.gz'),fetchJSON(geo+id+'.overlay.json')]);
 const [H,W,B]=m.shape,wl=m.wavelength_nm,valid=m.valid;
 let [row,col]=m.initial_pixel;
 $('lab-threshold').max=m.threshold_max;$('lab-threshold').value=m.default_threshold;
 const nat=lookup.native_index,mh=nat.length,mw=nat[0].length;

 // Where each native pixel sits on the ground (first map cell that samples it).
 const cellOf=new Int32Array(H*W).fill(-1);
 for(let y=0;y<mh;y++)for(let x=0;x<mw;x++){const n=nat[y][x];if(n>=0&&cellOf[n]<0)cellOf[n]=y*mw+x}
 const latlngOf=n=>{const c=cellOf[n];return c<0?null:[lookup.latitude_deg[Math.floor(c/mw)][c%mw],lookup.longitude_deg[Math.floor(c/mw)][c%mw]]};

 // ---------- map: basemap + EMIT image + quality mask + alarms ----------
 let map=null,alarmLayer=null,marker=null,ring=null,oc=null,octx=null,nativeOf=null,GH=0,GW=0;
 const fallback=$('lab-map'),fctx=fallback.getContext('2d');let img=null;
 if(typeof L!=='undefined'){
  const [gh,gw]=ov.grid;GH=gh;GW=gw;
  const oidx=await fetchArray(geo+id+'.overlay-index.bin.gz',Int32Array,gh*gw*4);
  nativeOf=new Int32Array(gh*gw);
  for(let k=0;k<gh*gw;k++){const c=oidx[k];nativeOf[k]=c<0?-1:nat[Math.floor(c/mw)][c%mw]}
  oc=document.createElement('canvas');oc.width=gw;oc.height=gh;octx=oc.getContext('2d');
  const tiles={
   satellite:L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxZoom:18,attribution:'Imagery © Esri, Maxar, Earthstar Geographics, and the GIS User Community'}),
   street:L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'})};
  $('lab-basemap').hidden=false;$('lab-map-tools').hidden=false;fallback.hidden=true;
  map=L.map('lab-basemap',{zoomSnap:.25,scrollWheelZoom:false});
  tiles.satellite.addTo(map);
  const sceneLayer=L.imageOverlay(geo+id+'.overlay.png',ov.bounds,{className:'qp-pixelated',opacity:.8}).addTo(map);
  const maskLayer=L.imageOverlay(geo+id+'.qamask.png',ov.bounds,{className:'qp-pixelated lab-mask',opacity:.6}).addTo(map);
  L.polygon(ov.footprint,{color:'#ffffff',weight:1.5,fill:false,dashArray:'6 5',interactive:false}).addTo(map);
  alarmLayer=L.imageOverlay(oc.toDataURL(),ov.bounds,{className:'qp-pixelated',interactive:false}).addTo(map);
  map.fitBounds(ov.bounds,{padding:[16,16]});
  document.querySelectorAll('[data-lab-base]').forEach(b=>b.addEventListener('click',()=>{
   for(const k in tiles)map.removeLayer(tiles[k]);tiles[b.dataset.labBase].addTo(map).bringToBack();
   document.querySelectorAll('[data-lab-base]').forEach(x=>x.setAttribute('aria-pressed',x===b))}));
  $('lab-scene-opacity').addEventListener('input',e=>sceneLayer.setOpacity(+e.target.value/100));
  $('lab-mask-toggle').addEventListener('change',e=>e.target.checked?maskLayer.addTo(map):map.removeLayer(maskLayer));
  map.on('click',e=>{
   const k=overlayCell(ov.bounds,ov.grid,e.latlng);
   if(k<0)return note('That spot is outside the EMIT image. Click inside the dashed outline.');
   const n=nativeOf[k];
   if(n<0||!valid[n])return note('No usable measurement there (outside the image or removed by the quality mask). Pick another spot.');
   row=Math.floor(n/W);col=n%W;note('');schedule();
  });
  setTimeout(()=>{map.invalidateSize();map.fitBounds(ov.bounds,{padding:[16,16]})},60);
 }else{
  img=await loadImage(geo+id+'.map.png');fallback.width=img.width;fallback.height=img.height;
  $('lab-offline').hidden=false;
  fallback.addEventListener('click',e=>{const r=fallback.getBoundingClientRect(),x=Math.floor((e.clientX-r.left)/r.width*fallback.width),y=Math.floor((e.clientY-r.top)/r.height*fallback.height),n=nat[y]?.[x];if(n>=0&&valid[n]){row=Math.floor(n/W);col=n%W;note('');schedule()}else note('No usable measurement there. Pick another spot.')});
 }
 function note(t){$('lab-note').textContent=t}

 // ---------- one update ----------
 let pending=false;function schedule(){if(!pending){pending=true;requestAnimationFrame(()=>{pending=false;draw()})}}
 function draw(){
  const dose=+$('lab-dose').value,threshold=+$('lab-threshold').value,scores=Float64Array.from(baseline);
  let nulls=0,n=0,core=0,hits=0;
  for(let i=0;i<H*W;i++){if(!valid[i])continue;n++;if(baseline[i]>threshold)nulls++;
   const r=Math.floor(i/W),cc=i%W,d=((r-row)**2+(cc-col)**2)/m.plume_sigma_pixels**2,p=d<=9?Math.exp(-.5*d):0;
   if(p>0&&dose)scores[i]=injectedScore(i,p*dose,m,cube,table,coeff,baseline);
   if(p>=.1){core++;if(scores[i]>threshold)hits++}}
  const isPlume=i=>{const r=Math.floor(i/W),cc=i%W;return((r-row)**2+(cc-col)**2)/m.plume_sigma_pixels**2<=9};
  if(map){
   const im=octx.createImageData(GW,GH),px=im.data;
   for(let k=0;k<GH*GW;k++){const i=nativeOf[k];if(i<0||!valid[i]||scores[i]<=threshold)continue;const o=k*4;
    if(dose&&isPlume(i)){px[o]=255;px[o+1]=210;px[o+2]=63}else{px[o]=255;px[o+1]=61;px[o+2]=154}px[o+3]=240}
   octx.putImageData(im,0,0);alarmLayer.setUrl(oc.toDataURL());
   const ll=latlngOf(row*W+col);
   if(ll){if(!ring){ring=L.circle(ll,{radius:3*m.plume_sigma_pixels*60,color:'#ffffff',weight:1.5,dashArray:'4 4',fill:false,interactive:false}).addTo(map);marker=L.circleMarker(ll,{radius:5,color:'#102e3d',weight:2,fillColor:'#ffb020',fillOpacity:1,interactive:false}).addTo(map)}else{ring.setLatLng(ll);marker.setLatLng(ll)}}
  }else{
   drawObservedMap(fctx,img);
   for(let y=0;y<fallback.height;y++)for(let x=0;x<fallback.width;x++){const i=nat[y][x];if(i>=0&&valid[i]&&scores[i]>threshold){fctx.fillStyle=dose&&isPlume(i)?'#ffd23f':'#ff3d9a';fctx.fillRect(x,y,1,1)}}
   const c=cellOf[row*W+col];if(c>=0){fctx.strokeStyle='#fff';fctx.lineWidth=1.5;fctx.beginPath();fctx.arc(c%mw+.5,Math.floor(c/mw)+.5,3*m.plume_sigma_pixels,0,7);fctx.stroke()}
  }
  const sel=row*W+col,values=Array.from({length:B},(_,b)=>cube[sel*B+b]),trans=Array.from({length:B},(_,b)=>transmissionAt(table,B,dose,b));
  let deepest=0;for(let b=0;b<B;b++)if(wl[b]>=2100&&wl[b]<=2500)deepest=Math.max(deepest,1-trans[b]);
  $('lab-spectrum').innerHTML=spectrumSVG(wl,values,dose?trans:null);$('lab-zoom').innerHTML=fingerprintSVG(wl,trans,dose);
  $('lab-dose-word').textContent=strengthWord(dose);$('lab-dose-label').textContent=dose?`${fmt(dose)} table units`:'nothing added yet';
  $('lab-threshold-label').textContent=`${fmt(threshold)} score units`;
  $('lab-dip').textContent=dose?`${(deepest*100).toFixed(deepest<.01?2:1)}%`:'0%';
  const caught=core?hits/core:0,falseRate=n?nulls/n:0;
  $('lab-caught').textContent=dose?`${hits} of ${core}`:'–';$('lab-caught-bar').style.width=`${dose?caught*100:0}%`;
  $('lab-caught-note').textContent=dose?(caught>.9?'Almost the whole plume triggers the alarm.':caught>.3?'Part of the plume is caught; its faint edges are missed.':caught>0?'Only the plume’s centre is caught.':'Missed entirely at this threshold.'):'Add some methane to see how much of the plume is caught.';
  $('lab-false').textContent=`${fmt(nulls)}`;$('lab-false-pct').textContent=`${(falseRate*100).toFixed(2)}% of ${fmt(n)} clean pixels`;
  $('lab-false-bar').style.width=`${Math.min(100,falseRate*100*10)}%`;
  const sc=scores[sel];$('lab-score').textContent=fmt(sc);$('lab-score-verdict').textContent=sc>threshold?'Above the threshold: alarm':'Below the threshold: no alarm';
  $('lab-score-verdict').className=sc>threshold?'verdict on':'verdict off';
  $('lab-position').textContent=`Plume centred on native pixel (line ${m.native_window[0]+row}, sample ${m.native_window[1]+col}).`;
 }
 $('lab-dose').addEventListener('input',schedule);$('lab-threshold').addEventListener('input',schedule);
 $('lab-dose').disabled=false;$('lab-threshold').disabled=false;
 $('lab-status').textContent='';$('lab-status').hidden=true;
 draw();
}catch(e){$('lab-status').textContent=`The lab could not load: ${e.message}`;$('lab-status').className='error';$('lab-retry').hidden=false}
