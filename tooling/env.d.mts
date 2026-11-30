export type AppEnv = 'development' | 'staging' | 'production';

export const APP_ENVS: readonly AppEnv[];
export const workspaceRoot: string;
export function resolveAppEnv(env?: NodeJS.ProcessEnv): AppEnv;
export function envFilesFor(appEnv: AppEnv): string[];
export function loadEnv(options?: {
  root?: string;
  env?: NodeJS.ProcessEnv;
  log?: (message: string) => void;
}): { appEnv: AppEnv; loaded: string[] };
