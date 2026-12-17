import { describe, expect, it } from 'vitest';
import {
  COLUMN_KIND_OPTIONS,
  projectColumns,
  hasSelectionColumn,
  isActionColumn,
  isEnumColumn,
  isIconColumn,
  isTagColumn,
  pickSelectedIds,
  readActionButtons,
  readColumnKind,
  readEditableKind,
  readEnumOptions,
  readSelectionVar,
  resolveColumnCapabilities,
  resolveEnumLabel,
  isSwitchColumn,
  writeColumnKind,
} from '../../packages/components/src/Scene/TablePro/tableActions';

/**
 * TablePro 的列类型：默认 / 序号 / 操作列 / 枚举 / 标签 / 多选 / HTML。
 *
 * 编辑器的「类型」是一颗下拉，落库分成 `column.type`（给 vxe）与 `column.renderKind`
 * （我们自己的渲染），这里钉住两者的映射与渲染行为。
 */

type Column = Record<string, any>;

const buttons = [
  { label: '编辑', type: 'primary', link: true, actions: [] },
  { label: '删除', type: 'danger', link: true, actions: [] },
];

describe('类型下拉 ↔ 落库字段', () => {
  it('十三个选项齐全，value 不重复', () => {
    expect(COLUMN_KIND_OPTIONS.map((option) => option.label)).toEqual([
      '默认',
      '序号列',
      '操作列',
      '枚举列',
      '标签列',
      '图标列',
      '开关列',
      '输入框列',
      '数字框列',
      '下拉编辑列',
      '多选列',
      'HTML',
      '分组列',
    ]);
    const values = COLUMN_KIND_OPTIONS.map((option) => option.value);
    expect(new Set(values).size).toBe(values.length);
  });

  it('下拉值 → 落库字段：vxe 类型走 type，自定义渲染走 renderKind', () => {
    expect(writeColumnKind('seq')).toEqual({ type: 'seq', renderKind: '' });
    expect(writeColumnKind('checkbox')).toEqual({ type: 'checkbox', renderKind: '' });
    expect(writeColumnKind('html')).toEqual({ type: 'html', renderKind: '' });
    expect(writeColumnKind('actions')).toEqual({ type: '', renderKind: 'actions' });
    expect(writeColumnKind('enum')).toEqual({ type: '', renderKind: 'enum' });
    expect(writeColumnKind('tag')).toEqual({ type: '', renderKind: 'tag' });
    expect(writeColumnKind('icon')).toEqual({ type: '', renderKind: 'icon' });
    expect(writeColumnKind('switch')).toEqual({ type: '', renderKind: 'switch' });
    expect(writeColumnKind('input')).toEqual({ type: '', renderKind: 'input' });
    expect(writeColumnKind('number')).toEqual({ type: '', renderKind: 'number' });
    expect(writeColumnKind('select')).toEqual({ type: '', renderKind: 'select' });
    expect(writeColumnKind('default')).toEqual({ type: '', renderKind: '' });
  });

  it('未知值回落默认（手改 JSON 后列仍能渲染）', () => {
    expect(writeColumnKind('nope')).toEqual({ type: '', renderKind: '' });
  });

  it('反推下拉值：老数据只有 type 也能认出来', () => {
    expect(readColumnKind({ type: 'seq' })).toBe('seq');
    expect(readColumnKind({ type: 'checkbox' })).toBe('checkbox');
    expect(readColumnKind({ renderKind: 'tag' })).toBe('tag');
    expect(readColumnKind({})).toBe('default');
  });

  it('renderKind 优先于 type（两个字段同时有值时以自定义渲染为准）', () => {
    expect(readColumnKind({ type: 'html', renderKind: 'enum' })).toBe('enum');
  });

  it('开关列 / 可编辑列识别', () => {
    expect(isSwitchColumn({ renderKind: 'switch' })).toBe(true);
    expect(isSwitchColumn({ renderKind: 'input' })).toBe(false);
    expect(readEditableKind({ renderKind: 'input' })).toBe('input');
    expect(readEditableKind({ renderKind: 'number' })).toBe('number');
    expect(readEditableKind({ renderKind: 'select' })).toBe('select');
    expect(readEditableKind({ renderKind: 'switch' })).toBe('');
    expect(readEditableKind({ renderKind: 'enum' })).toBe('');
  });
});

