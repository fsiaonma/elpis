// Run only through verify.cjs. The process loads the real server and compiled modules
// from the disposable application, with no production configuration or external models.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { createRequire } = require('node:module');
const { randomBytes, randomUUID } = require('node:crypto');
const { setTimeout: sleep } = require('node:timers/promises');
const { proxy } = require('../v3-19-verify.cjs');
const root = fs.realpathSync(process.env.TMPDIR);
assert.match(path.basename(root), /^ep21-\w+$/);
assert.equal(process.cwd(), path.join(root, 'demo'));
const local = createRequire(path.resolve('package.json'));
const { withDatabase } = local('./verify-database');
const { TraceService } = local('@fsiaonma/elpis/nest');
const { buildSignHeaders } = local('./scripts/sign-headers');
const secret = () => randomBytes(32).toString('hex');
const progress = step => console.log('CHECK ' + step);
const histories = [];
let resumeId;
let privateSeen = false;
const call = (name, args) => ({ id: randomUUID(), type: 'function', function: { name, arguments: JSON.stringify(args) } });
class Fixed {
	async chat(messages, options) {
		if (/SYNTH_S3_MARKER|\/data\/resumes\//.test(JSON.stringify(messages))) privateSeen = true;
		const names = (options.tools || []).map(tool => tool.function.name);
		const reply = { role: 'assistant', content: '' };
		const turn = messages.filter(m => m.role === 'assistant').length;
		if (names.includes('project-query')) {
			assert.deepEqual(names, ['project-query']);
			const users = messages.filter(m => m.role === 'user').map(m => m.content);
			if (messages.at(-1).role !== 'tool') {
				histories.push(users);
				reply.tool_calls = [call('project-query', { projKey: 'lab' })];
			} else {
				assert.ok(messages.at(-1).content.includes('Agent 实验室'));
				reply.content = 'Agent 实验室';
			}
		} else if (names.includes('invoke_agent') && turn < 2) {
			reply.tool_calls = (turn ? ['profile-analyst', 'match-scorer'] : ['resume-analyst'])
				.map(agent => call('invoke_agent', { agent, input: JSON.stringify({ resumeId }) }));
		} else if (names.includes('parse-document') && !turn) {
			reply.tool_calls = [call('parse-document', { resumeId })];
		} else reply.content = JSON.stringify({ resumeId, degraded: [] });
		return reply;
	}
}

async function exercise(dbRoot, socketPath, admin) {
	progress('database');
	const [[server]] = await admin.query('SELECT @@datadir AS dir, @@skip_networking AS isolated, VERSION() AS version');
	assert.equal(fs.realpathSync(server.dir), path.join(dbRoot, 'data'));
	assert.equal(Number(server.isolated), 1);
	const password = secret();
	await admin.query('CREATE DATABASE trial');
	await admin.query("CREATE USER 'trial'@'localhost' IDENTIFIED BY ?", [password]);
	await admin.query('CREATE TABLE trial.t_user (user_id VARCHAR(16), username VARCHAR(16), password VARCHAR(64), nickname VARCHAR(16), status INT)');
	await admin.query('CREATE TABLE trial.t_resume (id VARCHAR(40) PRIMARY KEY, file_name TEXT, file_path TEXT, uploaded_at DATETIME, status VARCHAR(20), parsed LONGTEXT, cand_name TEXT, top_degree TEXT, last_company TEXT, skill_count INT)');
	await admin.query('CREATE TABLE trial.t_job (id INT PRIMARY KEY, title TEXT, company TEXT, city TEXT, level TEXT, salary_range TEXT, created_at DATETIME)');
	await admin.query("INSERT INTO trial.t_job VALUES (1,'Test role','Demo','North','A','x',NOW()),(2,'Other','Demo','South','B','y',NOW())");
	await admin.query("GRANT SELECT ON trial.* TO 'trial'@'localhost'");
	await admin.query("GRANT INSERT, UPDATE ON trial.t_resume TO 'trial'@'localhost'");
	const accounts = {};
	for (const name of ['alice', 'bob', 'inactive']) {
		accounts[name] = { username: name, password: secret() };
		await admin.execute('INSERT INTO trial.t_user VALUES (?, ?, ?, ?, ?)',
			['id-' + name, name, accounts[name].password, name, name === 'inactive' ? -1 : 1]);
	}

	process.chdir(path.join(root, 'demo'));
	process.env._ENV = 'beta';
	// Override only the isolated copy before application bootstrap. No MCP, embeddings or real account.
	const config = local('./config/config.default');
	assert.equal(config.ai.access, local('./config/ai-access'));
	config.ai = { access: config.ai.access, llm: { default: 'qwen', models: { qwen: { use: Fixed } } },
		store: { trace: './data/trace', memory: { path: './data/memory', maxTurns: 12 } } };
	fs.writeFileSync('config/config.beta.js', 'module.exports = {};');
	Object.assign(local('./config/config.beta'), { jwtSecreKey: secret(), db: {
		client: 'mysql2', connection: { socketPath, user: 'trial', password, database: 'trial' }, pool: { min: 0, max: 3 }
	} });
	progress('startup');
	const app = await local('./server');
	const traces = app.get(TraceService);
	let front;
	const cookies = {};
	const result = { mysql: server.version, stage: 'beta', model: 'fixed', documents: [] };
	try {
		const { address, port } = app.getHttpServer().address();
		assert.equal(address, '127.0.0.1');
		front = await proxy(process.cwd(), port);
		const client = await import(local.resolve('./app/pages/widgets/agent-chat/sse-client.js'));
		async function request(route, user, data, code, sign = true) {
			const headers = { proj_key: 'lab', ...(sign ? buildSignHeaders() : {}) };
			if (cookies[user]) headers.cookie = cookies[user];
			let bytes;
			if (data instanceof FormData) {
				const body = new Response(data);
				headers['Content-Type'] = body.headers.get('content-type');
				bytes = Buffer.from(await body.arrayBuffer());
			} else if (data) bytes = Buffer.from(JSON.stringify(data));
			if (bytes) headers['Content-Length'] = bytes.length;
			const response = await new Promise((resolve, reject) => {
				const req = http.request({ socketPath: front.socketPath, path: '/api/' + route, headers,
					method: data ? 'POST' : 'GET', signal: AbortSignal.timeout(8000) }, resolve);
				req.on('error', reject);
				req.end(bytes);
			});
			const chunks = [];
			for await (const chunk of response) chunks.push(chunk);
			const text = Buffer.concat(chunks).toString();
			assert.ok(response.complete && !/SYNTH_S3_MARKER|inputRef|file_path|id-alice|id-bob|forged/.test(text));
			let body;
			if (route.endsWith('/stream')) {
				assert.match(response.headers['content-type'], /^text\/event-stream/);
				const events = [];
				await client.consumeSseStream(new Response(text), {
					onEvent: (name, payload) => events.push([name, payload]), onError: error => { throw error; }
				});
				assert.equal(events.at(-1)[0], 'done');
				assert.equal(events.filter(([name]) => name === 'done').length, 1);
				body = events.at(-1)[1];
				assert.equal(events.filter(([name]) => name === 'delta').map(e => e[1].content).join(''), body.data.output);
			} else body = JSON.parse(text);
			if (code) {
				assert.equal(body.success, false);
				assert.equal(body.code, code);
				return;
			}
			assert.equal(body.success, true);
			if (route === 'auth/login') {
				const cookie = response.headers['set-cookie'][0];
				assert.ok(cookie.startsWith('token=') && /; HttpOnly/i.test(cookie));
				assert.equal(body.data.nickname, user);
				cookies[user] = cookie.split(';')[0];
			}
			if (route.startsWith('ai/')) assert.match(response.headers['cache-control'], /no-store/);
			return body.data;
		}

		progress('login');
		const agent = 'project-assistant';
		const input = text => ({ agent, input: text, threadId: 'shared', scope: 'forged' });
		const run = 'ai/agent/run';
		await request(run, null, input('none'), 50000);
		await request('auth/login', 'inactive', accounts.inactive, 50000);
		for (const name of ['alice', 'bob']) await request('auth/login', name, accounts[name]);
		await request(run, 'alice', input('unsigned'), 445, false);
		await request(run, 'alice', { ...input('denied'), agent: 'studio-supervisor' }, 40301);
		assert.deepEqual(await request('ai/agent/list', 'alice'), [{ name: agent }]);
		assert.deepEqual(await request('ai/tool/list', 'alice'), []);
		assert.equal(histories.length, 0);
		progress('chat');
		for (const [who, prompt, suffix] of [['alice', 'first', ''], ['bob', 'other', '/stream'], ['alice', 'again', '/stream']]) {
			const answer = await request(run + suffix, who, input(prompt));
			assert.equal(answer.output, 'Agent 实验室');
			assert.deepEqual(await traces.flush(answer.runId), { execution: 'completed', persistence: 'saved' });
			const route = 'ai/trace/' + answer.runId;
			const own = await request(route, who);
			assert.equal(own.runId, answer.runId);
			assert.ok(own.steps.some(step => step.type === 'skill' && step.name === 'project-query' && !step.error));
			assert.ok(!/observation|args|result|owner|scope/.test(JSON.stringify(own)));
			await request(route, who === 'alice' ? 'bob' : 'alice', undefined, 40401);
		}
		assert.deepEqual(histories, [['first'], ['other'], ['first', 'again']]);
		result.scopedRuns = histories.length;
		progress('filters');
		const jobs = await request('proj/job/list?title=role&company=Demo&city=North&level=A', 'alice');
		assert.deepEqual(jobs.map(job => job.id), [1]);
		assert.equal((await request('resume/sandbox-mode', 'alice')).enabled, true);
		for (const [file, status] of [['single-column.pdf', 'parsed'], ['empty.pdf', 'failed']]) {
			progress('upload-' + status);
			const form = new FormData();
			const bytes = fs.readFileSync('mcp-servers/resume-parser-py/tests/fixtures/' + file);
			form.append('file', new Blob([bytes], { type: 'application/pdf' }), file);
			resumeId = (await request('proj/resume', 'alice', form)).id;
			assert.ok(resumeId);
			const route = 'resume/' + resumeId + '/analyze';
			await request(route, 'bob', {}, 400);
			assert.equal((await request(route, 'alice', {})).status, 'parsing');
			progress('persist-' + status);
			let row;
			for (let i = 0; i < 200; i++) {
				[[row]] = await admin.execute('SELECT status, parsed FROM trial.t_resume WHERE id = ?', [resumeId]);
				if (row.status !== 'parsing') break;
				await sleep(50);
			}
			assert.equal(row.status, status);
			if (status === 'parsed') assert.ok(JSON.parse(row.parsed).raw_text.includes('SYNTH_S3_MARKER'));
			else assert.equal(row.parsed, null);
			const detail = await request(route, 'alice');
			assert.equal(detail.status, status);
			assert.ok(detail.runId);
			assert.equal((await traces.flush(detail.runId)).persistence, 'saved');
			await request('ai/trace/' + detail.runId, 'alice', undefined, 40401);
			result.documents.push(status);
		}
		const list = await request('resume/list?fileName=empty&status=failed', 'alice');
		assert.deepEqual(list.map(row => row.id), [resumeId]);
		assert.equal(privateSeen, false);
		const records = fs.readdirSync('data/trace').filter(name => name.endsWith('.json'));
		assert.equal(records.length, 9);
		for (const name of records) {
			const id = path.basename(name, '.json');
			assert.deepEqual(await traces.flush(id), { execution: 'completed', persistence: 'saved' });
			assert.equal((await traces.load(id)).runId, id);
		}
	} finally {
		try { await front?.stop(); } finally { await app.close(); }
	}
	const [sessions] = await admin.query("SELECT ID FROM information_schema.PROCESSLIST WHERE USER='trial'");
	assert.equal(sessions.length, 0);
	result.sessionsAfterClose = sessions.length;
	const files = fs.readdirSync('data/trace').filter(f => f.endsWith('.json'));
	for (const file of files) {
		const text = fs.readFileSync(path.join('data/trace', file), 'utf8');
		assert.equal(typeof JSON.parse(text).output, 'string');
		assert.ok(!/SYNTH_S3_MARKER|\/data\/resumes\//.test(text));
	}
	result.traceFiles = files.length;
	fs.writeFileSync(path.join(root, 'demo.json'), JSON.stringify(result));
}

withDatabase(exercise).catch(error => {
	const line = error.stack?.match(/demo\.cjs:(\d+):/);
	console.error('CHECK demo-' + (line?.[1] || 'error') + ' ' + (error.code || 'FAILED'));
	process.exitCode = 1;
});
