import { lstatSync, readFileSync } from 'node:fs';
import { type CapabilityDefinition, selectCapability } from './capability';

export const manifest = 'elpis.capabilities.json';

/** 只在应用显式接入时读取工作目录的公开 JSON，不加载业务模块或父目录配置。 */
export function readDefinitions(): CapabilityDefinition[] {
  try {
    const file = lstatSync(manifest);
    if (file.isFile()) {
      const definitions: unknown = JSON.parse(readFileSync(manifest, 'utf8'));
      // 各声明的具体字段由 Core 在选择时校验。
      if (Array.isArray(definitions)) return definitions;
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      throw Object.assign(new Error('Capability manifest not found'), { code: 'MANIFEST_NOT_FOUND' });
    }
  }
  throw Object.assign(new Error('Invalid capability manifest'), { code: 'INVALID_MANIFEST' });
}

export function loadCapabilityDefinition(id: string): CapabilityDefinition {
  return selectCapability(id, readDefinitions());
}
