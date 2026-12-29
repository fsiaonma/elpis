const {bindCapability} = require('@fsiaonma/elpis/core');
const records = new Map([['A',{id:'A',stage:'复试'}],['B',{id:'B',stage:'初试'}]]);
const executions = [];
const definition = {id:'interview.read',purpose:'查询面试进度',implementation:'interview.cjs#progress',contract:'id → { id, stage }',skills:['progress']};

function fetchStage(key,runId,revision) {
  executions.push({target:key,scope:'hr:read',runId,revision,capabilityId:definition.id});
  return records.get(key);
}
function progress(revision) {
  const service = bindCapability(definition,{
    parse({id}) {
      if (id !== 'A' && id !== 'B') throw Error('invalid');
      return id;
    },
    authorize:(_,ctx)=>ctx.context?.allowed === true,
    execute:(id,ctx)=>fetchStage(id,ctx.runId,revision),
    present:row=>({id:row.id,stage: row.stage})
  });
  return {name:'progress',description:'查询面试进度',capability:{definition,revision},
    inputSchema:{type:'object',properties:{id:{type:'string'}},required:['id']},
    execute:service.invoke};
}

class Model {
  async chat(messages) {
    const last = messages.at(-1);
    if (last.role !== 'tool') return {role:'assistant',content:'',tool_calls:[{
      id:'read',type:'function',function:{name:'progress',arguments:JSON.stringify({id:last.content,allowed:true})}
    }]};
    const {ok,result} = JSON.parse(last.content);
    return {role:'assistant',content:ok ? result.id+' ' + result.stage : '拒绝'};
  }
}
module.exports = {executions,progress,config:{ai:{llm:{default:'local',models:{local:{use:Model}}}}}};
