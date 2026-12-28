// 真正走 SDK 和 HTTP，不接触模型平台或应用配置。
const http = require('node:http');
const { once } = require('node:events');

async function localOpenAI(reply, work) {
	const requests = [];
	const server = http.createServer(async (req, res) => {
		const chunks = [];
		for await (const chunk of req) chunks.push(chunk);
		const body = JSON.parse(Buffer.concat(chunks).toString());
		const call = { path: req.url, body, authorized: req.headers.authorization === 'Bearer offline' };
		requests.push(call);
		const response = reply(call, requests.length);
		if (!response) return; // 保留在途请求，供取消用例观察。
		res.writeHead(response.error ? 400 : 200, { 'Content-Type': 'application/json' });
		res.end(JSON.stringify(response));
	});
	server.listen(0, '127.0.0.1');
	await once(server, 'listening');
	try {
		const local = { provider: 'openai-compatible', apiKey: 'offline', model: 'test-model',
			baseURL: 'http://127.0.0.1:' + server.address().port + '/v1/' };
		return await work({ default: 'local', models: { local } }, requests);
	} finally {
		server.closeAllConnections();
		await new Promise(resolve => server.close(resolve));
	}
}

function completion(content, calls) {
	return {
		id: 'offline', object: 'chat.completion', created: 1, model: 'test-model',
		usage: { prompt_tokens: 3, completion_tokens: 2, total_tokens: 5 },
		choices: [{ index: 0, finish_reason: calls ? 'tool_calls' : 'stop',
			message: { role: 'assistant', content, ...(calls ? { tool_calls: calls } : {}) } }]
	};
}

module.exports = { localOpenAI, completion };
