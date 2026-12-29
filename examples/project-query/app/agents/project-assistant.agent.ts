import type { AgentDefinition } from '@fsiaonma/elpis';

const agent: AgentDefinition = {
  name: 'project-assistant',
  skills: ['project-query'],
  tools: [],
  prompt: '用 project-query 查询项目摘要，只有查询成功才能报告结果。',
};

export default agent;
