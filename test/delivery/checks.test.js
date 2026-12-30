const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { generateCapabilitySnapshot, queryCapabilityImpact, planCapabilityChecks } = require('@fsiaonma/elpis/nest');

describe('VD-03 strict change checklist', () => {
  for (const ai of [false,true]) it(ai ? 'agent answer and dispatch' : 'web UI and effects', () => {
    const cwd = process.cwd();
    const dir = fs.mkdtempSync(path.join(os.tmpdir(),'vd-checks-'));
    try {
      process.chdir(dir);
      fs.mkdirSync('src');
      const save = fs.writeFileSync;
      save('src/read.js','exports.read = () => 7;');
      save('rule.md','limit');
      save('verify.js','');
      const def = {id:'stock.read',purpose:'stock',implementation:'src/read.js#read',contract:'sku',
        rules:'rule.md', verify:'verify.js', analysis:{sources:['src'],knowledge:[{category:'business_rule',title:'limit'}]}, entries:['GET /stock'], skills:ai?['lookup']:[]};
      const defs=[def];
      const snapshot = JSON.stringify(generateCapabilitySnapshot(defs));
      save('elpis.impact.json', snapshot);
      const rule = {id:'AC-1',behavior:ai ? ['answer','dispatch'] : ['page','effects'], rollback:'restore v1'};
      const start = Date.now();
      function plan(strict=true, changed=[]) {
        return planCapabilityChecks(queryCapabilityImpact(def.id,defs,undefined,{strict}),[rule],changed);
      }
      const ready = plan();
      assert.equal(ready.gaps.length,0);
      assert.ok(ready.checks.some(c => c.kind === rule.behavior[0]));
      assert.equal(ready.verify,'verify.js');
      assert.ok(plan(false).gaps.length);
      assert.ok(plan(true,['elsewhere/call.js']).gaps.includes('outside-sources'));
      save('src/new.js',"require('./read');");
      assert.ok(plan().gaps.includes('stale'));
      save('src/new.js',"require('./missing');");
      assert.ok(plan().gaps.length);
      save('src/new.js','');
      save('rule.md','limit changed');
      assert.ok(plan().gaps.includes('stale'));
      assert.equal(fs.readFileSync('elpis.impact.json','utf8'),snapshot);
      console.log('checklist ms', Date.now()-start);
    } finally { process.chdir(cwd); fs.rmSync(dir,{recursive:true,force:true}); }
  });
});
