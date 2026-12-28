// 与既有前端和控制器夹具使用相同的签名约定，只用于本地测试。
const md5 = require('md5');
const key = 'klx05hb3n1c9ujp8uhxbs2ikkiowp212';
module.exports = (time = Date.now()) => ({
	s_t: String(time), s_sign: md5(key + '_' + time)
});
