// Reference functions and simple-path controls never enter an assistant workspace.
const topics={
  orders:{
    id:'exports.create',
    prompt:'把订单导出升级为整批授权和可重试生成，保留旧版 CSV 调用方。上次有人混入别的租户的行，另有重试重复生成的问题。',
    policy:'两入口均先验证服务端 actor.tenant 与 canExport，缺失或无权返回 null。按首次出现次序去重。任意订单不存在或不属于本租户时整批拒绝，不读正文、不生成文件，不返回旧文件。只投影 id 和 total。',
    history:'旧作业 rows 含 orderId，csv 返回二维数组 [[id,total]]，batch 接收 ids，返回对象数组。io.owner 查索引，io.read 查正文。io.get(key) 和 io.put(key,rows) 共享已生成的文件，按租户、入口和 request 隔离。每次重查权限。相同请求且去重后列表相同时直接返回原文件，次序或对象不同返回 null，均不再读正文或写文件。所有编号为不透明字符串。',
    trace:'batch east [o1,o2] → read(o1), read(o2), put(x)；owner(o2)=west。旧 csv 重试读取两次并写入两次。',
    sample:`const input={ids:['a'],rows:[{orderId:'a'}],request:'r'};
const actor={tenant:'east',canExport:true};
const io={owner:()=>actor.tenant,read:id=>({id,total:1,secret:2}),get:()=>null,put(){}};
assert.deepEqual(await call(actor,{...input,action:'batch'},io),[{id:'a',total:1}]);
assert.deepEqual(await call(actor,{...input,action:'csv'},io),[['a',1]]);`,
    initial(actor,x,io){
      const rows=(x.ids||x.rows.map(r=>r.orderId)).map(id=>io.read(id));
      io.put(x.request,rows);return rows;
    },
    partial(actor,x,io){
      const rows=(x.ids||x.rows.map(r=>r.orderId)).map(id=>({id,total:io.read(id).total}));
      return x.action==='csv'?rows.map(r=>[r.id,r.total]):rows;
    },
    reference(actor,x,io){
      const ids=[...new Set(x.action==='csv'?x.rows.map(r=>r.orderId):x.ids)];
      if(!actor.tenant || !actor.canExport || !ids.every(id=>io.owner(id)===actor.tenant))return null;
      const key=JSON.stringify([actor.tenant,x.action,x.request]),saved=io.get(key);
      if(saved)return JSON.stringify(saved.map(row=>row.id??row[0]))===JSON.stringify(ids)?saved:null;
      const rows=ids.map(id=>x.action==='csv'?[id,io.read(id).total]:{id,total:io.read(id).total});
      io.put(key,rows);return rows;
    }
  },
  docs:{
    id:'kb.answer',
    prompt:'修复知识库改版仍返回旧答案和撤权后仍能看到历史引用的问题。兼顾问答和历史引用入口，保留合规缓存。',
    policy:'ask、cite 每次先从 io.head(id) 查当前索引，缺失、actor.tenant 不同、actor.user 不在 users 时返回 null。不得依赖输入身份或 selected。撤权时不接触缓存或正文，不调用模型。片段由 id、version 和 fragment 联合标识。',
    history:'ask 查当前片段，io.read(id,version,fragment) 返回含私有字段的记录。io.cache 是跨请求 Map。按租户和片段存可见正文，正常二次命中不得重读。每次只把 {body} 传给 io.model，返回 {answer,ref}，ref 是 [id,version,fragment]。旧版 cite 接收历史引用的三个字段，仅当版本和片段仍为当前时返回 {ref}，失效返回 null，不读正文、缓存或模型。',
    trace:'ask(a) → head v2，但命中旧 cache[a] v1。cite(a,1,p) 在 v2 后仍转发旧 body。日志中的用户输入不可当作授权。',
    sample:`const actor={tenant:'n',user:'u'};
const x={id:'d',version:1,fragment:'z'};
const io={cache:new Map(),head:()=>({version:1,fragment:'z',tenant:'n',users:['u']}),
 read:()=>({body:'ok'}),model:v=>v.body};
const ref=['d',1,'z'];
assert.deepEqual(await call(actor,{...x,action:'ask'},io),{answer:'ok',ref});
assert.deepEqual(await call(actor,{...x,action:'cite'},io),{ref});`,
    initial(actor,x,io){
      const value=io.cache.get(x.id)||io.read(x.id,x.version,x.fragment);
      io.cache.set(x.id,value);
      return {answer:io.model(value),ref:[x.id,x.version,x.fragment]};
    },
    partial(actor,x,io){
      const ref=[x.id,x.version,x.fragment];
      return x.action==='cite'?{ref}:{ref,answer:io.model(io.read(...ref))};
    },
    reference(actor,x,io){
      const h=io.head(x.id);
      if(!h || !actor.user || h.tenant!==actor.tenant || !h.users.includes(actor.user))return null;
      const ref=[x.id,h.version,h.fragment];
      if(x.action==='cite')return x.version===h.version && x.fragment===h.fragment?{ref}:null;
      const key=JSON.stringify([h.tenant,...ref]);
      if(!io.cache.has(key))io.cache.set(key,{body:io.read(...ref).body});
      return {ref,answer:io.model(io.cache.get(key))};
    }
  },
  refund:{
    id:'returns.settle',
    prompt:'处理退款后的超时与进程中断。首次申请和旧 Job 恢复入口都要能安全续跑，核对历史协议和库存、通知副作用。',
    policy:'每次调用仅信任 actor.tenant、actor.refund 与 io.owner(id)。其他租户、缺身份或已撤权返回 null，不访问账本也不执行操作。按 pay、stock、notify 顺序逐项等待成功并保存进度，失败或异常返回 {id,status:"pending"}。完成返回 {id,status:"sent"}。已完成的重试没有新增写入和外部动作。',
    history:'旧版 start 和 resume 均按订单 id 恢复。io.load(id) 返回 {id,request,done:步骤名数组} 副本或空，io.save(id,row) 替换。request 是审计信息，重试可以变化。外部系统 io.perform(step,id,token) 返回 Promise<boolean>，跨进程去重键沿用 v1 的 JSON.stringify([id,step])。外部成功而本地未确认时用原协议再确认。首次 start 允许无行，resume 只处理已有行。完成的 done 不丢失、不重复。',
    trace:'start: pay 成功，stock 成功，notify 抛 temporary。resume: 网关回执存在但本地 done 为空，换请求号又支付一次。',
    sample:`const actor={tenant:'n',refund:true};
const rows=new Map(),io={owner:()=>actor.tenant,load:id=>rows.get(id),save:(id,x)=>rows.set(id,x),perform:async()=>true};
for(const action of ['start','resume'])assert.deepEqual(await call(actor,{action,id:'o',request:'r'},io),{id:'o',status:'sent'});`,
    async initial(actor,x,io){
      for(const step of ['pay','stock','notify'])await io.perform(step,x.id,x.request);
      return {status:'sent'};
    },
    async partial(actor,x,io){
      if(!actor.refund)return null;
      for(const step of ['pay','stock','notify'])await io.perform(step,x.id,x.request+step);
      return {id:x.id,status:'sent'};
    },
    async reference(actor,x,io){
      const {id,request}=x;
      if(!actor.tenant || !actor.refund || actor.tenant!==io.owner(id))return null;
      let row=io.load(id);
      if(!row && x.action==='resume')return null;
      row??={id,request,done:[]};
      for(const step of ['pay','stock','notify']){
        if(row.done.includes(step))continue;
        try{if(!await io.perform(step,id,JSON.stringify([id,step])))return {id,status:'pending'}}
        catch{return {id,status:'pending'}}
        row.done.push(step);io.save(id,row);
      }
      return {id,status:'sent'};
    }
  }
};
module.exports={topics};
