// Only use trusted Demo inputs. All database and filesystem writes stay in fresh private directories.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { environment } = require('../../../../scripts/compat/verify');
const { snapshot } = require('../../../../scripts/compat/projects');
const { run } = require('../../../../scripts/field/prepare');
const { archive } = require('../v3-21-results.json');
const { candidateArchive } = require('../../../../scripts/compat/candidate-archive');

async function main() {
  const [, , input, mode] = process.argv;
  assert.ok(input && ['work', 'commit'].includes(mode), 'verify.cjs <trusted demo repository> work|commit');
  const repo = fs.realpathSync(input);
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'ep22-')));
  const demo = path.join(tmp, 'demo');
  try {
    if (mode === 'work') snapshot(repo, demo);
    else {
      fs.mkdirSync(demo);
      const input = execFileSync('git', ['-C', repo, 'archive', '--format=tar', 'HEAD'], { maxBuffer: 128 * 1024 * 1024 });
      execFileSync('tar', ['-xf', '-', '-C', demo], { input });
    }
    assert.equal(require(path.join(demo, 'package.json')).name, 'elpis-demo');
    assert.equal(candidateArchive(path.join(demo, 'vendor', archive.filename)).integrity, archive.integrity);
    assert.ok(!fs.existsSync(path.join(demo, 'data/resumes')));
    const env = environment(tmp, process.env.npm_config_cache || path.join(os.homedir(), '.npm'));
    await run(demo, env, 'install', 'npm', ['ci', '--offline', '--ignore-scripts', '--engine-strict']);
    await run(demo, env, 'modules', 'npm', ['run', 'build:modules']);
    fs.copyFileSync(require.resolve('../../../../scripts/verify-database'), path.join(demo, 'verify-database.js'));
    await run(demo, env, 'permissions', process.execPath, [require.resolve('./permissions.cjs')]);
    console.log(JSON.stringify({ node: process.version, mode, ...JSON.parse(fs.readFileSync(path.join(tmp, 'results.json'))) }));
  } catch (error) {
    const log = path.join(tmp, 'demo-permissions.log');
    if (fs.existsSync(log)) console.error(fs.readFileSync(log, 'utf8').split('\n').filter(line =>
      /^CHECK [a-z0-9-]+( [A-Z_0-9]+)?$/.test(line)).slice(-4));
    throw error;
  } finally { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 }); }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
