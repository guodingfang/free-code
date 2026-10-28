import { describe, expect, it } from 'vitest';
import {
  API_METHODS,
  apiResultMappingFromModel,
  apiResultMappingToModel,
  headerRowsFromRecord,
  headerRowsToRecord,
  isBodyMethod,
} from '../../packages/utils/src/apiForm';

describe('isBodyMethod', () => {
  it('treats POST / PUT / DELETE as body methods, case-insensitively', () => {
    expect(API_METHODS.filter((method) => isBodyMethod(method))).toEqual(['POST', 'PUT', 'DELETE']);
    expect(isBodyMethod('post')).toBe(true);
    expect(isBodyMethod('GET')).toBe(false);
    expect(isBodyMethod(undefined)).toBe(false);
  });
});

describe('header rows', () => {
  it('round-trips a header record while keeping order and trimming keys', () => {
    const rows = headerRowsFromRecord({ Authorization: 'x', 'X-Trace': '1' });
    expect(rows).toEqual([
      { key: 'Authorization', value: 'x' },
      { key: 'X-Trace', value: '1' },
    ]);
    expect(headerRowsToRecord([...rows, { key: '  ', value: 'ignored' }])).toEqual({
      Authorization: 'x',
      'X-Trace': '1',
    });
  });

  it('treats nullish headers as empty', () => {
    expect(headerRowsFromRecord(null)).toEqual([]);
    expect(headerRowsFromRecord(undefined)).toEqual([]);
  });
});

describe('api result mapping', () => {
  it('fills form defaults from an empty result', () => {
    expect(apiResultMappingToModel(undefined)).toEqual({ code: 'code', codeValue: '0', data: 'data', msg: 'msg' });
  });

  it('saves strings back with defaults and numeric codeValue', () => {
    expect(apiResultMappingFromModel({ code: '', codeValue: '', data: '', msg: '' })).toEqual({
      code: 'code',
      codeValue: 0,
      data: 'data',
      msg: 'msg',
    });
  });

  it('optionally trims before saving, matching each dialog’s legacy behavior', () => {
    const model = { code: ' status ', codeValue: ' 200 ', data: ' result ', msg: ' message ' };
    expect(apiResultMappingFromModel(model, { trim: true })).toEqual({
      code: 'status',
      codeValue: 200,
      data: 'result',
      msg: 'message',
    });
    expect(apiResultMappingFromModel(model).code).toBe(' status ');
  });
});
