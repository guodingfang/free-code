import type { StorageMode, StorageRef, ValueSource } from '../ruleMeta';

/** 「生效条件」预设：value 为 when 字段落盘值（空 = 恒真） */
export interface WhenPreset {
  value: string;
  label: string;
}
export const WHEN_PRESETS: WhenPreset[] = [
  { value: '', label: '始终生效（默认）' },
  { value: "{{env === 'dev'}}", label: '仅开发环境 (env=dev)' },
  { value: "{{env === 'test'}}", label: '仅测试环境 (env=test)' },
  { value: "{{env === 'pre'}}", label: '仅预发布环境 (env=pre)' },
  { value: "{{env === 'prd'}}", label: '仅生产环境 (env=prd)' },
  { value: "{{env !== 'prd'}}", label: '非生产环境 (env≠prd)' },
  { value: "{{sessionStorage.getItem('token')}}", label: '登录态存在时（sessionStorage.token）' },
  { value: "{{localStorage.getItem('token')}}", label: '登录态存在时（localStorage.token）' },
];
export const WHEN_CUSTOM = '__custom__';

export const VALUE_SOURCE_LABEL: Record<ValueSource, string> = { const: '常量', expr: '表达式', storage: '存储' };
export const VALUE_SOURCE_TIP: Record<ValueSource, string> = {
  const: 'JSON 字面量或普通字符串，原样发出',
  expr: '运行期求值；整串为 {{ }} 时可返回任意类型',
  storage: '只读读取浏览器存储；key 不存在时为空',
};
export const VALUE_SOURCE_PLACEHOLDER: Record<ValueSource, string> = {
  const: 'JSON 字面量或普通字符串',
  expr: '如 {{ vars.userId }}',
  storage: '存储的 key',
};

/** 单个环境的值来源（表单态，与主 value 的 valueSource / storageRef 同构） */
export interface EnvDraftEntry {
  source: ValueSource;
  storage: StorageRef;
}

export const STORAGE_MODE_OPTIONS: StorageMode[] = ['text', 'auto', 'json', 'list'];
/**
 * 下拉标签自带结果说明：面板底部的灰字没人看，含义必须写在选项上。
 */
export const STORAGE_MODE_LABEL: Record<StorageMode, string> = {
  text: '文本 · 原样',
  auto: '自动 · 对象 / 数组',
  json: 'JSON · 强制解析',
  list: '数组拼接 · a,b,c',
};
export const STORAGE_MODE_TIP: Record<StorageMode, string> = {
  text: '原样返回存储里的字符串',
  auto: '存对象 / 数组（JSON 文本）时还原成对象或数组，普通字符串原样返回',
  json: '强制按 JSON 解析，数字 / 布尔 / 对象都还原',
  list: '数组按分隔符拼成文本（默认逗号）；存的不是数组时原样返回字符串',
};

export const freshStorage = (): StorageRef => ({ kind: 'sessionStorage', key: '', mode: 'auto' });
