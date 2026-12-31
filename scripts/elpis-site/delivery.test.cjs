const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const site = 'ghcr.io/fsiaonma/elpis-site';
const sha = 'b'.repeat(40);
const pin = 'sha256:' + 'a'.repeat(64);
const id = 'sha256:' + 'c'.repeat(64);
const context = {repository:'fsiaonma/elpis', actor:'fsiaonma', triggeringActor:'fsiaonma', ref:'refs/heads/main', event:'push', sha, attempt:'1'};
function mock(opts={}) {
  const actions = [];
  let reads = 0;
  return {actions, api:{
    head: async()=>++reads > 1 && opts.stale?'e'.repeat(40):sha,
    visibility:async()=>opts.visibility || 'public',
    image:async tag=>tag===site+'@'+pin && opts.wrong?'sha256:'+'0'.repeat(64):id,
    existing:async tag=>opts.existing??null,
    push:async(tag, image)=>{assert.equal(image,id);actions.push(tag);return opts.pin||pin},
    pull:async ref=>{actions.push('pull '+ref);return opts.pulled||pin},
    verify:async(image, revision)=>{assert.equal(revision,sha);assert.equal(image,id);actions.push('verify');if(opts.broken)throw Error('bad image')},
  }};
}
test('only latest original owner main may publish',async()=>{
  const {deliver}=require('./delivery.cjs');
  for(const change of [{actor:'stranger'},{triggeringActor:'other'},{event:'pull_request'},{repository:'fork/elpis'},{attempt:'2'},{ref:'refs/heads/dev'},{sha:'HEAD'},{sha:'a'.repeat(40)}]){
    const {api,actions}=mock();await assert.rejects(deliver({...context,...change},api));assert.equal(actions.length,0);
  }
});
test('health and immutable digest readback precede candidate promotion',async()=>{
  const {deliver}=require('./delivery.cjs');
  for(const event of ['workflow_dispatch','push']){
    const {api,actions}=mock();
    const result=await deliver({...context,event},api);
    assert.equal(result.digest,pin);
    assert.deepEqual(actions,['verify',site+':sha-'+sha,'pull '+site+'@'+pin,'verify',site+':candidate','pull '+site+':candidate']);
  }
});
test('block publication to missing or non-public package and refuse promotion on drift, wrong digest, stale head, failed probe or tag conflict',async()=>{
  const {deliver}=require('./delivery.cjs');
  for(const options of [{visibility:'absent'},{visibility:'private'},{visibility:'internal'},{stale:true},{wrong:true},{pin:'unknown'},{pulled:'sha256:'+'0'.repeat(64)},{broken:true},{existing:'sha256:'+'e'.repeat(64)}]){
    const {api,actions}=mock(options);
    await assert.rejects(deliver(context,api));
    assert.ok(!actions.includes(site+':candidate'));
    if(options.visibility||options.broken||options.existing)assert.ok(!actions.includes(site+':sha-'+sha));
  }
});
test('inert for PRs and unrelated work, pinned actions, narrow credentials and no cluster access',()=>{
 const w=readFileSync(join(__dirname,'../../.github/workflows/elpis-site.yml'),'utf8');
 for(const check of ['workflow_dispatch:','branches: [main]','docs/**','github.repository == \'fsiaonma/elpis\'','github.actor == \'fsiaonma\'','github.ref == \'refs/heads/main\'','packages: write','contents: read','persist-credentials: false','ubuntu-24.04','cancel-in-progress: false']) assert.ok(w.includes(check),check);
 assert.doesNotMatch(w,/pull_request|kubectl|ssh |npm publish|:latest|pages: write|secrets\.(?!GITHUB_TOKEN)/);
 assert.equal((w.match(/GITHUB_TOKEN:/g)||[]).length,1);
 for(const line of w.split('\n').filter(x=>x.includes('uses:')))assert.match(line,/@[a-f0-9]{40}\b/);
 assert.ok(w.indexOf('image.sh')<w.indexOf('GITHUB_TOKEN:'));
});
test('simulate GitHub and Docker protocol including privacy checks and readback, no token in child environment or arguments',async()=>{
 const {client,deliver}=require('./delivery.cjs');
 const inputs=[], calls=[];
 const token='synthetic-test-only';
 const fakeFetch=async(url,opt)=>{
  assert.equal(opt.redirect,'error');
  assert.equal(opt.headers.authorization,'Bearer '+token);
  if(url.endsWith('/git/ref/heads/main'))return Response.json({object:{sha}});
  assert.equal(url,'https://api.github.com/users/fsiaonma/packages/container/elpis-site');
  return Response.json({name:'elpis-site',visibility:'public',package_type:'container',repository:{full_name:context.repository}});
 };
 const fakeRun=(cmd,args,options)=>{
  const call=[cmd,...args].join(' ');
  assert.ok(!call.includes(token)&&!JSON.stringify(options.env).includes(token));
  calls.push(call);
  if(options.input)inputs.push(options.input.trim());
  let stdout='';
  if(args[0]==='image')stdout=call.includes('RepoDigests')?JSON.stringify([site+'@'+pin]):id;
  if(args[0]==='push')stdout='candidate: digest: '+pin+' size: 524';
  if(args[0]==='pull'&&args.at(-1).includes(':sha-'))return {status:1,stderr:args.at(-1)+': not found'};
  if(args[0]==='pull')stdout='Digest: '+pin+'\nStatus: downloaded';
  return {status:0,stdout};
 };
 const api=client('/synthetic',token,id,{fetch:fakeFetch,run:fakeRun});
 const result=await deliver(context,api);
 assert.equal(result.image,site+'@'+pin);
 assert.deepEqual(inputs,[token]);
 assert.ok(calls.includes('docker pull --platform linux/amd64 '+site+'@'+pin));
 assert.equal(calls.filter(x=>x.includes('verify-image.sh')).length,2);
});
test('read back registry digest without depending on the Docker progress renderer',()=>{
 const {readPin}=require('./delivery.cjs');
 const refs=[site+'@'+pin,'ghcr.io/other/site@'+'sha256:'+'f'.repeat(64)];
 assert.equal(readPin('',refs),pin);
 assert.equal(readPin('Digest: '+pin,refs),pin);
 for(const raw of [[],[...refs,site+'@sha256:'+'d'.repeat(64)],[site+'@latest']]){
   assert.throws(()=>readPin('',raw));
 }
 assert.throws(()=>readPin('Digest: sha256:'+'e'.repeat(64),refs));
});
test('digest receipt only from verification job with no permissions',()=>{
 const w=readFileSync(join(__dirname,'../../.github/workflows/elpis-site.yml'),'utf8');
 assert.match(w,/receipt:\n    needs: site\n    permissions: \{\}\n    name: verified-site \$\{\{ needs.site.outputs.digest \}\}/);
 assert.ok(w.includes('digest: ${{ steps.publish.outputs.digest }}'));
});

test('reject a package lacking the expected repository link',async()=>{
 const {client}=require('./delivery.cjs');
 for(const repository of [null,{full_name:'other/elpis'}]){
  const api=client('/synthetic','fake',id,{fetch:async()=>Response.json({name:'elpis-site',visibility:'public',package_type:'container',repository})});
  await assert.rejects(api.visibility());
 }
});
