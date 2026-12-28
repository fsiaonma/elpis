import type { BootstrapOptions } from './dist/config/bootstrap-options';
export type { BootstrapOptions };
export * from './dist/job/job';
export function frontendBuild(env: string): void;
export function serverStart(
  options?: BootstrapOptions | (Record<string, unknown> & Pick<BootstrapOptions, 'aiRuntime'>),
): Promise<unknown>;
export * from './dist/nest-public';
