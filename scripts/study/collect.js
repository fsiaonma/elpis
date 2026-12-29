// 仅显式采集才联网。重放只接收记录，不接受其中的评分或执行指令。
const assert = require('node:assert/strict');
const { schedule } = require('./report');
const { hash, gradeResponse } = require('./verify');

async function deepseek(body) {
	const response = await fetch('https://api.deepseek.com/chat/completions', {
		method: 'POST', redirect: 'error', signal: AbortSignal.timeout(90000),
		headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + process.env.DEEPSEEK_API_KEY },
		body: JSON.stringify(body)
	});
	if (!response.ok) throw Object.assign(new Error('Request failed'), { status: response.status });
	return response.json();
}

async function collect(contexts, pins, send, save) {
	const plan = schedule().map(slot => {
		const content = contexts[slot.task + slot.group];
		const promptHash = hash(content);
		const pin = pins.find(p => p.task === slot.task && p.group === slot.group);
		assert.ok(pin && pin.promptHash === promptHash && Buffer.byteLength(content) <= 12000, 'Unreviewed input');
		const body = { model: slot.requested, messages: [{ role: 'user', content }], max_tokens: 2048,
			temperature: 0.2, thinking: { type: 'disabled' }, response_format: { type: 'json_object' } };
		assert.ok(Buffer.byteLength(JSON.stringify(body)) <= 12000);
		return { slot, body, promptHash };
	});
	assert.equal(plan.length, 48);
	for (const { slot, body, promptHash } of plan) {
		const row = { ...slot, promptHash, date: new Date().toISOString(), tools: 0, retries: 0, interventionMs: 0 };
		const start = performance.now();
		try {
			const response = await send(body);
			const choice = response.choices[0];
			const raw = choice.message.content;
			assert.ok(typeof raw === 'string' && !choice.message.tool_calls?.length);
			Object.assign(row, { model: response.model, finish: choice.finish_reason, raw, responseHash: hash(raw),
				input: response.usage?.prompt_tokens ?? null, output: response.usage?.completion_tokens ?? null });
			assert.ok(row.model === slot.requested && row.output <= 2048 && ['stop', 'length'].includes(row.finish));
			row.outcome = 'received';
		} catch (error) {
			row.outcome = error.name === 'TimeoutError' ? 'timeout' : 'unavailable';
			if (Number.isInteger(error.status)) row.httpStatus = error.status;
		}
		row.requestMs = Math.round(performance.now() - start);
		if (row.requestMs > 90000) row.outcome = 'timeout';
		save(row);
		if (row.outcome !== 'received') break;
	}
}

async function replay(rows, contexts, verify) {
	const slots = schedule(), results = [];
	assert.ok(rows.length <= slots.length);
	for (const [i, row] of rows.entries()) {
		const slot = slots[i];
		for (const key of Object.keys(slot)) assert.equal(row[key], slot[key]);
		assert.equal(row.promptHash, hash(contexts[slot.task + slot.group]));
		assert.ok(!Object.hasOwn(row, 'failed') && !Object.hasOwn(row, 'verifyMs'));
		const { raw, ...metrics } = row;
		if (row.outcome !== 'received') {
			assert.ok(i === rows.length - 1 && ['timeout', 'unavailable'].includes(row.outcome));
			results.push({ ...metrics, verifyMs: 0, failed: [row.outcome] });
			break;
		}
		assert.equal(row.responseHash, hash(raw));
		const start = performance.now();
		const verdict = row.finish === 'stop' ? await gradeResponse(verify, slot, raw) : { outcome: 'invalid', failed: ['truncated'] };
		results.push({ ...metrics, ...verdict, verifyMs: Math.round(performance.now() - start) });
	}
	return results;
}

module.exports = { deepseek, collect, replay };
