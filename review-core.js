export const labels=['plume_supported','artifact_supported','uncertain','unusable'];
export function validateRecord(r,tasks){
 const t=tasks.find(t=>t.task_id===r.task_id);
 if(!t||r.source_bundle_sha256!==t.source_bundle_sha256||r.protocol_sha256!==t.protocol_sha256)throw Error('Task, source hash or protocol mismatch.');
 if(!['review','adjudication'].includes(r.role)||!labels.includes(r.label)||!['external_measurement','expert_interpretation','context_only'].includes(r.evidence_type))throw Error('Unknown role, label or evidence type.');
 if(typeof r.reviewer!=='string'||!/^[A-Za-z0-9][A-Za-z0-9_.-]{1,47}$/.test(r.reviewer))throw Error('Use a reviewer identifier of 2–48 letters, digits, dots, dashes or underscores.');
 for(const [key,min,max] of [['rationale',10,4000],['evidence_reference',8,2000]])if(typeof r[key]!=='string'||r[key].trim().length<min||r[key].length>max)throw Error('Provide an evidence reference and meaningful rationale.');
 if(r.label==='plume_supported'&&r.evidence_type==='context_only')throw Error('RGB context alone cannot support a methane-plume label.');
 if(typeof r.record_id!=='string'||!/^[A-Za-z0-9_-]{8,80}$/.test(r.record_id)||!Number.isInteger(r.revision)||r.revision<1||r.revision>10000||typeof r.created_at!=='string'||!Number.isFinite(Date.parse(r.created_at)))throw Error('Invalid record identity, revision or timestamp.');
 if(r.scope!=='development')throw Error('These tasks remain development review.');
 return {...r};
}
export function latestReviews(records,id){
 const m=new Map();for(const r of records.filter(r=>r.task_id===id&&r.role==='review'))if(!m.has(r.reviewer)||r.revision>m.get(r.reviewer).revision)m.set(r.reviewer,r);return [...m.values()];
}
export function reviewState(records,id){
 const reviews=latestReviews(records,id),a=records.filter(a=>a.task_id===id&&a.role==='adjudication'&&a.based_on?.length===reviews.length&&reviews.length>=2&&reviews.every(r=>a.based_on.includes(r.record_id))&&!reviews.some(r=>r.reviewer===a.reviewer)).sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at))[0];
 const status=a?'adjudicated':!reviews.length?'unreviewed':reviews.length===1?'one_review':new Set(reviews.map(r=>r.label)).size===1?'agreement':'disagreement';
 return {status,reviewers:reviews.length,label:a?.label||(status==='agreement'?reviews[0].label:null),evaluation_ready:false};
}
const canonical=r=>JSON.stringify(Object.fromEntries(Object.keys(r).sort().map(k=>[k,r[k]])));
export function appendRecord(records,input,tasks){
 const r=validateRecord(input,tasks),old=records.find(x=>x.record_id===r.record_id);
 if(old){if(canonical(old)!==canonical(r))throw Error('Record identifier has different contents.');return records.slice();}
 const last=Math.max(0,...records.filter(x=>x.task_id===r.task_id&&x.reviewer===r.reviewer&&x.role===r.role).map(x=>x.revision));
 if(r.revision!==last+1)throw Error('Missing or conflicting revision.');
 if(r.role==='adjudication'){
  const reviews=latestReviews(records,r.task_id);
  if(reviews.length<2||reviews.some(x=>x.reviewer===r.reviewer)||!Array.isArray(r.based_on)||r.based_on.length!==reviews.length||!reviews.every(x=>r.based_on.includes(x.record_id)))throw Error('Adjudication needs two reviewers, a separate adjudicator and all current record references.');
 }
 return [...records,r];
}
export function importRecords(records,incoming,tasks){if(!Array.isArray(incoming)||incoming.length>10000)throw Error('Invalid or oversized ledger.');return incoming.reduce((next,r)=>appendRecord(next,r,tasks),records.slice());}
