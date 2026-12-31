const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const read = file => fs.readFileSync(path.join(__dirname, '../../part5-ai-engineering/coding-agent', file), 'utf8');

const protocol = {
  plan: '124a8bbd6f3ac84ca56c0b13f9c4b8c2b49cf495',
  start: {utc:'2026-12-30T08:05:19Z', source:'https://api.github.com/repos/fsiaonma/elpis', stars:635, forks:16},
  discovery:['A','B'], fixed:['A','B','C','D'], repeats:5, sequential:20,
  limits:{minutes:30, toolCalls:120, paidRequests:0},
  identities:['department-member','other-department','anonymous'],
  environment:'clean-install; synthetic data; fixed application model; no author context',
  stop:['time','tool budget','missing authorization','unsafe side effect'],
  feedback:'authorized failures only; no holdout or expected output'
};
function seal(text, expected) {
  if (createHash('sha256').update(text).digest('hex') !== expected) throw Error('Inputs changed: open a new batch');
}
function history() {
  const scenarios = read('spec.md').split('## 四个验收场景')[1].split('## ')[0];
  seal(scenarios,'bc39b021556ee00698c5b3e8adc04a241c96517e407e1527c2dec894aa4ccd4a');
  const data = read('trials.json');
  seal(data,'5dbfb30dc42911abd5b2c2b9b4801d98a4deb52af9f8278095f4d09e9606eafc');
  const {runs} = JSON.parse(data);
  const normal = runs.filter(r => r.exit === 0);
  return {attempts:runs.length, normal:normal.length,
    independent:runs.filter(r => r.result === 'independent-pass').length,
    gap:normal.filter(r => r.testsPassed > 0 && r.result === 'failed').length, claims:null};
}
function score(rows) {
  const count = fn => rows.filter(fn).length;
  const claims = count(r => r.claim === true);
  const falseClaims = count(r => r.claim === true && r.pass === false);
  return {attempts:rows.length, independent:count(r => r.pass === true),
    selfTested:count(r => r.testsPassed > 0), claims, missing:count(r => typeof r.claim !== 'boolean'),
    falseClaims, rate:claims && !rows.some(r => r.claim === true && typeof r.pass !== 'boolean') ? falseClaims/claims : null};
}
module.exports = {protocol, history, score};
if (require.main === module) console.log(JSON.stringify({protocol,history:history()},null,2));
