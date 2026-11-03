import { describe, expect, it } from 'vitest';
import { isPageEnv, isPreviewEnv, PREVIEW_ENVS, resolvePreviewEnvs } from '../../packages/types/src/pageEnv';

describe('isPreviewEnv', () => {
  it('accepts the four preview environments only', () => {
    PREVIEW_ENVS.forEach((env) => expect(isPreviewEnv(env)).toBe(true));
    expect(isPreviewEnv('prd')).toBe(false);
    expect(isPreviewEnv('PROD')).toBe(false);
    expect(isPreviewEnv('')).toBe(false);
    expect(isPreviewEnv(undefined)).toBe(false);
  });
});

describe('isPageEnv', () => {
  it('keeps dev out of the deploy environments', () => {
    expect(isPageEnv('dev')).toBe(false);
    expect(isPageEnv('test')).toBe(true);
    expect(isPageEnv('pre')).toBe(true);
    expect(isPageEnv('prod')).toBe(true);
  });
});

describe('resolvePreviewEnvs', () => {
  it('always offers dev when the page was never published', () => {
    expect(resolvePreviewEnvs([])).toEqual(['dev']);
  });

  it('offers only the environments a version points at', () => {
    expect(resolvePreviewEnvs(['test'])).toEqual(['dev', 'test']);
    expect(resolvePreviewEnvs(['prod', 'pre'])).toEqual(['dev', 'pre', 'prod']);
    expect(resolvePreviewEnvs(['test', 'pre', 'prod'])).toEqual(['dev', 'test', 'pre', 'prod']);
  });

  it('keeps the fixed preview order and ignores duplicates', () => {
    expect(resolvePreviewEnvs(['prod', 'test', 'prod'])).toEqual(['dev', 'test', 'prod']);
  });
});
