#!/usr/bin/env node
import { lstatSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describeCapability, listCapabilities } from './capability';
import { manifest, readDefinitions } from './capability-manifest';

const commands = ['capability list', 'capability show <id>', 'capability verify <id>'];

function output(data: object, code = 0) {
  process.stdout.write(JSON.stringify({ version: 1, ...data }) + '\n');
  process.exitCode = code;
}

// 只检查文件。逐段检查，连同指向项目内的符号链接也不跟随。
function checkFile(reference?: string) {
  if (reference === undefined) return 'undeclared';
  const file = reference.split('#', 1)[0];
  const parts = file.split('/');
  if (/[\\:\x00-\x1f]/.test(file) || parts.some(p => !p || p === '..')) return 'unsafe';

  let path = '.';
  try {
    for (let i = 0; i < parts.length; i++) {
      path = join(path, parts[i]);
      const entry = lstatSync(path);
      if (entry.isSymbolicLink()) return 'unsafe';
      const matches = i === parts.length - 1 ? entry.isFile() : entry.isDirectory();
      if (!matches) return 'missing';
    }
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    return code === 'ENOENT' || code === 'ENOTDIR' ? 'missing' : 'unknown';
  }
  return 'present';
}

// npm 脚本由操作者审查后独立运行。只给出参数，不输出脚本正文。
function verificationCommand(id: string) {
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(id) || checkFile('package.json') !== 'present') return null;
  try {
    const { scripts } = JSON.parse(readFileSync('package.json', 'utf8'));
    const name = 'verify:' + id;
    const script = scripts?.[name];
    if (typeof script === 'string' && script.trim()) return ['npm', 'run', name];
  } catch {
    // 缺少可读的本地脚本时不推断运行命令。
  }
  return null;
}

function main(args: string[]) {
  const [group, action, id] = args;
  if (!args.length || (args.length === 1 && group === '--help')) {
    return output({ manifest, commands, verification: 'Checks local files only. Review the suggested npm script before running it separately.' });
  }
  const list = action === 'list' && args.length === 2;
  const lookup = (action === 'show' || action === 'verify') && args.length === 3 && id.trim().length > 0;
  if (group !== 'capability' || !(list || lookup)) return output({ error: 'USAGE', commands }, 2);

  const definitions = readDefinitions();
  if (list) return output({ capabilities: listCapabilities(definitions) });

  const view = describeCapability(id, definitions);
  if (action === 'show') return output({ view });

  const checks = {
    implementation: checkFile(view.implementation),
    rules: checkFile(view.rules),
    evidence: checkFile(view.evidence),
    verify: checkFile(view.verify),
  };
  const complete = Object.values(checks).every(status => status === 'present');
  return output({
    id, scope: 'files', checks, acceptance: 'not-run',
    command: checks.verify === 'present' ? verificationCommand(id) : null,
    ...(complete ? {} : { error: 'INCOMPLETE_REFERENCES' }),
  }, complete ? 0 : 3);
}

try {
  main(process.argv.slice(2));
} catch (error) {
  const code = (error as NodeJS.ErrnoException).code;
  const known = ['MANIFEST_NOT_FOUND', 'INVALID_MANIFEST', 'INVALID_CAPABILITY',
    'DUPLICATE_CAPABILITY_ID', 'CAPABILITY_NOT_FOUND'];
  output({ error: code && known.includes(code) ? code : 'CLI_ERROR' }, 1);
}
