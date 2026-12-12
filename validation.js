import {appendRecord,importRecords,latestReviews,reviewState} from './review-core.js';
import {decodeQuality} from './quality-core.js';
const $=id=>document.getElementById(id),sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const download=(name,data)=>{const u=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};
export function initValidation({registry,quality,onQuality,onScene}){
 const tasks=registry.tasks.map(t=>({...t,protocol_sha256:registry.protocol_sha256})),key='spectral-evidence:reviews:'+registry.protocol_sha256;
 let records=[],selected=tasks[0],revealed=false;
 const message=(t,error=false)=>{$('review-message').textContent=t;$('review-message').classList.toggle('error',error);};
 const option=(label,value)=>{const e=document.createElement('option');e.textContent=label;e.value=value;return e;};
 try{const old=localStorage.getItem(key);if(old)records=importRecords([],JSON.parse(old),tasks);}catch(e){message('Saved ledger could not be loaded: '+e.message,true);}
 tasks.forEach((t,i)=>$('review-task').append(option(`${i+1} · ${t.scene.match(/\d{8}T\d{6}/)[0]} · row ${Math.round(t.row)}, column ${Math.round(t.column)}`,t.task_id)));
 function persist(){try{localStorage.setItem(key,JSON.stringify(records));message('Saved in this browser. Export the ledger to retain or transfer it.');}catch{message('Retained in memory; browser storage unavailable. Export the ledger now.',true);}}
 function registryTable(){
  $('validation-quality').textContent=quality.size+' / 12';const filter=$('validation-role').value,table=document.createElement('table'),head=document.createElement('thead'),tr=document.createElement('tr');
  for(const title of ['Acquisition','Role / geographic group','Official quality','Source']){const th=document.createElement('th');th.textContent=title;tr.append(th);}head.append(tr);table.append(head);const body=document.createElement('tbody');
  for(const s of registry.scenes.filter(s=>filter==='all'||s.role===filter)){
   const tr=document.createElement('tr'),cells=Array.from({length:4},()=>document.createElement('td'));
   cells[0].textContent=s.scene.match(/\d{8}T\d{6}/)[0];cells[1].textContent=(s.role==='metadata_reserve'?'Metadata reserve':s.role==='development'?'Development':'Unresolved')+' · '+s.spatial_group.match(/\d{8}T\d{6}/)[0];cells[2].textContent=quality.has(s.scene)?`${quality.get(s.scene).usable.toLocaleString()} / ${quality.get(s.scene).bytes.length.toLocaleString()} pixels usable; imported this session`:'Unknown · matching mask not ingested';
   if(s.official_mask_url){const a=document.createElement('a');a.href=s.official_mask_url;a.textContent='NASA MASK001';a.target='_blank';a.rel='noreferrer';cells[3].append(a);}
   if(s.exposed){const b=document.createElement('button');b.className='text-button';b.textContent='Open observation';b.addEventListener('click',()=>onScene(s.scene));cells[3].append(b);}tr.append(...cells);body.append(tr);
  }table.append(body);$('validation-registry').replaceChildren(table);
 }
 function render(){
  const states=tasks.map(t=>reviewState(records,t.task_id));$('review-progress').textContent=['unreviewed','one_review','agreement','disagreement','adjudicated'].map(s=>states.filter(r=>r.status===s).length+' '+s.replaceAll('_',' ')).join(' · ')+'. All 186 tasks remain development data.';
  const state=reviewState(records,selected.task_id);$('review-state').textContent=state.status.replaceAll('_',' ')+' · '+state.reviewers+' distinct current reviewers';$('review-records').replaceChildren();
  if(revealed)for(const r of records.filter(r=>r.task_id===selected.task_id)){const p=document.createElement('p');p.textContent=`${r.reviewer} · ${r.role} revision ${r.revision} · ${r.label}\n${r.rationale}\nEvidence: ${r.evidence_reference}`;$('review-records').append(p);}
 }
 function choose(){
  selected=tasks.find(t=>t.task_id===$('review-task').value)||tasks[0];revealed=false;$('review-reveal').textContent='Reveal recorded reviews';$('review-label').value='uncertain';$('review-role').value='review';$('review-evidence-type').value='context_only';$('review-rationale').value='';$('review-evidence').value='';
  $('review-image').src='assets/images/'+selected.case_id+'.jpg';$('review-source').textContent=`${selected.scene} · native row ${selected.row.toFixed(1)}, column ${selected.column.toFixed(1)}. Source bundle SHA-256: ${selected.source_bundle_sha256}. RGB crop boundary is not the target mask.`;
  $('review-quality-state').textContent=quality.has(selected.scene)?'Official mask loaded. Historical spectra and detector maps have not been rerun with it.':'Official quality unknown. RGB context cannot establish methane presence or absence.';
  message('No expert judgments are prefilled. Record evidence and uncertainty; export to retain or transfer your ledger.');render();
 }
 $('review-task').addEventListener('change',choose);$('review-reveal').addEventListener('click',()=>{revealed=!revealed;$('review-reveal').textContent=revealed?'Hide recorded reviews':'Reveal recorded reviews';render();});$('review-open-scene').addEventListener('click',()=>onScene(selected.scene));
 $('review-next').addEventListener('click',()=>{const id=$('reviewer-id').value.trim(),start=tasks.indexOf(selected),next=Array.from({length:tasks.length},(_,i)=>tasks[(start+i+1)%tasks.length]).find(t=>!latestReviews(records,t.task_id).some(r=>r.reviewer===id));if(next){$('review-task').value=next.task_id;choose();}else message('This reviewer has a record for every task.');});
 $('review-save').addEventListener('click',()=>{try{
  const reviewer=$('reviewer-id').value.trim(),role=$('review-role').value,previous=records.filter(r=>r.task_id===selected.task_id&&r.reviewer===reviewer&&r.role===role);
  const r={record_id:crypto.randomUUID(),task_id:selected.task_id,source_bundle_sha256:selected.source_bundle_sha256,protocol_sha256:registry.protocol_sha256,reviewer,role,revision:Math.max(0,...previous.map(r=>r.revision))+1,created_at:new Date().toISOString(),label:$('review-label').value,evidence_type:$('review-evidence-type').value,evidence_reference:$('review-evidence').value.trim(),rationale:$('review-rationale').value.trim(),scope:'development',recorded_reviews_revealed:revealed,official_quality_sha256:quality.get(selected.scene)?.record.source_file_sha256||null,based_on:role==='adjudication'?latestReviews(records,selected.task_id).map(r=>r.record_id):[]};
  records=appendRecord(records,r,tasks);persist();render();
 }catch(e){message(e.message,true);}});
 $('review-export').addEventListener('click',()=>download('spectral-evidence-development-reviews-v0.6.json',{schema:'spectral-evidence-review-ledger-v1',protocol_sha256:registry.protocol_sha256,scope:'development',records,summary:tasks.map(t=>({task_id:t.task_id,...reviewState(records,t.task_id)}))}));
 $('review-import').addEventListener('change',async()=>{try{const file=$('review-import').files[0];if(!file)return;if(file.size>10000000)throw Error('Ledger exceeds 10 MB.');const value=JSON.parse(await file.text());if(value.schema!=='spectral-evidence-review-ledger-v1'||value.protocol_sha256!==registry.protocol_sha256||value.scope!=='development')throw Error('Ledger schema, protocol or scope mismatch.');records=importRecords(records,value.records,tasks);persist();render();}catch(e){message('Import stopped: '+e.message,true);}finally{$('review-import').value='';}});
 $('quality-import').addEventListener('change',async()=>{try{const file=$('quality-import').files[0];if(!file)return;if(file.size>20000000)throw Error('Quality file exceeds 20 MB.');const r=JSON.parse(await file.text()),s=registry.scenes.find(s=>s.scene===r.scene&&s.exposed),q=await decodeQuality(r,s,sha);quality.set(r.scene,q);registryTable();choose();onQuality();$('quality-message').textContent=`Loaded ${r.scene}: ${q.usable.toLocaleString()} / ${q.bytes.length.toLocaleString()} pixels pass quality. New target/reference extraction is screened; historical products are unchanged.`;}catch(e){$('quality-message').textContent='Quality import stopped: '+e.message;}finally{$('quality-import').value='';}});
 $('validation-role').addEventListener('change',registryTable);registryTable();choose();
}
