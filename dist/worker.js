importScripts('model.js');
onmessage=({data:{rows,c,block,scenario}})=>{
 try{
 const paths=10000,months=480,stress=scenario==='adverse'?{equity:-.02,overlay:-.005,inflation:.02,cash:.01}:{};
 if(rows.length<block)throw Error('The selected sample is shorter than the block size.');
 let seed=42;function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 let horizons=[10,20,30,40],metricsH=horizons.map(()=>[]),values=Array.from({length:40},()=>new Float64Array(paths)),income=Array.from({length:40},()=>new Float64Array(paths));
 for(let p=0;p<paths;p++){
  let sample=[];while(sample.length<months){let k=Math.floor(rand()*(rows.length-block+1));for(let j=0;j<block&&sample.length<months;j++)sample.push(rows[k+j])}
  let z=simulate(sample,c,null,stress);
  for(let y=0;y<40;y++){values[y][p]=z[y*12+11].realValue;income[y][p]=z[y*12+11].real}
  horizons.forEach((y,j)=>metricsH[j].push(metrics(z.slice(0,y*12),c)));
  if(p%500===499)postMessage({progress:(p+1)/paths});
 }
 let qs=[.05,.25,.5,.75,.95];const quantile=(a,q)=>{let i=(a.length-1)*q,l=Math.floor(i);return a[l]+(a[Math.min(l+1,a.length-1)]-a[l])*(i-l)};
 function bands(sets){sets.forEach(a=>a.sort());return qs.map(q=>sets.map(a=>quantile(a,q)))}
 const summary=horizons.map((years,i)=>{let a=metricsH[i],avg=k=>a.reduce((s,x)=>s+Number(x[k]),0)/paths,median=k=>{let v=Float64Array.from(a,x=>x[k]);v.sort();return quantile(v,.5)};return {years,paths,preserve_nominal:avg('preserve'),preserve_real:avg('preserveReal'),depleted:avg('depleted'),unfunded:avg('unfunded'),all_9000_real:avg('all9'),all_9000_nominal:avg('all9Nom'),end_9000_real:avg('end9'),ever_9000_real:avg('ever9'),ending_real_p50:median('realEnd'),ending_monthly_net_p50:median('endingNet'),ending_real_net_p50:median('endingReal'),ending_value_p50:median('ending'),withdrawals_p50:median('total'),max_drawdown_p50:median('dd'),worst_income_cut_p50:median('worstCut'),cut_months_p50:median('cuts'),underwater_months_p50:median('recovery'),min_reserve_months_p50:median('minReserve'),emergency_probability:a.filter(x=>x.emergency>0).length/paths}});
 postMessage({done:true,summary,wealth:bands(values),income:bands(income),x:Array.from({length:40},(_,i)=>i+1)});
 }catch(e){postMessage({error:e.message})}
};
