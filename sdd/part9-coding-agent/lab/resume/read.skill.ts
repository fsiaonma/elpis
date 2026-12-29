import {lookup} from '../modules/resume/service';
import type {SkillDefinition} from '@fsiaonma/elpis/nest';
const skill: SkillDefinition = {
  name:'read-resume', description:'读取当前招聘组的简历摘要',
  inputSchema:{type:'object',properties:{id:{type:'integer'}},required:['id']},
  capability:{definition:lookup.definition,revision:'resume-v1'},
  execute(input,ctx) {
    return lookup.invoke(input,{allowed:ctx.context?.allowed === true,runId:ctx.runId});
  }
};
export default skill;
