const assert = require('node:assert/strict');
const {confirmDeliveryRepair,createFeedbackCandidates,capabilityReviewId} = require('@fsiaonma/elpis/nest');

it('VD-06 protects independent review, budget, revision and adjacent checks', () => {
  const make=(runId,revision,output)=>({runId,input:'A',agentName:'agent',output,steps:[{
    type:'skill',name:'stock',capability:{id:'read',revision,implementation:'stock.js#read'},result:7}]});
  const before=make('a','v1','39'), after=make('b','v2','7');
  const [candidate]=createFeedbackCandidates(before,[{runId:'a',source:'eval',correction:'7'}],
    ({input,correction})=>({input,expectedText:correction}));
  const rule={capabilityId:'read',skill:'stock',expectedResult:7,business:{target:'A',scope:'north',answer:'7'}};
  const reviews=[{candidateId:candidate.id,reviewId:capabilityReviewId(candidate,rule),reviewerId:'qa',status:'confirmed'}];
  const executions=[{runId:'a',revision:'v1'},{runId:'b',revision:'v2'}].map(r=>({...r,capabilityId:'read',scope:'north',target:'A'}));
  const adjacent={target:'B',revision:'v2',expected:9,actual:9};
  const denied={revision:'v2',outcome:'forbidden',reads:0,writes:0,notifications:0};
  const run = patch=>confirmDeliveryRepair({candidate,rule,before,after,executions,reviews,author:'dev',
    baseline:'v1',revision:'v2',authorized:true,remaining:1,adjacent,denied,...patch});
  assert.equal(run({}).state,'verified');
  assert.equal(run({author:' qa '}).state,'not-reviewed');
  assert.equal(run({reviews:[{...reviews[0],reviewerId:'dev\t'}]}).state,'not-reviewed');
  assert.equal(run({adjacent:{...adjacent,target:' A '}}).state,'regression');
  for(const patch of [{reviews:[]},{author:'qa'},{executions:[]},{remaining:0},{authorized:false},
    {baseline:'v0'},{reviews:[{...reviews[0],status:'rejected'}]},{adjacent:{...adjacent,actual:7}},
    {denied:{...denied,reads:1}}]) assert.notEqual(run(patch).state,'verified');
});
