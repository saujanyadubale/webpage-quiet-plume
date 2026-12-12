export function withinCutout(rect,meta){
 return !!rect&&Number.isInteger(rect.r0)&&Number.isInteger(rect.r1)&&Number.isInteger(rect.c0)&&Number.isInteger(rect.c1)&&rect.r1>=rect.r0&&rect.c1>=rect.c0&&rect.r0>=meta.origin_row&&rect.c0>=meta.origin_column&&rect.r1<meta.origin_row+meta.rows&&rect.c1<meta.origin_column+meta.columns;
}
export function extractNativeROI(values,meta,rect,maxReferences=384,officialQuality=null){
 if(!withinCutout(rect,meta))throw Error('The entire selection must be inside the cyan radiance cutout.');
 if(values.length!==meta.rows*meta.columns*meta.bands)throw Error('Radiance cube length does not match its metadata.');
 if(officialQuality!==null&&(officialQuality.length!==meta.rows*meta.columns||Array.from(officialQuality).some(v=>v!==0&&v!==1)))throw Error('Official quality mask has a different cutout grid or invalid values.');
 const target=[],near=[],far=[];
 for(let r=0;r<meta.rows;r++)for(let c=0;c<meta.columns;c++){
  const index=(r*meta.columns+c)*meta.bands;let valid=officialQuality===null||officialQuality[r*meta.columns+c]===1;
  for(let b=0;b<meta.bands;b++)if(!Number.isFinite(values[index+b])||values[index+b]<=0){valid=false;break;}
  if(!valid)continue;
  const row=r+meta.origin_row,column=c+meta.origin_column;
  if(row>=rect.r0&&row<=rect.r1&&column>=rect.c0&&column<=rect.c1){target.push(index);continue;}
  const dr=Math.max(rect.r0-row,0,row-rect.r1),dc=Math.max(rect.c0-column,0,column-rect.c1),d=Math.hypot(dr,dc);
  if(d>=4&&d<12)near.push(index);else if(d>=12&&d<28)far.push(index);
 }
 if(!target.length)throw Error('No pixels pass the common radiance mask inside this selection.');
 const means=indices=>{
  const selected=indices.length>maxReferences?Array.from({length:maxReferences},(_,i)=>indices[Math.floor(i*indices.length/maxReferences)]):indices;
  const result=Array(meta.bands).fill(0);for(const index of selected)for(let b=0;b<meta.bands;b++)result[b]+=values[index+b]/selected.length;
  return {mean:result,count:selected.length,indices:selected};
 };
 // Retain all target pixels. Reference subsampling uses a deterministic row-major stride.
 const candidate=Array(meta.bands).fill(0);for(const index of target)for(let b=0;b<meta.bands;b++)candidate[b]+=values[index+b]/target.length;
 const pools=[{name:'Local 4–12 px annulus',indices:near},{name:'Local 12–28 px annulus',indices:far}].filter(p=>p.indices.length>=6);
 if(pools.length<2)throw Error('Both local reference annuli need at least six valid pixels. Try a smaller or more central rectangle.');
 const refs=pools.map(p=>means(p.indices));
 return {wavelength_nm:meta.wavelength_nm,fwhm_nm:meta.fwhm_nm,candidate,backgrounds:refs.map(r=>r.mean),names:pools.map(p=>p.name),sample_counts:[target.length,...refs.map(r=>r.count)],
  extraction:{rectangle:rect,source_cutout_sha256:meta.sha256,target_pixels:target.map(i=>i/meta.bands),reference_pixels:refs.map(r=>r.indices.map(i=>i/meta.bands)),reference_rule:'Distances to rectangle; 4–12 px and 12–28 px. At most 384 reference pixels per annulus, deterministic row-major stride. These backgrounds are not verified gas-free.'}};
}
