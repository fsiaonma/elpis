// 本地发布输入与归档复核。线上标签和 Release 另用 check-github.cjs。
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { candidateArchive } = require('./compat/candidate-archive');

function check(root, archive) {
	const read = name => fs.readFileSync(path.join(root, name), 'utf8');
	const pkg = JSON.parse(read('package.json'));
	const meta = JSON.parse(read('sdd/part5-ai-engineering/dx/github.json'));
	const tag = 'v' + pkg.version;
	const release = 'sdd/part5-ai-engineering/dx/release-' + pkg.version + '.md';
	const setup = 'npm install --save-exact ' + pkg.name;
	const install = setup + '@' + pkg.version;
	assert.ok(pkg.description.trim() && pkg.repository.url === 'git+https://github.com/fsiaonma/elpis.git', 'package.json');
	assert.ok(meta.tag === tag && meta.homepage === pkg.homepage && meta.description.trim() &&
		meta.title.startsWith('Elpis ' + pkg.version + ' '), 'sdd/part5-ai-engineering/dx/github.json');
	for (const file of ['README.md', 'README.zh-CN.md']) {
		const body = read(file);
		assert.ok(body.split('\n').includes(setup), file + ' · ' + setup);
		assert.doesNotMatch(body, /@fsiaonma\/elpis@/, file);
	}
	const landing = read('docs/index.html');
	assert.ok(landing.includes('<code>' + setup + '</code>'), 'docs/index.html');
	assert.doesNotMatch(landing, /@fsiaonma\/elpis@/, 'docs/index.html');
	for (const file of ['docs/guide/quick-start.md', 'docs/en/index.html', 'CHANGELOG.md', release]) {
		// Prior releases keep their own exact install commands.
		const content = file === 'CHANGELOG.md' ? read(file).split(/^## /m)[1] : read(file);
		assert.ok(content.includes(install), file + ' · ' + install);
		for (const match of content.matchAll(/npm install --save-exact @fsiaonma\/elpis@[\w.-]+/g)) {
			assert.equal(match[0], install, file);
		}
	}
	assert.ok(landing.includes('window.ELPIS_VERSION="' + pkg.version + '"'), 'docs/index.html');
	assert.ok(read('docs/en/index.html').includes('<meta name="elpis-version" content="' + pkg.version + '">'), 'docs/en/index.html');
	assert.ok(read(release).includes('/blob/' + tag + '/'), release);
	const heading = read('CHANGELOG.md').match(/^## (.*) · \d{4}-\d{2}-\d{2}$/m);
	assert.ok(heading && heading.index === read('CHANGELOG.md').search(/^## /m) && heading[1] === pkg.version, 'CHANGELOG.md');
	for (const name of pkg.files) {
		assert.doesNotMatch(name, /^(?:\.\/)?examples(?:\/|$)/, 'package.json · repository examples');
	}
	assert.deepEqual(pkg.files.filter(name => name.startsWith('starter/')).sort(),
		['starter/skills.cjs', 'starter/start.cjs'], 'package.json · starter');
	for (const hook of ['preinstall', 'install', 'postinstall']) assert.ok(!pkg.scripts[hook], hook);
	if (!archive) return;

	const { file } = candidateArchive(archive);
	const entries = execFileSync('tar', ['-tzf', file], { encoding: 'utf8', timeout: 10000 }).trim().split('\n');
	for (const entry of entries) {
		assert.doesNotMatch(entry, /^package\/examples(?:\/|$)/, entry);
		if (entry.startsWith('package/starter/')) assert.ok(pkg.files.includes(entry.slice('package/'.length)), entry);
	}
	const content = name => execFileSync('tar', ['-xOf', file, 'package/' + name], { encoding: 'utf8', timeout: 10000 });
	const manifest = JSON.parse(content('package.json'));
	for (const key of ['name', 'version', 'description', 'homepage', 'repository', 'engines', 'dependencies', 'files', 'scripts']) {
		assert.deepEqual(manifest[key], pkg[key], 'package.json · ' + key);
	}
	for (const name of ['README.md', 'README.zh-CN.md', 'CHANGELOG.md',
		...pkg.files.filter(name => name === 'DEVELOPMENT.md' || name.startsWith('skills/') || name.startsWith('starter/') || name.startsWith('docs/guide/'))]) {
		assert.ok(content(name) === read(name), name + ' · archive differs from source');
	}
}

module.exports = check;
if (require.main === module) check(path.resolve(__dirname, '..'), process.argv[2]);
