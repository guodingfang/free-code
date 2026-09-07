import type { MappingTarget } from '../types';

/**
 * 组件字段级消费槽位 —— data-mapping 模式把每条 api→组件粗边展开成字段级连边的依据。
 *
 * 「槽位」= 组件 config.props 里一个语义上存「源字段字面量」的属性（可编辑映射点）：
 *   - TablePro：columns[i].field（每列绑定的数据字段）、rowKey（行标识字段）；
 *   - ChartPro：xField（X 轴字段）、grids[].series[].field（每个系列的取值字段）。
 *
 * 未识别出任何结构化的组件（没有已知消费槽位，只有 config.api 整包绑定）返回空数组，
 * 建图时保留单条 coarse 边（sourceField 兜底）。
 */

export interface ConsumerTarget {
  /** 当前该槽位里写的源字段字面量 */
  currentField: string;
  /** 槽位唯一标识（写回 diff 用：与字段无关，只标识是哪个槽） */
  slotKey: string;
  /** 槽位可读标签（编辑字段时保持不变） */
  slotLabel: string;
  /** 映射目标描述（literalKey.propPath 指向 config.props 具体路径） */
  target: MappingTarget;
}

/** 元素 config.props 是否为一个特定组件类型（防御性：props 可能缺失/为空对象） */
function propsOf(el: any, type: string): Record<string, any> | null {
  if (!el || typeof el !== 'object') return null;
  if (el.type !== type) return null;
  const props = el?.config?.props;
  return props && typeof props === 'object' ? props : null;
}

function tableTargets(props: Record<string, any>): ConsumerTarget[] {
  const out: ConsumerTarget[] = [];
  const columns = Array.isArray(props.columns) ? props.columns : [];
  columns.forEach((col, i) => {
    if (!col || typeof col !== 'object') return;
    const field = typeof col.field === 'string' ? col.field : '';
    if (!field) return;
    const title = typeof col.title === 'string' && col.title ? col.title : `列 ${i + 1}`;
    out.push({
      currentField: field,
      slotKey: `columns:${i}:field`,
      slotLabel: `列·${title}`,
      target: { kind: 'literalKey', propPath: ['columns', i, 'field'] },
    });
  });
  const rowKey = props.rowKey;
  if (typeof rowKey === 'string' && rowKey) {
    out.push({
      currentField: rowKey,
      slotKey: 'rowKey',
      slotLabel: '行标识(rowKey)',
      target: { kind: 'literalKey', propPath: ['rowKey'] },
    });
  }
  return out;
}

function chartTargets(props: Record<string, any>): ConsumerTarget[] {
  const out: ConsumerTarget[] = [];
  const xField = props.xField;
  if (typeof xField === 'string' && xField) {
    out.push({
      currentField: xField,
      slotKey: 'xField',
      slotLabel: 'X轴(xField)',
      target: { kind: 'literalKey', propPath: ['xField'] },
    });
  }
  const grids = Array.isArray(props.grids) ? props.grids : [];
  grids.forEach((grid, j) => {
    if (!grid || typeof grid !== 'object') return;
    const series: any[] = Array.isArray(grid.series) ? grid.series : [];
    const gridTitle = typeof grid.title === 'string' && grid.title ? grid.title : `组 ${j + 1}`;
    series.forEach((s, k) => {
      if (!s || typeof s !== 'object') return;
      const field = typeof s.field === 'string' ? s.field : '';
      if (!field) return;
      const name = typeof s.name === 'string' && s.name ? s.name : field;
      out.push({
        currentField: field,
        slotKey: `grids:${j}:series:${k}:field`,
        slotLabel: `${gridTitle}·${name}`,
        target: { kind: 'literalKey', propPath: ['grids', j, 'series', k, 'field'] },
      });
    });
  });
  return out;
}

/**
 * 扫描一个组件元素的全部结构化消费槽位。
 * 未知类型（含 SearchForm / 普通 Select 等按整包消费的）→ []，建图回落 coarse 边。
 */
export function scanConsumerTargets(el: any): ConsumerTarget[] {
  if (!el || typeof el !== 'object') return [];
  if (el.type === 'TablePro') {
    const props = propsOf(el, 'TablePro');
    if (props) return tableTargets(props);
  } else if (el.type === 'ChartPro') {
    const props = propsOf(el, 'ChartPro');
    if (props) return chartTargets(props);
  }
  return [];
}
