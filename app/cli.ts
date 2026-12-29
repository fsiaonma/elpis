#!/usr/bin/env node
import { verifyReferences } from './capability/files';
import { checkCapabilitySnapshot, generateCapabilitySnapshot } from './capability/analysis';
import { inspectImpact } from './capability/impact';
import { describeCapability, listCapabilities } from './capability/definition';
import { manifest, readDefinitions } from './capability/manifest';

const commands = [
  'capability list', 'capability show <id>', 'capability verify <id>', 'capability impact <id-or-task>',
  'capability snapshot [--check]',
];

function output(data: object, code = 0) {
  process.stdout.write(JSON.stringify({ version: 1, ...data }) + '\n');
  process.exitCode = code;
}

function main(args: string[]) {
  const [group, action, id] = args;
  if (!args.length || (args.length === 1 && group === '--help')) {
    return output({
      manifest, commands,
      impact: 'Quick checks recorded files only. Use capability impact <id-or-task> --strict to rescan the selected sources. Review coverage limits even on success.',
      snapshot: 'Set analysis.sources to local source directories. Review the generated JSON before saving elpis.impact.json. Use --check to rescan.',
      verification: 'Checks local files only. Review the suggested npm script before running it separately.',
    });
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
    return output({ state }, state === 'matched' ? 0 : 3);
  }

  if (action === 'impact') {
    const report = inspectImpact(id, definitions, undefined, strict);
    return output(report, strict && report.impact.state !== 'matched' ? 3 : 0);
  }
  const view = describeCapability(id, definitions);
  if (action === 'show') return output({ view });

  const report = verifyReferences(view);
  const complete = Object.values(report.checks).every(status => status === 'present');
  return complete ? output(report) : output({ ...report, error: 'INCOMPLETE_REFERENCES' }, 3);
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
