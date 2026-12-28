import { Injectable } from '@nestjs/common';
import type Ajv from 'ajv';
import { ConfigService } from '../../config/config.service';
import { GuardrailCheckResult, GuardrailRuleSet } from './guardrail.interface';
import { loadGuardrailRules } from './internal/load-guardrail-config';

@Injectable()
export class GuardrailService {
  private readonly rules: GuardrailRuleSet;
  private readonly validator?: Ajv.Ajv;

  constructor(private readonly configService: ConfigService) {
    this.rules = loadGuardrailRules(configService);
    if (this.rules.validateArguments === true) {
      const Ajv = require('ajv') as typeof import('ajv');
      this.validator = new Ajv({
        ownProperties: true,
        strictKeywords: true,
        strictNumbers: true,
        addUsedSchema: false,
        logger: false,
      });
    }
  }

  checkArguments(
    schema: Record<string, unknown>,
    args: unknown,
    invalidJson = false,
  ): GuardrailCheckResult {
    if (!this.validator) return { safe: true };
    if (invalidJson) return { safe: false, reason: 'Invalid JSON arguments' };

    try {
      const validate = this.validator.compile(schema);
      if (validate.$async) {
        return { safe: false, reason: 'Async inputSchema is not supported' };
      }
      if (!validate(args)) {
        // 仅报告 Schema 规则位置，不把参数值或校验器异常回填给模型。
        const path = validate.errors?.[0]?.schemaPath ?? '#';
        return { safe: false, reason: `Invalid arguments at ${path}` };
      }
      return { safe: true };
    } catch {
      return { safe: false, reason: 'Invalid or unsupported inputSchema' };
    }
  }

  check(input: string): GuardrailCheckResult {
    const normalized = input.trim();

    if (normalized === '') {
      return { safe: true };
    }

    const lowered = normalized.toLowerCase();

    for (const keyword of this.rules.blockedKeywords ?? []) {
      const candidate = keyword.trim();
      if (candidate === '') {
        continue;
      }

      if (lowered.includes(candidate.toLowerCase())) {
        return {
          safe: false,
          reason: `Blocked keyword: ${candidate}`,
        };
      }
    }

    for (const pattern of this.rules.blockedPatterns ?? []) {
      const regex = this.toRegExp(pattern);
      if (!regex) {
        continue;
      }

      if (regex.test(normalized)) {
        return {
          safe: false,
          reason: `Blocked pattern: ${regex.toString()}`,
        };
      }
    }

    return { safe: true };
  }

  private toRegExp(pattern: string | RegExp): RegExp | null {
    if (pattern instanceof RegExp) {
      // g / y 会更新 lastIndex，不能让上一次匹配影响下一次输入。
      return pattern.global || pattern.sticky ? new RegExp(pattern) : pattern;
    }

    if (typeof pattern !== 'string') {
      return null;
    }

    const candidate = pattern.trim();
    if (candidate === '') {
      return null;
    }

    try {
      return new RegExp(candidate, 'i');
    } catch {
      return null;
    }
  }
}
