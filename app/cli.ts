#!/usr/bin/env node
import { verifyReferences } from './capability-files';
import { inspectImpact } from './capability-impact';
import { describeCapability, listCapabilities } from './capability';
import { manifest, readDefinitions } from './capability-manifest';

const commands = ['capability list', 'capability show <id>', 'capability verify <id>', 'capability impact <id-or-task>'];

function output(data: object, code = 0) {
  process.stdout.write(JSON.stringify({ version: 1, ...data }) + '\n');
  process.exitCode = code;
}

function main(args: string[]) {
  const [group, action, id] = args;
  if (!args.length || (args.length === 1 && group === '--help')) {
    return output({ manifest, commands, verification: 'Checks local files only. Review the suggested npm script before running it separately.' });
  }
  const list = action === 'list' && args.length === 2;
  const lookup = (action === 'show' || action === 'verify' || action === 'impact') && args.length === 3 && id.trim().length > 0;
  if (group !== 'capability' || !(list || lookup)) return output({ error: 'USAGE', commands }, 2);

  const definitions = readDefinitions();
  if (list) return output({ capabilities: listCapabilities(definitions) });

  if (action === 'impact') return output(inspectImpact(id, definitions));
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
    'DUPLICATE_CAPABILITY_ID', 'CAPABILITY_NOT_FOUND', 'AMBIGUOUS_CAPABILITY'];
  output({ error: code && known.includes(code) ? code : 'CLI_ERROR' }, 1);
}
