import type { CapabilityDefinition } from './capability';

type MaybePromise<T> = T | Promise<T>;

export interface CapabilityHandlers<Input, Caller, Value, Output> {
  /** 只保留本次授权和执行需要的输入，不从业务参数获取调用者身份。 */
  parse(input: unknown): MaybePromise<Input>;
  authorize(input: Input, caller: Caller): MaybePromise<boolean>;
  /** 无匹配项用 undefined 表示。 */
  execute(input: Input, caller: Caller): MaybePromise<Value | undefined>;
  /** 显式投影成允许返回的结果。返回 undefined 会被视为处理失败。 */
  present(value: Value): MaybePromise<Output>;
}

export type CapabilityErrorCode =
  | 'CAPABILITY_INVALID_INPUT'
  | 'CAPABILITY_FORBIDDEN'
  | 'CAPABILITY_NO_RESULT'
  | 'CAPABILITY_FAILED';

/** 只传递固定错误码，避免把服务端异常带进 Skill、模型和 Trace。 */
export class CapabilityError extends Error {
  constructor(readonly code: CapabilityErrorCode) {
    super(code);
    this.name = 'CapabilityError';
  }
}

/** 显式绑定应用提供的处理函数。调用方单独传入可信身份，不能从声明或模型参数取得权限。 */
export function bindCapability<Input, Caller, Value, Output>(
  definition: CapabilityDefinition,
  { parse, authorize, execute, present }: CapabilityHandlers<Input, Caller, Value, Output>,
) {
  async function invoke(raw: unknown, caller: Caller): Promise<Output> {
    let input: Input;
    try {
      input = await parse(raw);
    } catch {
      throw new CapabilityError('CAPABILITY_INVALID_INPUT');
    }

    let allowed: boolean;
    try {
      allowed = await authorize(input, caller);
    } catch {
      throw new CapabilityError('CAPABILITY_FORBIDDEN');
    }
    if (allowed !== true) throw new CapabilityError('CAPABILITY_FORBIDDEN');
    if (typeof present !== 'function') throw new CapabilityError('CAPABILITY_FAILED');

    let value: Value | undefined;
    try {
      value = await execute(input, caller);
    } catch {
      throw new CapabilityError('CAPABILITY_FAILED');
    }
    if (value === undefined) throw new CapabilityError('CAPABILITY_NO_RESULT');

    let output: Output;
    try {
      output = await present(value);
    } catch {
      throw new CapabilityError('CAPABILITY_FAILED');
    }
    if (output === undefined) throw new CapabilityError('CAPABILITY_FAILED');
    return output;
  }

  return { definition, invoke };
}