describe('操作列', () => {
  it('选了操作列类型、或只配了按钮，都算操作列', () => {
    expect(isActionColumn({ renderKind: 'actions' })).toBe(true);
    expect(isActionColumn({ actionButtons: buttons })).toBe(true);
    expect(isActionColumn({ type: 'seq' })).toBe(false);
  });

  it('缺 label 的按钮被丢弃', () => {
    expect(readActionButtons({ actionButtons: [{ label: '  ' }, { label: '编辑' }] })).toHaveLength(1);
    expect(readActionButtons({ actionButtons: 'nope' })).toEqual([]);
  });

  it('投影时补 field / slots / 右固定，且不吃 vxe 的 type', () => {
    const [, action] = resolveColumnCapabilities<Column>([
      { field: 'name', title: '名称' },
      { title: '操作', renderKind: 'actions', type: 'html', actionButtons: buttons },
    ]);
    expect(action.field).toBe('__actions__');
    expect(action.type).toBeUndefined();
    expect(action.slots.default).toBe('table-actions-1');
    expect(action.fixed).toBe('right');
    expect(action.width).toBeGreaterThan(0);
  });

  it('一个按钮都没配时也给最小宽度，列不会塌成 0', () => {
    const [, action] = resolveColumnCapabilities<Column>([{ field: 'name' }, { title: '操作', renderKind: 'actions' }]);
    expect(action.width).toBeGreaterThan(0);
  });

  it('fixed 为空串表示不固定，不回落到 right', () => {
    const [, action] = resolveColumnCapabilities<Column>([
      { field: 'a' },
      { title: '操作', renderKind: 'actions', fixed: '' },
    ]);
    expect(action.fixed).toBeUndefined();
  });
});

describe('图标列', () => {
  const iconColumn = {
    field: 'wtype',
    renderKind: 'icon',
    enumOptions: [
      { value: 'cloudy', label: '多云', icon: '/api/materials/asset?key=abc', width: 15, height: 12 },
      { value: 'sunny', label: '晴天', icon: '/api/materials/asset?key=sun' },
    ],
  };

  it('选了图标且配了映射才算', () => {
    expect(isIconColumn(iconColumn)).toBe(true);
    expect(isIconColumn({ renderKind: 'icon', enumOptions: [] })).toBe(false);
    expect(isIconColumn({ renderKind: 'icon' })).toBe(false);
  });

  it('投影后转 html，formatter 输出图标 + 文案，尺寸按映射取', () => {
    const [projected] = projectColumns({ columns: [iconColumn] });
    expect(projected.type).toBe('html');
    const html = projected.formatter({ cellValue: 'cloudy' });
    expect(html).toContain('<img src="/api/materials/asset?key=abc"');
    expect(html).toContain('width:15px;height:12px');
    expect(html).toContain('多云');
    expect(projected.formatter({ cellValue: 'sunny' })).toContain('width:16px;height:16px');
  });

  it('未命中回落原始值并转义，图标地址与文案同样转义', () => {
    const [projected] = projectColumns({
      columns: [
        {
          field: 'wtype',
          renderKind: 'icon',
          enumOptions: [{ value: 'x', label: '<b>晴</b>', icon: '"><script>' }],
        },
      ],
    });
    expect(projected.formatter({ cellValue: '<img src=x>' })).toBe('&lt;img src=x&gt;');
    const html = projected.formatter({ cellValue: 'x' });
    expect(html).toContain('&lt;b&gt;晴&lt;/b&gt;');
    expect(html).toContain('&quot;&gt;&lt;script&gt;');
  });
});

