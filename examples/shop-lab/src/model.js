// Deterministic model. The tool gets a SKU, never a user or a warehouse.
module.exports = class LocalModel {
  async chat(messages) {
    const last = messages.at(-1);
    if (last.role === 'tool') {
      const {result} = JSON.parse(last.content);
      return {role:'assistant',content:result ? 'A1 库存 '+result.available : '无权查询'};
    }
    if (messages.some(m => String(m.content).includes('[slow]'))) {
      await new Promise(done=>setTimeout(done,500));
    }
    return {role:'assistant',content:'',tool_calls:[{id:'read',type:'function',
      function:{name:'read-stock',arguments:'{"sku":"A1"}'}}]};
  }
};
