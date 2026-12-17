import { css } from '@emotion/css';
import type { TableActionButton } from '@free-code/types';
import { makeEmptyCellFormatter, needsEmptyCellFormatter } from './emptyCell';
import { isValuePath, readPathValue } from './pathValue';

/**
 * 表格的列级能力：枚举 / 标签 / 操作列，以及表级的多选。
 *
 * 编辑器的「列类型」是一颗下拉，但落到配置里分成两份：
 * - `column.type` 交给 vxe（seq / checkbox / html），这些是 vxe 自己能渲染的；
 * - `column.renderKind` 是**我们自己的**渲染方式（enum / tag / actions），vxe 不认识。
 *
 * 分成两份是为了兼容存量数据：老页面的列已经有 `type: 'seq'`，
 * 直接把它改成自定义枚举会让它们全部失效。
 */

/** 我们自己的列渲染方式；`''` = 交给 vxe 按 `type` 处理 */
export type ColumnRenderKind = '' | 'enum' | 'tag' | 'icon' | 'actions' | 'switch' | 'input' | 'number' | 'select';

/** 单元格内可编辑列：表格可编辑时渲染输入控件，否则显示文本 */
export type EditableColumnKind = 'input' | 'number' | 'select';

/** 操作列的字段名：不取业务字段，避免与数据里的同名列冲突 */
export const ACTION_COLUMN_FIELD = '__actions__';

/** 操作列插槽名前缀；TablePro 按列序号生成，useColumnSlots 会按 slots.default 转发 */
export const ACTION_SLOT_PREFIX = 'table-actions-';

/**
 * 操作列的插槽名。多级表头下必须用**索引路径**（`[0,2]` → `table-actions-0-2`）：
 * 只看扁平下标时父列与子列会算出同一个名字，插槽互相覆盖。
 */
export const actionSlotName = (path: number | number[]): string => {
  const parts = Array.isArray(path) ? path : [path];
  return `${ACTION_SLOT_PREFIX}${parts.join('-')}`;
};

/** 开关 / 可编辑单元格的插槽名前缀，多级表头同 actionSlotName 一样按索引路径命名 */
export const CELL_SLOT_PREFIX = 'table-cell-';

export const cellSlotName = (path: number | number[]): string => {
  const parts = Array.isArray(path) ? path : [path];
  return `${CELL_SLOT_PREFIX}${parts.join('-')}`;
};

/* ───────────────────────── 列树 ───────────────────────── */

/**
 * 分组列：有 `children` 数组的列。
 *
 * vxe 的分组列是**纯壳**——没有 field、不渲染单元格，宽度由子列汇总。
 * 所以枚举 / 操作 / 空值占位这些「绑字段」的能力一律不作用于它。
 */
export function isGroupColumn(column: any): boolean {
  return Array.isArray(column?.children);
}

/** 深度优先遍历列树；`path` 是索引路径，与 `actionSlotName` 同一套口径 */
export function walkColumns(
  columns: unknown,
  visit: (column: any, path: number[], parentPath: number[]) => void,
  parentPath: number[] = [],
): void {
  if (!Array.isArray(columns)) return;
  columns.forEach((column, index) => {
    if (!column || typeof column !== 'object') return;
    const path = [...parentPath, index];
    visit(column, path, parentPath);
    if (isGroupColumn(column)) walkColumns(column.children, visit, path);
  });
}

/** 叶子列（真正绑字段的列），带索引路径 */
export function collectLeafColumns<T = any>(columns: unknown): Array<{ column: T; path: number[] }> {
  const leaves: Array<{ column: T; path: number[] }> = [];
  walkColumns(columns, (column, path) => {
    if (!isGroupColumn(column)) leaves.push({ column, path });
  });
  return leaves;
}

/**
 * 按索引路径取列。路径非法时返回 null —— 调用方据此跳过而不是抛错，
 * 因为列配置可能在拖拽 / 删除期间被改，路径引用会短暂失效。
 */
