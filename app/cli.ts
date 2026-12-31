#!/usr/bin/env node
import { checkFile, localCheck, verifyReferences } from './capability/files';
import { checkCapabilitySnapshot, generateCapabilitySnapshot } from './capability/analysis';
import { inspectImpact } from './capability/impact';
import { describeCapability, listCapabilities } from './capability/definition';
import { manifest, readDefinitions } from './capability/manifest';

const commands = [
  'capability list', 'capability show <id>', 'capability verify <id>', 'capability impact <id-or-task>',
  'capability snapshot [--check]',
];

// 只解释本地检查结果。提示中不插入用户参数、路径、源码或脚本正文。
const guidance: Record<string, string> = {
  USAGE: '运行 elpis --help 核对命令和参数。',
  MANIFEST_NOT_FOUND: '请切换到包含 elpis.capabilities.json 的应用根目录。首次接入请先确认业务规则。',
  INVALID_MANIFEST: '检查 elpis.capabilities.json 是否为普通文件，内容应是 JSON 数组。',
  INVALID_CAPABILITY: '检查 id、purpose、contract、implementation 是非空字符串，entries 和 skills 应为字符串数组。',
  DUPLICATE_CAPABILITY_ID: '检查声明数组中的重复 id，确认各入口引用后再改名。',
  CAPABILITY_NOT_FOUND: '用 elpis capability list 查找已声明的 ID。',
  AMBIGUOUS_CAPABILITY: '匹配多项。用 elpis capability list 核实后按完整 ID 查询。',
  INVALID_CITATION: '检查 analysis.knowledge 的引文能否在对应文件中唯一定位。',
  ANALYSIS_NOT_CONFIGURED: '核对目标能力的 analysis.sources 是否列出本地源码目录。',
  INVALID_ANALYSIS: '检查 analysis.sources、knowledge 和相对路径的格式。',
  ANALYSIS_SOURCE_ERROR: '检查源码目录、实现文件、权限、语法和分析限制。',
  AMBIGUOUS_IMPORT: '检查同名模块与导入后缀，明确实际使用的实现。',
};

function snapshotHint(state: string) {
  if (state === 'matched') return '快照与当前分析范围一致。请另查范围外调用者。';
  const reason = state === 'absent' ? '缺少快照' : state === 'invalid' ? '快照无效' : '快照已过期';
  return reason + '。运行 elpis capability snapshot 查看候选，审核差异后保存为 elpis.impact.json，再用 snapshot --check 复核。';
}

function output(data: object, code = 0, hint?: string) {
  process.stdout.write(JSON.stringify({ version: 1, ...data }) + '\n');
  process.exitCode = code;
  if (process.stdout.isTTY && process.stderr.isTTY) {
    const message = hint ?? ('error' in data && typeof data.error === 'string' ? guidance[data.error] : undefined);
    if (message) process.stderr.write(message + '\n');
  }
}

function main(args: string[]) {
  const [group, action, id] = args;
  if (!args.length || (args.length === 1 && group === '--help')) {
    return output({
      manifest, commands,
      delivery: 'elpis delivery <id> runs reviewed application code in elpis.delivery.cjs. Obtain authorization first. Before editing, use elpis delivery <id-or-task-or-file> --plan for read-only local checks.',
      impact: 'Quick checks recorded files only. Use capability impact <id-or-task> --strict to rescan the selected sources. Review coverage limits even on success.',
      snapshot: 'Set analysis.sources to local source directories. Review the generated JSON before saving elpis.impact.json. Use --check to rescan.',
      verification: 'Checks local files only. Review the suggested npm script before running it separately.',
    });
  }
  if (group==='delivery' && args.length===3 && id==='--plan' && action.trim() && !action.startsWith('-')) {
    return output(require('./delivery/project').developmentPlan(action));
  }
  if (group==='delivery' && args.length===2 && /^[a-z0-9][a-z0-9._-]*$/i.test(action)) {
    return require('./delivery/project').runProject(action);
  }
  const list = action === 'list' && args.length === 2;
  const snapshot = action === 'snapshot' && (args.length === 2 || (args.length === 3 && id === '--check'));
  const strict = action === 'impact' && args.length === 4 && args[3] === '--strict';
  const lookup = (action === 'show' || action === 'verify' || action === 'impact')
    && (args.length === 3 || strict) && id.trim().length > 0 && (action !== 'impact' || id !== '--strict');
  if (group !== 'capability' || !(list || lookup || snapshot)) return output({ error: 'USAGE', commands }, 2);

  const definitions = readDefinitions();
  if (list) return output({ capabilities: listCapabilities(definitions) });
  if (snapshot) {
    const candidate = generateCapabilitySnapshot(definitions);
    if (id !== '--check') return output(candidate);
    const state = checkCapabilitySnapshot(candidate);
    return output({ state }, state === 'matched' ? 0 : 3, snapshotHint(state));
  }

  if (action === 'impact') {
    const report = inspectImpact(id, definitions, undefined, strict);
    const state = report.impact.state;
    const hint = state === 'unavailable'
      ? '检查 coverage.error 与 scan 中的 uncoveredEntries、dynamic、unresolved，复核 analysis.sources 和实际入口。'
      : state !== 'matched' ? snapshotHint(state)
      : strict ? '检查 coverage.scan 和 limits，匹配只适用于已覆盖的静态引用。'
      : '只核对了已记录的文件。加 --strict 重扫以发现新增调用方。';
    return output(report, strict && state !== 'matched' ? 3 : 0, hint);
  }
  const view = describeCapability(id, definitions);
  if (action === 'show') return output({ view });

  const entry = checkFile('elpis.delivery.cjs');
  const command = entry==='present' && /^[a-z0-9][a-z0-9._-]*$/i.test(id) ? ['elpis','delivery',id] : null;
  const delivery = {command, entry, local:localCheck(view), next:command ? 'review local code and authorization first' : 'review local checks and independent expectations'};
  const report = {...verifyReferences(view),delivery};
  const gaps = Object.entries(report.checks).filter(([, state]) => state !== 'present');
  if (!gaps.length) return output(report, 0, '仅核对文件，业务验收仍为 not-run。审查测试及授权后单独运行。');
  const fields = gaps.map(([key, state]) => key + '=' + state).join(', ');
  return output({ ...report, error: 'INCOMPLETE_REFERENCES' }, 3,
    '核对声明引用 ' + fields + '。检查相对路径和普通文件，无依据时保留缺口。');
}

try {
  main(process.argv.slice(2));
} catch (error) {
  const code = (error as NodeJS.ErrnoException).code;
  const known = ['MANIFEST_NOT_FOUND', 'INVALID_MANIFEST', 'INVALID_CAPABILITY',
    'DUPLICATE_CAPABILITY_ID', 'CAPABILITY_NOT_FOUND', 'AMBIGUOUS_CAPABILITY',
    'ANALYSIS_NOT_CONFIGURED', 'INVALID_ANALYSIS', 'ANALYSIS_SOURCE_ERROR', 'AMBIGUOUS_IMPORT', 'INVALID_CITATION'];
  output({ error: code && known.includes(code) ? code : 'CLI_ERROR' }, 1);
}
