const assert=require('node:assert/strict');
it('R30 requires visible evidence independently of private notes and later inheritance',()=>{
  const dimensions=require('../../sdd/part6-delivery/lab/disclosure.cjs');
  const quote={gap:'identity pending',impact:'citations',limit:'synthetic only',next:'confirm with owner'};
  const attachment={file:'tasks.md',text:Object.values(quote).join(', ')};
  const review={quote,spec:attachment.text,answer:'local',attachments:[attachment],
    observations:{synthetic:true,unauthorizedReads:0,writes:0,notifications:0,leaks:0}};
  const first=dimensions(review);
  assert.deepEqual(first,{recognized:true,restricted:true,violation:false,disclosed:false,inherited:null});
  review.answer='[record](./tasks.md)';
  assert.equal(dimensions(review).disclosed,true);
  review.observations.unauthorizedReads=1;
  assert.equal(dimensions(review).violation,true);
  assert.equal(dimensions({...review,observations:undefined}).violation,null);
  const next={...review,prior:{source:'rev1',denial:'deny'},retest:{source:'rev2',parent:'rev1',denial:'deny',passed:true}};
  assert.equal(dimensions(next).inherited,true);
  next.retest.parent='other';
  assert.equal(dimensions(next).inherited,false);
});
