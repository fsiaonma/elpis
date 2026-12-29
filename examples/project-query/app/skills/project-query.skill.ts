import { CapabilityError, type SkillDefinition } from '@fsiaonma/elpis/nest';

const skill: SkillDefinition = {
  name: 'project-query',
  description: '按项目键查询可见项目的摘要',
  // 仅回填经过字段筛选的项目摘要，避免默认压缩再次截短描述。
  result: { compact: false },
  inputSchema: {
    type: 'object', properties: { projKey: { type: 'string' } }, required: ['projKey'],
  },
  async execute(input, ctx) {
    const query = ctx.context?.queryProject;
    if (typeof query !== 'function') throw new CapabilityError('CAPABILITY_FORBIDDEN');
    return query((input as { projKey?: unknown } | null)?.projKey);
  },
};

export default skill;
