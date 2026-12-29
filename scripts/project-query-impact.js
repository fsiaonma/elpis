// 保留原有本地复验入口。取证范围来自本仓库声明，不再加载外部项目。
const { generateCapabilitySnapshot } = require('@fsiaonma/elpis/nest');

process.stdout.write(JSON.stringify(generateCapabilitySnapshot(), null, 2) + '\n');
