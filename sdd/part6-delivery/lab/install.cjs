const fs = require('node:fs');
const path = require('node:path');
const {candidateArchive} = require('../../../scripts/compat/candidate-archive');
function inspect({lock,existing,template,guide,delivery},expected) {
  if (existing) return 'Preserve the existing app. Choose a new directory.';
  if (!lock) return 'Check the npm cache or install the reviewed archive before starting.';
  if (!guide || !expected.integrity || lock.version !== expected.version || lock.integrity !== expected.integrity)
    return 'Stop and restore the reviewed package and lock, then run npm ci.';
  if (template && delivery===false) return 'Missing delivery runner. Restore the reviewed archive with npm ci.';
  return template ? 'ready' : 'Use the matching quick-start guide. No starter is installed.';
}
module.exports = {inspect};
if (require.main === module) {
  const [archive,target] = process.argv.slice(2);
  if (!target || !/^[a-z][a-z0-9-]{0,63}$/.test(target)) throw Error('Specify local archive and new project name');
  const {integrity} = candidateArchive(archive);
  const dir = 'node_modules/@fsiaonma/elpis';
  const file = 'package-lock.json';
  const lock = fs.existsSync(file) && JSON.parse(fs.readFileSync(file)).packages?.[dir];
  const has = name => fs.existsSync(path.join(dir,name));
  const result = inspect({lock,existing:!!fs.lstatSync(target,{throwIfNoEntry:false}),
    template:has('starter/start.cjs'),delivery:has('dist/delivery/project.js'),guide:has('docs/guide/quick-start.md')},
    {version:require('../../../package.json').version,integrity});
  console.log(result);
  if (result !== 'ready') process.exitCode=1;
}
