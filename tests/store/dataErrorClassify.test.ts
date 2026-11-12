import { describe, expect, it } from 'vitest';
import { getErrorStatus, isNotFoundError } from '../../packages/store/src/modules/data/errorClassify';

describe('getErrorStatus', () => {
  it('reads the axios response status first', () => {
    expect(getErrorStatus({ isAxiosError: true, response: { status: 404 } })).toBe(404);
    expect(getErrorStatus({ response: { status: 500 }, status: 404 })).toBe(500);
  });

  it('falls back to a plain status field on business errors', () => {
    expect(getErrorStatus({ status: 404 })).toBe(404);
  });

  it('returns undefined when there is no numeric status', () => {
    for (const error of [new Error('boom'), null, undefined, 'text', { response: {} }, { status: '404' }]) {
      expect(getErrorStatus(error)).toBeUndefined();
    }
  });
});

describe('isNotFoundError', () => {
  it('only matches HTTP 404', () => {
    expect(isNotFoundError({ response: { status: 404 } })).toBe(true);
    expect(isNotFoundError({ status: 404 })).toBe(true);
    expect(isNotFoundError({ response: { status: 500 } })).toBe(false);
    expect(isNotFoundError(new Error('not found'))).toBe(false);
  });
});
