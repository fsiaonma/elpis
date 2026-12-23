import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const TARGET_FILES = ['CONTRIBUTING.md', 'src/latency.ts', 'src/review.ts'];
const TARGET_DIRS = new Set(['src']);

export function fingerprintFiles(files) {
  const names = Object.keys(files).sort();
  const hash = createHash('sha256');
  for (const name of names) {
    hash.update(name);
    hash.update('\0');
    hash.update(Buffer.from(files[name], 'utf8'));
    hash.update('\0');
  }
  return hash.digest('hex');
}

export function inspectTargetTree(dir) {
  const problems = [];
  const seenFiles = new Set();
  function walk(rel) {
    const full = rel ? path.join(dir, rel) : dir;
    let entries;
    try {
      entries = fs.readdirSync(full, { withFileTypes: true });
    } catch {
      problems.push('unreadable');
      return;
    }
    for (const entry of entries) {
      const child = rel ? `${rel}/${entry.name}` : entry.name;
      const childPath = path.join(dir, ...child.split('/'));
      let stat;
      try {
        stat = fs.lstatSync(childPath);
      } catch {
        problems.push('unreadable');
        continue;
      }
      if (stat.isSymbolicLink()) {
        problems.push('link');
        continue;
      }
      if (stat.isDirectory()) {
        if (!TARGET_DIRS.has(child)) problems.push('extra-dir');
        else walk(child);
        continue;
      }
      if (!stat.isFile()) {
        problems.push('wrong-path');
        continue;
      }
      if (!TARGET_FILES.includes(child)) problems.push('extra-file');
      else seenFiles.add(child);
    }
  }
  if (!fs.existsSync(dir) || fs.lstatSync(dir).isSymbolicLink() || !fs.lstatSync(dir).isDirectory()) {
    return ['wrong-path'];
  }
  walk('');
  for (const name of TARGET_FILES) {
    if (!seenFiles.has(name)) problems.push('missing-file');
  }
  return problems;
}

export function readTargetFiles(dir) {
  const problems = inspectTargetTree(dir);
  if (problems.length) {
    const error = new Error(problems[0]);
    error.code = 'TARGET_TREE';
    error.problems = problems;
    throw error;
  }
  const files = {};
  for (const name of TARGET_FILES) {
    const file = path.join(dir, name);
    const stat = fs.lstatSync(file);
    if (!stat.isFile() || stat.isSymbolicLink()) {
      const error = new Error('wrong-path');
      error.code = 'TARGET_TREE';
      throw error;
    }
    files[name] = fs.readFileSync(file, 'utf8');
  }
  return files;
}

export function fingerprintDir(dir) {
  return fingerprintFiles(readTargetFiles(dir));
}

export function digestJson(value) {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

export function fileSha256(file) {
  return createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}
