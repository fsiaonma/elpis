// Reproduce the candidate check in a new application. No model or remote npm calls.
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {candidateArchive} = require('../../../scripts/compat/candidate-archive');
const {environment} = require('../../../scripts/compat/verify');
const {candidate} = require('./attempts.cjs');
const root = path.resolve(__dirname,'../../..');
const archive = candidateArchive(process.argv[2]);
const current=require('./recheck.json').candidate;
const third=require('./third.json').candidate;
const fourth=require('./fourth.json').candidate;
assert.ok([current,candidate,third,fourth].includes(archive.integrity),'Review the new archive and freeze a separate trial before running it');
const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'elpis-part6-')));
try {
  const env = environment(dir,process.env.npm_config_cache || path.join(os.homedir(),'.npm'));
  const run = (cmd,...args)=>execFileSync(cmd,args,{cwd:dir,env,timeout:120000,stdio:'inherit'});
  fs.writeFileSync(path.join(dir,'package.json'),'{"private":true}');
  run('npm','install','--offline','--ignore-scripts','--no-audit','--no-fund',archive.file);
  const lock = JSON.parse(fs.readFileSync(path.join(dir,'package-lock.json')));
  assert.equal(lock.packages['node_modules/@fsiaonma/elpis'].integrity,archive.integrity);
  for (const entry of ['@fsiaonma/elpis','@fsiaonma/elpis/nest','@fsiaonma/elpis/core']) {
    run(process.execPath,'-e',`
      const assert = require('node:assert/strict');
      const name = process.argv[1];
      const api = require(name);
      assert.ok(require.resolve(name).startsWith(process.cwd() + require('node:path').sep));
      if (name.endsWith('/core')) {
        assert.ok(!Object.keys(require.cache).some(f=>f.split(require('node:path').sep).includes('delivery')));
      } else {
        for (const key of ['planCapabilityChecks','readDeliveryRun','createDeliveryInspector','assessDelivery',
          'confirmDeliveryRepair','discoverDeliveryChanges','readDeliveryKnowledge','replayDeliveryModels',
          'triageDeliveryFeedback','reviewDeliveryChange']) assert.equal(typeof api[key],'function',key);
      }
    `,entry);
  }
  // AC-18 spot check. Reopen an ownerless summary after an actual process
  // exit. The private application store is shared, the write receipt is not.
  for (const phase of ['write','reopen']) {
    run(process.execPath,'-e',`
      const assert = require('node:assert/strict');
      const fs = require('node:fs');
      const {TraceService, readDeliveryRun} = require('@fsiaonma/elpis/nest');
      const store = {
        save:async record=>fs.writeFileSync('summary.json',JSON.stringify(record)),
        load:async ()=>JSON.parse(fs.readFileSync('summary.json'))
      };
      const traces = new TraceService(store,{get:()=>({mode:'summary'})});
      (async()=>{
        const ai = {id:'stock.read',skill:'lookup',implementation:'stock.js#read'};
        if (process.argv[1]==='write') {
          const id = traces.createRun({agentName:'buyer',input:'private'});
          traces.addStep(id,{type:'skill',name:ai.skill,capability:{...ai,revision:'v1'}});
          traces.finalize(id,'private');
          assert.equal((await traces.flush(id)).persistence,'saved');
          fs.writeFileSync('reference',id);
          return;
        }
        const runId = fs.readFileSync('reference','utf8');
        assert.equal(await traces.flush(runId),undefined);
        const key = {app:'store',channel:'job',requestId:'r'};
        const source = {...key,subject:'a',expectedRevision:'v1',ai,traces,authorize:()=>true,
          authorizeTrace:(id,k,user)=>id===runId && k.app==='store' && k.requestId==='r' && user==='a',
          fetch:()=>({...key,owner:'a',revision:'v1',runId,entry:'lookup',ms:1,reads:1,
            writes:0,notifications:0,outcome:'ok'})};
        assert.equal((await readDeliveryRun(source)).state,'unknown');
        assert.equal((await readDeliveryRun({...source,history:true,authorizeTrace:undefined})).state,'denied');
        const result = await readDeliveryRun({...source,history:true});
        assert.equal(result.state,'historical');
        assert.doesNotMatch(JSON.stringify(result),/private|saved|completed/);
      })().finally(()=>traces.onModuleDestroy()).catch(e=>{console.error(e);process.exitCode=1;});
    `,phase);
  }
  // Only test tooling is shared. Check the installed declarations with a real consumer.
  fs.writeFileSync(path.join(dir,'consumer.ts'), `
    import { replayDeliveryModels, reviewDeliveryChange, type DeliveryChange, type ReplayOptions } from '@fsiaonma/elpis/nest';
    async function apply(options: ReplayOptions, change: Omit<DeliveryChange, 'replay'>) {
      const replay = await replayDeliveryModels(options);
      const decision: 'exercise'|'recommend'|'hold'|'block' = replay.decision;
      return {decision, result:reviewDeliveryChange({...change,replay})};
    }
  `);
  run(process.execPath,path.join(root,'node_modules/typescript/bin/tsc'),'--strict','--skipLibCheck',
    '--module','Node16','--target','ES2021','--noEmit','consumer.ts');
  fs.symlinkSync(path.join(root,'node_modules/typescript'),path.join(dir,'node_modules/typescript'),'junction');
  if(!fs.existsSync(path.join(dir,'node_modules/@types/node'))) {
    fs.mkdirSync(path.join(dir,'node_modules/@types'),{recursive:true});
    fs.symlinkSync(path.join(root,'node_modules/@types/node'),path.join(dir,'node_modules/@types/node'),'junction');
  }
  fs.symlinkSync(path.join(root,'node_modules/supertest'),path.join(dir,'node_modules/supertest'),'junction');
  const additional=archive.integrity===fourth?['access','project','dispatch','local-check','socket','skill-drift']:
    archive.integrity===third?['access','project','dispatch','local-check']:
    archive.integrity===current?['access','project','dispatch']:[];
  for (const name of [...additional,'workflow','checks','run','acceptance','inspect','discover','repair','feedback','knowledge','replay']) {
    const file='test/delivery/'+name+'.test.js';
    fs.cpSync(path.join(root,file),path.join(dir,file));
  }
  run(process.execPath,path.join(root,'node_modules/mocha/bin/mocha'),'test/delivery/*.test.js');
} finally {
  fs.rmSync(dir,{recursive:true,force:true,maxRetries:3});
}
