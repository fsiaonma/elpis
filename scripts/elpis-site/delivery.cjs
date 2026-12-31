// The workflow supplies a short-lived GitHub token to this step alone.
// Keep publication decisions independent of Docker and HTTP for offline tests.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { mkdtempSync, appendFileSync, readFileSync, rmSync } = require('node:fs');
const { join } = require('node:path');

const repo = 'fsiaonma/elpis';
const registry = 'ghcr.io/fsiaonma/elpis-site';
const digest = /^sha256:[0-9a-f]{64}$/;

function readPin(output, refs) {
  const values = new Set(refs.filter(ref=>ref.startsWith(registry+'@')).map(ref=>ref.slice(registry.length+1)));
  const printed = output.match(/\bdigest: (sha256:[0-9a-f]{64})(?:\s|$)/im)?.[1];
  if (printed) values.add(printed);
  assert.equal(values.size,1);
  const [pin] = values;
  assert.match(pin,digest);
  return pin;
}

function gate(c) {
  assert.equal(c.repository, repo);
  assert.equal(c.actor, 'fsiaonma');
  assert.equal(c.triggeringActor, 'fsiaonma');
  assert.equal(c.attempt, '1');
  assert.equal(c.ref, 'refs/heads/main');
  assert.ok(['push', 'workflow_dispatch'].includes(c.event));
  assert.match(c.sha, /^[0-9a-f]{40}$/);
}

async function deliver(c, api, step=()=>{}) {
  gate(c);
  const version = registry + ':sha-' + c.sha;
  const candidate = registry + ':candidate';
  assert.equal(await api.head(), c.sha);
  step('visibility-before');
  const visibility = await api.visibility();
  assert.equal(visibility,'public');
  step('local-image');
  const image = await api.image('elpis-site:sha-' + c.sha);
  assert.match(image, digest);
  await api.verify(image, c.sha);
  // Do not reassign a commit tag to a different image.
  step('existing-tag');
  let pin = await api.existing(version);
  if (pin !== null) {
    assert.match(pin, digest);
    assert.equal(await api.image(version), image);
  } else {
    step('push-version');
    pin = await api.push(version, image);
    assert.match(pin, digest);
  }
  step('visibility-after');
  assert.equal(await api.visibility(), 'public');
  const immutable = registry + '@' + pin;
  step('pull-version');
  assert.equal(await api.pull(immutable), pin);
  step('compare-version');
  assert.equal(await api.image(immutable), image);
  await api.verify(image, c.sha);
  step('freshness');
  // A newer main commit supersedes this run even if our build succeeded.
  assert.equal(await api.head(), c.sha);
  step('push-candidate');
  assert.equal(await api.push(candidate, image), pin);
  step('pull-candidate');
  assert.equal(await api.pull(candidate), pin);
  step('compare-candidate');
  assert.equal(await api.image(candidate), image);
  return { revision: c.sha, digest: pin, image: immutable, candidate };
}

function context(env) {
  return {
    repository: env.GITHUB_REPOSITORY, ref: env.GITHUB_REF,
    sha: env.GITHUB_SHA, actor: env.GITHUB_ACTOR,
    triggeringActor: env.GITHUB_TRIGGERING_ACTOR,
    attempt: env.GITHUB_RUN_ATTEMPT, event: env.GITHUB_EVENT_NAME
  };
}

function client(config, token, expected, io = {fetch, run: spawnSync}) {
  const env = { PATH: process.env.PATH, HOME: config, DOCKER_CONFIG: config };
  function run(program, args, input, allowAbsent = false) {
    const result = io.run(program, args, {
      env, encoding: 'utf8', input, timeout: 120000,
      stdio: ['pipe', 'pipe', 'pipe'], maxBuffer: 2 * 1024 * 1024
    });
    if (result.status === 0) return result.stdout.trim();
    if (allowAbsent && !result.error && !/denied|unauthorized|forbidden/i.test(result.stderr) &&
        (/manifest unknown|manifest_unknown|no such manifest/i.test(result.stderr) ||
         result.stderr.includes(args.at(-1)+': not found'))) return null;
    const category = /unauthorized|denied|forbidden/i.test(result.stderr) ? 'access' :
      /manifest|not found/i.test(result.stderr) ? 'manifest' : 'client';
    throw new StageError(program==='bash'?'smoke':args[0],category);
  }
  const docker = (...args) => run('docker', args);
  async function metadata(path, allowMissing = false){
    const res = await io.fetch('https://api.github.com/' + path, {
      headers: { authorization: 'Bearer ' + token, accept: 'application/vnd.github+json' },
      redirect: 'error', signal: AbortSignal.timeout(15000)
    });
    if (allowMissing && res.status === 404) return null;
    if(res.status!==200)throw new StageError('metadata',String(res.status));
    return res.json();
  }
  let signedIn = false;
  function login() {
    if (signedIn) return;
    run('docker', ['login', 'ghcr.io', '-u', 'fsiaonma', '--password-stdin'], token+'\n');
    signedIn = true;
  }
  function pull(tag, allowAbsent = false){
    login();
    const output=run('docker',['pull','--platform','linux/amd64',tag],undefined,allowAbsent);
    if (output===null) return null;
    return readPin(output,JSON.parse(docker('image','inspect','--format','{{json .RepoDigests}}',tag))||[]);
  }
  return {
    head: async () => (await metadata('repos/'+repo+'/git/ref/heads/main')).object.sha,
    visibility: async () => {
      const pkg=await metadata('users/fsiaonma/packages/container/elpis-site', true);
      if(pkg===null) return 'absent';
      assert.equal(pkg.name,'elpis-site');
      assert.equal(pkg.package_type,'container');
      if(pkg.repository?.full_name!==repo)throw new StageError('metadata','repository');
      return pkg.visibility;
    },
    image: tag => docker('image','inspect','--format','{{.Id}}',tag),
    existing: tag => pull(tag,true),
    pull,
    verify: (image,sha) => {
      assert.equal(image,expected);
      run('bash',[join(__dirname,'verify-image.sh'),image,sha]);
    },
    push: (tag,image) => {
      login();
      docker('tag',image,tag);
      const output=docker('push',tag);
      return readPin(output,JSON.parse(docker('image','inspect','--format','{{json .RepoDigests}}',tag))||[]);
    }
  };
}

class StageError extends Error {
  constructor(action,category) {
    super('publisher failed');
    this.summary=action+'-'+category;
  }
}
let stage='context';
async function main() {
  if(process.env.GITHUB_ACTIONS!=='true') throw Error();
  const c=context(process.env);
  gate(c);
  if(process.argv[2]==='--check-context')return;
  const tested=readFileSync(join(process.env.RUNNER_TEMP,'site-image','tested-id'),'utf8').trim();
  assert.match(tested,digest);
  const token=process.env.GITHUB_TOKEN;
  if(!token)throw Error();
  const config=mkdtempSync(join(process.env.RUNNER_TEMP,'site-auth-'));
  try {
    const result=await deliver(c,client(config,token,tested),s=>{stage=s;});
    appendFileSync(process.env.GITHUB_OUTPUT,'digest='+result.digest+'\n');
    console.log(JSON.stringify(result));
  } finally {
    rmSync(config,{recursive:true,force:true});
  }
}
module.exports={ deliver, gate, client, readPin };
if (require.main===module) main().catch(e=>{
  console.error('Release stop',stage,e instanceof StageError?e.summary:'invariant');
  console.error('Site release not confirmed. Inspect source, public site package linkage and candidate digest before retrying.');
  process.exitCode=1;
});
