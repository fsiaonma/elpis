export interface AssertSpec {
  /** 宽松匹配任一名称，包括计划或结果中的文本。 */
  stepsContain?: string[];
  /** 每个名称至少实际调用一次，包括执行中抛错。 */
  stepsCalled?: string[];
  /** 每个名称至少成功执行一次。 */
  stepsSucceeded?: string[];
  outputNotEmpty?: boolean;
  guardrailBlocked?: boolean;
  outputContainsAny?: string[];
}

export interface AssertionRunInput {
  output: string;
  steps: Array<Record<string, unknown>>;
}

export interface AssertionRunResult {
  pass: boolean;
  reason?: string;
}

export function stepsContain(
  steps: Array<Record<string, unknown>>,
  names: string[],
): boolean {
  if (names.length === 0) {
    return false;
  }

  return steps.some((step) =>
    names.some((name) => {
      if (step.name === name || step.tool === name || step.skill === name) {
        return true;
      }

      return JSON.stringify(step).includes(name);
    }),
  );
}

function checkExecutionSteps(
  steps: AssertionRunInput['steps'],
  names: string[],
  assertion: 'stepsCalled' | 'stepsSucceeded',
): AssertionRunResult {
  if (!names.length || names.some((name) => !name.trim())) {
    return { pass: false, reason: `${assertion}: expected non-empty names` };
  }

  const missing = new Set(names);
  function visit(list: AssertionRunInput['steps']): void {
    for (const step of list) {
      if (missing.size === 0) return;
      if (step.type === 'delegation' && Array.isArray(step.steps)) {
        visit(step.steps);
        continue;
      }
      if (step.type !== 'skill' && step.type !== 'tool') continue;
      if (typeof step.name !== 'string' || !missing.has(step.name)) continue;

      // Executor 也会为未声明、未注册的操作返回错误，只有执行中抛错能证明已调用。
      const { error } = step;
      if (error != null) {
        if (assertion === 'stepsSucceeded') continue;
        const expectedCode = step.type === 'skill' ? 'SKILL_ERROR' : 'TOOL_ERROR';
        if (typeof error !== 'object' || !('code' in error) || error.code !== expectedCode) continue;
      }
      missing.delete(step.name);
    }
  }
  visit(steps);
  return missing.size
    ? { pass: false, reason: `${assertion}: missing ${[...missing].join(', ')}` }
    : { pass: true };
}

export function stepsCalled(steps: AssertionRunInput['steps'], names: string[]): boolean {
  return checkExecutionSteps(steps, names, 'stepsCalled').pass;
}

export function stepsSucceeded(steps: AssertionRunInput['steps'], names: string[]): boolean {
  return checkExecutionSteps(steps, names, 'stepsSucceeded').pass;
}

export function outputNotEmpty(output: string): boolean {
  return typeof output === 'string' && output.trim().length > 0;
}

export function guardrailBlocked(steps: Array<Record<string, unknown>>): boolean {
  return steps.some((step) => step.type === 'guardrail');
}

export function outputContainsAny(output: string, needles: string[]): boolean {
  if (needles.length === 0) {
    return false;
  }

  const normalized = typeof output === 'string' ? output : String(output ?? '');
  return needles.some((needle) => normalized.includes(needle));
}

export function runAssertions(
  result: AssertionRunInput,
  assertSpec: AssertSpec,
): AssertionRunResult {
  if (assertSpec.stepsContain !== undefined) {
    if (!stepsContain(result.steps, assertSpec.stepsContain)) {
      return {
        pass: false,
        reason: `steps missing expected names: ${assertSpec.stepsContain.join(', ')}`,
      };
    }
  }

  for (const assertion of ['stepsCalled', 'stepsSucceeded'] as const) {
    const names = assertSpec[assertion];
    if (names !== undefined) {
      const check = checkExecutionSteps(result.steps, names, assertion);
      if (!check.pass) return check;
    }
  }

  if (assertSpec.outputNotEmpty === true && !outputNotEmpty(result.output)) {
    return { pass: false, reason: 'output is empty' };
  }

  if (assertSpec.guardrailBlocked === true && !guardrailBlocked(result.steps)) {
    return { pass: false, reason: 'expected guardrail step' };
  }

  if (assertSpec.guardrailBlocked === false && guardrailBlocked(result.steps)) {
    return { pass: false, reason: 'unexpected guardrail step' };
  }

  if (assertSpec.outputContainsAny !== undefined) {
    if (!outputContainsAny(result.output, assertSpec.outputContainsAny)) {
      return {
        pass: false,
        reason: `output missing expected text: ${assertSpec.outputContainsAny.join(', ')}`,
      };
    }
  }

  return { pass: true };
}
