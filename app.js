import {initSceneAudit} from './scene-audit.js';
import {initFusion} from './fusion.js';
import {initConfirmation} from './confirmation.js';
import {initImprovement} from './improvement.js';
import {initExternal} from './external.js';
import {initValidation} from './validation.js';
import {initPreservation} from './preservation.js';
import {initSceneExplorer} from './scenes.js';
import {analyze,templateFor,parseCSV} from './engine.js';
const $=id=>document.getElementById(id);
const state={cases:[],scenes:[],study:null,reference:null,current:null,result:null,degree:1,bg:0,mode:'withheld',page:0,view:'workbench'};
let sceneExplorer=null;
const officialQuality=new Map();
const PAGE=15;
const kindLabels={proposal:'Spatial proposal',annotated:'Annotated reference',control:'Unlabeled control',upload:'Imported spectra'};
const statusLabels={pattern_consistent:'Pattern consistent',model_sensitive:'Model-sensitive',no_positive_pattern:'No positive pattern'};
const descriptions={pattern_consistent:'The methane reference improves the fit and predicts withheld structure across the selected backgrounds. This supports agreement with this model; it is not independent chemical confirmation or a calibrated confidence level.',model_sensitive:'The inferred evidence depends on the background or continuum, or does not predict withheld wavelengths well. Inspect the alternatives before drawing a physical conclusion. A weak real plume can also produce this result.',no_positive_pattern:'This model finds little positive methane-pattern evidence in this region. This does not establish absence of methane: weak signals, surface mismatch or an inadequate reference model may limit identification.'};
const methodNames={full_fit:'Full-window fit',background_ensemble:'Background ensemble',heldout_prediction:'Withheld prediction',combined:'Combined check'};
function text(id,value){$(id).textContent=value;}
const fmt=(x,d=3)=>Number.isFinite(x)?x.toFixed(d):'Unavailable';
const pct=x=>Number.isFinite(x)?`${(100*x).toFixed(1)}%`:'Unavailable';
const sensitivity=(r,n)=>n<2?'Untested':r.amplitude_median<=1e-8?'Undefined':r.amplitude_relative_span>10?'>1,000%':pct(r.amplitude_relative_span);
function date(scene){const m=scene.match(/(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})/);return m?`${m[1]}-${m[2]}-${m[3]}`:'Your data';}
function time(scene){const m=scene.match(/T(\d{2})(\d{2})(\d{2})/);return m?`${m[1]}:${m[2]}:${m[3]} UTC`:'';}
function numberLabel(id){return id.split('_').at(-1);}
function saveFile(name,content,type='application/json'){const blob=new Blob([content],{type}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function notesKey(){return 'spectral-evidence:notes:'+state.current.id;}
function loadNote(){try{$('review-note').value=localStorage.getItem(notesKey())||'';text('note-state','Notes stay in this browser.');}catch{$('review-note').value='';text('note-state','Browser storage is unavailable; notes can still be exported.');}}
function currentFiltered(){const term=$('search').value.trim().toLowerCase(),kind=$('kind').value,partition=$('partition').value;return state.cases.filter(c=>(kind==='all'||c.kind===kind)&&(partition==='all'||c.partition===partition)&&(term===''||`${c.id} ${date(c.scene)} ${kindLabels[c.kind]}`.toLowerCase().includes(term)));}
function renderQueue(){
 const list=currentFiltered(),pages=Math.max(1,Math.ceil(list.length/PAGE));state.page=Math.min(state.page,pages-1);
 text('queue-total',list.length);text('page-label',`${state.page+1} / ${pages}`);$('prev-page').disabled=state.page===0;$('next-page').disabled=state.page>=pages-1;
 $('case-list').replaceChildren();
 for(const c of list.slice(state.page*PAGE,(state.page+1)*PAGE)){
  const button=document.createElement('button');button.type='button';button.className='case-item'+(c.id===state.current?.id?' selected':'');button.setAttribute('aria-pressed',String(c.id===state.current?.id));
  const split=document.createElement('span');split.className='split';split.textContent=c.partition;
  const dat=document.createElement('span');dat.className='date';dat.textContent=date(c.scene);
  const region=document.createElement('span');region.className='region';region.textContent=c.kind==='upload'?c.title:`${kindLabels[c.kind]} ${numberLabel(c.id)}`;
  const status=document.createElement('span');status.className='status '+(c.status==='pattern_consistent'?'state-consistent':c.status==='model_sensitive'?'state-sensitive':'state-no');status.textContent=statusLabels[c.status]||'Not yet analyzed';
  button.append(split,dat,region,status);button.addEventListener('click',()=>selectCase(c));$('case-list').append(button);
 }
 if(!list.length){const p=document.createElement('p');p.className='no-results';p.textContent='No regions match these filters. Clear the search or choose another region type.';$('case-list').append(p);}
}
function selectCase(c){
 state.current=c;state.bg=0;$('background').replaceChildren();
 (c.names||['Near annulus','Far annulus','RGB-matched']).forEach((n,i)=>{const option=document.createElement('option');option.value=String(i);option.textContent=n;$('background').append(option);});
 text('case-kicker',`${kindLabels[c.kind]} / ${c.partition==='imported'?'your observation':c.partition+' partition'}`);
 text('case-title',c.kind==='upload'?c.title:`${date(c.scene)} · Region ${numberLabel(c.id)}`);
 text('case-subtitle',c.kind==='upload'?'Browser-local spectral analysis':`${time(c.scene)} · EMIT ${c.scene.match(/_(\d{7}_\d{3})$/)?.[1]||''}`);
 const uploaded=c.kind==='upload';const native=c.source_type==='native_cutout';$('context-image').closest('.image-wrap').classList.toggle('hidden',uploaded);$('context-image').closest('.context-row').classList.toggle('imported',uploaded);
 $('show-in-scene').classList.toggle('hidden',uploaded);
 if(!uploaded)$('context-image').src=`assets/images/${c.id}.jpg`;
 text('case-description',native?'Radiance extracted in this browser from the hashed EMIT cutout. Candidate and two local reference spectra share a common pixel/channel quality mask. This is an exploratory selection, not an independently validated detection.':uploaded?'Imported radiance spectrum. File contents are analyzed in your browser. No spatial block interval can be estimated from mean spectra alone.':c.kind==='annotated'?'An annotated plume mask supplies the location for this reference experiment. This tests verification conditional on that mask, not end-to-end detector recall.':c.kind==='proposal'?'A connected region selected from the source enhancement map without consulting labels. Its spectrum is examined against three reference choices.':'A sampled region outside annotations and selected proposals. It is a control for this pilot, not independently verified gas-free truth.');
 text('sample-count',uploaded&&!native?'Mean spectra provided':`${c.sample_counts[0]} candidate · ${c.sample_counts.slice(1).join(' / ')} reference`);
 text('metadata-kind',uploaded&&!native?'User-provided wavelength axis':'Exact native band centers');
 text('radiance-units',uploaded&&!native?'User-provided, consistent units':'µW cm⁻² sr⁻¹ nm⁻¹');
 $('baseline-comparison').classList.add('hidden');loadNote();updateAnalysis();renderQueue();
}
function updateAnalysis(){
 const c=state.current;
 try{state.result=analyze(c.wavelength_nm,c.candidate,c.backgrounds,{degree:state.degree,template:templateFor(c.wavelength_nm,state.reference),quality:c.quality,names:c.names||['Near annulus','Far annulus','RGB-matched']});}
 catch(error){state.result=null;text('analysis-error',error.message);$('analysis-error').classList.remove('hidden');$('export-json').disabled=true;$('spectrum').replaceChildren();$('residual').replaceChildren();text('evidence-badge','Insufficient evidence');$('evidence-badge').className='badge model_sensitive';['metric-amplitude','metric-spread','metric-prediction'].forEach(id=>text(id,'Unavailable'));text('interpretation-text','The selected model cannot be fitted to the usable channels. Choose a simpler continuum or provide a broader, valid wavelength range.');$('warnings').replaceChildren();text('interval','No interval is reported for an unavailable model.');text('chart-caption','No fitted curve is shown. The last valid fit is not reused.');if(!$('baseline-comparison').classList.contains('hidden'))renderModelComparison();return;}
 $('analysis-error').classList.add('hidden');$('export-json').disabled=false;
 const r=state.result,ref=r.reference_results[state.bg];
 text('evidence-badge',statusLabels[r.status]);$('evidence-badge').className='badge '+r.status;
 text('quality-count',`${r.usable.filter(Boolean).length} / ${r.usable.length}`);
 text('metric-amplitude',fmt(ref.full.amplitude,4));
 text('metric-spread',sensitivity(r,c.backgrounds.length));$('metric-spread').title=r.amplitude_median<=1e-8?'Relative sensitivity is undefined when the median amplitude is zero or nearly zero.':pct(r.amplitude_relative_span);
 text('metric-prediction',pct(ref.heldout_gain));text('interpretation-text',descriptions[r.status]);
 $('warnings').replaceChildren();r.warnings.forEach(w=>{const p=document.createElement('div');p.className='warning';p.textContent=w;$('warnings').append(p);});
 const interval=c.stability?.[state.bg];
 text('interval',c.source_type==='native_cutout'?'No spatial stability interval is computed for drawn cutout selections.':c.kind==='upload'?'No spatial interval: pixel coordinates and repeated pixel spectra were not provided.':state.degree!==1?'Spatial-block stability is available for the frozen linear model only.':interval?.available?`Spatial-block stability range: ${interval.percentile_interval_95.map(v=>fmt(v,4)).join(' to ')} relative units. ${interval.target_blocks} candidate blocks, ${interval.background_blocks} reference blocks. Conditional on this region and model; not total measurement uncertainty.`:interval?`Interval withheld: ${interval.reason}. Spatially adjacent pixels are not independent samples.`:'No spatial interval: pixel coordinates and repeated pixel spectra were not provided.');
 renderCharts();if(!$('baseline-comparison').classList.contains('hidden'))renderModelComparison();
}
function escapeHTML(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function chart(svg,series,{height=310,label='',bands=true,zero=false}={}){
 const width=Math.max(300,svg.parentElement.clientWidth||900),small=width<500,H=small?Math.min(height,250):height;
 svg.setAttribute('viewBox',`0 0 ${width} ${H}`);
 const left=small?48:59,right=17,top=18,bottom=35,pw=width-left-right,ph=H-top-bottom;
 const w=state.current.wavelength_nm,xmin=Math.min(...w),xmax=Math.max(...w);
 let vals=series.flatMap(s=>s.y.filter(v=>v!==null&&Number.isFinite(v))),min=Math.min(...vals),max=Math.max(...vals);
 if(!vals.length){svg.replaceChildren();return;}
 if(zero){const extent=Math.max(Math.abs(min),Math.abs(max),1e-6);min=-extent;max=extent;}
 if(max-min<1e-10){min-=.01;max+=.01;}
 const pad=(max-min)*.12;if(Number.isFinite(min-pad)&&Number.isFinite(max+pad)){min-=pad;max+=pad;}
 const x=v=>left+(v-xmin)/(xmax-xmin)*pw,y=v=>top+(max-v)/(max-min)*ph;
 let content='';
 const band=(a,b,color)=>{const lo=Math.max(a,xmin),hi=Math.min(b,xmax);if(hi>lo)content+=`<rect x="${x(lo)}" y="${top}" width="${x(hi)-x(lo)}" height="${ph}" fill="${color}"/>`;};
 if(bands){band(2150,2300,'#132a40');band(2300,2330,'#16263c');band(2330,2450,'#2a2a2c');}
 const tickFormat=v=>Math.abs(v)>=10000||Math.abs(v)>0&&Math.abs(v)<.001?v.toExponential(1):v.toFixed(Math.abs(max-min)<.05?3:Math.abs(max-min)<2?2:1);
 for(let i=0;i<=4;i++){const v=min+(max-min)*i/4,py=y(v);content+=`<line x1="${left}" x2="${width-right}" y1="${py}" y2="${py}" stroke="#22324a" stroke-width=".8"/><text x="${left-9}" y="${py+4}" text-anchor="end">${tickFormat(v)}</text>`;}
 const ticks=small?3:6;for(let i=0;i<=ticks;i++){const v=xmin+(xmax-xmin)*i/ticks;content+=`<text x="${x(v)}" y="${H-11}" text-anchor="middle">${v.toFixed(0)}</text>`;}
 if(zero)content+=`<line x1="${left}" x2="${width-right}" y1="${y(0)}" y2="${y(0)}" stroke="#9badbc" stroke-dasharray="4 4"/>`;
 series.forEach(s=>{let path='',pen=false;s.y.forEach((v,i)=>{if(v===null||!Number.isFinite(v)){pen=false;return;}path+=(pen?'L':'M')+x(w[i]).toFixed(2)+','+y(v).toFixed(2);pen=true;});content+=`<path d="${path}" fill="none" stroke="${s.color}" stroke-width="${s.width||2}" ${s.dash?`stroke-dasharray="${s.dash}"`:''} stroke-linejoin="round"/>`;if(s.points)s.y.forEach((v,i)=>{if(v!==null&&Number.isFinite(v))content+=`<circle cx="${x(w[i])}" cy="${y(v)}" r="2" fill="${s.color}"/>`;});});
 content+=`<text x="${left}" y="11" style="font-size:11px">${escapeHTML(label)}</text>`;
 svg.innerHTML=content;
 if(svg.id==='spectrum')svg.onpointermove=event=>{
  const rect=svg.getBoundingClientRect(),px=(event.clientX-rect.left)/rect.width*width;
  const wave=xmin+(px-left)/pw*(xmax-xmin);let index=0;w.forEach((v,i)=>{if(Math.abs(v-wave)<Math.abs(w[index]-wave))index=i;});
  const val=series[0].y[index];if(val===null||!Number.isFinite(val))return;
  const tooltip=$('chart-tooltip');tooltip.classList.remove('hidden');tooltip.textContent=`${w[index].toFixed(2)} nm · ${Number(val).toPrecision(4)}`;
  tooltip.style.left=Math.min(Math.max(5,event.clientX-rect.left+10),rect.width-180)+'px';tooltip.style.top=Math.max(0,event.clientY-rect.top-35)+'px';
 };
 svg.onpointerleave=()=>$('chart-tooltip').classList.add('hidden');
}
function renderCharts(){
 if(!state.result||state.view!=='workbench')return;
 const ref=state.result.reference_results[state.bg],c=state.current,full=state.mode==='full';
 const prediction=full?ref.full_prediction:ref.trained_prediction,nullModel=full?ref.full_null_prediction:ref.trained_null_prediction;
 const raw=state.mode==='radiance';$('null-key').classList.toggle('hidden',raw);
 if(raw){chart($('spectrum'),[{y:c.candidate,color:'#5fd0c4',points:true},{y:c.backgrounds[state.bg],color:'#6fb3e0',dash:'6 4'}],{label:'Radiance · same source units'});text('chart-caption','Solid: candidate radiance. Dashed: selected reference radiance. These curves retain surface brightness differences; the ratio and continuum model are needed to inspect the absorption pattern.');}
 else{chart($('spectrum'),[{y:ref.log_ratio,color:'#5fd0c4',points:true,width:2.2},{y:prediction,color:'#6fb3e0',dash:'6 4',width:2},{y:nullModel,color:'#8a99a8',dash:'2 4',width:1.7}],{label:'Log(candidate / reference)'});text('chart-caption',full?'The model uses the complete 2150–2450 nm window. Good agreement here is an in-sample fit, not a prediction test. Amplitude uses relative reference units.':'Only blue-window A channels are fitted. Dashed curves extend into orange-window B without refitting. Background mismatch and correlations can still affect both windows.');}
 const residual=ref.log_ratio.map((v,i)=>v===null?null:v-prediction[i]);chart($('residual'),[{y:residual,color:'#8fc0da',width:1.7,points:true}],{height:130,label:'Log-ratio residual',zero:true});
}
function renderModelComparison(){const c=state.current;const rows=[0,1,2].map(degree=>{try{const r=analyze(c.wavelength_nm,c.candidate,c.backgrounds,{degree,template:templateFor(c.wavelength_nm,state.reference),quality:c.quality,names:c.names});return `<tr><td>${['Constant','Linear','Quadratic'][degree]}</td><td>${fmt(r.amplitude_median,4)}</td><td>${sensitivity(r,c.backgrounds.length)}</td><td>${pct(r.reference_results[state.bg].heldout_gain)}</td><td>${statusLabels[r.status]}</td></tr>`;}catch(error){return `<tr><td>${['Constant','Linear','Quadratic'][degree]}</td><td colspan="4">Unavailable: ${escapeHTML(error.message)}</td></tr>`;}});$('baseline-comparison').innerHTML='<table><thead><tr><th>Continuum</th><th>Median amplitude</th><th>Reference sensitivity</th><th>Withheld gain</th><th>Category</th></tr></thead><tbody>'+rows.join('')+'</tbody></table>';}
function setView(view){state.view=view;document.querySelectorAll('.view').forEach(v=>v.classList.toggle('hidden',v.id!=='view-'+view));document.querySelectorAll('.nav').forEach(v=>{v.classList.toggle('active',v.dataset.view===view);v.setAttribute('aria-current',v.dataset.view===view?'page':'false');});if(view==='workbench')requestAnimationFrame(renderCharts);}
window.addEventListener('hashchange',()=>{const view=location.hash.slice(1);if(document.getElementById('view-'+view))setView(view);});
function renderBenchmark(){
 const study=state.study,rows=study.metrics.filter(r=>r.partition==='evaluation');
 const cells=rows.map(r=>{const fraction=r.annotated_pass_fraction,selection=study.selection.methods[r.method];return `<tr><td><b>${methodNames[r.method]}</b><small>${selection.target_90_percent_feasible?'Validation retention target feasible':'Validation retention target unmet'}</small></td><td><strong>${r.annotated_pass} / ${r.annotated_count}</strong><small>${pct(fraction)} retained</small><span class="bar"><i style="width:${100*(fraction||0)}%"></i></span></td><td>${r.hard_annotated_pass} / ${r.hard_annotated_count}<small>Release “hard” category</small></td><td>${r.control_pass} / ${r.control_count}<small>Unlabeled control regions</small></td><td>${r.proposal_pass} / ${r.proposal_count}<small>Label-blind spatial proposals</small></td></tr>`;});
 $('benchmark-table').innerHTML='<table><thead><tr><th>Verification method</th><th>Annotated retention</th><th>Difficult references</th><th>Controls passing</th><th>Proposals passing</th></tr></thead><tbody>'+cells.join('')+'</tbody></table>';
 const base=rows.find(r=>r.method==='full_fit'),combined=rows.find(r=>r.method==='combined');
 text('benchmark-conclusion',`On the historical evaluation scenes, the combined check retains ${combined.annotated_pass}/${combined.annotated_count} annotated regions and passes ${combined.control_pass}/${combined.control_count} controls. Full-window fitting retains ${base.annotated_pass}/${base.annotated_count} and passes ${base.control_pass}/${base.control_count} controls. These selected, small-sample results describe a verification tradeoff; unannotated controls do not establish a true false-positive rate.`);
 text('injection-summary',`${study.injection.count} reference-template injections into real control spectra. Median absolute incremental-amplitude bias: ${fmt(study.injection.median_absolute_increment_bias,5)} relative units. These are diagnostic template amplitudes, not atmospheric concentrations.`);
}
function renderScenes(){const rows=state.scenes.map(s=>{const center=s.metadata.location_probes.at(-1);return `<tr><td><b>${date(s.scene)}</b><small>${time(s.scene)}</small></td><td>${s.partition}</td><td>${s.release_has_plume?'Annotated plume':'No annotated plume'}<small>${s.release_difficulty}</small></td><td>${s.proposal_count}</td><td>${s.reference_count}</td><td>${center.latitude.toFixed(2)}, ${center.longitude.toFixed(2)}<small>Scene center, not emitter location</small></td></tr>`;});$('scene-table').innerHTML='<table><thead><tr><th>Acquisition</th><th>Partition</th><th>Release stratum</th><th>Proposals</th><th>References</th><th>Scene center</th></tr></thead><tbody>'+rows.join('')+'</tbody></table>';}
async function importCSV(textValue,title){
 try{const parsed=parseCSV(textValue);const c={...parsed,id:'import-'+crypto.randomUUID(),scene:'user-upload',title,kind:'upload',partition:'imported',sample_counts:[]};const r=analyze(c.wavelength_nm,c.candidate,c.backgrounds,{degree:state.degree,template:templateFor(c.wavelength_nm,state.reference),quality:c.quality,names:c.names});c.status=r.status;state.cases.unshift(c);$('kind').value='all';$('partition').value='all';$('search').value='';state.page=0;setView('workbench');selectCase(c);$('upload-dialog').close();$('upload-error').classList.add('hidden');}
 catch(error){text('upload-error',error.message);$('upload-error').classList.remove('hidden');}
}
document.querySelectorAll('.nav').forEach(b=>b.addEventListener('click',()=>{setView(b.dataset.view);history.replaceState(null,'','#'+b.dataset.view);}));
document.querySelector('.brand').addEventListener('click',()=>setView('workbench'));
['search','kind','partition'].forEach(id=>$(id).addEventListener(id==='search'?'input':'change',()=>{state.page=0;renderQueue();}));
$('prev-page').addEventListener('click',()=>{state.page--;renderQueue();});$('next-page').addEventListener('click',()=>{state.page++;renderQueue();});
$('background').addEventListener('change',()=>{state.bg=Number($('background').value);updateAnalysis();});
$('degree').querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{state.degree=Number(b.dataset.degree);$('degree').querySelectorAll('button').forEach(x=>{x.classList.toggle('selected',x===b);x.setAttribute('aria-pressed',String(x===b));});updateAnalysis();}));
$('fit-mode').addEventListener('change',()=>{state.mode=$('fit-mode').value;renderCharts();});
$('compare-models').addEventListener('click',()=>{const el=$('baseline-comparison');el.classList.toggle('hidden');if(!el.classList.contains('hidden'))renderModelComparison();});
$('review-note').addEventListener('input',()=>{try{localStorage.setItem(notesKey(),$('review-note').value);text('note-state','Saved in this browser.');}catch{text('note-state','Browser storage unavailable. Export to keep these notes.');}});
$('export-json').addEventListener('click',()=>{if(!state.result)return;const c=state.current;saveFile('spectral-evidence-'+date(c.scene)+'.json',JSON.stringify({case_id:c.id,source:c.source_type==='native_cutout'?'Browser-extracted NASA/JPL EMIT radiance cutout':c.kind==='upload'?'User-provided radiance CSV':'NASA/JPL EMIT via EMIT-MSeg pinned release',source_revision:c.kind==='upload'&&c.source_type!=='native_cutout'?null:'3bbc0e9cb672af8a45710648f469127cd7d622da',native_extraction:c.extraction||null,input:{wavelength_nm:c.wavelength_nm,candidate:c.candidate,backgrounds:c.backgrounds,quality:c.quality||null,fwhm_nm:c.fwhm_nm||null},selected_background:state.bg,notes:$('review-note').value,exported_at:new Date().toISOString(),analysis:state.result,spatial_stability:state.degree===1?c.stability?.[state.bg]||null:null},null,2));});
$('show-in-scene').addEventListener('click',()=>{setView('scenes');history.replaceState(null,'','#scenes');sceneExplorer?.openCase(state.current);});
$('open-upload').addEventListener('click',()=>{$('upload-error').classList.add('hidden');$('csv-file').value='';$('upload-dialog').showModal();});
$('csv-file').addEventListener('change',async()=>{const file=$('csv-file').files[0];if(!file)return;if(file.size>2000000){text('upload-error','CSV exceeds the 2 MB limit.');$('upload-error').classList.remove('hidden');return;}try{await importCSV(await file.text(),file.name);}catch(error){text('upload-error',error.message);$('upload-error').classList.remove('hidden');}});
$('analyze-paste').addEventListener('click',()=>importCSV($('csv-paste').value,'Pasted spectrum'));
$('download-example').addEventListener('click',async()=>{try{const r=await fetch('assets/example.csv');if(!r.ok)throw Error('Example unavailable.');saveFile('spectral-evidence-example.csv',await r.text(),'text/csv');}catch(error){text('fatal',error.message);$('fatal').classList.remove('hidden');}});
$('download-benchmark').addEventListener('click',async()=>{try{const r=await fetch('assets/benchmark.csv');if(!r.ok)throw Error('Benchmark unavailable.');saveFile('spectral-evidence-benchmark.csv',await r.text(),'text/csv');}catch(error){text('fatal',error.message);$('fatal').classList.remove('hidden');}});
new ResizeObserver(()=>requestAnimationFrame(renderCharts)).observe($('spectrum-chart'));
async function init(){
 const requestedView=location.hash.slice(1);
 try{
  const load=async name=>{const r=await fetch('assets/'+name);if(!r.ok)throw Error('A study file could not be loaded. Refresh the page to retry.');return r.json();};
  const [cases,scenes,study,reference,milestone,baselines,preservation,diagnostic,preservationSummary,validation,external,externalExamples]=await Promise.all(['cases.json','scenes.json','study.json','reference.json','milestone.json','baselines/index.json','preservation/results.json','preservation/sparsity_diagnostic.json','preservation/summary.json','validation/registry.json','mars/results.json','mars/examples.json'].map(load));
  text('milestone-summary',`${milestone.replayed_regions} real regions replayed in a fresh Python environment; ${milestone.historical_count_checks} historical count checks; ${milestone.author_cases} author-kernel fixtures. NumPy MF maximum absolute difference: ${milestone.mf_max_absolute_error.toExponential(2)}. ${milestone.python_tests+milestone.javascript_tests} automated tests pass.`);
  Object.assign(state,{cases,scenes,study,reference});text('stat-scenes',scenes.length);text('stat-cases',cases.length);
  $('loading').classList.add('hidden');$('application').classList.remove('hidden');$('open-upload').disabled=false;$('download-example').disabled=false;
  const start=cases.find(c=>c.kind==='annotated'&&c.partition==='development')||cases[0];selectCase(start);renderBenchmark();renderScenes();text('exclusion-summary',`${study.excluded.length} of ${study.cases} selected regions are excluded from spectral analysis because a candidate or reference had fewer than six usable pixels. Their proposal counts remain in benchmark denominators. Exclusions are recorded in the study output.`);
  text('full-scene-summary',`${baselines.scenes.length} complete native scenes, ${baselines.scenes.reduce((n,s)=>n+s.processed_pixels,0).toLocaleString()} quality-valid pixels, ${baselines.scenes.reduce((n,s)=>n+s.processed_columns,0).toLocaleString()} detector columns and 16 output maps. The rerun reproduces every map hash. Four real-radiance cutouts support new browser-local region analysis.`);
  $('full-scene-table').innerHTML='<table><thead><tr><th>Observation</th><th>Usable pixels</th><th>Columns processed</th><th>Excluded columns</th><th>CPU run</th></tr></thead><tbody>'+baselines.scenes.map(s=>`<tr><td>${date(s.scene)}</td><td>${s.processed_pixels.toLocaleString()}</td><td>${s.processed_columns.toLocaleString()}</td><td>${s.excluded_columns}</td><td>${s.runtime_seconds.toFixed(1)} s</td></tr>`).join('')+'</tbody></table>';
  sceneExplorer=initSceneExplorer({scenes,cases,reference,baselines,getQuality:scene=>officialQuality.get(scene),onExtract:extracted=>{const c={...extracted,id:"native-"+crypto.randomUUID(),kind:"upload",partition:"imported"};const r=analyze(c.wavelength_nm,c.candidate,c.backgrounds,{degree:1,template:templateFor(c.wavelength_nm,reference),names:c.names});c.status=r.status;state.cases.unshift(c);state.degree=1;$("degree").querySelectorAll("button").forEach(b=>{b.classList.toggle("selected",b.dataset.degree==="1");b.setAttribute("aria-pressed",String(b.dataset.degree==="1"));});$("kind").value="all";$("partition").value="all";$("search").value="";state.page=0;selectCase(c);setView("workbench");history.replaceState(null,"","#workbench");},onOpen:c=>{selectCase(c);setView('workbench');history.replaceState(null,'','#workbench');}});
  initPreservation({experiment:preservation,diagnostic,summary:preservationSummary,onScene:scene=>{const c=cases.find(c=>c.scene===scene&&c.kind==='annotated')||cases.find(c=>c.scene===scene);setView('scenes');history.replaceState(null,'','#scenes');sceneExplorer.openCase(c);}});
  initValidation({registry:validation,quality:officialQuality,onQuality:()=>sceneExplorer.refreshQuality(),onScene:scene=>{const c=cases.find(c=>c.scene===scene);setView('scenes');history.replaceState(null,'','#scenes');sceneExplorer.openCase(c);}});
  initExternal({results:external,examples:externalExamples});
  const [imResults,imSpec,imExamples,imSelection,imPreservation,imFailures,imCohort]=await Promise.all(['results.json','method_specification.json','examples.json','selection_results.json','map_preservation.json','failure_audit.json','cohort.json'].map(n=>load('improvement/'+n)));
  initImprovement({results:imResults,spec:imSpec,examples:imExamples,selection:imSelection,preservation:imPreservation,failures:imFailures,cohort:imCohort});
  const [cfResults,cfSpec,cfExamples,cfDevelopment,cfPreservation,cfStability,cfCohort]=await Promise.all(['web_results.json','web_spec.json','examples.json','development.json','map_preservation.json','calibration_stability.json','cohort.json'].map(n=>load('confirmation/'+n)));
  initConfirmation({results:cfResults,spec:cfSpec,examples:cfExamples,development:cfDevelopment,preservation:cfPreservation,stability:cfStability,cohort:cfCohort});
  initFusion(await load('fusion/web_results.json'));
  initSceneAudit(await load('scene_audit/web_results.json'));
  const requested=requestedView;const resolved=['sceneaudit','fusion','scenes','workbench','preservation','validation','external','improvement','confirmation','benchmark','method','data'].includes(requested)?requested:'sceneaudit';setView(resolved);history.replaceState(null,'','#'+resolved);
 }catch(error){$('loading').classList.add('hidden');text('fatal',error.message);$('fatal').classList.remove('hidden');}
}
init();