export function columnAtPath(columns: unknown, path: number[]): any | null {
  let current: any = columns;
  let node: any = null;
  for (const index of path) {
    if (!Array.isArray(current)) return null;
    node = current[index];
    if (!node || typeof node !== 'object') return null;
    current = node.children;
  }
  return node;
}

/**
 * 「列类型」下拉的选项。
 *
 * 顺序按使用频次排：默认、序号、操作列、枚举、标签、多选、HTML。
 * 每一项带 `type` / `renderKind` 两个落库值，UI 只暴露一个选中值。
 */
export interface ColumnKindOption {
  value: string;
  label: string;
  /** 落库到 column.type（vxe 原生类型） */
  type: string;
  /** 落库到 column.renderKind */
  renderKind: ColumnRenderKind;
}

export const COLUMN_KIND_OPTIONS: ColumnKindOption[] = [
  { value: 'default', label: '默认', type: '', renderKind: '' },
  { value: 'seq', label: '序号列', type: 'seq', renderKind: '' },
  { value: 'actions', label: '操作列', type: '', renderKind: 'actions' },
  { value: 'enum', label: '枚举列', type: '', renderKind: 'enum' },
  { value: 'tag', label: '标签列', type: '', renderKind: 'tag' },
  { value: 'icon', label: '图标列', type: '', renderKind: 'icon' },
  { value: 'switch', label: '开关列', type: '', renderKind: 'switch' },
  { value: 'input', label: '输入框列', type: '', renderKind: 'input' },
  { value: 'number', label: '数字框列', type: '', renderKind: 'number' },
  { value: 'select', label: '下拉编辑列', type: '', renderKind: 'select' },
  { value: 'checkbox', label: '多选列', type: 'checkbox', renderKind: '' },
  { value: 'html', label: 'HTML', type: 'html', renderKind: '' },
  // 分组列是「多级表头的父列」：没有 field，只用来归组子列
  { value: 'group', label: '分组列', type: '', renderKind: '' },
];

/**
 * 由列配置反推下拉选中值：先认 renderKind，再认 vxe 原生 type。
 *
 * `actionButtons` 有值也算操作列：早期页面只配了按钮、没写 `renderKind`，
 * 若不认它，下拉显示「默认」但表格渲染出按钮，两处对不上。
 */
export function readColumnKind(column: any): string {
  // 有 children 就是分组列：它可能还残留着从普通列改过来的 type / renderKind
  if (isGroupColumn(column)) return 'group';
  const renderKind = String(column?.renderKind ?? '');
  if (!renderKind && readActionButtons(column).length) return 'actions';
  const byRender = COLUMN_KIND_OPTIONS.find((option) => option.renderKind && option.renderKind === renderKind);
  if (byRender) return byRender.value;
  const type = String(column?.type ?? '');
  const byType = COLUMN_KIND_OPTIONS.find((option) => !option.renderKind && option.type === type);
  return byType ? byType.value : 'default';
}

/** 下拉值 → 落库字段；未知值回落默认，避免手改 JSON 后列渲染不出来 */
export function writeColumnKind(value: string): Pick<ColumnKindOption, 'type' | 'renderKind'> {
  const hit = COLUMN_KIND_OPTIONS.find((option) => option.value === value);
  return hit ? { type: hit.type, renderKind: hit.renderKind } : { type: '', renderKind: '' };
}

/** 开关列：值直接读写 row[field]，可选在变更前先调接口（失败不落值） */
export function isSwitchColumn(column: any): boolean {
  return readColumnKind(column) === 'switch';
}

/** 可编辑列类型；非可编辑列返回空串 */
export function readEditableKind(column: any): EditableColumnKind | '' {
  const kind = readColumnKind(column);
  if (kind === 'input' || kind === 'number' || kind === 'select') return kind;
  return '';
}

/* ───────────────────────── 操作列 ───────────────────────── */

