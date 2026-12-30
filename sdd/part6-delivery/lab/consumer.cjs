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
assert.equal(archive.integrity,candidate,'Review the new archive and freeze a separate trial before running it');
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
  // Only the test runner and HTTP client are shared. Elpis must resolve from the installation.
  fs.symlinkSync(path.join(root,'node_modules/supertest'),path.join(dir,'node_modules/supertest'),'junction');
  for (const name of ['checks','run','acceptance','inspect','discover','repair','feedback','knowledge','replay']) {
    const file='test/delivery/'+name+'.test.js';
    fs.cpSync(path.join(root,file),path.join(dir,file));
  }
  run(process.execPath,path.join(root,'node_modules/mocha/bin/mocha'),'test/delivery/*.test.js');
} finally {
  fs.rmSync(dir,{recursive:true,force:true,maxRetries:3});
}
