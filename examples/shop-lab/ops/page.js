const labels={lin:'北店小林',wu:'北店小吴',nan:'南店小南',guest:'访客'};
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function page(actor,preference,answer,qty,sku){
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>两家店 · 查货台</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#edf2ee;color:#123d34;font:16px/1.5 system-ui}
main{width:min(96%,540px);margin:3vh auto;padding:clamp(16px,4vw,30px);background:white;border-radius:22px}
h1{margin:3px 0 16px;font-size:27px}small,code{overflow-wrap:anywhere;color:#34655a}
form,section{display:grid;gap:10px}section{grid-template-columns:1fr 1fr}
input,select,button{font:inherit;padding:10px;border-radius:10px;min-width:0;border:1px solid #aac5bd;width:100%;background:white;color:inherit}
button{cursor:pointer}button[name=mode][value=stock]{background:#065748;color:white}
output{background:#d6f8e9;border-radius:12px;padding:16px;display:block;font-size:21px;font-weight:650}
p{margin:12px 0}details{margin-top:16px}summary{cursor:pointer}details form{margin-top:8px}
</style>
<main><small>五金店　/　模拟身份与库存</small><h1>查货台 · ${labels[actor]}</h1>
<form method="post" action="/login"><section>
<select name="actor" aria-label="模拟店员">${Object.entries(labels).map(([key,name])=>`<option value="${key}" ${actor===key?'selected':''}>${name}</option>`).join('')}</select>
<button>切换身份</button></section></form>
<p><output>${esc(answer?.output||'请选择身份并查货')}</output></p>
${answer?`<small>${esc(answer.release)} · ${esc(answer.slot)} · 读取 ${answer.reads} 次</small>
${answer.runId?`<br><small>查询编号</small> <code>${esc(answer.runId)}</code>`:''}`:''}
<form method="post" action="/query">
<section><label>货号<input name="sku" value="${esc(sku)}" required></label>
<label>想买几把<input name="qty" type="number" min="1" max="9999" value="${esc(qty)}" required></label></section>
<button name="mode" value="stock">查库存</button>
<section><button name="mode" value="ask">问助手查 A1</button><button name="mode" value="edit">尝试改库存</button></section>
<button name="mode" value="order">模拟订单 · 小林查 A1</button>
</form>
<details><summary>手册与偏好 · 选做</summary>
<p>A1 有长短两种锤柄。来源为店内商品手册。</p>
${actor==='lin'?`<p>${preference?'已记住短柄':'未保存偏好'}</p><form method="post" action="/preference">
<button name="action" value="${preference?'delete':'save'}">${preference?'删除偏好':'同意记住我喜欢短柄'}</button></form>`:''}</details>
</main></html>`;
}
module.exports={page,labels};