describe('枚举列 / 标签列', () => {
  const enumColumn = {
    field: 'status',
    renderKind: 'enum',
    enumOptions: [
      { value: 1, label: '已生效' },
      { value: 0, label: '未生效' },
    ],
  };

  it('选了枚举且配了映射才算', () => {
    expect(isEnumColumn(enumColumn)).toBe(true);
    expect(isEnumColumn({ renderKind: 'enum', enumOptions: [] })).toBe(false);
    expect(isEnumColumn({ renderKind: 'enum' })).toBe(false);
  });

  it('值 → 文案；数字与字符串按同一值比对', () => {
    expect(resolveEnumLabel(enumColumn, 1)).toBe('已生效');
    expect(resolveEnumLabel(enumColumn, '1')).toBe('已生效');
  });

  it('未命中返回 undefined（渲染时回落原始值，不会变空白）', () => {
    expect(resolveEnumLabel(enumColumn, 99)).toBeUndefined();
  });

  it('兼容插件既有的 dict 字段名', () => {
    expect(readEnumOptions({ dict: [{ value: 1, label: 'A' }] })).toHaveLength(1);
  });

  it('缺 value 的项被丢弃', () => {
    expect(readEnumOptions({ enumOptions: [{ label: '无值' }, { value: 2, label: '有值' }] })).toHaveLength(1);
  });

  it('投影：枚举/标签都转 html + formatter，标签带颜色', () => {
    const [projected] = resolveColumnCapabilities<Column>([enumColumn]);
    expect(projected.type).toBe('html');
    expect(typeof projected.formatter).toBe('function');
    expect(projected.formatter({ cellValue: 1 })).toContain('已生效');
  });

  it('标签列带 color 时输出带颜色的 span', () => {
    const [projected] = resolveColumnCapabilities<Column>([
      { field: 's', renderKind: 'tag', enumOptions: [{ value: 1, label: '成功', color: '#67c23a' }] },
    ]);
    const html = projected.formatter({ cellValue: 1 });
    expect(html).toContain('#67c23a');
    expect(html).toContain('成功');
  });

  it('未命中的值原样输出，且做 HTML 转义（接口数据不能直接拼进 DOM）', () => {
    const [projected] = resolveColumnCapabilities<Column>([enumColumn]);
    expect(projected.formatter({ cellValue: '<img src=x>' })).toBe('&lt;img src=x&gt;');
  });

  it('isTagColumn 只对标签类型成立', () => {
    expect(isTagColumn({ renderKind: 'tag', enumOptions: [{ value: 1, label: 'A' }] })).toBe(true);
    expect(isTagColumn(enumColumn)).toBe(false);
  });
});

describe('多选列', () => {
  it('按列类型识别，不需要表级开关', () => {
    expect(hasSelectionColumn([{ field: 'a' }, { type: 'checkbox' }])).toBe(true);
    expect(hasSelectionColumn([{ field: 'a' }])).toBe(false);
    expect(hasSelectionColumn(null as any)).toBe(false);
  });

  it('投影：勾选列补默认宽度 / 居中 / 左固定', () => {
    const [, projected] = resolveColumnCapabilities<Column>([{ field: 'a' }, { type: 'checkbox', title: '选择' }]);
    expect(projected.width).toBe(48);
    expect(projected.align).toBe('center');
    expect(projected.fixed).toBe('left');
  });

  it('结果变量名去空白；空串表示不往外传', () => {
    expect(readSelectionVar({ selectionVar: ' selectedIds ' })).toBe('selectedIds');
    expect(readSelectionVar({ selectionVar: '   ' })).toBe('');
    expect(readSelectionVar({})).toBe('');
  });

  it('按 rowKey 取 id；行缺该字段时回落整行', () => {
    expect(pickSelectedIds([{ id: 'a' }, { id: 'b' }], 'id')).toEqual(['a', 'b']);
    expect(pickSelectedIds([{ contractId: 7 }], 'contractId')).toEqual([7]);
    expect(pickSelectedIds([{ name: 'x' }], 'id')).toEqual([{ name: 'x' }]);
  });

  it('非数组输入不抛错', () => {
    expect(pickSelectedIds(null as any, 'id')).toEqual([]);
  });
});

