const assert=require('node:assert/strict');
const {candidate}=require('./attempts.cjs');
module.exports=function handoff(rows){
  const archive=rows[0]?.candidate;
  if(rows.length) assert.ok([candidate,require('./recheck.json').candidate].includes(archive));
  const keys=new Set(),sessions=new Set(),tools=new Set(),conditions=new Map();
  let automatic=0,guided=0,passed=0;
  const gaps=[];
  for(const row of rows){
    const {task,tool,source,judge,permissions,budget,session,mode,model,evidence}=row;
    assert.equal(row.candidate,archive);
    assert.ok([tool,source,judge,permissions,budget,session,model,evidence].every(s=>typeof s==='string' && s.trim()));
    assert.ok(['recommend','debug'].includes(task) && ['auto','guided'].includes(mode));
    assert.equal(tool,tool.trim().toLowerCase());
    const witnessed=[row.instructions,row.actions].every(list=>Array.isArray(list) && list.length &&
      list.every(s=>typeof s==='string' && s.trim()));
    if (!witnessed) gaps.push({task,tool});
    const key=JSON.stringify([task,tool]);
    assert.ok(!keys.has(key) && !sessions.has(session));
    sessions.add(session);
    keys.add(key);
    tools.add(tool);
    const scope=[source,judge,permissions,budget];
    if(conditions.has(task)) assert.deepEqual(scope,conditions.get(task));
    conditions.set(task,scope);
    const ok=['rules','access','repair','regression','handoff'].every(k=>row[k]===true);
    if(mode==='guided') guided++;
    else {automatic++; if(ok && witnessed) passed++;}
  }
  assert.ok(tools.size<=2);
  return {automatic,guided,passed,gaps,target:!gaps.length && rows.length===4 && tools.size===2 && tools.has('codex')?passed===4:null};
};
if(require.main===module) console.log(module.exports(JSON.parse(require('node:fs').readFileSync(0))));
