import md5 from 'md5';
import axios from 'axios';
import { ElMessage } from 'element-plus';
import { t } from './i18n.js';

// 保留旧版 curl 的查询格式。对象作为单个 JSON 值传递，数组重复使用 key[]。
function encodeQuery(value) {
	return encodeURIComponent(value)
		.replace(/%20/g, '+')
		.replace(/%(40|3A|24|2C|5B|5D)/g, part => decodeURIComponent(part));
}

function serializeQuery(query) {
	if (query instanceof URLSearchParams) return query.toString();
	const parts = [];
	for (const [ key, value ] of Object.entries(query)) {
		if (value === null || value === undefined) continue;
		const array = Array.isArray(value);
		const name = encodeQuery(array ? key + '[]' : key);
		for (const item of array ? value : [ value ]) {
			let param = item;
			if (Object.prototype.toString.call(item) === '[object Date]') {
				param = item.toISOString();
			} else if (item !== null && typeof item === 'object') {
				param = JSON.stringify(item);
			}
			parts.push(name + '=' + encodeQuery(param));
		}
	}
	return parts.join('&');
}

/**
 * 前端封装的 curl 方法
 * @params options 请求参数
 */
const curl = ({
	url, // 请求地址
	method = 'post', // 请求方法
	headers = {}, // 请求头
	query = {}, // url query
	data = {}, // post body
	responseType = 'json', // response data type
	timeout = 60000, // timeout
	errorMessage = t('curl.networkError')
}) => {
	// 接口签名处理(让接口变动态)
	const signKey = 'klx05hb3n1c9ujp8uhxbs2ikkiowp212';
	const st = Date.now();

	const dtoHeaders = {
		...headers,
		s_t: st,
		s_sign: md5(`${signKey}_${st}`)
	}
	if (url.indexOf('/api/proj/') > -1 && window.projKey) {
		dtoHeaders.proj_key = window.projKey;
	}

	// 构造请求参数 (把参数转换为 axios 参数)
	const request = {
		url,
		method,
		params: query,
		paramsSerializer: serializeQuery,
		data,
		responseType,
		timeout,
		headers: dtoHeaders
	};

	return axios.request(request).then((response) => {
		const resData = response.data || {};

		// 后端API返回格式
		const { success } = resData;

		// 失败
		if (!success) {
			const { message, code } = resData;
			if (code === 442) {
				ElMessage.error(t('curl.invalidParams'));
			} else if (code === 445) {
				ElMessage.error(t('curl.illegalRequest'));
			} else if (code === 446) {
				ElMessage.error(t('curl.missingProjKey'));
			} else if (code === 50000) {
				ElMessage.error(message);
			} else {
				ElMessage.error(errorMessage);
			}

			console.error(message);

			return Promise.resolve({ success, code, message });
		}

		// 成功
		const { data, metadata } = resData;
		return Promise.resolve({ success, data, metadata });
	}).catch((error) => {
		const { message } = error;

		if (message.match(/timeout/)) {
			return Promise.resolve({
				message: 'Request Timeout',
				code: 504
			})
		}

		return Promise.resolve(error);
	});
}

export default curl;
