// Live mainnet metagraph analysis. Data: free Taoswap API, no key.
const cache=new Map();
export async function fetchMetagraph(netuid, fetchFn=fetch){
  const hit=cache.get(netuid);
  if(hit&&Date.now()-hit.at<60000)return hit.data;
  const res=await fetchFn(`https://api.taoswap.org/metagraph/${netuid}/`,{headers:{accept:'application/json'}});
  if(!res.ok)throw new Error(`metagraph ${netuid} HTTP ${res.status}`);
  const data=await res.json();
  cache.set(netuid,{at:Date.now(),data});
  return data;
}
export function analyzeMetagraph(data){
  const neurons=data.neurons||[];
  const validators=neurons.filter(n=>n.is_validator);
  const miners=neurons.filter(n=>!n.is_validator);
  const totalEmission=neurons.reduce((s,n)=>s+(n.emission_tao||0),0);
  const sorted=[...neurons].sort((a,b)=>(b.emission_tao||0)-(a.emission_tao||0));
  const top10=sorted.slice(0,10).reduce((s,n)=>s+(n.emission_tao||0),0);
  const totalStake=neurons.reduce((s,n)=>s+(n.stake||0),0);
  const topValidator=[...validators].sort((a,b)=>(b.stake||0)-(a.stake||0))[0];
  const inactive=neurons.filter(n=>(n.emission_tao||0)===0&&(n.incentive||0)===0);
  const findings=[];
  if(totalEmission>0&&top10/totalEmission>0.8)findings.push({type:'emission-concentration',severity:'medium',detail:`Top 10 neurons take ${(top10/totalEmission*100).toFixed(1)}% of emission`});
  if(topValidator&&totalStake>0&&topValidator.stake/totalStake>0.35)findings.push({type:'validator-dominance',severity:'high',detail:`Top validator holds ${(topValidator.stake/totalStake*100).toFixed(1)}% of stake`});
  if(neurons.length&&inactive.length/neurons.length>0.6)findings.push({type:'inactive-majority',severity:'low',detail:`${inactive.length} of ${neurons.length} neurons earn nothing`});
  const divergent=neurons.filter(n=>Math.abs((n.incentive||0)-(n.consensus||0))>0.25);
  if(divergent.length)findings.push({type:'incentive-consensus-divergence',severity:'medium',detail:`${divergent.length} neurons diverge incentive vs consensus by over 0.25`});
  return {subnet:data.subnet,neurons:neurons.length,validators:validators.length,miners:miners.length,
    totalEmissionTao:totalEmission,top10Share:totalEmission?top10/totalEmission:0,
    topValidatorStakeShare:topValidator&&totalStake?topValidator.stake/totalStake:0,
    inactive:inactive.length,findings,
    topEarners:sorted.slice(0,10).map(n=>({uid:n.uid,type:n.type,emission_tao:n.emission_tao,incentive:n.incentive,consensus:n.consensus,stake:n.stake}))};
}

export function riskScore(a){
  let score=0;
  score+=Math.min(40,a.top10Share*40);
  score+=Math.min(35,a.topValidatorStakeShare*45);
  score+=a.neurons?Math.min(15,(a.inactive/a.neurons)*18):0;
  score+=Math.min(10,a.findings.length*3);
  const value=Math.round(Math.min(100,score));
  return {value,label:value>=65?'HIGH RISK':value>=40?'MEDIUM RISK':value>=20?'LOW RISK':'HEALTHY'};
}
