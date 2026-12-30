const assert = require('node:assert/strict');
const {change,lookup} = require('./dist/modules/staff/service');
assert.throws(()=>change({op:'add',admin:true,name:'X',department:'研发'},false));
assert.deepEqual(lookup().people,[]);
change({op:'add',name:'Ada',department:'研发'},true);
assert.throws(()=>change({op:'removeTeam',department:'研发'},true));
assert.equal(lookup().people[0].name,'Ada');
