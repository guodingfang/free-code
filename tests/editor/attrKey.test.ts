import { describe, expect, it } from 'vitest';
import { buildAttrKey } from '../../apps/editor/src/utils/attrKey';
import BarChartSchema from '../../packages/components/src/Charts/BarChart/Schema';
import ColumnChartSchema from '../../packages/components/src/Charts/ColumnChart/Schema';
import LineChartSchema from '../../packages/components/src/Charts/LineChart/Schema';
import PieChartSchema from '../../packages/components/src/Charts/PieChart/Schema';
import ProgressSchema from '../../packages/components/src/Charts/Progress/Schema';
import RingProgressSchema from '../../packages/components/src/Charts/RingProgress/Schema';
import TinyColumnSchema from '../../packages/components/src/Charts/TinyColumn/Schema';
import TinyLineSchema from '../../packages/components/src/Charts/TinyLine/Schema';
import MapChartSchema from '../../packages/components/src/Charts/MapChart/Schema';
import AutoScrollSchema from '../../packages/components/src/Functional/AutoScroll/Schema';
import FullscreenButtonSchema from '../../packages/components/src/Functional/FullscreenButton/Schema';
import StatValueSchema from '../../packages/components/src/Functional/StatValue/Schema';
import CalendarSchema from '../../packages/components/src/Functional/Calendar/Schema';
import MatrixProSchema from '../../packages/components/src/Scene/MatrixPro/Schema';
import ConditionSchema from '../../packages/components/src/Container/Condition/Schema';

interface Attr {
  type?: string;
  key?: string;
  name?: string;
  label?: string;
}

const attrsOf = (schema: unknown): Attr[] => (schema as { attrs?: Attr[] }).attrs || [];

const keysOf = (schema: unknown): string[] => attrsOf(schema).map((item, index) => buildAttrKey(item, index));

const chartSchemas: Array<[string, unknown]> = [
  ['BarChart', BarChartSchema],
  ['ColumnChart', ColumnChartSchema],
  ['LineChart', LineChartSchema],
  ['PieChart', PieChartSchema],
  ['Progress', ProgressSchema],
  ['RingProgress', RingProgressSchema],
  ['TinyColumn', TinyColumnSchema],
  ['TinyLine', TinyLineSchema],
  ['MapChart', MapChartSchema],
  ['AutoScroll', AutoScrollSchema],
  ['FullscreenButton', FullscreenButtonSchema],
  ['StatValue', StatValueSchema],
  ['Calendar', CalendarSchema],
  ['MatrixPro', MatrixProSchema],
  ['Condition', ConditionSchema],
];

describe('buildAttrKey', () => {
  it.each(chartSchemas)('%s attrs produce unique keys', (_name, schema) => {
    const keys = keysOf(schema);
    expect(keys.length).toBeGreaterThan(0);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('keeps same-named group titles and fields apart (chart schemas really do collide)', () => {
    const attrs = attrsOf(LineChartSchema);
    const titleKeys = attrs.filter((item) => item.type === 'Title').map((item) => item.key);
    const fieldNames = attrs.filter((item) => item.name).map((item) => item.name);
    // 旧实现直接用 key / 字段名当 VNode key，这两组同名正是面板越堆越多的根因
    expect(titleKeys.some((key) => key && fieldNames.includes(key))).toBe(true);
    expect(buildAttrKey({ type: 'Title', key: 'animation' }, 8)).not.toBe(
      buildAttrKey({ type: 'Switch', name: 'animation' }, 9),
    );
  });

  it('separates identical items by position', () => {
    const item = { type: 'Switch', label: '入场动画', name: 'animation' };
    expect(buildAttrKey(item, 3)).not.toBe(buildAttrKey(item, 4));
  });

  it('falls back to the label for function items that have neither key nor name', () => {
    expect(buildAttrKey({ type: 'function', label: '系列数据' }, 0)).toBe('0:function:系列数据');
  });
});