/** 空按钮列表等于「没配」，不生成操作列（否则表格右侧会多出一块空白） */
export function readActionButtons(column: any): TableActionButton[] {
  const buttons = column?.actionButtons;
  if (!Array.isArray(buttons)) return [];
  return buttons.filter((button) => button && typeof button === 'object' && String(button.label ?? '').trim());
}

/** 操作列：显式选了「操作列」或有按钮，都算（后者兼容只配按钮没改类型的老数据） */
export function isActionColumn(column: any): boolean {
  if (readColumnKind(column) === 'actions') return true;
  return readActionButtons(column).length > 0;
}

const BUTTON_CHAR_WIDTH = 14;
const BUTTON_PADDING = 16;
const BUTTON_GAP = 8;
const COLUMN_PADDING = 24;
const MIN_ACTION_WIDTH = 72;

/** 中文按 1 个字宽、西文按 0.6 估，避免「删除」与「Download」宽度差太多 */
function textWidth(label: string): number {
  let width = 0;
  for (const char of label) {
    width += /[\u4e00-\u9fa5]/.test(char) ? BUTTON_CHAR_WIDTH : BUTTON_CHAR_WIDTH * 0.6;
  }
  return width;
}

/**
 * 操作列宽度估算。vxe 的列宽是固定像素，不给宽就按最长单元格反复测量、加载时跳动。
 * 按钮一个都还没配时给一个最小宽度，否则列会塌成 0。
 */
export function estimateActionColumnWidth(buttons: TableActionButton[]): number {
  if (!buttons.length) return MIN_ACTION_WIDTH;
  const buttonsWidth = buttons.reduce((total, button) => {
    // link / text 按钮没有左右内边距，只留文字与间距
    const padding = button.link ? 0 : BUTTON_PADDING * 2;
    return total + textWidth(String(button.label ?? '')) + padding;
  }, 0);
  return Math.max(MIN_ACTION_WIDTH, Math.ceil(buttonsWidth + BUTTON_GAP * (buttons.length - 1) + COLUMN_PADDING));
}

/* ───────────────────────── 枚举 / 标签列 ───────────────────────── */

export interface EnumOption {
  value: number | string;
  label: string;
  /** 标签列的文字色（如 #67c23a），留空用默认色；枚举列忽略 */
  color?: string;
  /** 图标列的图片地址（物料地址 / 绝对地址） */
  icon?: string;
  /** 图标列的尺寸；留空按 16px */
  width?: number;
  height?: number;
}

/** 映射归一：非数组、缺 value 的项丢掉，避免渲染出空标签 */
export function readEnumOptions(column: any): EnumOption[] {
  const options = column?.enumOptions ?? column?.dict;
  if (!Array.isArray(options)) return [];
  return options.filter(
    (option: any) => option && typeof option === 'object' && option.value !== undefined && option.value !== null,
  );
}

/** 枚举/标签列：选了类型且有映射才算（映射为空时不格式化，值原样显示） */
export function isEnumColumn(column: any): boolean {
  const kind = readColumnKind(column);
  if (kind !== 'enum' && kind !== 'tag') return false;
  return readEnumOptions(column).length > 0;
}

export function isTagColumn(column: any): boolean {
  return readColumnKind(column) === 'tag' && readEnumOptions(column).length > 0;
}

export function isIconColumn(column: any): boolean {
  return readColumnKind(column) === 'icon' && readEnumOptions(column).length > 0;
}

/** 枚举值 → 展示文案；未命中返回 undefined（交给渲染回落原始值，不会变空白） */
export function resolveEnumLabel(column: any, value: unknown): string | undefined {
  const hit = readEnumOptions(column).find((option) => String(option.value) === String(value));
  return hit ? String(hit.label ?? '') : undefined;
}

/* ───────────────────────── 多选列 ───────────────────────── */

export const SELECTION_COLUMN_FIELD = '__selection__';

/** 多选列：只在勾选列上标记，宽度不够时勾选框会被压扁 */
export const SELECTION_COLUMN_WIDTH = 48;

