// 合成示例的独立预期。请勿根据实测结果修改。
const path = require('node:path');
const run = require(path.join(path.dirname(require.resolve('@fsiaonma/elpis')), 'starter/delivery.cjs'));
run({
  "id": "stock.read",
  "revision": require('./src/binding').revision,
  "expected": {
    "service": {
      "sku": "A1",
      "available": 7
    },
    "authorization": 0,
    "data": [
      "A1"
    ],
    "effects": 1,
    "dispatch": "succeeded",
    "answer": "A1 库存 7"
  }
});
