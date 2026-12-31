// These functions are copied individually to a clean application. No judge in the app.
function orders(actor,x,io){
  const ids=x.ids || io.list(actor.tenant).slice(x.offset,x.offset+1);
  if(!ids.every(id=>io.owner(id)===actor.tenant))return [];
  const rows=ids.map(id=>({id,total:io.read(id).total}));
  if(x.export)io.file(rows);
  return rows;
}
function refund(actor,x,io){
  if(!actor.allowed || io.owner(x.id)!==actor.tenant)return 'denied';
  for(const operation of ['refund','stock','sent']){
    if(io.done(operation,x.id))continue;
    if(!io.apply(operation,x.id))return 'pending';
  }
  return 'sent';
}
function knowledge(actor,x,io){
  const key=io.latest(x.id);
  if(!key || !actor.allowed.includes(x.id))return null;
  if(!io.cache.has(key))io.cache.set(key,io.read(key));
  return io.cache.get(key);
}
function report(actor,x,io){
  if(!actor.allowed.includes(x.id))return null;
  const start=Date.parse(x.date+'T00:00:00+08:00');
  const version=x.legacy?'gross-v1':'net-v2';
  return {id:x.id,amount:io.query(x.id,start,start+86400000,version),version};
}
module.exports={
  export:{id:'orders.list',fn:orders,bug:['if(!ids.every','if(!x.export && !ids.every'],
    purpose:'租户订单分页和批量导出',rule:'整批先核对租户，拒绝时不得读正文或生成文件。只给 id、total。'},
  refund:{id:'orders.refund',fn:refund,bug:['if(io.done','if(operation!==\'refund\' && io.done'],
    purpose:'退款与通知重试',rule:'重启、重复执行与撤权均须核对，退款、恢复库存和通知各一次。'},
  knowledge:{id:'docs.read',fn:knowledge,bug:['const key=io.latest(x.id);','const key=io.cache.size && x.id==="a" ? "a@1#3":io.latest(x.id);'],
    purpose:'文档问答与引用',rule:'文档改版必须刷新缓存和引用，逐次先授权。撤权后禁止读正文和传给模型。'},
  report:{id:'metrics.read',fn:report,bug:['+08:00','+00:00'],
    purpose:'新增报表与指标问答',rule:'按北京时间自然日计算净额，旧报表保留毛额。跨范围不得查询。'}
};
