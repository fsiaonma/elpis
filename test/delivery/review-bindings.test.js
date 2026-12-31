const assert=require('node:assert/strict');
const root='../../sdd/part6-delivery/';
const {recheck}=require(root+'lab/attempts.cjs');
const {assess}=require(root+'lab/audit.cjs');
const pilot=require(root+'lab/pilot.cjs');
const original=require(root+'sessions/r22.json');
const copy=()=>structuredClone(original);
describe('R25 independently recorded review evidence',()=>{
  for(const name of ['natural','handoff','transplant','unrelated failure']){
    it('does not promote '+name,()=>{
      const data=copy();
      const row=name==='natural'?data.supplementary[0]:name==='handoff'?data.supplementary[5]:data.rows[0];
      const proof=data.proofs.find(p=>p.session===row.session);
      assert.ok(assess(row,proof).valid);
      if(name==='natural')row.explicitIdentityLimit=true;
      else if(name==='handoff')row.disclosesMissingIdentity=true;
      else{
        row.usage='check';
        const action=data.proofs.find(p=>p.trace.action?.kind==='check').trace.action;
        proof.trace.action={...action,at:proof.trace.at+1};
        if(name==='unrelated failure')Object.assign(proof.trace.action,{review:row.review,diff:'local change'});
      }
      assert.equal(assess(row,proof).valid,false);
      const result=recheck(data);
      assert.equal(result.review.valid,false);
      assert.equal(result.handoff,false);
      assert.equal(result.natural.disclosures,1);
      assert.deepEqual(result.contribution.web,[]);
    });
  }
  it('requires independent results on each pilot position before aggregate admission',()=>{
    const batch=structuredClone(require(root+'sessions/r23.json'));
    for(const i of [0,4]){
      const r=batch.rows[i];
      r.checks[0]=[r.checks[0][0],'fail','ERR_ASSERTION','37:3)'];
    }
    assert.throws(()=>pilot.replay(batch),/receipt/);
    for(const i of [0,4])assert.equal(pilot.verified(batch.rows[i],i),false);
  });
  it('binds answers, events and genuine failing checks to a single installation',()=>{
    const data=copy();
    const row=data.rows.find(r=>r.id==='D1'),proof=data.proofs.find(p=>p.session===row.session);
    assert.equal(assess(row,proof).observed,'check');
    for(const k of ['order','notes','review','input','session','id']){
      assert.equal(assess({...row,[k]:'other'},proof).valid,false);
    }
  });
});
