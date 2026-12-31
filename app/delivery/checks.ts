import type { CapabilityImpact } from '../capability/impact';

export type CheckKind = 'service' | 'page' | 'authorization' | 'data' | 'effects' | 'dispatch' | 'answer';
export interface DeliveryRule {
  id: string;
  behavior: readonly CheckKind[];
  rollback: string;
}

/** A planning aid only. Never runs package scripts or authorizes an operation. */
export function planCapabilityChecks(
  result: CapabilityImpact, rules: readonly DeliveryRule[], changed: readonly string[] = [],
) {
  const { view, coverage, impact, verification } = result;
  const gaps = new Set<string>();
  if (coverage.mode !== 'strict' || coverage.rescan !== 'completed') gaps.add('rescan');
  if (impact.state !== 'matched') gaps.add(impact.state);
  else if (!impact.knowledge.some(note => note.category === 'business_rule')) gaps.add('uncited-rule');
  if (!view.entries.length && !view.bindings.length) gaps.add('entry');
  // queryCapability returns one binding for every declared Skill, including failures.
  for (const {skill, agents, registration, verification: binding} of view.bindings) {
    if (!agents?.length || agents.some(name => !name.trim())) gaps.add(`agents:${skill}`);
    if (registration !== 'registered') gaps.add(`registration:${skill}:${registration}`);
    if (binding?.state !== 'matched') {
      const reason = binding?.state === 'mismatch' ? binding.fields.join(',') : binding?.state ?? 'unchecked';
      gaps.add(`binding:${skill}:${reason}`);
    }
  }
  for (const key of ['rules', 'implementation', 'verify'] as const) {
    if (verification.checks[key] !== 'present') gaps.add(key);
  }
  for (const file of changed) {
    if (/\\|(^|\/)\.\.?(\/|$)/.test(file) || !coverage.scan?.sources.some(root => file.startsWith(root + '/'))) {
      gaps.add('outside-sources');
    }
  }
  if (!rules.length || new Set(rules.map(r => r.id)).size !== rules.length) gaps.add('rules');
  const checks = rules.flatMap(rule => {
    if (!rule.id.trim() || !rule.rollback.trim() || !rule.behavior.length) gaps.add('incomplete-rule');
    const kinds = new Set<CheckKind>(['service','authorization','data','effects', ...rule.behavior]);
    if (view.bindings.length) { kinds.add('dispatch'); kinds.add('answer'); }
    return [...kinds].map(kind => ({ rule: rule.id, kind, rollback: rule.rollback }));
  });
  return { id: view.id, entries: view.entries, skills: view.bindings.map(b => b.skill),
    implementation: view.implementation, rules: view.rules, verify: view.verify,
    checks, gaps: [...gaps], limits: coverage.limits, acceptance: 'not-run' as const };
}