describe('不配任何类型时行为不变', () => {
  it('默认列不引入 slots / formatter', () => {
    const [projected] = resolveColumnCapabilities<Column>([{ field: 'name', title: '名称' }]);
    expect(projected).toEqual({ field: 'name', title: '名称' });
  });
});

describe('projectColumns：七种类型端到端', () => {
  /** 模拟编辑器的写入结果（一个下拉一次写 type + renderKind） */
  const columnOf = (kind: string) => ({
    field: kind === 'actions' ? '' : 'col',
    title: kind,
    ...writeColumnKind(kind),
    ...(kind === 'actions' ? { actionButtons: buttons } : {}),
    ...(kind === 'enum' || kind === 'tag' ? { enumOptions: [{ value: 1, label: 'A', color: '#f00' }] } : {}),
  });

  const project = (kind: string) => projectColumns({ columns: [columnOf(kind)] })[0];

  it('默认：什么都不加', () => {
    const out = project('default');
    expect(out.type).toBeUndefined();
    expect(out.renderKind).toBeUndefined();
    expect(out.formatter).toBeUndefined();
    expect(out.slots).toBeUndefined();
  });

  it('序号列：type=seq 传下去', () => {
    const out = project('seq');
    expect(out.type).toBe('seq');
    expect(out.slots).toBeUndefined();
  });

  it('多选列：type=checkbox + 默认宽度 / 居中 / 左固定', () => {
    const out = project('checkbox');
    expect(out.type).toBe('checkbox');
    expect(out.width).toBe(48);
    expect(out.align).toBe('center');
    expect(out.fixed).toBe('left');
  });

  it('HTML：type=html 传下去', () => {
    expect(project('html').type).toBe('html');
  });

  it('枚举列：转 html + formatter', () => {
    const out = project('enum');
    expect(out.type).toBe('html');
    expect(out.formatter({ cellValue: 1 })).toContain('A');
  });

  it('标签列：转 html + 带颜色的 formatter', () => {
    const out = project('tag');
    expect(out.formatter({ cellValue: 1 })).toContain('#f00');
  });

  it('操作列：补 field / slots / 宽度', () => {
    const out = project('actions');
    expect(out.field).toBe('__actions__');
    expect(out.slots.default).toBe('table-actions-0');
    expect(out.width).toBeGreaterThan(0);
  });

  it('开关列 / 编辑列：补单元格插槽并保留字段', () => {
    ['switch', 'input', 'number', 'select'].forEach((kind) => {
      const out = project(kind);
      expect(out.slots.default, kind).toBe('table-cell-0');
      expect(out.field, kind).toBe('col');
      expect(out.formatter, kind).toBeUndefined();
    });
  });

  it('开关列 / 编辑列的运行时字段穿过投影（漏带 switchArgs 等于整列不生效）', () => {
    const out = projectColumns({
      columns: [
        {
          field: 'participation',
          renderKind: 'switch',
          switchApiId: 'api_edit',
          switchArgs: { participation: '{{ $event.value }}' },
          switchActions: [{ type: 'refresh', params: { apiId: 'api_list' } }],
          switchActiveValue: 1,
          switchInactiveValue: 0,
        },
      ],
    })[0];
    expect(out).toMatchObject({
      switchApiId: 'api_edit',
      switchArgs: { participation: '{{ $event.value }}' },
      switchActiveValue: 1,
      switchInactiveValue: 0,
    });
    expect(out.switchActions).toHaveLength(1);
  });

  it('renderKind 必须穿过投影（漏了它枚举/标签/操作列全退回默认）', () => {
    COLUMN_KIND_OPTIONS.filter((option) => option.renderKind).forEach((option) => {
      expect(project(option.value).renderKind, option.label).toBe(option.renderKind);
    });
  });

  it('序号 / 多选列不吃空单元格占位（它们没有取值语义）', () => {
    ['seq', 'checkbox'].forEach((kind) => {
      const out = projectColumns({
        columns: [columnOf(kind)],
        emptyCellPlaceholder: '--',
      })[0];
      // 有占位时数据列会挂 formatter；功能列不该有
      expect(typeof out.formatter, kind).not.toBe('function');
    });
  });

  it('显隐仍然生效（投影没把 hidden 丢掉）', () => {
    const out = projectColumns({ columns: [columnOf('default')], isVisible: () => false })[0];
    expect(out.hidden).toBe(true);
  });

  it('非法列被过滤，不抛错', () => {
    expect(projectColumns({ columns: [null, 1, 'x', columnOf('default')] as any })).toHaveLength(1);
    expect(projectColumns({ columns: 'nope' })).toEqual([]);
  });
});

