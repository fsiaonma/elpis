import path from 'path';
import type { RegistrationConflict } from '../capability/definition';

export function relativeSource(file: string): string {
  return path.relative(process.cwd(), file).split(path.sep).join('/');
}

export function warnConflict(conflict: RegistrationConflict): void {
  console.warn('[Elpis] registration conflict', JSON.stringify(conflict));
}

/** 跟随各扫描器和注册表的生命周期。每个名字只留当前位置和最近一次覆盖。 */
export class RegistrationSources {
  private readonly sources = new Map<string, string>();
  private readonly duplicates = new Map<string, RegistrationConflict>();

  constructor(private readonly kind: 'agent' | 'skill' | 'tool') {}

  record(name: string, current: string): RegistrationConflict | undefined {
    const previous = this.sources.get(name);
    this.sources.set(name, current);
    if (previous === undefined) return;
    const conflict = { kind: this.kind, name, previous, current };
    this.duplicates.set(name, conflict);
    warnConflict(conflict);
    return conflict;
  }

  source(name: string) {
    return this.sources.get(name);
  }

  conflict(name: string): RegistrationConflict | undefined {
    const item = this.duplicates.get(name);
    return item && { ...item };
  }
}
