import { lstatSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { CapabilityView } from './definition';

export function isRelativeFile(file: string) {
  return !/[\\:\x00-\x1f]/.test(file) && file.split('/').every(part => part && part !== '..');
}

// 只检查文件。逐段检查，连同指向项目内的符号链接也不跟随。
export function checkFile(reference?: string, kind: 'file' | 'directory' = 'file') {
  if (reference === undefined) return 'undeclared';
  const file = reference.split('#', 1)[0];
  if (!isRelativeFile(file)) return 'unsafe';
  const parts = file.split('/');

  let path = '.';
  try {
    for (let i = 0; i < parts.length; i++) {
      path = join(path, parts[i]);
      const entry = lstatSync(path);
      if (entry.isSymbolicLink()) return 'unsafe';
      const matches = i === parts.length - 1 && kind === 'file' ? entry.isFile() : entry.isDirectory();
      if (!matches) return 'missing';
    }
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    return code === 'ENOENT' || code === 'ENOTDIR' ? 'missing' : 'unknown';
  }
  return 'present';
}

// npm 脚本由操作者审查后独立运行。只给出参数，不输出脚本正文。
function verificationCommand(id: string, suite=false) {
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(id) || checkFile('package.json') !== 'present') return null;
  try {
    const { scripts } = JSON.parse(readFileSync('package.json', 'utf8'));
    const name = suite ? 'test' : 'verify:' + id;
    const script = scripts?.[name];
    if (typeof script === 'string' && script.trim()) return suite ? ['npm','test'] : ['npm', 'run', name];
  } catch {
    // 缺少可读的本地脚本时不推断运行命令。
  }
  return null;
}

export function verifyReferences(view: CapabilityView) {
  const checks = {
    implementation: checkFile(view.implementation),
    rules: checkFile(view.rules),
    evidence: checkFile(view.evidence),
    verify: checkFile(view.verify),
  };
  return {
    id: view.id, scope: 'files' as const, checks, acceptance: 'not-run' as const,
    command: checks.verify === 'present' ? verificationCommand(view.id) : null,
  };
}

// Suggest only fixed npm argument lists. The operator reviews the actual scripts and their hooks.
export function localCheck(view: CapabilityView) {
  const test = checkFile(view.verify)==='present' ? view.verify : null;
  const focused = test && verificationCommand(view.id);
  const command = focused || (test && verificationCommand(view.id,true));
  return {test,command,scope:focused?'capability':command?'suite':'unknown',
    acceptance:'not-run',next:command?'review tests and npm hooks, then run separately if authorized':'review missing test or script'};
}