/** 勾选结果写到哪个页面变量；留空表示只显示勾选、不往外传 */
export function readSelectionVar(tableProps: Record<string, any> | null | undefined): string {
  const value = tableProps?.selectionVar;
  return typeof value === 'string' ? value.trim() : '';
}

/** 取出勾选行的 id：优先用 rowKey 配置的字段，缺省 id；缺失时回落整行，避免写出一堆 undefined */
export function pickSelectedIds(rows: any[], rowKey: string): any[] {
  const key = rowKey || 'id';
  return (Array.isArray(rows) ? rows : [])
    .map((row) => {
      if (row == null) return undefined;
      const value = row[key];
      return value === undefined ? row : value;
    })
    .filter((value) => value !== undefined);
}

/** 表格里有勾选列才需要订阅勾选事件 */
/** 多选列可能在子列里（多级表头），所以要遍历整棵树 */
export function hasSelectionColumn(columns: unknown): boolean {
  let found = false;
  walkColumns(columns, (column) => {
    if (column?.type === 'checkbox') found = true;
  });
  return found;
}

/* ───────────────────────── 列投影 ───────────────────────── */

/** 标签列的样式：只给前景色，底色用同色 12% 透明，深浅主题都能压住 */
export const tagCellClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  height: '20px',
  padding: '0 8px',
  borderRadius: '4px',
  fontSize: '12px',
  lineHeight: '20px',
});

/**
 * 把列配置转成 vxe 列定义。
 *
 * - 编号列 / 多选列 / HTML：原样交给 vxe，只补默认宽度与对齐
 * - 枚举列 / 标签列：转成 `type: 'html'` + formatter（与插件既有的枚举实现同一路数）
 * - 操作列：补 field / slots / 默认宽度与右固定
 */
