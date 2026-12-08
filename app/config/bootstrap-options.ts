export const BOOTSTRAP_OPTIONS = Symbol('BOOTSTRAP_OPTIONS');

export interface BootstrapOptions {
  name?: string;
  homePage?: string;
  /** dashboard 界面语言：'zh-cn'（默认）或 'en'。 */
  locale?: string;
}
