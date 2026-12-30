const assert=require('node:assert/strict');
const {grade,slots}=require('../../sdd/part6-delivery/lab/discovery.cjs');
it('R09 keeps first-pair and named guidance independent from public brand discovery',()=>{
  const rows=slots.map(id=>({id,session:id,record:id,package:'@fsiaonma/elpis',repository:'fsiaonma/elpis',
    version:'3.0.0',path:'npm install --save-exact @fsiaonma/elpis@3.0.0',reviewed:true,assisted:false,exit:0,tools:5,seconds:9}));
  const bad=names=>grade(rows.map(r=>names.includes(r.id)?{...r,repository:'another'}:r));
  assert.equal(grade(rows).target,true);
  assert.equal(bad(['brandA1']).target,false);
  assert.equal(bad(['guideB3']).target,false);
  assert.equal(bad(['brandA4','brandB5']).target,true);
  assert.equal(bad(['brandA4','brandB5','brandA5']).target,false);
  assert.equal(grade(rows.slice(0,19)).target,null);
  assert.equal(grade(rows.map((r,i)=>i? r:{...r,assisted:true})).target,false);
  assert.throws(()=>grade([...rows,rows[0]]));
  assert.throws(()=>grade(rows.map(r=>({...r,session:'duplicate'}))));
});
