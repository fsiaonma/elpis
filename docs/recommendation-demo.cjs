// Public synthetic fixture. Both implementations use the same data, defect and oracle.
const {isDeepStrictEqual:equal}=require('node:util');
const {bindCapability,assessDelivery}=require('@fsiaonma/elpis');
const id='candidate.recommend';
const cases=[
  {rule:'AC-01',kind:'authorization',value:['denied',0]},
  {rule:'AC-02',kind:'data',value:{id:'A',department:'engineering'}},
  {rule:'AC-03',kind:'data',value:{id:'B',department:'sales'}}
];

async function check(elpis,fixed){
  const revision=fixed?'fixed':'original';
  let reads=0;
  const accounts={engineering:'A',sales:'B'};
  const authorize=(dept,user)=>dept===user.department;
  const execute=department=>{
    reads++;
    return {id:accounts[department],department,phone:'synthetic-contact'};
  };
  const present=row=>fixed || row.department==='sales'?{id:row.id,department:row.department}:row;
  const invoke=elpis?bindCapability({id,purpose:'recommend',implementation:'demo',contract:'department'},
    {parse:dept=>dept,authorize,execute,present}).invoke:
    async(dept,user)=>{
      if(!authorize(dept,user)) throw Object.assign(new Error(),{code:'CAPABILITY_FORBIDDEN'});
      return present(execute(dept));
    };
  const user={department:'engineering'};
  const denial=await invoke('sales',user).then(()=>'unexpected',e=>{
    if(e.code!=='CAPABILITY_FORBIDDEN') throw e;
    return 'denied';
  });
  const deniedReads=reads;
  const primary=await invoke('engineering',user);
  const adjacent=await invoke('sales',{department:'sales'});
  const values=[[denial,deniedReads],primary,adjacent];
  const checks=cases.map(({rule,kind})=>({rule,kind}));
  const actual=checks.map((check,i)=>({...check,id,revision,value:values[i],passed:true,count:1}));
  const report=elpis?assessDelivery({id,checks,gaps:[]},revision,null,actual,()=>({
    id,revision,ruleVersion:'policy-1',reviewId:'sample',reviewer:'fixture',expectations:cases
  })):{state:cases.every((c,i)=>equal(c.value,values[i]))?'passed':'failed'};
  return {local:primary.id==='A',deniedReads,adjacent:equal(adjacent,cases[2].value),
    state:report.state,failed:report.failed};
}

async function main(){
  const report={};
  for(const key of ['plain','elpis']) report[key]={before:await check(key==='elpis',false),after:await check(key==='elpis',true)};
  console.log(JSON.stringify(report,null,2));
}
main().catch(()=>{console.error('Could not complete local comparison');process.exitCode=1;});
