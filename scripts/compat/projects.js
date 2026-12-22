const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const target = '@fsiaonma/elpis';
const sections = ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies'];
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const regular = file => fs.lstatSync(file, { throwIfNoEntry: false })?.isFile();

// 清单阶段只提取元数据。锁文件必须在每个项目的安装阶段单独校验。
function metadata(file) {
	try {
		return regular(file) ? read(file) : undefined;
	} catch {
		console.warn('无法读取', file);
		return undefined;
	}
}

function git(dir, ...args) {
	return execFileSync('git', ['--no-optional-locks', '-C', dir, ...args],
		{ encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
}

function discover(parent) {
	const list = [];
	for (const entry of fs.readdirSync(parent, { withFileTypes: true })) {
		const dir = path.join(parent, entry.name);
		const manifest = path.join(dir, 'package.json');
		if (!entry.isDirectory() || !fs.existsSync(path.join(dir, '.git')) || !regular(manifest)) continue;
		const pkg = metadata(manifest);
		const section = sections.find(key => pkg?.[key]?.[target]);
		if (!section || pkg.name === target) continue;
		const file = path.join(dir, 'package-lock.json');
		const lock = metadata(file)?.packages?.['node_modules/' + target];
		const dep = path.join(dir, 'node_modules', target);
		const installed = path.join(dep, 'package.json');
		const scripts = pkg.scripts || {};
		const build = scripts.build ? ['build'] : ['build:modules', scripts['build:prod'] ? 'build:prod' : 'build:web']
			.filter(key => scripts[key]);
		// 仅运行已核对的离线脚本，不能用 test:* 匹配线上评测和 watch。
		const tests = scripts.test ? ['test'] :
			['test:world', 'test:fitroom', 'test:engine', 'test:lab'].filter(key => scripts[key]);
		if (scripts['mcp:test']) tests.push('mcp:test');
		list.push({
			name: entry.name, dir, section, declared: pkg[section][target],
			locked: lock?.link ? 'link' : lock?.version,
			installed: metadata(installed)?.version,
			linked: Boolean(fs.lstatSync(dep, { throwIfNoEntry: false })?.isSymbolicLink()),
			build, tests,
			web: regular(path.join(dir, 'build.js')) &&
				fs.readFileSync(path.join(dir, 'build.js'), 'utf8').includes('frontendBuild'),
		});
	}
	return list.sort((a, b) => a.name.localeCompare(b.name));
}

function select(list, args) {
	if (!args.length || (args.length === 1 && args[0] === '--list')) return [];
	if (!list.length) throw new Error('未发现依赖 Elpis 的同级 Git 仓库');
	if (args.length === 1 && args[0] === '--all') return list;
	const chosen = new Set();
	for (let i = 0; i < args.length; i += 2) {
		const p = list.find(item => item.name === args[i + 1]);
		if (args[i] !== '--project' || !p) throw new Error('请使用 --list、--all 或 --project <清单中的目录名>');
		chosen.add(p);
	}
	return [...chosen];
}

function snapshot(dir, dest) {
	const tracked = new Set(git(dir, 'ls-files', '-z', '--cached').split('\0'));
	const extra = git(dir, 'ls-files', '-z', '--others', '--exclude-standard').split('\0')
		.filter(f => !f.startsWith('data/'));
	fs.mkdirSync(dest, { recursive: true });
	const base = fs.realpathSync(dir);
	for (const file of new Set([...tracked, ...extra])) {
		if (!file || /(^|\/)(node_modules|\.git|\.elpis|\.radar|\.npmrc|config\.local\.js|logs)(\/|$)/.test(file) ||
			/^(dist(?:-demo)?|app\/public\/dist|data-test|outputs)(\/|$)|\.tsbuildinfo$/.test(file)) continue;
		const sample = tracked.has(file) && file.startsWith('fixtures/') && file.endsWith('/.env.example');
		if (!sample && /(^|\/)\.env(\.|$)/.test(file)) continue;
		const src = path.join(base, file);
		// Git 索引可能仍有已删除的文件，或其父目录已被用户替换为符号链接。
		if (!fs.existsSync(src) || !regular(src) || fs.realpathSync(src) !== src) continue;
		const to = path.join(dest, file);
		fs.mkdirSync(path.dirname(to), { recursive: true });
		fs.copyFileSync(src, to);
	}
}

function checkWeb(dir) {
	const folder = path.join(dir, 'app/public/dist');
	const entries = fs.readdirSync(folder).filter(f => /^entry\..+\.tpl$/.test(f));
	if (!entries.length) throw new Error('未生成前端入口模板');
	for (const entry of entries) {
		const html = fs.readFileSync(path.join(folder, entry), 'utf8');
		const scripts = [...html.matchAll(/src=["']\/dist\/(prod\/js\/[\w.-]+\.js)["']/g)].map(m => m[1]);
		if (!scripts.some(f => f.startsWith('prod/js/' + entry.slice(0, -4) + '-'))) {
			throw new Error(entry + ' 未引用对应的生产入口');
		}
		for (const file of scripts) {
			if (!fs.statSync(path.join(folder, file)).size) throw new Error('空脚本 ' + file);
		}
	}
	return entries.length;
}

function missingTests(dir, script) {
	const app = path.join(dir, 'app');
	if (!script?.includes('--test') || !script.includes('dist/**/*.test.js') || !fs.existsSync(app)) return [];
	return fs.readdirSync(app, { recursive: true })
		.filter(file => file.endsWith('.test.ts') && !regular(path.join(dir, 'dist', file.slice(0, -3) + '.js')))
		.map(file => path.join('app', file));
}

module.exports = { target, read, discover, select, snapshot, checkWeb, git, missingTests };
