export function operatingPoint(data,method,budget,cohort='all_viewed_v09'){
 return data.summaries.find(r=>r.method===method&&r.budget===Number(budget)&&r.cohort===cohort)||null;
}
export function maskProduct(example,method,budget){const n=Number(budget);if(!Number.isFinite(n))return null;return example.products[method+'__'+String(n)]||(n===0?example.products[method+'__0.0']:null)||null;}
export function windArrow(u,v,length=35){const speed=Math.hypot(u,v);return speed>0&&Number.isFinite(speed)?{dx:length*u/speed,dy:-length*v/speed,speed}:null;}
export function fraction(n,d){return d?`${n}/${d} (${(100*n/d).toFixed(1)}%)`:'Unavailable';}
