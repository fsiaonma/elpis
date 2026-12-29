import { DynamicModule, INestApplication, Module, Type } from '@nestjs/common';
import { Module as NodeModule } from 'module';
import { createRequire } from 'module';
import * as fs from 'fs';
import * as path from 'path';
import { FallbackModule } from './common/fallback/fallback.module';
import { applyStaticAssets } from './common/middleware';
import { ExtendModule } from './extend/extend.module';
import { ProjectModule } from './modules/project/project.module';
import { ViewModule } from './modules/view/view.module';

const runtimeRequire = createRequire(__filename);

function ensureDemoModuleResolution(): void {
  const elpisNodeModules = path.resolve(__dirname, '..', 'node_modules');
  const currentNodePath = process.env.NODE_PATH ?? '';
  if (!currentNodePath.split(path.delimiter).includes(elpisNodeModules)) {
    process.env.NODE_PATH = [currentNodePath, elpisNodeModules]
      .filter(Boolean)
      .join(path.delimiter);
    (NodeModule as typeof NodeModule & { _initPaths(): void })._initPaths();
  }
}

function findModuleFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) {
    return [];
  }

  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...findModuleFiles(fullPath));
      continue;
    }
    if (entry.isFile() && entry.name.endsWith('.module.js')) {
      results.push(fullPath);
    }
  }
  return results;
}

function loadBusinessModule(filePath: string, strict: boolean): Type<unknown> | undefined {
  try {
    const loaded = runtimeRequire(filePath) as Record<string, unknown>;
    for (const value of Object.values(loaded)) {
      if (typeof value === 'function' && value.name.endsWith('Module')) {
        return value as Type<unknown>;
      }
    }
  } catch (error) {
    if (strict) throw error;
    return undefined;
  }
  return undefined;
}

function scanBusinessModules(strict: boolean): Type<unknown>[] {
  const modulesRoot = path.resolve(process.cwd(), 'dist/modules');
  const moduleFiles = findModuleFiles(modulesRoot).sort();
  if (strict || moduleFiles.length) ensureDemoModuleResolution();
  return moduleFiles
    .map((filePath) => loadBusinessModule(filePath, strict))
    .filter((item): item is Type<unknown> => item !== undefined);
}

// 只在启动时扫描，避免导入包时就按错误的 cwd 加载业务模块。
@Module({})
export class ElpisModule {
  static register(mode: 'server' | 'job' = 'server', aiRuntime = true): DynamicModule {
    if (typeof aiRuntime !== 'boolean') throw new TypeError('aiRuntime must be a boolean');
    // 只在当前上下文需要时加载，保持旧应用的模块顺序和类令牌。
    const ai = aiRuntime
      ? [(runtimeRequire('./ai/ai.module') as typeof import('./ai/ai.module')).AiModule]
      : [];
    const business = scanBusinessModules(mode === 'job');
    return {
      module: ElpisModule,
      imports: mode === 'job'
        ? [ExtendModule, ...ai, ...business]
        : [ExtendModule, ProjectModule, ViewModule, ...ai, ...business, FallbackModule],
    };
  }

  static configureStatic(app: INestApplication): void {
    applyStaticAssets(app);
  }
}
