import { Injectable, OnModuleInit } from '@nestjs/common';
import fs from 'fs';
import path from 'path';
import glob from 'glob';
import type { RegistrationConflict } from '../../capability/definition';
import { RegistrationSources, relativeSource, warnConflict } from '../registration';
import { AgentDefinition } from './agent.interface';

function isAgentDefinition(value: unknown): value is AgentDefinition {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const agent = value as Record<string, unknown>;
  const hasPrompt =
    typeof agent.prompt === 'string' || typeof agent.promptFile === 'string';

  return (
    typeof agent.name === 'string' &&
    Array.isArray(agent.skills) &&
    Array.isArray(agent.tools) &&
    hasPrompt
  );
}

function resolvePrompt(agent: AgentDefinition, agentFile: string): string {
  if (typeof agent.prompt === 'string') {
    return agent.prompt;
  }

  if (typeof agent.promptFile === 'string') {
    const promptPath = path.resolve(path.dirname(agentFile), agent.promptFile);
    return fs.readFileSync(promptPath, 'utf-8');
  }

  return '';
}

@Injectable()
export class AgentScannerService implements OnModuleInit {
  private readonly agents = new Map<string, AgentDefinition>();

  private readonly origins = new RegistrationSources('agent');
  // 覆盖后仍能从原 Skill 查到曾经指向它的 Agent。只留名称，不保存原定义。
  private readonly displaced = new Map<string, Map<string, RegistrationConflict>>();
  private scanned = false;

  get isReady(): boolean {
    return this.scanned;
  }

  onModuleInit(): void {
    this.scan();
    this.scanned = true;
  }

  get(name: string): AgentDefinition | undefined {
    return this.agents.get(name);
  }

  list(): AgentDefinition[] {
    return [...this.agents.values()];
  }

  private overlap(skill: string, source: string): RegistrationConflict {
    return { kind: 'skill-tool', name: skill, previous: source + '#tools', current: source + '#skills' };
  }

  conflictsFor(skill: string): RegistrationConflict[] {
    const conflicts = new Map(this.displaced.get(skill));
    const overlaps: RegistrationConflict[] = [];
    for (const [key, agent] of this.agents) {
      if (!agent.skills.includes(skill)) continue;
      const duplicate = this.origins.conflict(key);
      if (duplicate) conflicts.set(key, duplicate);
      if (agent.tools.includes(skill)) overlaps.push(this.overlap(skill, this.origins.source(key)!));
    }
    return [...conflicts.values(), ...overlaps].map(item => ({ ...item }));
  }

  private scan(): void {
    const pattern = path.join(process.cwd(), 'dist/agents/**/*.agent.js');
    const files = glob.sync(pattern);

    for (const file of files) {
      const source = relativeSource(file);
      try {
        // eslint-disable-next-line @typescript-eslint/no-var-requires, global-require
        const mod = require(file) as { default?: unknown };
        const raw = mod.default ?? mod;

        if (!isAgentDefinition(raw)) {
          console.warn(`[AgentScanner] skip invalid agent: ${source}`);
          continue;
        }

        const agent: AgentDefinition = {
          ...raw,
          prompt: resolvePrompt(raw, file),
        };
        delete agent.promptFile;

        const prior = this.agents.get(agent.name);
        const conflict = this.origins.record(agent.name, source);
        if (prior && conflict) {
          for (const skill of prior.skills) {
            const lost = this.displaced.get(skill) ?? new Map<string, RegistrationConflict>();
            lost.set(agent.name, conflict);
            this.displaced.set(skill, lost);
          }
        }
        for (const skill of new Set(agent.skills)) {
          if (typeof skill === 'string' && agent.tools.includes(skill)) warnConflict(this.overlap(skill, source));
        }
        this.agents.set(agent.name, agent);
      } catch {
        console.warn(`[AgentScanner] failed to load: ${source}`);
      }
    }

    console.log('[AgentScanner] registered agents:', [...this.agents.keys()]);
  }
}
