import {selectTrials,curveStats,traceStats,percentile,pairedCurveStats} from './preservation-stats.js';
const $=id=>document.getElementById(id);
const names={fixed_mf:'Fixed-background MF reference',cmf:'Refitted column-wise MF',diffmf_1:'DiffMF · first derivative',diffmf_2:'DiffMF · second derivative',mag1c:'Current MAG1C',mag_no_sparsity:'MAG1C · sparsity disabled',mag_no_albedo:'MAG1C · albedo disabled',mag_alpha_zero:'MAG1C · no covariance shrinkage',cmf_alpha_zero:'MF · no covariance shrinkage',sg5_cmf:'SG5 smoothing + MF',sg5_mag1c:'SG5 smoothing + MAG1C'};
const shortDate=s=>s.match(/(\d{4})(\d{2})(\d{2})T/)?.slice(1).join('-')||s;
const fmt=x=>Number.isFinite(x)?Math.abs(x)>=10000?x.toExponential(2):x.toFixed(Math.abs(x)<10?3:1):'Unavailable';
const pct=x=>Number.isFinite(x)?(100*x).toFixed(1)+'%':'Unavailable';
const escape=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));

export function initPreservation({experiment,diagnostic,summary,onScene}){
 const doses=experiment.protocol.added_peak_lut_doses;
 const option=(label,value)=>{const o=document.createElement('option');o.value=value;o.textContent=label;return o;};
 const scenes=[...new Set(experiment.input_columns.map(c=>c.scene))];
 for(const scene of scenes)$('pres-scene').append(option(shortDate(scene),scene));
 for(const v of experiment.protocol.variants)for(const id of ['pres-method','pres-compare'])$(id).append(option(names[v.id],v.id));
 $('pres-method').value='mag1c';$('pres-compare').value='mag_no_sparsity';
 for(const dose of doses)$('pres-dose').append(option(String(dose),String(dose)));$('pres-dose').value='1000';
 $('pres-study-summary').textContent=`${summary.scenes} development scenes · ${summary.input_columns} complete native columns · ${summary.footprints} injected footprints · ${summary.paired_trial_rows.toLocaleString()} paired pipeline outputs. ${summary.pipeline_failure_rows} failure rows remain in the record.`;
 function selection(){return {scene:$('pres-scene').value,width:$('pres-width').value};}
 function selectedRows(){return selectTrials(experiment.results,selection());}
 function linePlot(svg,curves,{xValues,xKey,label,referenceLine=null,logX=false,height=310}){
  const width=Math.max(320,svg.parentElement.clientWidth||800),small=width<500,H=small?280:height,L=small?49:65,R=18,T=28,B=46,pw=width-L-R,ph=H-T-B;
  svg.setAttribute('viewBox',`0 0 ${width} ${H}`);
  const values=curves.flatMap(c=>c.rows.flatMap(r=>[r.median,r.p10,r.p90]).filter(Number.isFinite));
  if(!values.length){svg.replaceChildren();return false;}
  let min=Math.min(0,...values,...(referenceLine===null?[]:[referenceLine])),max=Math.max(...values,...(referenceLine===null?[]:[referenceLine]));if(max-min<1e-8)max=min+1;
  const pad=(max-min)*.1;min-=pad;max+=pad;
  const xx=logX?xValues.map(Math.log10):xValues,xmin=Math.min(...xx),xmax=Math.max(...xx),x=v=>L+((logX?Math.log10(v):v)-xmin)/(xmax-xmin)*pw,y=v=>T+(max-v)/(max-min)*ph;
  let html='';for(let i=0;i<=4;i++){const v=min+(max-min)*i/4,py=y(v);html+=`<line x1="${L}" y1="${py}" x2="${width-R}" y2="${py}" stroke="#22324a"/><text x="${L-7}" y="${py+4}" text-anchor="end">${Math.abs(v)>10000?v.toExponential(1):v.toFixed(Math.abs(max-min)<3?1:0)}</text>`;}
  xValues.forEach(v=>{html+=`<text x="${x(v)}" y="${H-23}" text-anchor="middle">${v>=10000?v/1000+'k':v}</text>`;});
  if(referenceLine!==null)html+=`<line x1="${L}" x2="${width-R}" y1="${y(referenceLine)}" y2="${y(referenceLine)}" stroke="#a9b9c6" stroke-dasharray="5 4"/>`;
  for(const c of curves){const valid=c.rows.filter(r=>Number.isFinite(r.median)),band=valid.filter(r=>Number.isFinite(r.p10)&&Number.isFinite(r.p90));if(band.length){const polygon=[...band.map(r=>`${x(r[xKey])},${y(r.p10)}`),...band.slice().reverse().map(r=>`${x(r[xKey])},${y(r.p90)}`)].join(' ');html+=`<polygon points="${polygon}" fill="${c.color}" opacity=".1"/>`;}
   const path=valid.map((r,i)=>(i?'L':'M')+x(r[xKey]).toFixed(2)+','+y(r.median).toFixed(2)).join('');html+=`<path d="${path}" fill="none" stroke="${c.color}" stroke-width="2.5"/>`;for(const r of valid)html+=`<circle cx="${x(r[xKey])}" cy="${y(r.median)}" r="3.5" fill="${c.color}"><title>${escape(c.name)} · ${r[xKey]} · median ${fmt(r.median)}${r.valid!==undefined?' · '+r.valid+'/'+r.total+' defined':''}</title></circle>`;
  }
  html+=`<text x="${L}" y="15">${escape(label)}</text>`;svg.innerHTML=html;return true;
 }
 function render(){
  const filter=selection(),rows=selectedRows(),a=$('pres-method').value,b=$('pres-compare').value,metric=$('pres-metric').value,dose=Number($('pres-dose').value);
  const pairs=pairedCurveStats(rows,a,b,doses,metric),ca=pairs.a,cb=pairs.b,fraction=metric==='preservation_fraction';
  linePlot($('pres-recovery'),[{rows:ca,name:names[a],color:'#5fd0c4'},{rows:cb,name:names[b],color:'#f0b46a'}],{xValues:doses,xKey:'dose',label:fraction?'Paired response / fixed-background MF response':'Output increment / added generic-LUT dose',referenceLine:fraction?1:null,logX:true});
  $('pres-a-label').textContent=names[a];$('pres-b-label').textContent=names[b];
  const atDose=ca.find(r=>r.dose===dose),compareAtDose=cb.find(r=>r.dose===dose);
  $('pres-kept').textContent=fraction?pct(atDose.median):fmt(atDose.median);$('pres-compared').textContent=fraction?pct(compareAtDose.median):fmt(compareAtDose.median);
  $('pres-count').textContent=`${atDose.valid} / ${atDose.total}`;$('pres-count-detail').textContent=`Shared-defined footprints. Primary: ${atDose.failures} failures, ${atDose.paired_out} otherwise-defined trials excluded by the comparison. Comparison: ${compareAtDose.failures} failures.`;
  $('pres-metric-dose').textContent=`Median at added dose ${dose}`;
  const table=experiment.protocol.variants.map(v=>{const stats=curveStats(rows,v.id,doses).find(r=>r.dose===dose),spread=[];
   for(const z of experiment.baseline){if(z.variant!==v.id||z.error||(filter.scene!=='all'&&z.scene!==filter.scene))continue;const reference=experiment.baseline.find(r=>r.cohort===z.cohort&&r.variant==='fixed_mf');if(reference?.score_mad>0)spread.push(z.score_mad/reference.score_mad);}
   return `<tr><td>${escape(names[v.id])}</td><td>${pct(stats.median)}</td><td>${stats.valid} / ${stats.total}</td><td>${stats.failures}</td><td>${fmt(percentile(spread,.5))}<small>${spread.length} native columns</small></td></tr>`;
  });
  $('pres-method-table').innerHTML='<table><thead><tr><th>Pipeline</th><th>Median response retained</th><th>Defined footprints</th><th>Failures</th><th>Native score MAD / reference</th></tr></thead><tbody>'+table.join('')+'</tbody></table>';
  const traceMethods=['mag1c','mag_no_sparsity','mag_alpha_zero'],traceColors=['#5fd0c4','#f0b46a','#b49cf0'];
  const curves=traceMethods.map((variant,i)=>({name:names[variant],color:traceColors[i],rows:traceStats(diagnostic.traces,variant,diagnostic.protocol.iterations,filter.scene)}));
  const shown=linePlot($('pres-trace'),curves,{xValues:diagnostic.protocol.iterations,xKey:'iteration',label:'Median score at selected annotated sample pixels',height:280});
  const ten=curves[0].rows.find(r=>r.iteration===10),targets=diagnostic.annotated_samples.filter(r=>filter.scene==='all'||r.scene===filter.scene);
  $('pres-trace-summary').textContent=shown?`${targets.filter(r=>r.zeroed_first_iteration).length} of ${targets.length} selected samples change from positive to zero at the first iteration; ${ten.zeros}/${ten.count} are zero after 10 iterations. The independently reconstructed first update agrees with the author output within ${summary.first_iteration_max_abs_error.toExponential(2)} score units across the checked columns.`:'No label-informed tracing inputs exist for this selected observation. Injection-recovery results above are still available.';
  $('pres-source-scene').disabled=filter.scene==='all';
  const problems=rows.filter(r=>r.error);const unique=[...new Map(problems.map(r=>[r.cohort+'|'+r.variant,{...r}])).values()];
  $('pres-failures').textContent=unique.length?`${problems.length} failed pipeline rows in the current scene/width selection, from ${new Set(unique.map(r=>r.cohort)).size} native columns. ${unique.map(r=>names[r.variant]+' / '+shortDate(r.scene)+' column '+r.column+': '+r.error).join(' ')}.`:'No pipeline failures in this scene/width selection.';
  $('pres-denominator-note').textContent=`Both plotted curves use the same shared-defined footprints: ${atDose.valid}/${atDose.total} at the selected dose. Shading is the footprint 10–90 percentile range, not a confidence interval. The per-pipeline table below reports all individually defined trials and retains every failure.`;
 }
 for(const id of ['pres-scene','pres-width','pres-method','pres-compare','pres-metric','pres-dose'])$(id).addEventListener('change',render);
 $('pres-source-scene').addEventListener('click',()=>{if($('pres-scene').value!=='all')onScene($('pres-scene').value);});
 $('pres-export').addEventListener('click',()=>{
  const payload={version:'0.5.0',filters:selection(),displayed_methods:[$('pres-method').value,$('pres-compare').value],metric:$('pres-metric').value,table_dose:Number($('pres-dose').value),protocol_sha256:experiment.protocol_sha256,code_sha256:experiment.code_sha256,results:selectedRows(),scope:experiment.scope};
  const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='spectral-evidence-preservation.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 });
 new ResizeObserver(render).observe($('pres-recovery-container'));render();
 return {render};
}
