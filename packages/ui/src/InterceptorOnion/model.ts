import type { BeforeRequestRule, RequestInterceptors } from '@free-code/types';
import { OP_META } from '../interceptor/ruleMeta';

export type SourceKey = 'module' | 'page' | 'iface' | 'overlay';

export interface LayerDef {
  key: SourceKey;
  /** 推演提示里的层名（「被页面覆盖」） */
  name: string;
  /** before 阶段由内层最后执行；本条描述该层相对请求的位置 */
  beforePhase?: boolean;
  value?: RequestInterceptors | null;
}

export const LAYER_STYLE: Record<SourceKey, { color: string; bg: string; tag: string }> = {
  module: {
    color: 'var(--warning-color)',
    bg: 'color-mix(in srgb, var(--warning-color) 14%, transparent)',
    tag: '模块',
  },
  page: {
    color: 'var(--primary-color)',
    bg: 'color-mix(in srgb, var(--primary-color) 12%, transparent)',
    tag: '页面',
  },
  iface: {
    color: 'var(--success-color)',
    bg: 'color-mix(in srgb, var(--success-color) 14%, transparent)',
    tag: '接口',
  },
  overlay: {
    color: 'var(--info-color)',
    bg: 'color-mix(in srgb, var(--info-color) 14%, transparent)',
    tag: '本页追加',
  },
};

export const isEnabled = (rule: any) => rule?.enabled !== false;
export const isConditional = (rule: any) => typeof rule?.when === 'string' && rule.when.trim().length > 0;

/** 规则单行摘要（值截断） */
export function summarize(raw: any): string {
  const meta = OP_META[raw?.op];
  const parts: string[] = [meta?.label ?? String(raw?.op ?? '')];
  const partsKV: string[] = [];
  if (raw.key) partsKV.push(raw.key);
  if (raw.field) partsKV.push(`${raw.field}=`);
  let value: string | undefined;
  if (raw.value !== undefined && raw.value !== null) {
    value = typeof raw.value === 'string' ? raw.value : JSON.stringify(raw.value);
  } else if (raw.message) {
    value = raw.message;
  }
  if (partsKV.length) parts.push(partsKV.join(' '));
  if (value !== undefined) {
    const truncated = value.length > 30 ? value.slice(0, 29) + '…' : value;
    if (value.includes('{{') && value.length > 30) parts.push(`{{…${value.length - 2}}}`);
    else if (value.includes('{{')) parts.push(value);
    else parts.push(truncated);
  }
  return parts.join('  ');
}

/** 判断规则是否为同 key 覆盖推演参与者（仅前置 set/del 头/参数，且启用、无条件） */
export function isDeductible(raw: any): raw is BeforeRequestRule {
  return ['setHeader', 'delHeader', 'setParam', 'delParam'].includes(raw?.op) && isEnabled(raw) && !isConditional(raw);
}

/** 前置同 key 静态推演：输入按生效顺序（L1→L2→L3）的层规则，返回各规则 struck 标注 */
export function deduceBefore(layers: LayerDef[]): Map<string, { raw: any; struck?: string }> {
  const result = new Map<string, { raw: any; struck?: string }>();
  const headerOwner = new Map<string, string>();
  const paramOwner = new Map<string, string>();
  const markStruck = (id: string, note: string) => {
    const entry = result.get(id);
    if (entry && !entry.struck) entry.struck = note;
  };
  layers.forEach((layer) => {
    // 用原始下标做 id（renderRule 也按原始下标取），跳过不可推演的规则但不错位
    (layer.value?.before || []).forEach((rule, index) => {
      if (!isDeductible(rule)) return;
      const id = `${layer.key}-${index}`;
      result.set(id, { raw: rule });
      const key = (rule as any).key;
      if (!key) return;
      if (rule.op === 'setHeader' || rule.op === 'setParam') {
        const map = rule.op === 'setHeader' ? headerOwner : paramOwner;
        const previous = map.get(key);
        if (previous && previous !== id) markStruck(previous, `被${layer.name}覆盖`);
        map.set(key, id);
      } else if (rule.op === 'delHeader' || rule.op === 'delParam') {
        const map = rule.op === 'delHeader' ? headerOwner : paramOwner;
        const previous = map.get(key);
        if (previous && previous !== id) markStruck(previous, `被${layer.name}删除`);
        map.delete(key);
      }
    });
  });
  return result;
}
