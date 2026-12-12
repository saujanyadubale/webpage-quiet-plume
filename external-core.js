export const variantName=v=>({mf:'MF',wmf:'Wide-window MF',mag1c:'MAG1C'}[v.split('__')[0]]||v)+(v.endsWith('__raw')?' · raw':' · cross opening');
export function operatingPoint(results,variant,budget){return results.summaries.find(r=>r.variant===variant&&r.budget===Number(budget))||null;}
export function tilePoint(results,id,variant,budget){return results.trials.find(r=>r.split==='evaluation'&&r.id===id&&r.variant===variant&&r.budget===Number(budget))||null;}
export function formatRate(n,d){return Number.isInteger(n)&&Number.isInteger(d)&&d>0?`${n} / ${d} (${(100*n/d).toFixed(1)}%)`:'Unavailable';}
