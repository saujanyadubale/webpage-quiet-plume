export function point(data,method,budget,growth,exposure){return data.summaries.find(r=>r.method===method&&String(r.budget)===String(budget)&&r.growth===growth&&r.exposure===exposure)||null;}
export function trial(scene,method,budget,growth){return scene.trials.find(r=>r.method===method&&String(r.budget)===String(budget)&&r.growth===growth)||null;}
export function product(scene,method,budget,growth){return scene.products[`${method}__${budget}__${Number(growth)}`]||null;}
export function rate(n,d){return d?`${n}/${d} (${(100*n/d).toFixed(1)}%)`:'Undefined: no reference scenes';}
