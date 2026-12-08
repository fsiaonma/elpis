import zhCn from 'element-plus/es/locale/lang/zh-cn';
import en from 'element-plus/es/locale/lang/en';
import { DEFAULT_LOCALE, messages, normalizeLocale, translate } from './i18n-messages.js';

/**
 * 界面语言
 * 来源：serverStart({ locale }) => window.options.locale，不配置时为中文
 */
export const locale = normalizeLocale(
	typeof window !== 'undefined' && window.options ? window.options.locale : undefined
);

/** Element Plus 语言包，供 el-config-provider 使用 */
export const elementLocale = locale === 'en' ? en : zhCn;

/**
 * 取当前语言下的文案
 * @params key 文案 key
 * @params params 占位符取值，对应文案中的 {name}
 */
export const t = (key, params) => translate(locale, key, params);

export { DEFAULT_LOCALE, messages };
