const assert = require('assert');
const fs = require('fs');
const path = require('path');

describe('E3 公开导出 Orchestrator 与 Tool 注册表', function() {
	it('@fsiaonma/elpis/nest 导出的就是框架内部使用的类', () => {
		const pub = require('../../nest.js');
		const { LangGraphOrchestratorService } = require('../../dist/ai/runtime/langgraph/langgraph-orchestrator.service');
		const { ToolRegistryService } = require('../../dist/ai/tool/tool-registry.service');

		assert.strictEqual(pub.LangGraphOrchestratorService, LangGraphOrchestratorService);
		assert.strictEqual(pub.ToolRegistryService, ToolRegistryService);
		assert.strictEqual(typeof pub.AgentRunAbortedError, 'function');
	});

	it('原有导出仍在', () => {
		const pub = require('../../nest.js');
		[ 'BaseController', 'ConfigService', 'DatabaseProvider', 'ExtendModule', 'RagModule', 'RetrieverService', 'runAssertions' ].forEach(name => {
			assert(pub[name], `missing export: ${name}`);
		});
	});

	it('类型声明里有新增的类型', () => {
		const dts = fs.readFileSync(path.resolve(__dirname, '../../dist/nest-public.d.ts'), 'utf8');
		[ 'LangGraphOrchestratorService', 'ToolRegistryService', 'ToolDefinition' ].forEach(name => {
			assert(dts.indexOf(name) > -1, `missing type export: ${name}`);
		});
		const contracts = fs.readFileSync(path.resolve(__dirname, '../../dist/ai/contracts/index.d.ts'), 'utf8');
		[ 'RunOptions', 'ToolResultOptions', 'LlmUsage' ].forEach(name => {
			assert(contracts.indexOf(name) > -1, `missing contract type: ${name}`);
		});
	});

	it('文档不再教用户加载 dist 内部路径取 Orchestrator / Tool 注册表', () => {
		[ 'docs/ai/api.md', 'docs/ai/tool.md' ].forEach(file => {
			const text = fs.readFileSync(path.resolve(__dirname, '../..', file), 'utf8');
			assert(text.indexOf('createRequire') === -1, `${file} still uses createRequire`);
		});
	});
});
