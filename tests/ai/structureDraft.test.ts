import { describe, expect, it } from 'vitest';
import {
  buildStructureContext,
  normalizeStructureDraft,
  parseStructureDraft,
  type StructureDraft,
} from '../../packages/ai/src/drafts/structureDraft';

describe('normalizeStructureDraft · table', () => {
  it('normalizes columns and keeps only whitelisted keys', () => {
    const parsed = normalizeStructureDraft(
      {
        dataField: ' list ',
        columns: [
          {
            field: 'deviceName',
            title: '设备名称',
            width: '180.4',
            align: 'CENTER',
            sortable: true,
            fixed: 'LEFT',
            type: 'HTML',
            formatter: 'x => x',
          },
          { type: 'seq' },
          { field: '', title: '无字段普通列' },
          'not-a-column',
        ],
      },
      'table',
    );

    const draft = parsed.value as StructureDraft;
    expect(parsed.error).toBeUndefined();
    expect(draft.dataField).toBe('list');
    expect(draft.columns).toHaveLength(2);
    expect(draft.columns?.[0]).toEqual({
      field: 'deviceName',
      title: '设备名称',
      width: 180,
      align: 'center',
      sortable: true,
      visible: true,
      fixed: 'left',
      type: 'html',
    });
    expect(draft.columns?.[1]).toMatchObject({ field: '', title: '序号', type: 'seq', align: 'left' });
  });

  it('falls back to the field name, drops out-of-range sizes and treats visible=false literally', () => {
    const parsed = normalizeStructureDraft(
      {
        columns: [
          { field: 'status', width: 99999, visible: false },
          { field: 'name', minWidth: 120 },
        ],
      },
      'table',
    );
    const draft = parsed.value as StructureDraft;
    expect(draft.columns?.[0]).toMatchObject({ title: 'status', visible: false });
    expect(draft.columns?.[0].width).toBeUndefined();
    expect(draft.columns?.[1].minWidth).toBe(120);
  });

  it('accepts a top-level array and warns about fields missing from the sample', () => {
    const parsed = normalizeStructureDraft([{ field: 'ghost' }], 'table', ['deviceName', 'status']);
    const draft = parsed.value as StructureDraft;
    expect(draft.columns?.[0].field).toBe('ghost');
    expect(parsed.warnings?.join('')).toContain('ghost');
  });

  it('warns when the model answers with the wrong target and rejects empty columns', () => {
    const parsed = normalizeStructureDraft({ grids: [{ series: [{ field: 'x' }] }] }, 'table');
    expect(parsed.value).toBeNull();
    expect(parsed.error).toContain('没有可用的列');

    const withColumns = normalizeStructureDraft({ columns: [{ field: 'a' }], grids: [] }, 'table');
    expect(withColumns.warnings?.join('')).toContain('已忽略 grids');
  });
});

describe('normalizeStructureDraft · chart', () => {
  it('normalizes grids, series and units', () => {
    const parsed = normalizeStructureDraft(
      {
        xField: 'month',
        grids: [
          {
            title: '销量与增长率',
            unit: ['件', '%', '多余'],
            series: [
              { name: '销量', field: 'sales', type: 'LINE', yAxis: 'RIGHT', stack: ' total ' },
              { field: 'growth', data: ['1', 2, 'x', NaN], color: '#ff0000' },
            ],
          },
          { title: '空图表', series: [] },
        ],
      },
      'chart',
    );

    const draft = parsed.value as StructureDraft;
    expect(draft.xField).toBe('month');
    expect(draft.grids).toHaveLength(1);
    expect(draft.grids?.[0].unit).toEqual(['件', '%']);
    expect(draft.grids?.[0].series[0]).toEqual({
      name: '销量',
      field: 'sales',
      type: 'line',
      data: [],
      yAxis: 'right',
      stack: 'total',
    });
    expect(draft.grids?.[0].series[1]).toMatchObject({ name: 'growth', type: 'bar', data: [1, 2], color: '#ff0000' });
  });

  it('drops series without field or data and warns on unknown fields', () => {
    const parsed = normalizeStructureDraft(
      {
        grids: [
          {
            series: [{ field: 'unknown', data: [1] }, { name: 'empty', data: [] }, { data: [3] }],
          },
        ],
      },
      'chart',
      ['known'],
    );
    const draft = parsed.value as StructureDraft;
    expect(draft.grids?.[0].series).toHaveLength(2);
    expect(parsed.warnings?.join('')).toContain('unknown');
  });

  it('drops non-hex colors and rejects grid lists without usable series', () => {
    const parsed = normalizeStructureDraft(
      {
        grids: [{ series: [{ field: 'a', color: 'red' }] }, { series: [] }],
        columns: [],
      },
      'chart',
    );
    const draft = parsed.value as StructureDraft;
    expect(draft.grids?.[0].series[0].color).toBeUndefined();
    expect(parsed.warnings?.join('')).toContain('已忽略 columns');

    const empty = normalizeStructureDraft({ grids: [] }, 'chart');
    expect(empty.value).toBeNull();
    expect(empty.error).toContain('没有可用的图表');
  });
});

describe('parseStructureDraft', () => {
  it('prefers structured schema and fills explanation from the done result', () => {
    const parsed = parseStructureDraft(
      {
        content: '{"columns":[{"field":"text"}]}',
        result: { schema: { columns: [{ field: 'structured' }] }, explanation: '从结构化结果来' },
      } as any,
      'table',
    );
    const draft = parsed.value as StructureDraft;
    expect(draft.columns?.[0].field).toBe('structured');
    expect(draft.explanation).toBe('从结构化结果来');
  });

  it('extracts a direct array from fenced text', () => {
    const parsed = parseStructureDraft(
      { content: '```json\n[{"field":"deviceName","title":"设备"}]\n```', result: {} } as any,
      'table',
    );
    expect((parsed.value as StructureDraft).columns?.[0].field).toBe('deviceName');
  });

  it('returns a readable error when nothing parses', () => {
    const parsed = parseStructureDraft({ content: '无结果', result: {} } as any, 'chart');
    expect(parsed.value).toBeNull();
    expect(parsed.error).toContain('JSON');
  });
});

describe('buildStructureContext', () => {
  it('caps known keys and sample rows, and carries only target-relevant current props', () => {
    const rows = Array.from({ length: 5 }, (_, index) => ({
      name: `n${index}`,
      nested: { a: 1 },
      list: [1, 2, 3],
      long: 'x'.repeat(200),
    }));
    const context = buildStructureContext({
      target: 'table',
      props: { dataField: 'list', xField: 'month', columns: [{ field: 'name' }], grids: [{}] },
      rowKeys: Array.from({ length: 300 }, (_, index) => `k${index}`),
      rows,
    });

    const sample = context.sample as Record<string, any>;
    expect(sample.knownKeys).toHaveLength(200);
    expect(sample.rows).toHaveLength(3);
    expect(sample.rows[0]).toMatchObject({ nested: '{object}', list: '[array:3]' });
    expect(sample.rows[0].long).toHaveLength(120);

    const current = context.current as Record<string, unknown>;
    expect(current).toEqual({ dataField: 'list', columns: [{ field: 'name' }] });
    expect((context.structureSchema as Record<string, unknown>).target).toBe('table');
  });
});
