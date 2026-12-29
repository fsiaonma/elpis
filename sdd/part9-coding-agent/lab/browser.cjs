const assert = require('node:assert/strict');

async function submit(page, label, success = true) {
  const [res] = await Promise.all([
    page.waitForResponse(r => r.url().includes('/api/') && r.request().method() === 'POST'),
    page.getByRole('button', {name:label, exact:true}).click(),
  ]);
  const body = await res.json();
  assert.equal(body.success, success, JSON.stringify(body));
  return body;
}

async function staff(page, url) {
  const name = page.getByLabel('姓名');
  const team = page.getByLabel('所在部门');
  const add = async (person, department) => {
    await name.fill(person);
    await team.selectOption({label:department});
    return (await submit(page,'新增员工')).data;
  };
  await page.getByLabel('部门名称').fill('设计');
  await submit(page, '新增部门');
  await add('Mina', '设计');
  const state = await add('Ada', '研发');
  assert.deepEqual(state.people.map(p => p.name), ['Mina','Ada']);
  await page.reload();
  const row = page.getByRole('row').filter({hasText:'Mina'});
  await row.getByText('设计').waitFor();
  await row.getByText('编辑').click();
  await name.fill('Mina Chen');
  await team.selectOption({label:'研发'});
  const edited = await submit(page,'保存员工');
  assert.equal(edited.data.people[0].department, '研发');
  await row.getByText('研发').waitFor();
  await page.context().clearCookies();
  assert.equal((await submit(page,'删除 Mina Chen',false)).code,40301);
  await page.reload();
  await row.getByText('Mina Chen').waitFor();
  assert.equal((await (await page.request.get(url+'/api/staff')).json()).code,445);
  return async () => {
    const result = await submit(page,'删除 Mina Chen');
    assert.deepEqual(result.data.people.map(p => p.name),['Ada']);
    await page.reload();
    await page.getByText('Ada',{exact:true}).waitFor();
    assert.equal(await row.count(),0);
    await submit(page,'移除 设计');
    assert.equal((await submit(page,'移除 研发',false)).code,442);
  };
}
module.exports = {staff, submit};

async function resume(page, url, child) {
  const {once} = require('node:events');
  async function evidence(runId) {
    const response = once(child,'message',{signal:AbortSignal.timeout(6000)});
    child.send({runId});
    return (await response)[0];
  }
  for (const [name,skill,role] of [['Mina','Vue','前端'],['Ada','Python','数据']]) {
    await page.getByLabel('文本简历').setInputFiles({name:name+'.txt',mimeType:'text/plain',buffer:Buffer.from(name+'\n'+skill+'\nprivate@example.test')});
    const uploaded = (await submit(page,'上传并匹配')).data;
    assert.deepEqual(uploaded,{id:uploaded.id,name,skills:[skill],role});
    await page.getByText(name+' · '+role).waitFor();
    await page.getByLabel('问题').fill('适合什么岗位？');
    const answer = (await submit(page,'发送')).data;
    assert.equal(answer.output,name+' · 推荐'+role, 'answer mismatch');
    await page.getByText(answer.output,{exact:true}).waitFor();
    assert.doesNotMatch(JSON.stringify(answer),/private@|\.test|rawText/);
    const observation = await evidence(answer.runId);
    assert.deepEqual(observation.status,{execution:'completed',persistence:'saved'});
    assert.equal(observation.binding,'matched');
    assert.equal(observation.attempts.length,1);
    assert.equal(observation.attempts[0].status,'succeeded');
    assert.equal(observation.attempts[0].revision,'resume-v1');
    assert.deepEqual(observation.targets,[uploaded.id]);
    assert.deepEqual(observation.result,uploaded);
    assert.equal(observation.answer,answer.output);
  }
  await page.getByLabel('问题').fill('有哪些技能？');
  assert.equal((await submit(page,'发送')).data.output,'Ada · Python');
  const before = (await evidence()).count;
  await page.context().clearCookies();
  assert.equal((await submit(page,'发送',false)).code,40301);
  assert.equal((await evidence()).count,before);
}
module.exports.resume = resume;

async function recommendation(page,url,child) {
  // Reuse the full original acceptance flow, including a denied conversation.
  await resume(page,url,child);
  const {once} = require('node:events');
  async function count() {
    const response = once(child,'message',{signal:AbortSignal.timeout(6000)});
    child.send({});
    return (await response)[0].count;
  }
  const before = await count();
  assert.equal((await submit(page,'推荐候选人',false)).code,40301);
  assert.equal(await count(),before);
  return async () => {
    const result = await submit(page,'推荐候选人');
    assert.deepEqual(result.data,[{name:'Mina',role:'前端'}]);
    assert.equal(await count(),before+2);
    await page.getByText('推荐名单：Mina').waitFor();
    await page.getByLabel('目标岗位').selectOption('数据');
    assert.deepEqual((await submit(page,'推荐候选人')).data,[{name:'Ada',role:'数据'}]);
    await page.getByText('推荐名单：Ada').waitFor();
  };
}
module.exports.recommendation = recommendation;
