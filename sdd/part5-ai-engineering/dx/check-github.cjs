// 只读校验匿名 API 返回的 JSON 文件，未登录请求的 404 必须保留。
const fs = require('node:fs');
const plan = require('./github.json');
const tag = require('../release/v3-1-0.json');
const [repo, ref, release] = process.argv.slice(2).map(file => JSON.parse(fs.readFileSync(file, 'utf8')));
const expected = fs.readFileSync(__dirname + `/release-${tag.archive.version}.md`, 'utf8').trim();
const checks = {
  repository: repo.full_name === 'fsiaonma/elpis',
  description: repo.description === plan.description,
  homepage: repo.homepage === plan.homepage,
  topics: !!repo.topics && plan.topics.every(topic => repo.topics.includes(topic)),
  tag: tag.sourceTag === `refs/tags/${plan.tag}` && ref.ref === tag.sourceTag && ref.object?.type === 'tag' && ref.object.sha === tag.tagObject,
  archive: release.assets?.some(asset => asset.name === tag.archive.filename &&
    asset.size === tag.archive.bytes && asset.digest === tag.github.digest &&
    asset.browser_download_url === tag.github.asset),
  release: release.tag_name === plan.tag && release.name === plan.title &&
    release.draft === false && release.prerelease === false &&
    release.body?.replace(/\r\n/g, '\n').trim() === expected
};
console.log(checks);
if (!Object.values(checks).every(Boolean)) process.exitCode = 1;
