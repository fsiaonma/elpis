// 只读校验匿名 API 返回的 JSON 文件，未登录请求的 404 必须保留。
const fs = require('node:fs');
const plan = require('./github.json');
const tag = require('../part5-elpis-3/v3-23-npm-results.json');
const [repo, ref, release] = process.argv.slice(2).map(file => JSON.parse(fs.readFileSync(file, 'utf8')));
const expected = fs.readFileSync(__dirname + '/release-3.0.0.md', 'utf8').trim();
const checks = {
  repository: repo.full_name === 'fsiaonma/elpis',
  description: repo.description === plan.description,
  homepage: repo.homepage === plan.homepage,
  topics: !!repo.topics && plan.topics.every(topic => repo.topics.includes(topic)),
  tag: ref.ref === tag.sourceTag && ref.object?.type === 'tag' && ref.object.sha === tag.tagObject,
  release: release.tag_name === plan.tag && release.name === plan.title &&
    release.draft === false && release.prerelease === false &&
    release.body?.replace(/\r\n/g, '\n').trim() === expected
};
console.log(checks);
if (!Object.values(checks).every(Boolean)) process.exitCode = 1;
