// Adversaria: deterministic adversarial subnet simulation.
// Miners produce quality, validators set weights, Yuma-style consensus
// clips and normalizes, emissions follow stake-weighted consensus.
export function rng(seed){let s=seed>>>0;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};}

export function simulate({miners=24,validators=12,rounds=60,seed=42,attack=null}={}){
  const rand=rng(seed);
  const skill=Array.from({length:miners},()=>0.3+rand()*0.7);
  const stake=Array.from({length:validators},()=>0.5+rand()*2);
  const stakeSum=stake.reduce((a,b)=>a+b,0);
  const colluders=new Set(attack?.type==='collusion'?[0,1,2,3]:[]);
  const sybils=attack?.type==='sybil'?Math.floor(miners/3):0;
  let emissions=new Array(miners).fill(0);
  const history=[];
  for(let r=0;r<rounds;r++){
    const quality=skill.map((s,i)=>Math.max(0,Math.min(1,s+(rand()-0.5)*0.12)));
    if(sybils)for(let i=0;i<sybils;i++)quality[miners-1-i]=quality[0];
    const weights=stake.map((_,v)=>{
      const w=quality.map((q,i)=>{
        let score=Math.max(0.01,q+(rand()-0.5)*0.08);
        if(colluders.has(i)&&v<4)score=Math.min(1,score+0.55);
        if(attack?.type==='weightcopy'&&v>=validators-3)score=quality[i]; // copies honest median below
        return score;
      });
      const sum=w.reduce((a,b)=>a+b,0);
      return w.map(x=>x/sum);
    });
    if(attack?.type==='weightcopy'){
      for(let v=validators-3;v<validators;v++)weights[v]=[...weights[0]];
    }
    // consensus: stake-weighted median approximation via weighted mean clipped at kappa quantile
    const consensus=Array.from({length:miners},(_,i)=>{
      const pairs=weights.map((w,v)=>[w[i],stake[v]/stakeSum]).sort((a,b)=>a[0]-b[0]);
      let acc=0;for(const[val,wt]of pairs){acc+=wt;if(acc>=0.5)return val;}
      return pairs[pairs.length-1][0];
    });
    const clipped=weights.map(w=>w.map((x,i)=>Math.min(x,consensus[i]*1.15+1e-9)));
    const incentive=Array.from({length:miners},(_,i)=>
      clipped.reduce((sum,w,v)=>sum+w[i]*(stake[v]/stakeSum),0));
    const total=incentive.reduce((a,b)=>a+b,0);
    const roundEmission=incentive.map(x=>x/total);
    emissions=emissions.map((e,i)=>e+roundEmission[i]/rounds);
    history.push({round:r,quality,consensus,incentive:roundEmission,weights});
  }
  return {skill,stake,emissions,history,colluders:[...colluders],sybils};
}

export function detect(result){
  const {history,emissions}=result;
  const last=history[history.length-1];
  const findings=[];
  // weight copying: validator weight vectors near-identical
  for(let a=0;a<last.weights.length;a++)for(let b=a+1;b<last.weights.length;b++){
    const dist=Math.sqrt(last.weights[a].reduce((s,x,i)=>s+(x-last.weights[b][i])**2,0));
    if(dist<1e-9)findings.push({type:'weight-copy',validators:[a,b],distance:dist,severity:'high'});
  }
  // collusion: emission share far above quality share
  const qSum=last.quality.reduce((a,b)=>a+b,0);
  emissions.forEach((e,i)=>{
    const fair=last.quality[i]/qSum;
    if(e>fair*1.3&&e>0.04)findings.push({type:'emission-skew',miner:i,emission:e,fairShare:fair,ratio:e/fair,severity:e>fair*1.8?'high':'medium'});
  });
  // sybil: identical quality traces
  const traces=result.history[0].quality.map((_,i)=>result.history.map(h=>h.quality[i].toFixed(6)).join(','));
  const seen=new Map();
  traces.forEach((t,i)=>{if(seen.has(t))findings.push({type:'sybil-clone',miners:[seen.get(t),i],severity:'high'});else seen.set(t,i);});
  // collusion affinity: validators consistently overweighting same miners vs consensus
  const affinity=new Array(last.quality.length).fill(0);
  for(const h of history)for(let v=0;v<h.weights.length;v++)for(let i=0;i<h.quality.length;i++)
    if(h.weights[v][i]>h.consensus[i]*1.6)affinity[i]+=1;
  affinity.forEach((count,i)=>{
    if(count>history.length*1.5)findings.push({type:'collusion-affinity',miner:i,overweightRounds:count,severity:'high'});
  });
  // gini of emissions
  const sorted=[...emissions].sort((a,b)=>a-b);const n=sorted.length;
  const gini=(2*sorted.reduce((s,x,i)=>s+(i+1)*x,0))/(n*sorted.reduce((a,b)=>a+b,0))-(n+1)/n;
  return {findings,gini,topMiner:emissions.indexOf(Math.max(...emissions))};
}

export function report(seed=42){
  const honest=simulate({seed});
  const attacks=['collusion','sybil','weightcopy'].map(type=>{
    const r=simulate({seed,attack:{type}});
    return {type,...detect(r),emissions:r.emissions};
  });
  return {honest:{...detect(honest),emissions:honest.emissions},attacks};
}

// Deep polish: attack economics and defense recommendation.
export function economics(result, honest){
  const gain=result.emissions.reduce((sum,e,i)=>sum+Math.max(0,e-honest.emissions[i]),0);
  return {emissionGainShare:gain, giniDelta:detect(result).gini-detect(honest).gini};
}
export function defense(findings){
  const types=new Set(findings.map(f=>f.type));
  const out=[];
  if(types.has('weight-copy'))out.push('Penalize near-identical weight vectors and require commit-reveal weight submission.');
  if(types.has('sybil-clone'))out.push('Require proof of distinct work per UID and cap emissions per identical output trace.');
  if(types.has('collusion-affinity'))out.push('Rotate validator-miner assignment and audit persistent overweighting versus consensus.');
  if(!out.length)out.push('No gaming detected. Keep monitoring with fresh seeds.');
  return out;
}
