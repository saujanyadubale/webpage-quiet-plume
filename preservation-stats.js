export function percentile(values,q){
 if(!values.length)return null;const a=[...values].sort((a,b)=>a-b),i=(a.length-1)*q,j=Math.floor(i);return a[j]+(a[Math.ceil(i)]-a[j])*(i-j);
}
export function selectTrials(rows,{scene='all',width='all'}={}){return rows.filter(r=>(scene==='all'||r.scene===scene)&&(width==='all'||String(r.sigma_native_pixels)===String(width)));}
export function curveStats(rows,variant,doses,metric='preservation_fraction'){
 return doses.map(dose=>{const pool=rows.filter(r=>r.variant===variant&&r.added_peak_lut_dose===dose),v=pool.filter(r=>!r.error&&Number.isFinite(r[metric])).map(r=>r[metric]);return {dose,total:pool.length,failures:pool.filter(r=>r.error).length,valid:v.length,median:percentile(v,.5),p10:percentile(v,.1),p90:percentile(v,.9)};});
}
export function traceStats(traces,variant,iterations,scene='all'){
 return iterations.map(iteration=>{const pool=traces.filter(r=>r.variant===variant&&r.iteration===iteration&&(scene==='all'||r.scene===scene)),values=pool.filter(r=>!r.error).flatMap(r=>r.target_scores);return {iteration,count:values.length,zeros:values.filter(v=>v===0).length,median:percentile(values,.5)};});
}
const trialKey=r=>[r.cohort,r.center_fraction,r.sigma_native_pixels,r.added_peak_lut_dose].join('|');
export function pairedCurveStats(rows,a,b,doses,metric='preservation_fraction'){
 const good=variant=>new Set(rows.filter(r=>r.variant===variant&&!r.error&&Number.isFinite(r[metric])).map(trialKey));
 const ga=good(a),gb=good(b),shared=new Set([...ga].filter(k=>gb.has(k)));
 const rawA=curveStats(rows,a,doses,metric),rawB=curveStats(rows,b,doses,metric);
 const paired=rows.filter(r=>shared.has(trialKey(r))),pa=curveStats(paired,a,doses,metric),pb=curveStats(paired,b,doses,metric);
 const merge=(raw,matched)=>raw.map((r,i)=>({...r,individually_defined:r.valid,paired_out:r.valid-matched[i].valid,valid:matched[i].valid,median:matched[i].median,p10:matched[i].p10,p90:matched[i].p90}));
 return {a:merge(rawA,pa),b:merge(rawB,pb)};
}
