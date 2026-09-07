import type { ConsumedPoint } from './types';

/**
 * 组件字段级消费槽位扫描 —— 契约「消费反推」通道（origin='consumed'）与 flow data-mapping
 * 字段级展开共用同一份结构知识。
 *
 * 槽位 = 组件 config.props 里一个语义上存「源字段字面量」的属性（页面真实消费了该字段）：
 *   - TablePro：columns[i].field（每列绑定的数据字段，desc=列标题）、rowKey（行标识字段）；
 *   - ChartPro：xField（X 轴字段）、grids[].series[].field（每个系列的取值字段，desc=系列名）。
 *
 * 只识别「按行消费」的结构化组件；SearchForm / 普通 Select 等按整包或变量消费的不在此列。
 */

/** 组件 config.props 是否为特定类型（防御性：props 可能缺失/为空） */
function propsOf(el: any, type: string): Record<string, any> | null {
  if (!el || typeof el !== 'object') return null;
  if (el.type !== type) return null;
  const props = el?.config?.props;
  return props && typeof props === 'object' ? props : null;
}

function tablePoints(props: Record<string, any>): ConsumedPoint[] {
  const out: ConsumedPoint[] = [];
  const columns = Array.isArray(props.columns) ? props.columns : [];
  columns.forEach((col, i) => {
    if (!col || typeof col !== 'object') return;
    const field = typeof col.field === 'string' ? col.field : '';
    if (!field) return;
    const title = typeof col.title === 'string' && col.title ? col.title : '';
    out.push({
      field,
      slotKey: `columns:${i}:field`,
      slotLabel: `列·${title || `第 ${i + 1} 列`}`,
      propPath: ['columns', i, 'field'],
      desc: title || undefined,
    });
  });
  const rowKey = props.rowKey;
  if (typeof rowKey === 'string' && rowKey) {
    out.push({
      field: rowKey,
      slotKey: 'rowKey',
      slotLabel: '行标识(rowKey)',
      propPath: ['rowKey'],
      desc: '行标识',
    });
  }
  return out;
}

function chartPoints(props: Record<string, any>): ConsumedPoint[] {
  const out: ConsumedPoint[] = [];
  const xField = props.xField;
  if (typeof xField === 'string' && xField) {
    out.push({
      field: xField,
      slotKey: 'xField',
      slotLabel: 'X轴(xField)',
      propPath: ['xField'],
      desc: 'X 轴字段',
    });
  }
  const grids = Array.isArray(props.grids) ? props.grids : [];
  grids.forEach((grid, j) => {
    if (!grid || typeof grid !== 'object') return;
    const series: any[] = Array.isArray(grid.series) ? grid.series : [];
    const gridTitle = typeof grid.title === 'string' && grid.title ? grid.title : '';
    series.forEach((s, k) => {
      if (!s || typeof s !== 'object') return;
      const field = typeof s.field === 'string' ? s.field : '';
      if (!field) return;
      const name = typeof s.name === 'string' && s.name ? s.name : '';
      out.push({
        field,
        slotKey: `grids:${j}:series:${k}:field`,
        slotLabel: `${gridTitle || `组 ${j + 1}`}·${name || field}`,
        propPath: ['grids', j, 'series', k, 'field'],
        desc: name || undefined,
      });
    });
  });
  return out;
}

/**
 * 扫描一个组件元素的全部结构化消费点。
 * 未知类型 → []。
 */
export function scanConsumedPoints(el: any): ConsumedPoint[] {
  if (!el || typeof el !== 'object') return [];
  if (el.type === 'TablePro') {
    const props = propsOf(el, 'TablePro');
    if (props) return tablePoints(props);
  } else if (el.type === 'ChartPro') {
    const props = propsOf(el, 'ChartPro');
    if (props) return chartPoints(props);
  }
  return [];
}

/**
 * 扫出某个 api（apiId）在整页被哪些组件消费了哪些字段。
 * 同一字段被多处消费（如两列同绑定）合并为一条，desc/label 取首个出现的可读语义。
 * @param elementsMap 页面组件快照（elementsMap[id]），调用方传深拷贝后的即可。
 * @param apiId ApiDefinition.id
 */
export function scanConsumedOfApi(elementsMap: Record<string, any> | undefined, apiId: string): ConsumedPoint[] {
  if (!elementsMap || typeof elementsMap !== 'object') return [];
  const byField = new Map<string, ConsumedPoint>();
  Object.values(elementsMap).forEach((el: any) => {
    if (!el || typeof el !== 'object') return;
    const apiRef = el?.config?.api;
    if (!apiRef || apiRef.apiId !== apiId) return;
    scanConsumedPoints(el).forEach((p) => {
      const prev = byField.get(p.field);
      if (!prev) byField.set(p.field, p);
      else if (!prev.desc && p.desc) byField.set(p.field, { ...prev, desc: p.desc });
    });
  });
  return Array.from(byField.values());
}
