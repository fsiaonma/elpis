import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { requireLab, writeJson, readJson } from './lab.mjs';
import { TARGET_FILES, fingerprintDir, fingerprintFiles, inspectTargetTree } from './digest.mjs';

const SESSION_ID = /^s[a-f0-9]{16}$/;

export function assertSessionId(id) {
  if (typeof id !== 'string' || !SESSION_ID.test(id)) {
    throw new Error('invalid session');
  }
  return id;
}

function ownedDir(dir) {
  const stat = fs.lstatSync(dir);
  if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error('invalid session');
  if (fs.realpathSync(dir) !== dir) throw new Error('invalid session');
  if (stat.uid !== process.getuid()) throw new Error('invalid session');
  return stat;
}

export function sessionDir(id) {
  const root = requireLab();
  const state = path.join(root, 'state');
  const dir = path.join(state, assertSessionId(id));
  if (path.dirname(dir) !== state) throw new Error('invalid session');
  if (fs.existsSync(dir)) ownedDir(dir);
  return dir;
}

function assertOwnedSession(id) {
  const dir = sessionDir(id);
  if (!fs.existsSync(dir)) throw new Error('unknown session');
  const metaFile = path.join(dir, 'meta.json');
  if (!fs.existsSync(metaFile) || fs.lstatSync(metaFile).isSymbolicLink()) {
    throw new Error('invalid session');
  }
  const meta = readJson(metaFile);
  if (meta.sessionId !== id) throw new Error('invalid session');
  return { id: assertSessionId(id), dir, meta };
}

export async function createSession() {
  const root = requireLab();
  const id = `s${randomBytes(8).toString('hex')}`;
  const dir = path.join(root, 'state', id);
  fs.mkdirSync(dir, { recursive: false, mode: 0o700 });
  fs.mkdirSync(path.join(dir, 'target', 'src'), { recursive: true, mode: 0o700 });
  fs.mkdirSync(path.join(dir, 'reports'), { mode: 0o700 });
  fs.mkdirSync(path.join(dir, 'receipts'), { mode: 0o700 });
  fs.mkdirSync(path.join(dir, 'observe'), { mode: 0o700 });
  fs.mkdirSync(path.join(dir, 'preview'), { mode: 0o700 });
  fs.mkdirSync(path.join(dir, 'traces'), { mode: 0o700 });
  fs.mkdirSync(path.join(dir, 'eval'), { mode: 0o700 });
  const session = { id, dir };
  writeJson(path.join(dir, 'meta.json'), {
    sessionId: id,
    uid: process.getuid(),
    createdAt: new Date().toISOString(),
  });
  return session;
}

export function loadSession(id) {
  return assertOwnedSession(id);
}

export async function freezeTarget(session, files) {
  const names = Object.keys(files).sort();
  if (names.join('\0') !== [...TARGET_FILES].sort().join('\0')) {
    throw new Error('target must contain exactly the three authorized files');
  }
  const target = path.join(session.dir, 'target');
  fs.rmSync(target, { recursive: true, force: true });
  fs.mkdirSync(path.join(target, 'src'), { recursive: true, mode: 0o700 });
  for (const name of TARGET_FILES) {
    const dest = path.join(target, name);
    fs.mkdirSync(path.dirname(dest), { recursive: true, mode: 0o700 });
    fs.writeFileSync(dest, files[name], { mode: 0o600 });
  }
  const problems = inspectTargetTree(target);
  if (problems.length) throw new Error('target tree rejected');
  const digest = fingerprintFiles(files);
  if (fingerprintDir(target) !== digest) throw new Error('frozen bytes mismatch');
  writeJson(path.join(session.dir, 'freeze.json'), {
    digest,
    files: TARGET_FILES,
    frozenAt: new Date().toISOString(),
  });
  return { digest, files: TARGET_FILES };
}

export function currentDigest(session) {
  return fingerprintDir(path.join(session.dir, 'target'));
}

export function readFreeze(session) {
  return readJson(path.join(session.dir, 'freeze.json'));
}

export async function cleanSession(id) {
  const session = assertOwnedSession(id);
  if (session.meta.uid !== undefined && session.meta.uid !== process.getuid()) {
    throw new Error('invalid session');
  }
  fs.rmSync(session.dir, { recursive: true, force: true });
}
