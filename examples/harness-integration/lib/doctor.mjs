import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { copyDir, digestFile, loadCopy, readJson, requireLab } from './lab.mjs';

const EXPECTED_HEAD = {
  repomap: '142de03',
  context: '69ee03d',
  sandbox: 'f9f4520',
  observe: '53907fc',
  eval: 'a968e5d',
};

function nodeOk() {
  return /^v22\.(1[3-9]|[2-9]\d)\./.test(process.version);
}

function gitOk() {
  try {
    execFileSync('git', ['--version'], { stdio: 'pipe' });
    return true;
  } catch {
    return false;
  }
}

function copyReady(name) {
  try {
    const dir = copyDir(name);
    const stat = fs.lstatSync(dir);
    if (stat.isSymbolicLink() || !stat.isDirectory()) return false;
    if (fs.realpathSync(dir) !== dir) return false;
    return fs.existsSync(path.join(dir, 'package.json'))
      && fs.existsSync(path.join(dir, 'package-lock.json'));
  } catch {
    return false;
  }
}

function moduleOk(name, checks) {
  try {
    if (!copyReady(name)) return false;
    const req = loadCopy(name);
    return checks.every(([mod, key]) => typeof req(mod)[key] === 'function');
  } catch {
    return false;
  }
}

export async function doctor() {
  const root = requireLab();
  const versionsFile = path.join(root, 'versions.json');
  const versions = fs.existsSync(versionsFile) ? readJson(versionsFile) : {};
  const copies = {};
  const heads = {};
  const locks = {};
  const missing = [];
  for (const name of Object.keys(EXPECTED_HEAD)) {
    copies[name] = copyReady(name);
    if (!copies[name]) missing.push(`elpis-${name}`);
    const head = versions[name]?.head;
    heads[name] = typeof head === 'string' && head.startsWith(EXPECTED_HEAD[name]);
    try {
      locks[name] = copies[name] && digestFile(path.join(copyDir(name), 'package-lock.json')) === versions[name]?.lock;
    } catch {
      locks[name] = false;
    }
  }
  const modules = {
    repomap: moduleOk('repomap', [
      ['./dist/repo/snapshot', 'createSnapshot'],
      ['./dist/repo/snapshot-reader', 'openSnapshot'],
      ['./dist/analyzers/static', 'runStaticAnalysis'],
      ['./dist/evidence/report', 'createReport'],
      ['./dist/evidence/report', 'parseReport'],
    ]),
    context: moduleOk('context', [
      ['./dist/repo/snapshot', 'createSnapshot'],
      ['./dist/analyzers/conventions', 'extractConventionHints'],
      ['./dist/knowledge/validate-knowledge', 'validateKnowledgeBatch'],
      ['./dist/context/report', 'createContextReport'],
      ['./dist/context/report', 'parseContextReport'],
    ]),
    sandbox: moduleOk('sandbox', [
      ['./examples/agent-sandbox', 'createClient'],
      ['./examples/agent-sandbox/skill-review', 'reviewLatency'],
      ['./dist/runner/http', 'runnerServer'],
      ['./dist/runner/lifecycle', 'Lifecycle'],
      ['./operations/check_latency_budget/main', 'checkBudget'],
      ['./console/protocol', 'signHeaders'],
    ]),
    observe: copyReady('observe')
      && fs.existsSync(path.join(copyDir('observe'), 'server/dist/src/bootstrap.js')),
    eval: copyReady('eval')
      && fs.existsSync(path.join(copyDir('eval'), 'config/config.default.js'))
      && typeof loadCopy('eval')('@fsiaonma/elpis').serverStart === 'function',
  };
  const result = {
    ok: false,
    node: nodeOk(),
    git: gitOk(),
    lab: fs.existsSync(versionsFile),
    copies,
    heads,
    locks,
    missing,
    modules,
    probedServices: false,
  };
  result.ok = result.node && result.git && result.lab
    && missing.length === 0
    && Object.values(heads).every(Boolean)
    && Object.values(locks).every(Boolean)
    && Object.values(modules).every(Boolean);
  return result;
}
