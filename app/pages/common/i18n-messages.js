/**
 * 框架内置文案（中文 / 英文）
 * 本文件不依赖浏览器环境，便于单独测试
 */
export const DEFAULT_LOCALE = 'zh-cn';

export const messages = {
	'zh-cn': {
		'curl.networkError': '网络异常',
		'curl.invalidParams': '请求参数异常',
		'curl.illegalRequest': '请求不合法',
		'curl.missingProjKey': '缺少项目必要参数',
		'table.operation': '操作',
		'table.removeConfirm': '确认删除 {key} 为：{value} 数据？',
		'table.removeFailed': '删除失败',
		'table.removeSuccess': '删除成功',
		'common.confirm': '确认',
		'common.cancel': '取消',
		'search.submit': '搜索',
		'search.reset': '重置',
		'search.rangeSeparator': '至',
		'search.rangeStart': '(开始)',
		'search.rangeEnd': '(结束)',
		'form.createSuccess': '创建成功',
		'form.editSuccess': '修改成功',
		'form.minLength': '最小长度: {value}',
		'form.maxLength': '最大长度: {value}',
		'form.pattern': '格式: {value}',
		'form.minimum': '最小值: {value}',
		'form.maximum': '最大值: {value}',
		'valid.required': '不能为空',
		'valid.type': '类型必须为 {type}',
		'valid.maxLength': '最大长度应为 {limit}',
		'valid.minLength': '最小长度应为 {limit}',
		'valid.minimum': '最小值应为 {limit}',
		'valid.maximum': '最大值应为 {limit}',
		'valid.pattern': '格式不正确',
		'valid.enum': '取值超出枚举范围',
		'valid.invalid': '不符合要求'
	},
	en: {
		'curl.networkError': 'Network error',
		'curl.invalidParams': 'Invalid request parameters',
		'curl.illegalRequest': 'Request rejected',
		'curl.missingProjKey': 'Missing required project parameter',
		'table.operation': 'Actions',
		'table.removeConfirm': 'Delete the record whose {key} is {value}?',
		'table.removeFailed': 'Delete failed',
		'table.removeSuccess': 'Deleted',
		'common.confirm': 'Confirm',
		'common.cancel': 'Cancel',
		'search.submit': 'Search',
		'search.reset': 'Reset',
		'search.rangeSeparator': 'to',
		'search.rangeStart': ' (start)',
		'search.rangeEnd': ' (end)',
		'form.createSuccess': 'Created',
		'form.editSuccess': 'Saved',
		'form.minLength': 'Min length: {value}',
		'form.maxLength': 'Max length: {value}',
		'form.pattern': 'Pattern: {value}',
		'form.minimum': 'Min: {value}',
		'form.maximum': 'Max: {value}',
		'valid.required': 'Required',
		'valid.type': 'Must be of type {type}',
		'valid.maxLength': 'Must be at most {limit} characters',
		'valid.minLength': 'Must be at least {limit} characters',
		'valid.minimum': 'Must be at least {limit}',
		'valid.maximum': 'Must be at most {limit}',
		'valid.pattern': 'Invalid format',
		'valid.enum': 'Value is not one of the allowed options',
		'valid.invalid': 'Invalid value'
	}
};

/** 把配置里的语言写法归一成内置的 key，认不出来的一律回到中文 */
export const normalizeLocale = (value) => {
	const name = String(value || '').toLowerCase().replace('_', '-');
	if (name === 'en' || name.indexOf('en-') === 0) {
		return 'en';
	}
	return DEFAULT_LOCALE;
};

/** 取文案并替换 {name} 占位符；该语言缺这条时回到中文，再缺则返回 key 本身 */
export const translate = (locale, key, params = {}) => {
	const table = messages[normalizeLocale(locale)];
	const text = table[key] !== undefined ? table[key] : messages[DEFAULT_LOCALE][key];
	if (text === undefined) {
		return key;
	}
	return text.replace(/\{(\w+)\}/g, (match, name) => {
		return params[name] !== undefined ? String(params[name]) : match;
	});
};
