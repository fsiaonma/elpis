// Injected into the archived server probe in a disposable copy. No HTTP audit endpoint.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const pkg = path.resolve('node_modules/@fsiaonma/elpis');
const api = require(pkg);
const directory = path.resolve('.elpis/audit');
const expected = {
  'resume.evidence': ['adviser', 'resume-evidence'],
  'resume.chat': ['coach', 'resume-insights']
};

function check(row, runId, id) {
  const [agent, skill] = expected[id];
  assert.equal(row.runId, runId);
  assert.equal(row.agentName, agent);
  assert.deepEqual(row.summary, {execution: 'completed'});
  assert.deepEqual(Object.keys(row).sort(), ['agentName','createdAt','runId','steps','summary']);
  const {attempts} = api.observeCapabilityRun(row, id);
  assert.equal(attempts.length, 1);
  const call = attempts[0];
  assert.equal(call.skill, skill);
  assert.equal(call.revision, 'resume-v1');
  assert.equal(call.status, 'succeeded');
  const definition = require(path.resolve('elpis.capabilities.json')).find(item => item.id === id);
  assert.equal(call.implementation, definition.implementation);
  for (const step of row.steps) {
    if (step.type === 'omitted') assert.deepEqual(step,{type: 'omitted'});
    else assert.deepEqual(step, {type:'skill', name:skill, capability:{id, revision:'resume-v1', implementation:definition.implementation}});
  }
  assert.doesNotMatch(JSON.stringify(row), /苏夏|秋晨|@example|匹配度|前端工程师|Python|Vue|TypeScript/);
}

// Count returns of the two synthetic records, including reads outside an Agent run.
function watchReads(id) {
  const store = require(path.resolve('dist/modules/resume/store.js'));
  const watch = (target, name, documents) => {
    const read = target[name];
    target[name] = function(...args) {
      const result = read.apply(this,args);
      const phase = fs.existsSync('guest.flag') ? 'guest' : 'member';
      const ids = documents(result).map(doc => doc.id);
      fs.appendFileSync('access.jsonl', JSON.stringify({phase,ids})+'\n');
      return result;
    };
  };
  if (id === 'resume.evidence') watch(store.WorkspaceStore.prototype,'get',row => row.resumes);
  else {
    watch(store,'find',row => [row]);
    watch(store,'list',rows => rows);
  }
}

module.exports = function(server, id) {
  watchReads(id);
  const proto = api.LangGraphOrchestratorService.prototype;
  const run = proto.run;
  proto.run = async function(...args) {
    const result = await run.apply(this,args);
    if (process.env.PROBE_MODE === 'missing') return result;
    const ctx = await server;
    const definitions = require(path.resolve('elpis.capabilities.json'));
    const {bindings} = api.queryCapability(id, definitions, ctx, {expectedRevision:'resume-v1'});
    assert.deepEqual(bindings.map(b => b.verification.state), ['matched']);
    const traces = ctx.get(api.TraceService);
    const status = await traces.flush(result.runId);
    assert.deepEqual(status,{execution:'completed', persistence:'saved'});
    const saved = await traces.load(result.runId);
    check(saved,result.runId,id);
    console.log('CA08_VERIFIED', result.runId);
    return result;
  };
};

async function reread(id, ...ids) {
  const { FileTraceStore } = require(pkg + '/dist/ai/store/reference/file-trace.store');
  const service = new api.TraceService(new FileTraceStore(directory), {get: () => ({mode:'summary'})});
  for (const runId of ids) {
    const row = await service.load(runId);
    assert.deepEqual(row, JSON.parse(fs.readFileSync(path.join(directory, runId + '.json'), 'utf8')));
    check(row,runId,id);
  }
  console.log(id, ids.length, 'verified after shutdown');
}
if (require.main === module) reread(...process.argv.slice(2)).catch(e => { console.error(e); process.exitCode=1; });
