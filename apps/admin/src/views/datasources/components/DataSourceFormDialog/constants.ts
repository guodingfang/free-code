import type { ApiSourceType } from '@free-code/types';
import { API_METHODS } from '@free-code/utils';

export const METHODS = API_METHODS;

export const SOURCE_TYPE_OPTIONS: { label: string; value: ApiSourceType }[] = [
  { label: 'HTTP 接口', value: 'api' },
  { label: '静态数据', value: 'static' },
  { label: '自定义表达式', value: 'expression' },
  { label: 'SQL 数据库', value: 'database' },
];

export const ENV_FIELDS: { key: 'baseApi' | 'testApi' | 'preApi' | 'prdApi'; label: string; placeholder: string }[] = [
  { key: 'baseApi', label: '开发环境 URL', placeholder: '/api/users' },
  { key: 'testApi', label: '测试环境 URL', placeholder: 'https://test.example.com/api/users' },
  { key: 'preApi', label: '预发环境 URL', placeholder: 'https://pre.example.com/api/users' },
  { key: 'prdApi', label: '生产环境 URL', placeholder: 'https://api.example.com/api/users' },
];
