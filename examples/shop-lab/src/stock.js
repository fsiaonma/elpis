const { bindCapability, loadCapabilityDefinition } = require('@fsiaonma/elpis/core');
const stockByStore = require('./stores');
const actors = new Map([['lin','north'],['wu','north'],['member-1','north'],['nan','south']]);
let reads = 0;
const stock = bindCapability(loadCapabilityDefinition('stock.read'), {
  parse({sku}) {
    if (!/^[A-Z][0-9]{1,6}$/.test(sku)) throw Error('sku');
    return sku;
  },
  authorize(sku, caller) {
    return caller?.canRead === true && actors.has(caller.subject) &&
      actors.get(caller.subject) === caller.warehouse && Object.hasOwn(stockByStore,caller.warehouse);
  },
  execute(sku, caller) {
    reads++;
    caller.onRead?.({ runId:caller.runId, capabilityId:stock.definition.id, target:sku,
      scope:caller.subject+':'+caller.warehouse+':read' });
    if (sku === 'A1') return {sku,available:stockByStore[caller.warehouse],cost:42};
  },
  present({sku,available}) { return {sku,available}; }
});
module.exports = { stock, actors, reads:()=>reads };
