// Local source checkout → disposable, offline QA lab. No install hooks or product dev scripts.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';

const example = path.resolve(import.meta.dirname, '..');
const base = path.resolve(example, '../..');
const outputs = path.join(base, 'outputs');
const versions = { repomap: '142de03', context: '69ee03d', sandbox: 'f9f4520', observe: '53907fc', eval: 'a968e5d' };
const [action, id, ...args] = process.argv.slice(2);
process.umask(0o077);
assert.match(process.version, /^v22\.(1[3-9]|[2-9]\d)\./, 'Use Node 22.13+ (22.x)');
assert.equal(fs.realpathSync(base), base);
const env = { PATH: `${path.dirname(process.execPath)}:/usr/bin:/bin`, IP: '127.0.0.1', PORT: '0',
  _ENV: 'test', GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null', GIT_TERMINAL_PROMPT: '0' };
function git(cwd, ...argv) {
  return execFileSync('git', ['--no-optional-locks', ...argv], { cwd, env, maxBuffer: 32 * 1024 * 1024 });
}
const json = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const digest = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
function checkDir(dir) {
  assert.equal(fs.realpathSync(dir), dir);
  const stat = fs.statSync(dir);
  assert(stat.isDirectory() && stat.uid === process.getuid() && !(stat.mode & 0o022));
}
git(base, 'check-ignore', '-q', 'outputs/h-probe');
if (action === 'init' && !fs.existsSync(outputs)) fs.mkdirSync(outputs);
checkDir(outputs);
if (action !== 'init') assert.match(id ?? '', /^h[A-Za-z0-9]{6}$/);
const root = action === 'init' ? fs.mkdtempSync(path.join(outputs, 'h')) : path.join(outputs, id);
checkDir(root);
const marker = path.join(root, '.lab.json');
const owner = { root, inode: fs.statSync(root).ino, uid: process.getuid() };
if (action === 'init') {
  fs.writeFileSync(marker, JSON.stringify(owner), { flag: 'wx' });
  console.log(`Lab: ${path.basename(root)}`);
  for (const name of ['home', 'tmp', 'state']) fs.mkdirSync(path.join(root, name));
} else {
  assert.equal(fs.realpathSync(marker), marker);
  assert.deepEqual(json(marker), owner);
}
Object.assign(env, { HOME: path.join(root, 'home'), TMPDIR: path.join(root, 'tmp'),
  XDG_CONFIG_HOME: path.join(root, 'home'), HARNESS_LAB: root });
if (action === 'destroy') {
  fs.rmSync(root, { recursive: true });
} else if (action === 'run') {
  assert(args.length, 'run <lab> <node arguments, relative to example>');
  for (const dir of ['home', 'tmp', 'state']) checkDir(path.join(root, dir));
  const result = spawnSync(process.execPath, args, { cwd: example, env, stdio: 'inherit' });
  process.exitCode = result.status ?? 1;
} else if (action === 'init') {
  assert(Buffer.byteLength(path.join(root, 'tmp/s-XXXXXX/r.sock')) < 104, 'Shorter checkout path required');
  const manifest = {};
  for (const [name, revision] of Object.entries(versions)) {
    const src = path.resolve(base, `../elpis-${name}`);
    const dest = path.join(root, `elpis-${name}`);
    assert.equal(fs.realpathSync(src), src);
    const head = git(src, 'rev-parse', 'HEAD').toString().trim();
    assert(head.startsWith(revision), `Unsupported elpis-${name} revision`);
    const files = ['package.json', 'package-lock.json', ...(name === 'observe'
      ? ['server/package.json', 'server/tsconfig.json', 'server/src']
      : ['tsconfig.json', 'app', ':!app/pages', 'config/config.default.js', 'server.js'])];
    if (name === 'sandbox') files.push('operations', 'console/protocol.js', 'examples/agent-sandbox',
      'test/harness3.js', 'test/fixtures/harness3');
    if (name === 'eval') files.push('model');
    fs.mkdirSync(dest);
    const archive = git(src, 'archive', '--format=tar', head, '--', ...files,
      ':!**/.env*', ':!**/config.local.*', ':!**/config.prod.*');
    execFileSync('tar', ['-xf', '-'], { input: archive, cwd: dest, env });
    const lock = path.join(dest, 'package-lock.json');
    const expected = json(lock).packages;
    const modules = path.join(src, 'node_modules');
    assert.equal(fs.realpathSync(modules), modules);
    const installed = json(path.join(modules, '.package-lock.json')).packages;
    for (const [key, pkg] of Object.entries(installed)) {
      assert(expected[key] && expected[key].version === pkg.version && expected[key].integrity === pkg.integrity,
        `${name}: dependency drift: ${key}`);
    }
    fs.cpSync(modules, path.join(dest, 'node_modules'), { recursive: true, mode: fs.constants.COPYFILE_FICLONE,
      filter: file => !/^(\.bin|\.cache|\.env.*|\.npmrc|config\.local\..*)$/.test(path.basename(file))
        && !fs.lstatSync(file).isSymbolicLink() });
    const cwd = name === 'observe' ? path.join(dest, 'server') : dest;
    execFileSync(process.execPath, [path.join(dest, 'node_modules/typescript/bin/tsc'), '-p', 'tsconfig.json'],
      { cwd, env, stdio: 'inherit' });
    manifest[name] = { head, lock: digest(lock), packages: Object.keys(installed).length };
    console.log(name, manifest[name]);
  }
  fs.writeFileSync(path.join(root, 'versions.json'), JSON.stringify(manifest, null, 2), { flag: 'wx' });
} else throw new Error('Expected init, run or destroy');
