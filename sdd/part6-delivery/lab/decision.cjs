const assert=require('node:assert/strict');
const gates={G1:[1,2,3,4,5,6,7,18,19,20],G2:[8,9,10,16],G3:[11,12,13,14,15,21,22]};
module.exports=function decision(board) {
  const rows=new Map();
  for(const match of board.matchAll(/^\| VD-(\d\d) \| .*? \| (未开始|进行中|待验|通过|未通过) \|$/gm)){
    const id=Number(match[1]);
    assert.ok(!rows.has(id) && id>=1 && id<=22);
    rows.set(id,match[2]);
  }
  assert.equal(rows.size,22);
  const goals={};
  for(const [name,ids] of Object.entries(gates)){
    const filter=state=>ids.filter(id=>rows.get(id)===state);
    goals[name]={passed:filter('通过'),failed:filter('未通过'),
      pending:ids.filter(id=>!['通过','未通过'].includes(rows.get(id)))};
  }
  return {reviewed:rows.size-1,goals};
};
if(require.main===module) console.log(JSON.stringify(module.exports(require('node:fs')
  .readFileSync(__dirname+'/../tasks.md','utf8')),null,2));
