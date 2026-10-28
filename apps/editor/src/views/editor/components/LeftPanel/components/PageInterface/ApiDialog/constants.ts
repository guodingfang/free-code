import type { ApiSourceType } from '@free-code/types';
import type { ApiForm } from './types';

export const SOURCE_TYPES: { value: ApiSourceType; label: string }[] = [
  { value: 'api', label: '接口 (api)' },
  { value: 'static', label: '静态数据 (static)' },
  { value: 'expression', label: '表达式 (expression)' },
  { value: 'database', label: '数据库 (database)' },
];

export const METHODS = ['GET', 'POST', 'PUT', 'DELETE'];

export const createEmptyForm = (): ApiForm => ({
  id: '',
  name: '',
  description: '',
  sourceType: 'api',
  autoLoad: false,
  requestArgs: [],
  autoLoadElementId: '',
  url: '',
  method: 'GET',
  params: '',
  body: '',
  useMock: false,
  mockDataText: '',
  resultCode: 'code',
  resultCodeValue: '0',
  resultData: 'data',
  resultMsg: 'msg',
  variableWrites: [],
  data: '',
  expression: '',
  connection: '',
  sql: '',
});
