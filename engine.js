/* Browser-local diagnostic engine. Formulas mirror the Python package. */
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const clip=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
const median=a=>{const b=[...a].sort((x,y)=>x-y),k=Math.floor(b.length/2);return b.length%2?b[k]:(b[k-1]+b[k])/2;};
function design(w,degree){return w.map(v=>{const x=(v-2300)/150;return degree===0?[1]:degree===1?[1,x]:[1,x,(3*x*x-1)/2];});}
function leastSquares(a,b){
 const m=a.length,n=a[0].length,q=[],r=Array.from({length:n},()=>Array(n).fill(0));
 for(let j=0;j<n;j++){
  let v=a.map(row=>row[j]);
  for(let pass=0;pass<2;pass++)for(let i=0;i<j;i++){const p=dot(q[i],v);r[i][j]+=p;v=v.map((x,k)=>x-p*q[i][k]);}
  r[j][j]=Math.sqrt(dot(v,v));if(r[j][j]<1e-12)throw Error('The spectral model is rank-deficient.');
  q.push(v.map(x=>x/r[j][j]));
 }
 const x=q.map(col=>dot(col,b));
 for(let i=n-1;i>=0;i--){for(let j=i+1;j<n;j++)x[i]-=r[i][j]*x[j];x[i]/=r[i][i];}
 return x;
}
const matvec=(a,b)=>a.map(row=>dot(row,b));
export function fitSpectrum(w,y,t,degree=1){
 if(![0,1,2].includes(degree))throw Error('Choose a constant, linear or quadratic continuum.');
 if(w.length<degree+4)throw Error('Too few usable finite channels.');
 const p=design(w,degree),tc=leastSquares(p,t),rt=t.map((x,i)=>x-dot(p[i],tc)),info=dot(rt,rt),total=dot(t,t);
 if(total<=1e-24||info/total<1e-8)throw Error('The methane pattern is indistinguishable from this continuum.');
 const a0=dot(rt,y)/info,amplitude=Math.max(0,a0),co=leastSquares(p,y.map((v,i)=>v-amplitude*t[i]));
 const nul=leastSquares(p,y),prediction=matvec(p,co).map((v,i)=>v+amplitude*t[i]),np=matvec(p,nul);
 const sse=y.reduce((s,v,i)=>s+(v-prediction[i])**2,0),sse0=y.reduce((s,v,i)=>s+(v-np[i])**2,0);
 return {amplitude,unconstrained_amplitude:a0,continuum:co,null_continuum:nul,prediction,null_prediction:np,fit_gain:sse0<1e-20?0:clip(1-sse/sse0),sse,null_sse:sse0,template_information_fraction:info/total,channels:w.length};
}
function predict(fit,w,t,degree){const p=design(w,degree);return [matvec(p,fit.continuum).map((v,i)=>v+fit.amplitude*t[i]),matvec(p,fit.null_continuum)];}
export function templateFor(w,reference){
 const last=reference.length-1,scale=Math.max(...reference.map(x=>Math.abs(x[1])));
 return w.map(v=>{if(!Number.isFinite(v)||v<reference[0][0]||v>reference[last][0])throw Error('Wavelength outside the reference range.');let k=0;while(k<last&&reference[k+1][0]<v)k++;if(k===last)return reference[last][1]/scale;const a=(v-reference[k][0])/(reference[k+1][0]-reference[k][0]);return (reference[k][1]*(1-a)+reference[k+1][1]*a)/scale;});
}
export function analyze(w,c,b,{degree=1,template,quality=null,names=null}={}){
 if(![0,1,2].includes(degree))throw Error('Continuum degree must be 0, 1 or 2.');
 if(!Array.isArray(w)||w.length>5000||w.some((v,i)=>!Number.isFinite(v)||i>0&&v<=w[i-1]))throw Error('Wavelengths must be finite, unique and strictly increasing (maximum 5,000 rows).');
 if(c.length!==w.length||!b.length||b.length>12||b.some(a=>a.length!==w.length))throw Error('Use one candidate and 1–12 equally sized reference spectra.');
 if(!template||template.length!==w.length||template.some(v=>!Number.isFinite(v)))throw Error('Invalid reference template.');
 if(quality&&quality.length!==w.length)throw Error('Quality mask has the wrong shape.');
 const good=w.map((_,i)=>Number.isFinite(c[i])&&c[i]>0&&b.every(a=>Number.isFinite(a[i])&&a[i]>0)&&(!quality||Number.isFinite(quality[i])&&quality[i]>0));
 const full=w.map((v,i)=>good[i]&&v>=2150&&v<=2450),fit=w.map((v,i)=>good[i]&&v>=2150&&v<=2300),check=w.map((v,i)=>good[i]&&v>=2330&&v<=2450);
 const subset=(a,m)=>a.filter((_,i)=>m[i]);
 if(full.filter(Boolean).length<12||fit.filter(Boolean).length<degree+4||check.filter(Boolean).length<6)throw Error('Insufficient usable channels: need 12 overall, degree+4 in 2150–2300 nm, and 6 in 2330–2450 nm.');
 const results=b.map((ref,j)=>{
  const y=w.map((_,i)=>good[i]?Math.log(c[i])-Math.log(ref[i]):0);
  const whole=fitSpectrum(subset(w,full),subset(y,full),subset(template,full),degree),trained=fitSpectrum(subset(w,fit),subset(y,fit),subset(template,fit),degree);
  const [pred,nul]=predict(trained,subset(w,check),subset(template,check),degree),obs=subset(y,check);
  const mse=mean(obs.map((x,i)=>(x-pred[i])**2)),mse0=mean(obs.map((x,i)=>(x-nul[i])**2));
  const [fullPrediction,fullNull]=predict(whole,w,template,degree),[trainedPrediction,trainedNull]=predict(trained,w,template,degree);
  return {name:names?.[j]||`Reference ${j+1}`,full:whole,trained,heldout_gain:mse0<1e-20?0:1-mse/mse0,heldout_mse:mse,heldout_null_mse:mse0,log_ratio:y.map((v,i)=>good[i]?v:null),full_prediction:fullPrediction,full_null_prediction:fullNull,trained_prediction:trainedPrediction,trained_null_prediction:trainedNull};
 });
 const amps=results.map(r=>r.full.amplitude),med=median(amps),span=(Math.max(...amps)-Math.min(...amps))/Math.max(med,1e-8);
 const fullScore=mean(results.map(r=>r.full.fit_gain)),ensemble=Math.min(...results.map(r=>r.full.fit_gain)),withheld=mean(results.map(r=>clip(r.heldout_gain)));
 const warnings=[];
 const excluded=good.filter(v=>!v).length;if(excluded)warnings.push(`${excluded} channels excluded by quality, nonfinite or nonpositive values; one common mask used across references.`);
 if(b.length===1)warnings.push('Only one reference: background sensitivity is untested.');
 if(Math.min(...results.map(r=>r.trained.template_information_fraction))<.05)warnings.push('Less than 5% of the training-window template information survives this continuum model; weak signals may be difficult to identify.');
 if(span>.75)warnings.push('Estimated template amplitude changes substantially with reference choice.');
 if(results.some(r=>r.heldout_gain<0))warnings.push('The fitted methane component worsens withheld-wavelength prediction for at least one reference.');
 const status=fullScore<.02||med<1e-8?'no_positive_pattern':b.length>=2&&ensemble>=.1&&withheld>=.05&&span<=.75?'pattern_consistent':'model_sensitive';
 return {schema_version:'0.2',degree,wavelength_nm:w,template,usable:good,fit_mask:fit,prediction_mask:check,reference_results:results,scores:{full_fit:fullScore,background_ensemble:ensemble,heldout_prediction:withheld,combined:Math.min(ensemble,withheld)},amplitude_median:med,amplitude_relative_span:span,status,warnings,units:'relative reference-template amplitude; not ppm-m',interpretation:'Diagnostic model agreement. Not a calibrated probability or independent chemical confirmation.'};
}
export function parseCSV(text){
 if(text.length>2000000)throw Error('CSV exceeds the 2 MB limit.');
 const rows=[];let row=[],field='',quoted=false;
 text=text.replace(/^\uFEFF/,'');
 for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){field+='"';i++;}else quoted=!quoted;}else if(c===','&&!quoted){row.push(field);field='';}else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;row.push(field);if(row.some(x=>x!==''))rows.push(row);row=[];field='';}else field+=c;}
 if(quoted)throw Error('CSV has an unclosed quoted field.');if(field!==''||row.length){row.push(field);rows.push(row);}
 if(rows.length<2||rows.length>5001)throw Error('CSV must contain 1–5,000 data rows.');
 const headers=rows.shift().map(s=>s.trim()),wi=headers.indexOf('wavelength_nm'),ci=headers.indexOf('candidate');
 const bi=headers.map((v,i)=>v==='background'||v.startsWith('background_')?i:-1).filter(i=>i>=0),qi=headers.indexOf('quality');
 if(wi<0||ci<0||!bi.length)throw Error('Required columns: wavelength_nm, candidate, and background (or background_NAME).');
 if(new Set(headers).size!==headers.length)throw Error('CSV column names must be unique.');
 const column=i=>rows.map((r,k)=>{if(r.length!==headers.length||r[i].trim()==='')throw Error(`Missing value or inconsistent columns on row ${k+2}.`);const s=r[i].trim(),v=Number(s);if(Number.isNaN(v)&&!/^nan$/i.test(s))throw Error(`Nonnumeric value on row ${k+2}.`);return v;});
 return {wavelength_nm:column(wi),candidate:column(ci),backgrounds:bi.map(column),quality:qi<0?null:column(qi),names:bi.map(i=>headers[i])};
}