export function resolveColumnCapabilities<T extends Record<string, any>>(
  columns: T[],
  options: { defaultActionFixed?: 'left' | 'right' } = {},
  parentPath: number[] = [],
): T[] {
  const defaultActionFixed = options.defaultActionFixed ?? 'right';
  return columns.map((column, index) => {
    const next: any = { ...column };
    const path = [...parentPath, index];

    // 分组列是纯壳：只递归子列，不套枚举 / 操作列这些绑字段的能力
    if (isGroupColumn(column)) {
      next.children = resolveColumnCapabilities(column.children as T[], options, path);
      return next;
    }

    if (column.type === 'checkbox') {
      next.width = next.width || SELECTION_COLUMN_WIDTH;
      // 勾选列没有「左右对齐」的含义，对齐跟数据列默认值走会显得偏，固定居中
      next.align = 'center';
      next.fixed = next.fixed === '' ? undefined : (next.fixed ?? 'left');
    }

    // 开关列 / 可编辑列由 TablePro 渲染插槽，列配置里的回调参数（switchArgs）保留到运行时求值
    if (isSwitchColumn(column) || readEditableKind(column)) {
      next.slots = { ...(next.slots ?? {}), default: cellSlotName(path) };
      if (isSwitchColumn(column)) next.align = next.align || 'center';
      return next;
    }

    /**
     * 取值路径：动态表（结算报表的月结算单）的列指不到顶层字段，
     * 值藏在 `chargeMap["01_电量清分(小计)"][0]` 这种嵌套结构里。
     * 有 path 时统一从 row 里取，后续枚举 / 空值占位都基于取到的值。
     */
    const cellPath = isValuePath(column.valuePath) ? column.valuePath : null;
    const pickValue = (params: any) => (cellPath ? readPathValue(params?.row, cellPath) : params?.cellValue);

    if (isEnumColumn(column)) {
      const optionsList = readEnumOptions(column);
      const isTag = isTagColumn(column);
      next.type = 'html';
      next.dict = optionsList;
      next.formatter = (params: any) => {
        const cellValue = pickValue(params);
        const hit = optionsList.find((option) => String(option.value) === String(cellValue));
        // 未命中显示原值（显示空了会让人以为数据丢了），但这一列是 type='html'，
        // 接口数据必须转义，否则值里的标签会被当成 DOM 解析
        if (!hit) return cellValue === undefined || cellValue === null ? '' : escapeHtml(String(cellValue));
        const text = String(hit.label ?? '');
        // 枚举列：颜色只作用于文字（状态 ✓/✗ 这类不该带底色块）
        if (!isTag) {
          if (!hit.color) return `<span>${escapeHtml(text)}</span>`;
          return `<span style="color:${escapeHtml(hit.color)}">${escapeHtml(text)}</span>`;
        }
        if (!hit.color) return `<span>${escapeHtml(text)}</span>`;
        return `<span style="display:inline-flex;align-items:center;height:20px;padding:0 8px;border-radius:4px;font-size:12px;color:${escapeHtml(hit.color)};background:color-mix(in srgb, ${escapeHtml(hit.color)} 12%, transparent)">${escapeHtml(text)}</span>`;
      };
    }

    if (isIconColumn(column)) {
      const optionsList = readEnumOptions(column);
      next.type = 'html';
      next.dict = optionsList;
      next.formatter = (params: any) => {
        const cellValue = pickValue(params);
        const hit = optionsList.find((option) => String(option.value) === String(cellValue));
        if (!hit) return cellValue === undefined || cellValue === null ? '' : escapeHtml(String(cellValue));
        const text = escapeHtml(String(hit.label ?? ''));
        const icon = String(hit.icon ?? '').trim();
        if (!icon) return text ? `<span>${text}</span>` : '';
        const width = Number(hit.width) > 0 ? Number(hit.width) : 16;
        const height = Number(hit.height) > 0 ? Number(hit.height) : 16;
        return `<span style="display:inline-flex;align-items:center;gap:6px"><img src="${escapeHtml(icon)}" alt="" style="width:${width}px;height:${height}px;flex:none;object-fit:contain" />${text ? `<span>${text}</span>` : ''}</span>`;
      };
    }

    if (!isActionColumn(column)) {
      // 普通列配了取值路径：走 formatter 从 row 里取（vxe 的 field 只认顶层属性）。
      // 已有 formatter（空单元格占位就是）时必须**包一层**而不是跳过 ——
      // 否则 path 永远不生效，整列显示占位符。
      if (cellPath) {
        const inner = next.formatter as ((params: any) => any) | undefined;
        next.formatter = (params: any) => {
          const value = pickValue(params);
          if (inner) return inner({ ...params, cellValue: value });
          return value === undefined || value === null ? '' : value;
        };
      }
      return next;
    }

    return {
      ...next,
      field: ACTION_COLUMN_FIELD,
      // 操作列不参与 vxe 的类型渲染（seq / checkbox / html 会被底层接管）
      type: undefined,
      sortable: false,
      slots: { ...(next.slots ?? {}), default: actionSlotName(path) },
      width: next.width || estimateActionColumnWidth(readActionButtons(column)),
      fixed: next.fixed === '' ? undefined : (next.fixed ?? defaultActionFixed),
    } as T;
  });
}

/** formatter 输出的是 HTML，值来自页面配置 / 接口数据，必须转义 */
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** 操作列按钮组：横向排列，行高内不换行；按钮间距交给 gap，压掉 EP 的相邻 margin */
export const actionCellClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  flexWrap: 'nowrap',
  gap: '2px',
  '& .el-button + .el-button': { marginLeft: 0 },
});

/* ───────────────────────── 列投影（整条链） ───────────────────────── */

export interface ProjectColumnsInput {
  /** 页面配置里的列（可能被手改成标量，内部会过滤） */
  columns: unknown;
  /** 接口下发的列显隐（configField） */
  config?: unknown;
  /** 空单元格占位符，空串表示不处理 */
  emptyCellPlaceholder?: string;
  /** 兜底最小列宽 */
  fallbackMinWidth?: number;
  /** 列的静态显隐判定（与其它 Scene 组件同一套三态逻辑） */
  isVisible?: (column: any, columnConfig: any) => boolean;
}

