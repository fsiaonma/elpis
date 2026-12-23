import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

export const EXAMPLE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PREPARE = [
  'Prepare an isolated lab first:',
  '  node qa/lab.mjs init',
  '  node qa/lab.mjs run <lab> cli.mjs doctor',
].join('\n');

export function digestFile(file) {
  return createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

export function requireLab() {
  const root = process.env.HARNESS_LAB;
  if (!root) {
    const error = new Error(PREPARE);
    error.code = 'NO_LAB';
    throw error;
  }
  assert.equal(path.isAbsolute(root), true);
  assert.equal(fs.realpathSync(root), root);
  const marker = path.join(root, '.lab.json');
  assert.equal(fs.realpathSync(marker), marker);
  const owner = JSON.parse(fs.readFileSync(marker, 'utf8'));
  const stat = fs.statSync(root);
  assert.equal(owner.root, root);
  assert.equal(owner.inode, stat.ino);
  assert.equal(owner.uid, process.getuid());
  assert.equal(stat.uid, process.getuid());
  for (const dir of ['home', 'tmp', 'state']) {
    const full = path.join(root, dir);
    assert.equal(fs.realpathSync(full), full);
    const info = fs.statSync(full);
    assert(info.isDirectory() && info.uid === process.getuid() && !(info.mode & 0o022));
  }
  return root;
}

export function copyDir(name) {
  return path.join(requireLab(), `elpis-${name}`);
}

export function loadCopy(name) {
  return createRequire(path.join(copyDir(name), 'package.json'));
}

export function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

export function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const temp = `${file}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(temp, `${JSON.stringify(value, null, 2)}\n`, { mode: 0o600, flag: 'wx' });
  fs.renameSync(temp, file);
}

export function assertRealPath(target) {
  const stat = fs.lstatSync(target);
  if (stat.isSymbolicLink()) throw new Error('link rejected');
  if (fs.realpathSync(target) !== target) throw new Error('link rejected');
  return stat;
}

export function withGitCeiling(fn) {
  const root = requireLab();
  const previous = process.env.GIT_CEILING_DIRECTORIES;
  process.env.GIT_CEILING_DIRECTORIES = root;
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      if (previous === undefined) delete process.env.GIT_CEILING_DIRECTORIES;
      else process.env.GIT_CEILING_DIRECTORIES = previous;
    });
}

export const SNAPSHOT_LIMITS = {
  maxFiles: 20_000,
  maxFileBytes: 1024 * 1024,
  maxTotalBytes: 100 * 1024 * 1024,
};
