/* Same monthly cash ledger as engine.py; browser RNG differs from NumPy. */
const MODELS={proxy:'Options-based proxy',actual:'Actual SPYI',hypothetical:'Hypothetical 12% model',schd:'SCHD',qqqi:'Actual QQQI',mix:'Actual SPYI + QQQI (50/50)'};
const liveAssets=['actual','qqqi','schd'];
function fit(rows,c,start,end){const available=(r,a)=>Number.isFinite(r[a])&&(!liveAssets.includes(a)||Number.isFinite(r[a+'_dist']));return rows.filter(r=>(!start||r.month>=start)&&(!end||r.month<=end)&&Number.isFinite(r.ivv)&&Number.isFinite(r.inflation)&&Number.isFinite(r.cash)&&(!c.income||(c.asset==='mix'?available(r,'actual')&&available(r,'qqqi'):available(r,c.asset)))&&(!c.bond||Number.isFinite(r.bond)))}
function payoutRate(r,asset,c){return liveAssets.includes(asset)?(r[asset+'_dist']||0):c.yield/12}
function estimateBudget(c,h,rows,t){
 if(c.spending==='actualVariable' && (c.asset==='mix'||liveAssets.includes(c.asset)) && t>0){
  const prior=rows.slice(Math.max(0,t-3),t),a=c.asset==='mix'?'actual':c.asset;
  const mean=asset=>prior.reduce((sum,r)=>sum+payoutRate(r,asset,c),0)/prior.length;
  return (h[0]*mean(a)+h[4]*mean('qqqi'))*(1-c.retain);
 }
 if(c.spending==='variable'||c.spending==='actualVariable')return (h[0]+h[4])*c.yield*(1-c.retain)/12;
 return null;
}
function plan(c){return c.initial*c.income*c.yield*(1-c.retain)/12}
function simulate(rows,c,external=null,stress={}) {
 const mixed=c.asset==='mix',a=mixed?'actual':c.asset,w=[c.income*(mixed?.5:1),1-c.income-c.cash-(c.bond||0),c.bond||0,c.cash,c.income*(mixed?.5:0)], riskIndices=[0,1,2,4], cost=c.cost/10000;
 let h=w.map(x=>x*c.initial),inf=1,budget=0,peak=c.initial,twr=1,twrPeak=1,lastValue=c.initial,lastNet=null,lastReal=null,cum=0,realCum=0;
 let out=[];
 for(let t=0;t<rows.length;t++){
  let r=rows[t],fee=0;
  if(t%c.frequency===0){
   let total=h.reduce((a,b)=>a+b,0),post=total;
   for(let k=0;k<8;k++){let turnover=0;for(let j of riskIndices)turnover+=Math.abs(post*w[j]-h[j]);post=Math.max(0,total-cost*turnover)}
   fee=total-post;h=w.map(x=>x*post);
   budget=estimateBudget(c,h,rows,t)??c.fixed*(c.spending==='real'?inf:1);
  }
  if(external)budget=external[t];
  let start=h.slice(),eq=(stress.equity||0)/12,over=(stress.overlay||0)/12;
  let inc=start[0]?(r[a]+eq+over):0, qret=start[4]?(r.qqqi+eq+over):0, dist1=start[0]*payoutRate(r,a,c),dist2=start[4]*payoutRate(r,'qqqi',c),dist=dist1+dist2,
   cashInt=start[3]*(r.cash+(stress.cash||0)/12),dt=dist*c.distTax,it=Math.max(0,cashInt)*c.intTax;
  h[0]=Math.max(0,start[0]*(1+inc)-dist1);h[4]=Math.max(0,start[4]*(1+qret)-dist2);h[1]=start[1]*(1+r.ivv+eq);h[2]=start[2]*(1+(r.bond||0));h[3]=start[3]+cashInt+dist-dt-it;
  let shortage=Math.max(0,budget-h[3]),risk=h[0]+h[1]+h[2]+h[4],sale=Math.min(risk,shortage/(1-cost)),ratio=risk?sale/risk:0;
  for(let j of riskIndices)h[j]*=1-ratio;h[3]+=sale*(1-cost);fee+=sale*cost;
  let withdraw=Math.min(budget,Math.max(0,h[3]));h[3]-=withdraw;
  let value=h.reduce((a,b)=>a+b,0),net=withdraw*(1-c.wdTax);inf*=1+r.inflation+(stress.inflation||0)/12;let real=net/inf;
  twr*=lastValue>0?(value+withdraw)/lastValue:1;peak=Math.max(peak,value);twrPeak=Math.max(twrPeak,twr);
  cum+=withdraw;realCum+=real;
  out.push({month:r.month,value,realValue:value/inf,budget,withdraw,net,real,distribution:dist,distribution1:dist1,distribution2:dist2,income1:h[0],income2:h[4],reserve:h[3],coverage:budget?h[3]/budget:0,dd:value/peak-1,twrDD:twr/twrPeak-1,twr,cum,realCum,cut:lastNet>0?Math.max(0,1-net/lastNet):0,realCut:lastReal>0?Math.max(0,1-real/lastReal):0,emergency:sale>1e-6,unfunded:budget-withdraw,tax:dt+it+withdraw*c.wdTax,fee});
  lastValue=value;lastNet=net;lastReal=real;
 }
 return out;
}
function metrics(z,c){
 if(!z.length)return null;
 let l=z[z.length-1],n=z.length,mean=k=>z.reduce((s,x)=>s+x[k],0)/n, sum=k=>z.reduce((s,x)=>s+x[k],0);
 let all=k=>z.every(k),any=k=>z.some(k),longest=fn=>{let best=0,run=0;for(let row of z){run=fn(row)?run+1:0;best=Math.max(best,run)}return best},init=(['variable','actualVariable'].includes(c.spending)?plan(c):c.fixed)*(1-c.wdTax);
 return {ending:l.value,realEnd:l.realValue,endingNet:l.net,endingReal:l.real,wealthCagr:(l.value/c.initial)**(12/n)-1,investmentCagr:l.twr**(12/n)-1,total:l.cum,grossDistributions:sum('distribution'),averageDistribution:mean('distribution'),endingDistribution:l.distribution,realWithdraw:l.realCum,meanNet:mean('net'),meanReal:mean('real'),dd:Math.min(...z.map(x=>x.dd)),twrDD:Math.min(...z.map(x=>x.twrDD)),worstCut:Math.max(...z.map(x=>x.cut)),worstRealCut:Math.max(...z.map(x=>x.realCut)),cuts:z.filter(x=>x.cut>1e-6).length,monthsBelow:z.filter(x=>x.net<init-1e-6).length,longestBelow:longest(x=>x.net<init-1e-6),recovery:longest(x=>x.dd< -1e-8),minReserve:Math.min(...z.map(x=>x.coverage)),emergency:z.filter(x=>x.emergency).length,depleted:any(x=>x.value<1),unfunded:any(x=>x.unfunded>1),preserve:l.value>=c.initial,preserveReal:l.realValue>=c.initial,all9:all(x=>x.real>=9000),all9Nom:all(x=>x.net>=9000),end9:l.real>=9000,ever9:any(x=>x.real>=9000),tax:sum('tax'),fees:sum('fee')};
}
if(typeof module!=='undefined')module.exports={simulate,fit,metrics,plan};
