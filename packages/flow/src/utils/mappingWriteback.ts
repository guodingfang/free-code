import type { FieldMapping } from '../types';

/**
 * data-mapping 保存回路（第一阶段）：
 *   diffMappingEntries —— 比对「打开时的基线映射」与「用户编辑后的映射」→ 写回操作；
 *   applyMappingOps    —— 把操作落库到 elementsMap（就地 mutate config.props 的槽位字面量）。
 *
 * 写回只落在既有的 config.api / config.props 注入上，不造平行数据通路。
 * 第一阶段结构化槽位都是 literalKey（TablePro columns[].field / rowKey、ChartPro xField / series[].field）：
 *   改映射 = 把槽位字面量改成新源字段；解除 = 清空该字面量（''）。
 */

/** 一条映射的稳定条目（identify = compId + slotKey，字段值可参与比对） */
export interface MappingEntry {
  compId: string;
  slotKey: string;
  field: string;
  propPath?: Array<string | number>;
}

export type MappingWriteOp =
  | { op: 'setLiteral'; compId: string; propPath: Array<string | number>; value: string }
  // 预留（本阶段未启用）：sourceField / PropBinding 级写回
  | { op: 'setApiSourceField'; compId: string; value: string };

/** 抽取画布上一组字段级映射的稳定条目（供基线比对） */
export function extractMappingEntries(edges: Array<{ data?: { mapping?: FieldMapping } }>): MappingEntry[] {
  const out: MappingEntry[] = [];
  edges.forEach((edge) => {
    const mapping = edge.data?.mapping;
    if (!mapping) return;
    out.push({
      compId: mapping.compId,
      slotKey: mapping.slotKey,
      field: mapping.field,
      propPath: mapping.target.kind === 'literalKey' ? mapping.target.propPath : undefined,
    });
  });
  return out;
}

/** 无 lodash 依赖的按路径写入（数字段 → 数组下标） */
export function setByPath(target: any, path: Array<string | number>, value: unknown): void {
  if (!target || !path.length) return;
  let current = target;
  for (let index = 0; index < path.length - 1; index++) {
    const segment = path[index];
    const next = current[segment];
    current[segment] = next !== undefined && next !== null ? next : {};
    current = current[segment];
  }
  current[path[path.length - 1]] = value;
}

/** 基线 → 当前 的差异写回操作（无变化则空数组） */
export function diffMappingEntries(baseline: MappingEntry[], current: MappingEntry[]): MappingWriteOp[] {
  const baselineMap = new Map<string, MappingEntry>();
  baseline.forEach((entry) => baselineMap.set(`${entry.compId}:${entry.slotKey}`, entry));
  const currentMap = new Map<string, MappingEntry>();
  current.forEach((entry) => currentMap.set(`${entry.compId}:${entry.slotKey}`, entry));

  const ops: MappingWriteOp[] = [];
  currentMap.forEach((entry, key) => {
    const baselineEntry = baselineMap.get(key);
    if (!baselineEntry) return; // 新增映射（本阶段无入口），跳过
    if (baselineEntry.field !== entry.field && entry.propPath) {
      ops.push({ op: 'setLiteral', compId: entry.compId, propPath: entry.propPath, value: entry.field });
    }
  });
  baselineMap.forEach((entry, key) => {
    if (!currentMap.has(key)) {
      // 解绑：清空该槽位字面量
      if (entry.propPath) ops.push({ op: 'setLiteral', compId: entry.compId, propPath: entry.propPath, value: '' });
    }
  });
  return ops;
}

/** 把写回操作落库到 elementsMap（就地 mutate config.props），返回受影响组件 id */
export function applyMappingOps(elementsMap: Record<string, any>, ops: MappingWriteOp[]): string[] {
  const touched = new Set<string>();
  ops.forEach((operation) => {
    if (operation.op === 'setLiteral') {
      const element = elementsMap[operation.compId];
      const props = element?.config?.props;
      if (!props) return;
      setByPath(props, operation.propPath, operation.value);
      touched.add(operation.compId);
    }
  });
  return Array.from(touched);
}
