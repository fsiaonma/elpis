export * from './dist/job/job';
export function frontendBuild(env: string): void;
export function serverStart(options?: Record<string, unknown>): Promise<unknown>;
export * from './dist/nest-public';