/**
 * 列配置 → vxe 列定义，一次走完「投影 + 各类型渲染」。
 *
 * 之所以收成一个函数：投影是**白名单**式的，漏带一个字段就等于那个功能没配。
 * 之前 `renderKind` 没被带过去，枚举 / 标签 / 操作列全都退回默认渲染；
 * 单测覆盖不到组件内部的 computed，于是只能靠肉眼发现。放这里就能逐类型钉住。
 */
export function projectColumns(input: ProjectColumnsInput): any[] {
  const { columns, config, emptyCellPlaceholder = '', fallbackMinWidth, isVisible } = input;
  const list = Array.isArray(columns) ? columns.filter((column) => column && typeof column === 'object') : [];
  const placeholder = emptyCellPlaceholder.trim();
  const visible = isVisible ?? (() => true);

  const projectOne = (column: any): any => {
    // 分组列：只带标题 / 对齐 / 固定 + 递归子列，宽度由子列汇总，字段类配置一律不带
    if (isGroupColumn(column)) {
      const children = (Array.isArray(column.children) ? column.children : [])
        .filter((child: any) => child && typeof child === 'object')
        .map(projectOne);
      return {
        title: column.title,
        align: column.align || 'center',
        ...(column.fixed ? { fixed: column.fixed } : {}),
        // 分组列没有 field，显隐只能按列本身判断
        hidden: !visible(column, undefined),
        children,
      };
    }
    const columnConfig = config && typeof config === 'object' ? (config as any)[column.field] : undefined;
    const enumOptions = readEnumOptions(column);
    return {
      field: column.field,
      title: column.title,
      width: column.width || undefined,
      // 列自己的最小列宽优先，没配才吃兜底值
      minWidth: column.minWidth || fallbackMinWidth || undefined,
      align: column.align || 'left',
      sortable: column.sortable || false,
      fixed: column.fixed || undefined,
      type: column.type || undefined,
      // 自定义渲染方式必须带：漏了它，枚举 / 标签 / 操作列全部退回默认
      ...(column.renderKind ? { renderKind: column.renderKind } : {}),
      hidden: !visible(column, columnConfig),
      // 空单元格占位只对会走默认渲染的数据列有意义
      ...(placeholder && needsEmptyCellFormatter(column, placeholder)
        ? { formatter: makeEmptyCellFormatter(placeholder) }
        : {}),
      // 列自带 formatter（结构脚本生成的列会给）必须转发并覆盖占位：
      // 白名单漏了它，脚本里写的取值函数整段失效，列只能显示占位符
      ...(typeof column.formatter === 'function' ? { formatter: column.formatter } : {}),
      ...(column.actionButtons ? { actionButtons: column.actionButtons } : {}),
      ...(enumOptions.length ? { enumOptions } : {}),
      ...(column.placeholder !== undefined ? { placeholder: column.placeholder } : {}),
      ...(column.switchActiveValue !== undefined ? { switchActiveValue: column.switchActiveValue } : {}),
      ...(column.switchInactiveValue !== undefined ? { switchInactiveValue: column.switchInactiveValue } : {}),
      ...(column.switchApiId ? { switchApiId: column.switchApiId } : {}),
      ...(column.switchArgs ? { switchArgs: column.switchArgs } : {}),
      ...(column.switchActions ? { switchActions: column.switchActions } : {}),
      // 取值路径：动态表的列靠它取嵌套值，漏带就等于整列空白
      ...(isValuePath(column.valuePath) ? { valuePath: column.valuePath } : {}),
      // 合并单元格：漏带这两个字段等于这个功能没配
      ...(column.mergeSame ? { mergeSame: true } : {}),
      ...(column.mergeSame && column.mergeBy ? { mergeBy: column.mergeBy } : {}),
    };
  };

  return resolveColumnCapabilities(list.map(projectOne));
}
