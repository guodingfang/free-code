import type { EnvForm } from './types';

export const clone = <T>(value: T): T => (value == null ? value : JSON.parse(JSON.stringify(value)));

export const emptyEnv = (): EnvForm => ({
  apiPrefix: '',
  baseUrl: '',
  timeout: undefined,
  headerRows: [],
});