describe('类型下拉反推：只配了按钮没写 renderKind 的旧列', () => {
  it('认得出来是操作列（否则下拉显示默认、表格却渲染按钮）', () => {
    expect(readColumnKind({ actionButtons: buttons })).toBe('actions');
  });

  it('写了 renderKind 时以它为准，不被按钮覆盖', () => {
    expect(
      readColumnKind({ renderKind: 'enum', actionButtons: buttons, enumOptions: [{ value: 1, label: 'A' }] }),
    ).toBe('enum');
  });

  it('没有按钮也没有 renderKind 时仍是默认', () => {
    expect(readColumnKind({ field: 'a' })).toBe('default');
  });
});

describe('多级表头：projectColumns 递归', () => {
  const groupColumns = () => [
    { field: 'unitName', title: '交易单元', minWidth: 140 },
    {
      title: '电量',
      children: [
        { field: 'volume', title: '持仓电量', minWidth: 120 },
        { field: 'actual', title: '实际发电量', minWidth: 120 },
      ],
    },
    { field: 'price', title: '价格', align: 'right' },
  ];

  it('分组列保留 children，子列照常投影', () => {
    const out = projectColumns({ columns: groupColumns() });
    expect(out).toHaveLength(3);
    expect(out[1].title).toBe('电量');
    expect(out[1].children).toHaveLength(2);
    expect(out[1].children[0].field).toBe('volume');
    expect(out[1].children[1].title).toBe('实际发电量');
  });

  it('分组列本身不带 field / type / 排序（纯壳）', () => {
    const out = projectColumns({ columns: groupColumns() });
    expect(out[1].field).toBeUndefined();
    expect(out[1].type).toBeUndefined();
    expect(out[1].sortable).toBeUndefined();
  });

  it('子列的能力（枚举 / 操作列）仍然生效', () => {
    const out = projectColumns({
      columns: [
        {
          title: '状态',
          children: [
            {
              field: 'state',
              title: '状态',
              renderKind: 'enum',
              enumOptions: [{ value: 1, label: '正常' }],
            },
          ],
        },
      ],
    });
    expect(out[0].children[0].renderKind).toBe('enum');
    expect(out[0].children[0].enumOptions).toHaveLength(1);
  });

  it('子列里的操作列也拿到插槽，且槽名与父列不冲突', () => {
    const out = projectColumns({
      columns: [
        { title: '组', children: [{ title: '操作', actionButtons: [{ label: '编辑', actions: [] }] }] },
        { title: '操作', actionButtons: [{ label: '删除', actions: [] }] },
      ],
    });
    const slots = [out[0].children[0].slots.default, out[1].slots.default];
    expect(slots[0]).toBeTruthy();
    expect(slots[1]).toBeTruthy();
    expect(slots[0]).not.toBe(slots[1]);
  });

  it('分组列也走可见性判定、空 children 不炸', () => {
    const out = projectColumns({
      columns: [
        { title: '空组', children: [] },
        { title: '隐藏组', children: [{ field: 'a', title: 'A' }] },
      ],
      // 可见性由调用方注入（列上的 visible 键不参与投影判定）
      isVisible: (column: any) => column.title !== '隐藏组',
    });
    expect(out[0].children).toEqual([]);
    expect(out[1].hidden).toBe(true);
  });

  it('多选列藏在子列里也能被识别（否则勾选逻辑不生效）', () => {
    const columns = [{ title: '组', children: [{ type: 'checkbox', title: '' }] }];
    expect(hasSelectionColumn(columns)).toBe(true);
    expect(hasSelectionColumn([{ field: 'a' }])).toBe(false);
  });
});
