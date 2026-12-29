export const BOOTSTRAP_OPTIONS = Symbol('BOOTSTRAP_OPTIONS');

export interface BootstrapOptions {
  /** 本次启动是否装配内置 AI 模块。默认开启。 */
  aiRuntime?: boolean;
  name?: string;
  homePage?: string;
  /** dashboard 界面语言：'zh-cn'（默认）或 'en'。 */
  locale?: string;
}
