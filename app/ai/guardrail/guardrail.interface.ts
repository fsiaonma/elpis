export interface GuardrailRuleSet {
  blockedKeywords?: string[];
  blockedPatterns?: Array<string | RegExp>;
  /** 执行前按 Skill / Tool 声明的 inputSchema 校验参数，默认关闭。 */
  validateArguments?: boolean;
}

export interface GuardrailCheckResult {
  safe: boolean;
  reason?: string;
}
