// Deterministic model for an isolated local exercise. No external service.
class LocalReader {
  async chat(messages) {
    const turn = JSON.parse(messages.findLast(m=>m.role==='user').content);
    const last = messages.at(-1);
    if (last.role !== 'tool') return {role:'assistant',content:'',tool_calls:[{
      id:'read',type:'function',function:{name:'read-resume',arguments:JSON.stringify({id:turn.id})}
    }]};
    const {ok,result} = JSON.parse(last.content);
    if (!ok) return {role:'assistant',content:'无法读取'};
    const detail = /技能/.test(turn.question) ? result.skills.join('、') : '推荐'+result.role;
    return {role:'assistant',content:result.name+' · '+detail};
  }
}
module.exports = {ai:{
  llm:{default:'local',models:{local:{use:LocalReader}}},
  access(req) {
    const token = process.env.LAB_SESSION;
    if (!token || !(req.headers.cookie || '').split(/; */).includes('lab='+token)) return null;
    return {
      scope:'recruiter:local',context:{allowed:true},
      authorize(action) {
        return action.agent==='reader' &&
          ((action.type==='run' && !action.threadId) || (action.type==='skill' && action.name==='read-resume'));
      },
      present(output) {
        return /^[\p{L} -]{1,40} · (推荐(数据|前端)|(Vue|Python|TypeScript)(、(Vue|Python|TypeScript))*)$/u.test(output)
          ? output : '无法读取';
      }
    };
  }
}};
