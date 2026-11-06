#!/usr/bin/env node
/**
 * Element Plus 组件生成器
 * ============================================================================
 * 把 element-plus 里的组件批量生成进 @free-code/components：三件套 + 六处接线，
 * 生成完就能在编辑器左侧组件库拖出来用。
 *
 * 用法（在仓库根执行）：
 *   单个：node .claude/skills/component-generator/scripts/gen-component.mjs --ep ElCascader --type Cascader --group Form --name 级联选择
 *   批量：node .claude/skills/component-generator/scripts/gen-component.mjs --all
 *
 * 每个组件的产物：
 *   packages/components/src/{组目录}/{Type}/{Type}.tsx    渲染组件
 *   packages/components/src/{组目录}/{Type}/Schema.ts     属性面板 Schema + 默认配置
 *   packages/components/src/{组目录}/{Type}/index.ts      导出 { {Type}, {Type}Config }
 * 六处接线（自动插入，按分组归位）：
 *   {组目录}/index.ts · FreeRender/registry.ts（componentRegistry 条目 + configRegistry 的 import 与条目）
 *   apps/editor/src/config/components.ts · packages/icons/src/componentIconMap.ts
 *
 * 属性不靠手工维护：直接读 element-plus 自带的 web-types.json（109 个组件的
 * name / type / default / description），能映射到面板控件的才进 attrs。
 *
 * 只面向 element-plus 组件。自研/复杂组件（TablePro、ChartPro、Tabs…）手工编写。
 */
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '../../../..'); // .claude/skills/component-generator/scripts → 仓库根
const SRC = join(ROOT, 'packages/components/src');
const PKG_COMPONENTS = join(ROOT, 'packages/components');

// ───────────────────────── 分组映射 ─────────────────────────
// key 是 apps/editor/src/config/components.ts 里的编辑器分组 id（左侧面板的 tab）；
// dir 是该组组件在源码里的目录。注意二者不同名：编辑器叫 Form，源码目录叫 FormItems。
const GROUPS = {
  Form: { dir: 'FormItems', form: true, band: '表单组件' },
  BasicComp: { dir: 'BasicComp', form: false, band: '基础组件' },
  LayoutComp: { dir: 'LayoutComp', form: false, band: '布局组件' },
  Functional: { dir: 'Functional', form: false, band: '功能组件' },
  Charts: { dir: 'Charts', form: false, band: '图表组件' },
  Scene: { dir: 'Scene', form: false, band: '场景组件' },
  Layouts: { dir: 'Container', form: false, band: '容器组件' },
};
// --group 也接受源码目录名（FormItems / Container），省得每次想编辑器 id 叫什么
const GROUP_ALIAS = { FormItems: 'Form', Container: 'Layouts' };
const resolveGroup = (g) => GROUP_ALIAS[g] || g;

// ───────────────────────── Element Plus 全量分类表 ─────────────────────────
// kebab 组件名 → [type, 分组, 中文名, 图标]。`--all` 按这张表批量生成。
// 表里没有的 EP 组件若属于子组件会被 CHILD_ONLY 拦下，两者都没有的会列进报告等人补。
const EP_CATALOG = {
  // —— 表单控件 ——
  'el-autocomplete': ['AutoComplete', 'Form', '自动补全', 'lucide:text-cursor-input'],
  'el-input-otp': ['InputOtp', 'Form', '验证码输入', 'lucide:shield-check'],
  'el-input-tag': ['InputTag', 'Form', '标签输入', 'lucide:tags'],
  'el-mention': ['Mention', 'Form', '提及输入', 'lucide:at-sign'],
  'el-time-select': ['TimeSelect', 'Form', '时间选择', 'lucide:clock'],
  'el-transfer': ['Transfer', 'Form', '穿梭框', 'lucide:arrow-left-right'],

  // —— 基础展示 ——
  'el-avatar': ['Avatar', 'BasicComp', '头像', 'lucide:circle-user'],
  'el-badge': ['Badge', 'BasicComp', '徽标', 'lucide:badge'],
  'el-calendar': ['Calendar', 'BasicComp', '日历', 'lucide:calendar'],
  'el-carousel': ['Carousel', 'BasicComp', '走马灯', 'lucide:gallery-horizontal'],
  'el-check-tag': ['CheckTag', 'BasicComp', '可选标签', 'lucide:tag'],
  'el-collapse': ['Collapse', 'BasicComp', '折叠面板', 'lucide:chevrons-down-up'],
  'el-countdown': ['Countdown', 'BasicComp', '倒计时', 'lucide:timer'],
  'el-descriptions': ['Descriptions', 'BasicComp', '描述列表', 'lucide:list'],
  'el-empty': ['Empty', 'BasicComp', '空状态', 'lucide:inbox'],
  'el-icon': ['Icon', 'BasicComp', '图标', 'lucide:star'],
  'el-image-viewer': ['ImageViewer', 'BasicComp', '图片预览', 'lucide:expand'],
  'el-page-header': ['PageHeader', 'BasicComp', '页头', 'lucide:panel-top'],
  'el-result': ['Result', 'BasicComp', '结果页', 'lucide:circle-check'],
  'el-skeleton': ['Skeleton', 'BasicComp', '骨架屏', 'lucide:loader'],
  'el-statistic': ['Statistic', 'BasicComp', '统计数值', 'lucide:sigma'],
  'el-table': ['Table', 'BasicComp', '基础表格', 'lucide:table'],
  'el-tag': ['Tag', 'BasicComp', '标签', 'lucide:tag'],
  'el-timeline': ['Timeline', 'BasicComp', '时间线', 'lucide:git-commit-vertical'],
  'el-tree': ['Tree', 'BasicComp', '树形控件', 'lucide:list-tree'],
  'el-watermark': ['Watermark', 'BasicComp', '水印', 'lucide:droplets'],

  // —— 布局 ——
  'el-splitter': ['Splitter', 'LayoutComp', '分割面板', 'lucide:columns-3'],

  // —— 容器 ——
  'el-container': ['Container', 'Layouts', '布局容器', 'lucide:panel-top'],
  'el-header': ['Header', 'Layouts', '顶栏容器', 'lucide:panel-top'],
  'el-aside': ['Aside', 'Layouts', '侧栏容器', 'lucide:panel-left'],
  'el-main': ['Main', 'Layouts', '主区域', 'lucide:panel-bottom'],
  'el-footer': ['Footer', 'Layouts', '底栏容器', 'lucide:panel-bottom'],
  'el-scrollbar': ['Scrollbar', 'Layouts', '滚动容器', 'lucide:scroll'],

  // —— 功能 / 导航 / 反馈 ——
  'el-affix': ['Affix', 'Functional', '固钉', 'lucide:pin'],
  'el-alert': ['Alert', 'Functional', '提示', 'lucide:alert-circle'],
  'el-anchor': ['Anchor', 'Functional', '锚点', 'lucide:anchor'],
  'el-backtop': ['Backtop', 'Functional', '回到顶部', 'lucide:arrow-up-to-line'],
  'el-breadcrumb': ['Breadcrumb', 'Functional', '面包屑', 'lucide:chevron-right'],
  'el-dialog': ['Dialog', 'Functional', '对话框', 'lucide:app-window'],
  'el-drawer': ['Drawer', 'Functional', '抽屉', 'lucide:panel-right'],
  'el-dropdown': ['Dropdown', 'Functional', '下拉菜单', 'lucide:menu'],
  'el-menu': ['Menu', 'Functional', '导航菜单', 'lucide:menu'],
  'el-pagination': ['Pagination', 'Functional', '分页', 'lucide:ellipsis'],
  'el-popconfirm': ['Popconfirm', 'Functional', '气泡确认', 'lucide:message-circle-question'],
  'el-popover': ['Popover', 'Functional', '气泡卡片', 'lucide:message-square'],
  'el-steps': ['Steps', 'Functional', '步骤条', 'lucide:list-ordered'],
  'el-tooltip': ['Tooltip', 'Functional', '文字提示', 'lucide:message-circle'],
  'el-tour': ['Tour', 'Functional', '漫游引导', 'lucide:route'],
};

/**
 * 子组件 / 内部实现：只能活在某个父组件内部，单独拖进画布没有意义。
 * 需要它们的场景（可选项、列、子项数据）走父组件的属性配置，不生成独立组件。
 */
const CHILD_ONLY = new Set([
  'el-anchor-link',
  'el-avatar-group',
  'el-breadcrumb-item',
  'el-button-group',
  'el-carousel-item',
  'el-cascader-panel',
  'el-checkbox-button',
  'el-checkbox-group',
  'el-collapse-item',
  'el-color-picker-panel',
  'el-config-provider',
  'el-date-picker-panel',
  'el-descriptions-item',
  'el-dropdown-item',
  'el-dropdown-menu',
  'el-form-item',
  'el-menu-item',
  'el-menu-item-group',
  'el-option',
  'el-option-group',
  'el-own',
  'el-radio-button',
  'el-radio-group',
  'el-skeleton-item',
  'el-splitter-panel',
  'el-step',
  'el-sub-menu',
  'el-table-column',
  'el-table-v2',
  'el-tab-pane',
  'el-timeline-item',
  'el-tour-step',
  'el-tree-v2',
  'el-virtualized-select',
]);

/**
 * 已经手工实现过的 EP 组件：kebab 名 → 组件库里已有的 type。
 * `--all` 跳过这些，避免把手工调过的实现冲掉（要重建用 --force）。
 */
const ALREADY_WIRED = {
  'el-button': 'Button',
  'el-card': 'CardPro',
  'el-cascader': 'Cascader',
  'el-checkbox': 'CheckBox',
  'el-col': 'Col',
  'el-color-picker': 'ColorPicker',
  'el-date-picker': 'DatePicker',
  'el-divider': 'Divider',
  'el-form': 'Form',
  'el-image': 'Image',
  'el-input': 'Input',
  'el-input-number': 'InputNumber',
  'el-link': 'Link',
  'el-progress': 'Progress',
  'el-radio': 'Radio',
  'el-rate': 'Rate',
  'el-row': 'Row',
  'el-segmented': 'Segmented',
  'el-select': 'Select',
  'el-slider': 'Slider',
  'el-space': 'Space',
  'el-switch': 'Switch',
  'el-tabs': 'Tabs',
  'el-text': 'Text',
  'el-time-picker': 'TimePicker',
  'el-tree-select': 'TreeSelect',
  'el-upload': 'Upload',
};

/**
 * 能生成骨架，但内容走插槽/数据，生成后必须手工补。批量生成时照常生成，
 * 但在报告里单独提示 —— 这一类不补是「空壳组件」，拖进去看不到东西。
 */
const NEEDS_MANUAL = {
  'el-anchor': '锚点项走 el-anchor-link 子组件，需手工接插槽',
  'el-breadcrumb': '面包屑项走 el-breadcrumb-item 子组件，需手工接插槽',
  'el-carousel': '轮播项走 el-carousel-item 子组件，需手工接插槽',
  'el-collapse': '折叠项走 el-collapse-item 子组件，需手工接插槽',
  'el-descriptions': '描述项走 el-descriptions-item 子组件，需手工接插槽',
  'el-dropdown': '菜单项走 el-dropdown-menu / el-dropdown-item 子组件，需手工接插槽',
  'el-menu': '菜单项走 el-menu-item / el-sub-menu 子组件，需手工接插槽',
  'el-pagination': '总数 / 当前页需手工接页面变量',
  'el-steps': '步骤项走 el-step 子组件，需手工接插槽',
  'el-table': '列配置走插槽，需手工接 columns（或直接用现成的 TablePro）',
  'el-timeline': '时间线项走 el-timeline-item 子组件，需手工接插槽',
  'el-tour': '引导步骤走 el-tour-step 子组件，需手工接插槽',
  'el-transfer': '候选数据走 data 属性，需手工接页面变量',
  'el-tree': '节点数据走 data 属性，需手工接页面变量',
};

// ───────────────────────── 中文标签表 ─────────────────────────
// EP 属性名是全平台通用词汇，这里存公用译名；命中不了的回落英文说明并在末尾列待补清单。
const LABELS = {
  accept: '接受的文件类型',
  accordion: '手风琴模式',
  action: '上传地址',
  activeColor: '开启时颜色',
  activeText: '开启时文字',
  activeValue: '开启时的值',
  allowCreate: '允许创建新项',
  alt: '替代文本',
  animated: '动画效果',
  appendSizeTo: '附加尺寸挂载目标',
  arrowControl: '箭头选择时间',
  autoUpload: '自动上传',
  autosize: '高度自适应',
  automaticDropdown: '自动弹出下拉',
  background: '显示背景色',
  badge: '徽标内容',
  border: '显示边框',
  checkOnClickNode: '点击节点选中',
  checkStrictly: '父子不关联',
  clearable: '可清空',
  closable: '可关闭',
  collapseTags: '折叠标签',
  collapseTagsTooltip: '折叠标签显示提示',
  color: '颜色',
  content: '文本内容',
  controls: '显示增减按钮',
  controlsPosition: '增减按钮位置',
  currentPage: '当前页',
  data: '数据源',
  debounce: '防抖延迟(ms)',
  defaultCurrentPage: '默认当前页',
  defaultExpandAll: '默认展开全部',
  defaultFirstOption: '默认高亮第一项',
  defaultPageSize: '默认每页条数',
  defaultTime: '默认时间',
  direction: '方向',
  disabled: '禁用',
  disabledDate: '禁用日期',
  disableTransitions: '禁用过渡动画',
  drag: '支持拖拽上传',
  editable: '可输入',
  effect: '主题',
  endPlaceholder: '结束占位符',
  expandOnClickNode: '点击节点展开',
  fileList: '文件列表',
  filterable: '可搜索',
  fit: '填充方式',
  format: '显示格式',
  formatter: '格式化显示',
  headers: '请求头',
  height: '高度',
  hideOnSinglePage: '单页时隐藏',
  hit: '描边高亮',
  inactiveColor: '关闭时颜色',
  inactiveText: '关闭时文字',
  inactiveValue: '关闭时的值',
  inlinePrompt: '文字显示在内部',
  isRange: '范围选择',
  itemHeight: '选项高度',
  label: '标签',
  layout: '分页布局',
  lazy: '懒加载',
  limit: '数量限制',
  listType: '列表类型',
  loading: '加载中',
  max: '最大值',
  maxCollapseTags: '最大显示标签数',
  maxHeight: '最大高度',
  maxlength: '最大字数',
  method: '请求方法',
  min: '最小值',
  minlength: '最小字数',
  multiple: '多选',
  multipleLimit: '最多可选',
  nextText: '下一页文字',
  noDataText: '无数据文案',
  noMatchText: '无匹配文案',
  nodeKey: '节点唯一键',
  offset: '偏移量',
  options: '选项数据',
  pageCount: '总页数',
  pageSize: '每页条数',
  parser: '解析输入',
  placeholder: '占位符',
  placement: '弹出位置',
  position: '位置',
  precision: '精度(小数位)',
  predefine: '预定义颜色',
  prevText: '上一页文字',
  props: '字段映射',
  rangeSeparator: '范围分隔符',
  readonly: '只读',
  renderAfterExpand: '展开后渲染',
  reserveKeyword: '保留搜索关键字',
  round: '圆角',
  rows: '行数',
  separator: '分隔符',
  shortcuts: '快捷选项',
  showAllLevels: '显示全部层级',
  showAlpha: '支持透明度',
  showCheckbox: '显示复选框',
  showFileList: '显示文件列表',
  showInput: '显示输入框',
  showInputControls: '显示输入框增减按钮',
  showPassword: '密码框',
  showStops: '显示间断点',
  showTooltip: '显示提示',
  showWordLimit: '显示字数',
  size: '尺寸',
  small: '小型分页',
  src: '图片地址',
  startPlaceholder: '起始占位符',
  step: '步长',
  stepStrictly: '只能输入步长倍数',
  stretch: '均分宽度',
  total: '总条数',
  type: '类型',
  valueFormat: '绑定值格式',
  valueKey: '值字段名',
  vertical: '垂直排列',
  virtualScroll: '虚拟滚动',
  withCredentials: '携带 Cookie',
};

/**
 * 不进面板的属性（按 EP 属性名，camelCase）：
 * - modelValue：由 useFieldValue 接管双向绑定，面板上再放一个会打架
 * - 纯布局 / 无障碍 / 内部实现细节：面板调了没意义，放进去只会让面板变长
 */
const ALWAYS_SKIP = new Set([
  'modelValue',
  'props', // cascader / tree-select 的字段映射对象，形状复杂，需要时手工加 function 型 attr
  'id',
  'name',
  'tabindex',
  'autocomplete',
  'ariaLabel',
  'validateEvent',
  'popperClass',
  'popperStyle',
  'teleported',
  'persistent',
  'fallbackPlacements',
  'placement',
  'popperAppendToBody',
  'appendToBody',
  'emptyValues',
  'valueOnClear',
  'tagEffect',
  'fitInputWidth',
  'scrollContainer',
  'zIndex',
]);

// ───────────────────────── 工具 ─────────────────────────

const readText = (filePath) => fs.readFile(filePath, 'utf8');
const exists = (filePath) => existsSync(filePath);
/** kebab-case → camelCase（EP 的 web-types 用 kebab，Vue props 用 camel） */
const camel = (text) => text.replace(/-([a-z0-9])/g, (_, char) => char.toUpperCase());
/** 相对仓库根的展示路径 */
const toRelativePath = (absolutePath) => relative(ROOT, absolutePath).replace(/\\/g, '/');

function die(message) {
  console.error(`\n✗ ${message}\n`);
  process.exit(2);
}

// ───────────────────────── 读取 element-plus 的 web-types ─────────────────────────

async function loadWebTypes() {
  const componentRequire = createRequire(join(PKG_COMPONENTS, 'package.json'));
  let packageJsonPath;
  try {
    packageJsonPath = componentRequire.resolve('element-plus/package.json');
  } catch {
    die('找不到 element-plus，请先在仓库根执行 pnpm install');
  }
  const webTypesPath = join(dirname(packageJsonPath), 'web-types.json');
  if (!exists(webTypesPath)) {
    die(`element-plus 未提供 web-types.json —— 该版本无法自动生成，请手工编写组件`);
  }
  const json = JSON.parse(await readText(webTypesPath));
  const list = json?.contributions?.html?.['vue-components'];
  if (!Array.isArray(list) || !list.length) die('web-types.json 结构异常：contributions.html["vue-components"] 为空');
  return list;
}

// ───────────────────────── 属性 → 面板控件 ─────────────────────────

/**
 * 把 EP 的 prop 类型映射到编辑器属性面板支持的控件。
 * 只认 StaticControl 里真实存在的几种；返回 null 表示面板配不了（数组/对象/函数/组件）。
 */
function classify(prop) {
  const types = (prop.type || []).map((type) => (typeof type === 'string' ? type : type?.name)).filter(Boolean);
  if (!types.length) return null;
  if (types.length === 1 && types[0] === 'boolean') return { control: 'Switch', options: null };
  // 单一字符串字面量联合：'top' | 'bottom' → Select
  if (types.length === 1 && types[0].includes("'")) {
    const options = [...types[0].matchAll(/'([^']*)'/g)].map((match) => match[1]);
    if (options.length >= 2) return { control: 'Select', options };
    return { control: 'Input', options: null };
  }
  if (types.length === 1 && types[0] === 'string') return { control: 'Input', options: null };
  if (types.length === 1 && types[0] === 'number') return { control: 'InputNumber', options: null };
  if (types.every((type) => type === 'string' || type === 'number')) return { control: 'Input', options: null };
  return null;
}

/** web-types 的 default 是字符串，按控件类型还原成 TS 字面量文本 */
function defaultText(prop, kind) {
  const defaultValue = prop.default;
  const missing =
    defaultValue === undefined || defaultValue === null || defaultValue === '' || defaultValue === 'undefined';
  if (kind.control === 'Switch') return missing ? 'false' : String(defaultValue === 'true');
  if (kind.control === 'InputNumber') {
    if (missing) return 'undefined';
    const numericValue = Number(defaultValue);
    return Number.isFinite(numericValue) ? String(numericValue) : 'undefined';
  }
  if (kind.control === 'Select') {
    if (!missing && kind.options.includes(defaultValue)) return `'${defaultValue}'`;
    // 没有默认值（或默认值不在选项里）时用空串 —— 对应用例里「不改就用组件自身默认」的那个选项
    // （对齐既有的 FormItems/Input/Schema.ts：size 的选项里带一条 { label: '默认', value: '' }）
    return "''";
  }
  // Input：EP 的 default 有时是组件名之类的标识符（CircleClose），不是字符串字面量，这种留空
  if (missing) return "''";
  // 有的 default 本身写成带引号的字面量（如 prev-text 的 "''"），先剥一层引号再还原，
  // 否则会生成 '\'\'' 这种渲染出两个引号的默认值
  const unwrapped = /^(['"])([\s\S]*)\1$/.test(defaultValue) ? defaultValue.slice(1, -1) : defaultValue;
  if (unwrapped === '') return "''";
  return /^[A-Za-z_$][\w$]*$/.test(unwrapped) && unwrapped !== unwrapped.toLowerCase()
    ? "''"
    : `'${unwrapped.replace(/'/g, "\\'")}'`;
}

/** 中文标签：先查 LABELS，查不到回落英文说明 */
function labelFor(camelName, prop) {
  if (LABELS[camelName]) return { label: LABELS[camelName], translated: true };
  const description = (prop.description || '').split(/[.,;]/)[0].trim();
  return { label: description || camelName, translated: false };
}

/** 挑选要暴露到面板的属性。hasDefaultSlot 时额外加一条「内容」—— 见 tsxSource 的默认插槽 */
function pickProps(entry, isForm) {
  const exposed = [];
  const skipped = [];
  for (const prop of entry.props || []) {
    const camelName = camel(prop.name.startsWith('[') ? prop.name.slice(1, -1) : prop.name);
    if (ALWAYS_SKIP.has(camelName)) {
      skipped.push({ name: camelName, why: '按约定排除（绑定值 / 内部实现）' });
      continue;
    }
    const kind = classify(prop);
    if (!kind) {
      const typeList = (prop.type || []).map((type) => (typeof type === 'string' ? type : type?.name)).join(' | ');
      skipped.push({ name: camelName, why: `面板配不了的类型：${typeList}` });
      continue;
    }
    const { label, translated } = labelFor(camelName, prop);
    exposed.push({
      name: camelName,
      label,
      translated,
      ...kind,
      defaultText: defaultText(prop, kind),
      description: prop.description || '',
    });
  }
  // 有默认插槽的组件（el-tag / el-alert / el-empty…）光有属性渲染出来是空的，
  // 补一条「内容」，由 tsxSource 填进默认插槽。表单类不走这里 —— 它们的默认插槽就是控件本身。
  const hasDefaultSlot = !isForm && (entry.slots || []).some((slot) => slot.name === 'default');
  if (hasDefaultSlot) {
    exposed.push({
      name: 'content',
      label: '内容',
      translated: true,
      control: 'TextArea',
      options: null,
      defaultText: "''",
      description: '组件默认插槽里的文本内容',
    });
  }
  return { exposed, skipped, hasDefaultSlot };
}

// ───────────────────────── 文本插入原语 ─────────────────────────

const EOL_OF = (text) => (text.includes('\r\n') ? '\r\n' : '\n');

function indentAt(srcText, position) {
  const lineStart = srcText.lastIndexOf('\n', position - 1) + 1;
  const match = /^[ \t]*/.exec(srcText.slice(lineStart, position));
  return match ? match[0] : '';
}

/** 在数组字面量末尾追加一个元素（itemText 自带结尾逗号） */
function appendToArray(srcText, arrNode, itemText) {
  const lineEnding = EOL_OF(srcText);
  const elements = arrNode.elements;
  if (!elements.length) {
    const open = arrNode.getStart() + 1;
    const indentation = indentAt(srcText, arrNode.getStart());
    return { start: open, end: open, text: `${lineEnding}${indentation}  ${itemText}${lineEnding}${indentation}` };
  }
  const last = elements[elements.length - 1];
  let after = last.getEnd();
  while (after < srcText.length && /\s/.test(srcText[after])) after++;
  const indentation = indentAt(srcText, last.getStart());
  if (srcText[after] === ',') {
    return { start: after + 1, end: after + 1, text: `${lineEnding}${indentation}${itemText}` };
  }
  return { start: last.getEnd(), end: last.getEnd(), text: `,${lineEnding}${indentation}${itemText}` };
}

/** 在对象字面量中，anchor 属性之后插入一行（anchor 为 null 取最后一个属性） */
function insertAfterProp(srcText, objNode, anchor, propText) {
  const lineEnding = EOL_OF(srcText);
  const properties = objNode.properties;
  const last = anchor || (properties.length ? properties[properties.length - 1] : null);
  if (!last) {
    const open = objNode.getStart() + 1;
    const indentation = indentAt(srcText, objNode.getStart());
    return { start: open, end: open, text: `${lineEnding}${indentation}  ${propText}${lineEnding}${indentation}` };
  }
  let after = last.getEnd();
  while (after < srcText.length && /\s/.test(srcText[after])) after++;
  const indentation = indentAt(srcText, last.getStart());
  if (srcText[after] === ',') {
    return { start: after + 1, end: after + 1, text: `${lineEnding}${indentation}${propText}` };
  }
  return { start: last.getEnd(), end: last.getEnd(), text: `,${lineEnding}${indentation}${propText}` };
}

/**
 * 批量应用编辑：按偏移量倒序（保证前面的偏移量不失效）。
 * 同一偏移量上多个插入时，先应用到文本里的会排在后面 —— 所以要倒序应用，
 * 声明靠前的组件（sequence 小）才落在文件里更靠前的位置。
 */
function applyGroupedEdits(srcText, edits) {
  const sorted = [...edits].sort((left, right) => right.start - left.start || right.sequence - left.sequence);
  let result = srcText;
  for (const edit of sorted) result = result.slice(0, edit.start) + edit.text + result.slice(edit.end);
  return result;
}

// ───────────────────────── 生成三件套 ─────────────────────────

/**
 * 天生行内的 EP 组件（EP 自身把它们声明为 inline-flex / inline-block）：
 * 包装层默认补 inline-block，否则同级多个组件各占一行、选中框横跨整行。
 *
 * 未列出的必须保持裸 div 块级 —— 图表 Schema 只设 height 不设 width，
 * 靠块级父层撑宽（ECharts canvas 是 position:absolute，不撑宽），
 * 改成 inline-block 会收缩到 0 宽。ElDivider / ElTable 同理需要整行宽度。
 */
const INLINE_COMPONENTS = new Set(['ElTag', 'ElButton', 'ElImage', 'ElText', 'ElLink', 'ElSpace']);

function tsxSource(epTag, isForm, hasDefaultSlot) {
  // display 放在展开之前：默认行内块，样式面板显式设过就以用户为准
  const wrapStyle = INLINE_COMPONENTS.has(epTag) ? `{ display: 'inline-block', ...config?.style }` : `config?.style`;
  if (isForm) {
    return `import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { ElFormItem, ${epTag} } from 'element-plus';
import { useFieldValue } from '../useFieldValue';

export default defineComponent<ComponentType & { componentRef: any }>({
  props: {
    ...BaseComponent.props,
  },
  setup(props) {
    const model = useFieldValue(() => props.config);
    return () => {
      const { id, type, config } = props;
      const { formItem, formWrap } = config.props || {};
      return (
        <ElFormItem {...formItem} style={config?.style} data-id={id} data-type={type}>
          <${epTag} {...formWrap} v-model={model.value} />
        </ElFormItem>
      );
    };
  },
});
`;
  }
  // 有默认插槽的组件：把 content 挑出来塞进插槽，剩下的再 spread
  // —— 否则 content 会当成 html 属性透传到 DOM 上
  const body = hasDefaultSlot
    ? `      const { content, ...rest } = config.props || {};
      return (
        <div ref={componentRef} style={${wrapStyle}} data-id={id} data-type={type}>
          <${epTag} {...rest}>{content || slots?.default?.()}</${epTag}>
        </div>
      );`
    : `      return (
        <div ref={componentRef} style={${wrapStyle}} data-id={id} data-type={type}>
          <${epTag} {...config.props} />
        </div>
      );`;
  return `import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { ${epTag} } from 'element-plus';

export default defineComponent<ComponentType & { componentRef: any }>({
  props: {
    ...BaseComponent.props,
  },
  setup(props, { slots }) {
    return () => {
      const { id, type, componentRef, config } = props;
${body}
    };
  },
});
`;
}

function schemaSource(cnName, exposed, isForm) {
  const lines = [];
  if (isForm) {
    lines.push(`import { formItemNameAttr } from '../formItemName';`, '');
  }
  lines.push('export default {');
  lines.push('  // 组件属性配置JSON');
  lines.push('  attrs: [');
  if (isForm) {
    lines.push(
      '    {',
      "      type: 'Title',",
      "      label: '标签配置',",
      "      key: 'formItem',",
      '    },',
      '    {',
      "      type: 'Input',",
      "      label: '标题',",
      "      name: ['formItem', 'label'],",
      '      props: {',
      "        placeholder: '请输入文本标题',",
      '      },',
      '    },',
      '    formItemNameAttr(),',
    );
  }
  lines.push('    {', "      type: 'Title',", "      label: '基础配置',", "      key: 'basic',", '    },');
  for (const prop of exposed) {
    const path = isForm ? `['formWrap', '${prop.name}']` : `'${prop.name}'`;
    lines.push(
      '    {',
      `      type: '${prop.control}',`,
      `      label: '${prop.label.replace(/'/g, "\\'")}',`,
      `      name: ${path},`,
    );
    if (prop.control === 'Select' && prop.options) {
      lines.push('      props: {', '        options: [');
      // 默认值是空串时补一条「默认」选项，否则面板上会显示成空白
      if (prop.defaultText === "''") lines.push("          { label: '默认', value: '' },");
      for (const option of prop.options) {
        lines.push(`          { label: '${option || '默认'}', value: '${option}' },`);
      }
      lines.push('        ],', '      },');
    } else if ((prop.control === 'Input' || prop.control === 'TextArea') && prop.description) {
      lines.push(`      props: { placeholder: '${prop.description.replace(/'/g, "\\'").slice(0, 40)}' },`);
    }
    lines.push('    },');
  }
  lines.push('  ],', '  config: {', '    props: {');
  if (isForm) {
    lines.push('      formItem: {', `        label: '${cnName}',`, '      },', '      formWrap: {');
  }
  const indentation = isForm ? '        ' : '      ';
  for (const prop of exposed) lines.push(`${indentation}${prop.name}: ${prop.defaultText},`);
  if (isForm) lines.push('      },');
  lines.push('    },', '    style: {');
  lines.push(isForm ? "      width: '250px'," : "      backgroundColor: 'var(--background-color)',");
  lines.push('    },', '  },', '};');
  return lines.join('\n') + '\n';
}

function indexSource(type) {
  return `export { default as ${type} } from './${type}';\nexport { default as ${type}Config } from './Schema';\n`;
}

// ───────────────────────── 接线：读一次快照，批量算编辑 ─────────────────────────

/**
 * 四个接线文件读一次并解析一次。批量生成时所有组件的编辑都基于同一份快照计算偏移量，
 * 最后按偏移量倒序一次性应用 —— 否则后一个组件会拿着旧文本覆盖前一个的改动。
 */
async function loadSnapshots(typescript) {
  const parse = async (filePath, kind) => {
    const text = await readText(filePath);
    return {
      path: filePath,
      text,
      sourceFile: typescript.createSourceFile(filePath, text, typescript.ScriptTarget.Latest, true, kind),
    };
  };
  const registry = await parse(join(SRC, 'FreeRender/registry.ts'), typescript.ScriptKind.TS);
  const editor = await parse(join(ROOT, 'apps/editor/src/config/components.ts'), typescript.ScriptKind.TS);
  const icons = await parse(join(ROOT, 'packages/icons/src/componentIconMap.ts'), typescript.ScriptKind.TS);

  const findObj = (snapshot, varName) => {
    let found = null;
    const walk = (node) => {
      if (
        typescript.isVariableDeclaration(node) &&
        node.name.getText(snapshot.sourceFile) === varName &&
        node.initializer &&
        typescript.isObjectLiteralExpression(node.initializer)
      ) {
        found = node.initializer;
      }
      typescript.forEachChild(node, walk);
    };
    walk(snapshot.sourceFile);
    return found;
  };
  const findArrayProp = (snapshot, objNode, propName) => {
    for (const property of objNode.properties) {
      if (
        typescript.isPropertyAssignment(property) &&
        property.name.getText(snapshot.sourceFile) === propName &&
        typescript.isArrayLiteralExpression(property.initializer)
      ) {
        return property.initializer;
      }
    }
    return null;
  };

  const componentRegistry = findObj(registry, 'componentRegistry');
  const configRegistry = findObj(registry, 'configRegistry');
  if (!componentRegistry) die('registry.ts 里找不到 componentRegistry');
  if (!configRegistry) die('registry.ts 里找不到 configRegistry');

  // configRegistry 的条目是 `X: XConfig,`，没有 import 路径可认组；
  // 先从 componentRegistry 收集「组目录 → 该组 type 集合」，再用它给 configRegistry 认组。
  const importPathRegex = /import\('\.\.\/([^/']+)\//;
  const typesByDir = new Map();
  for (const property of componentRegistry.properties) {
    if (!typescript.isPropertyAssignment(property)) continue;
    const match = importPathRegex.exec(property.initializer.getText());
    if (!match) continue;
    if (!typesByDir.has(match[1])) typesByDir.set(match[1], new Set());
    typesByDir.get(match[1]).add(property.name.getText());
  }

  return {
    typescript,
    registry,
    editor,
    icons,
    componentRegistry,
    configRegistry,
    typesByDir,
    findObj,
    findArrayProp,
  };
}

/** 找「同组最后一个条目」作锚点，让新条目落在自己的分组里而不是文件末尾 */
function groupAnchor(typescript, objNode, names) {
  let anchor = null;
  for (const property of objNode.properties) {
    if (typescript.isPropertyAssignment(property) && names.has(property.name.getText())) anchor = property;
  }
  return anchor;
}

/** componentIconMap.ts 用 `// 表单组件` 这类注释分带，按分带定位插入点 */
function iconBandAnchor(typescript, objNode, srcText, band) {
  let bandName = null;
  let anchor = null;
  let previousEnd = objNode.getStart();
  for (const property of objNode.properties) {
    const match = /\/\/\s*(\S+)/.exec(srcText.slice(previousEnd, property.getStart()));
    if (match) bandName = match[1];
    if (bandName === band && typescript.isPropertyAssignment(property)) anchor = property;
    previousEnd = property.getEnd();
  }
  return anchor;
}

/** 算出某个组件要落的所有编辑（keyed by 文件路径），不落盘 */
function planWiring(typescript, snaps, spec) {
  const { type, group, groupDir, icon, cnName } = spec;
  const edits = [];
  const push = (absolutePath, edit) => edits.push({ file: toRelativePath(absolutePath), absolutePath, ...edit });

  // 1) 组 index.ts —— 追加一行导出（整文件末尾）
  {
    const indexPath = join(SRC, groupDir, 'index.ts');
    const text = snaps.groupIndex.get(groupDir);
    const tail = text
      .split(/\r?\n/)
      .filter((line) => line.trim())
      .slice(-1)[0];
    const insertAt = text.lastIndexOf(tail) + tail.length;
    push(indexPath, {
      start: insertAt,
      end: insertAt,
      text: `${EOL_OF(text)}export { ${type}, ${type}Config } from './${type}';`,
    });
  }

  // 2) componentRegistry 条目
  push(snaps.registry.path, {
    ...insertAfterProp(
      snaps.registry.text,
      snaps.componentRegistry,
      groupAnchor(typescript, snaps.componentRegistry, snaps.typesByDir.get(groupDir) || new Set()),
      `${type}: () => import('../${groupDir}/${type}').then((m) => m.${type}),`,
    ),
  });

  // 3) configRegistry 条目（用同组 type 名认组）
  push(snaps.registry.path, {
    ...insertAfterProp(
      snaps.registry.text,
      snaps.configRegistry,
      groupAnchor(typescript, snaps.configRegistry, snaps.typesByDir.get(groupDir) || new Set()),
      `${type}: ${type}Config,`,
    ),
  });

  // 4) configRegistry 的 import —— 同类 import 语法上必须靠 import 区，按同组最后一条定位
  {
    const text = snaps.registry.text;
    const configImports = [...text.matchAll(/^import (\w+Config) from '\.\.\/([^/]+)\/([^']+)';$/gm)];
    const sameGroupImports = configImports.filter((match) => match[2] === groupDir);
    const lastImport = (sameGroupImports.length ? sameGroupImports : configImports).slice(-1)[0];
    if (!lastImport) die('registry.ts 里找不到 import XConfig 形式的语句');
    const insertAt = lastImport.index + lastImport[0].length;
    push(snaps.registry.path, {
      start: insertAt,
      end: insertAt,
      text: `${EOL_OF(text)}import ${type}Config from '../${groupDir}/${type}/Schema';`,
    });
  }

  // 5) 编辑器组件库分组条目
  {
    const snapshot = snaps.editor;
    let groupNode = null;
    const isStrProp = (node, name, value) =>
      node.properties.some(
        (property) =>
          typescript.isPropertyAssignment(property) &&
          property.name.getText(snapshot.sourceFile) === name &&
          typescript.isStringLiteral(property.initializer) &&
          property.initializer.text === value,
      );
    const walk = (node) => {
      // 分组对象长这样：{ type: 'Form', title: '表单组件', data: [...] }
      // 必须同时要求 title 与 data —— 光看 type 会误命中同名的 data 条目
      // （Layouts 组里就有一条 { name: 'Form容器', type: 'Form' }）。
      if (
        typescript.isObjectLiteralExpression(node) &&
        isStrProp(node, 'type', group) &&
        node.properties.some(
          (property) =>
            typescript.isPropertyAssignment(property) && property.name.getText(snapshot.sourceFile) === 'title',
        ) &&
        snaps.findArrayProp(snapshot, node, 'data')
      ) {
        groupNode = node;
      }
      typescript.forEachChild(node, walk);
    };
    walk(snapshot.sourceFile);
    if (!groupNode) die(`apps/editor/src/config/components.ts 里找不到分组 '${group}'`);
    const dataArray = snaps.findArrayProp(snapshot, groupNode, 'data');
    if (!dataArray) die(`分组 '${group}' 里找不到 data 数组`);
    push(snapshot.path, {
      ...appendToArray(snapshot.text, dataArray, `{ icon: getIcon('${type}'), name: '${cnName}', type: '${type}' },`),
    });
  }

  // 6) 图标（按注释分带归位）
  {
    const snapshot = snaps.icons;
    const iconMapNode = snaps.findObj(snapshot, 'componentIconMap');
    if (!iconMapNode) die('componentIconMap.ts 里找不到 componentIconMap 对象');
    push(snapshot.path, {
      ...insertAfterProp(
        snapshot.text,
        iconMapNode,
        iconBandAnchor(typescript, iconMapNode, snapshot.text, GROUPS[group].band),
        `${type}: '${icon}',`,
      ),
    });
  }

  return edits;
}

// ───────────────────────── 主编排 ─────────────────────────

/** 一个组件是否已经接线（用于区分「已存在且可用」与「目录残留但没接上」） */
async function isWired(type) {
  const text = await readText(join(SRC, 'FreeRender/registry.ts'));
  return text.includes(`import('../`) && new RegExp(`\\b${type}: \\(\\) => import\\(`).test(text);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || (!args.ep && !args.all)) {
    console.log(HELP);
    process.exit(args.help ? 0 : 2);
  }
  const typescript = (await import('typescript')).default;

  const webTypes = await loadWebTypes();
  const byKebab = new Map(webTypes.map((entry) => [entry.name, entry]));
  // EP 的真实导出名：web-types 的 source.symbol（ElAutocomplete / ElInputOtp…）。
  // 不能拿「El + 组件库 type」凑 —— AutoComplete 对应的导出是 ElAutocomplete，不是 ElAutoComplete。
  const epSymbolOf = (kebab) => byKebab.get(kebab)?.source?.symbol || `El${camel(kebab.replace(/^el-/, ''))}`;
  // 反查表：导出名（忽略大小写）→ kebab。用于 --ep 容忍 ElAutoComplete / ElAutocomplete 两种写法
  const bySymbol = new Map(webTypes.map((entry) => [(entry.source?.symbol || '').toLowerCase(), entry.name]));

  // ── 决定这次要处理哪些组件
  const specs = [];
  const report = { skippedChild: [], skippedExisting: [], unknown: [], untranslated: new Map() };

  if (args.all) {
    for (const [kebab, [type, group, cnName, icon]] of Object.entries(EP_CATALOG)) {
      // 已手工实现过的（除非 --force）与已存在且接线完整的，都跳过
      if (!args.force && ALREADY_WIRED[kebab]) {
        report.skippedExisting.push(`${kebab} → 已有 ${ALREADY_WIRED[kebab]}`);
        continue;
      }
      if (!byKebab.has(kebab)) {
        report.unknown.push(`${kebab}（分类表里有，但当前 element-plus 版本没有这个组件）`);
        continue;
      }
      const componentDir = join(SRC, GROUPS[group].dir, type);
      // 目录在但没接线 = 上次生成残留（比如手工删过注册表），这种情况要重建，不能跳过
      if (!args.force && exists(componentDir) && (await isWired(type))) {
        report.skippedExisting.push(`${kebab} → 已有 ${type}`);
        continue;
      }
      specs.push({
        kebab,
        type,
        group,
        groupDir: GROUPS[group].dir,
        cnName,
        icon,
        form: GROUPS[group].form,
        epSymbol: epSymbolOf(kebab),
      });
    }
    for (const kebab of CHILD_ONLY) report.skippedChild.push(kebab);
    for (const kebab of webTypes.map((entry) => entry.name)) {
      if (!EP_CATALOG[kebab] && !CHILD_ONLY.has(kebab) && !ALREADY_WIRED[kebab]) report.unknown.push(kebab);
    }
  } else {
    const epTag = args.ep.startsWith('El') ? args.ep : `El${args.ep}`;
    let kebab = epTag.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
    // 上一步的机械转换对连写词无能为力（ElAutoComplete → el-auto-complete），
    // 再用 EP 真实导出名忽略大小写反查一次
    if (!byKebab.has(kebab)) kebab = bySymbol.get(epTag.toLowerCase()) || kebab;
    if (!byKebab.has(kebab)) {
      const stem = kebab.slice(3, 8);
      const near = [...byKebab.keys()].filter((name) => name.includes(stem)).slice(0, 6);
      die(`element-plus 里没有组件 '${kebab}'${near.length ? `，你是不是想找：${near.join(', ')}` : ''}`);
    }
    const type = args.type || epTag.replace(/^El/, '');
    const group = resolveGroup(args.group);
    if (!GROUPS[group]) die(`未知分组 '${group}'，可用：${Object.keys(GROUPS).join(' / ')}`);
    if (exists(join(SRC, GROUPS[group].dir, type)) && !args.force) {
      die(`目录已存在：${GROUPS[group].dir}/${type}（要覆盖请加 --force）`);
    }
    specs.push({
      kebab,
      type,
      group,
      groupDir: GROUPS[group].dir,
      cnName: args.name || type,
      icon: args.icon || 'lucide:square',
      form: GROUPS[group].form,
      epSymbol: epSymbolOf(kebab),
    });
  }

  if (!specs.length) {
    console.log('\n没有需要生成的组件。');
    printReport(report);
    return;
  }

  // ── 组 index.ts 的快照（每个组可能都要改）
  const snaps = await loadSnapshots(typescript);
  snaps.groupIndex = new Map();

  for (const spec of specs) {
    if (snaps.groupIndex.has(spec.groupDir)) continue;
    const indexPath = join(SRC, spec.groupDir, 'index.ts');
    if (!exists(indexPath)) die(`找不到 ${toRelativePath(indexPath)}`);
    snaps.groupIndex.set(spec.groupDir, await readText(indexPath));
  }

  // ── 逐组件算出文件内容与接线编辑
  const editsByFile = new Map();
  const newFiles = [];
  let sequence = 0;
  const warnings = [];

  for (const spec of specs) {
    const entry = byKebab.get(spec.kebab);
    const { exposed, hasDefaultSlot } = pickProps(entry, spec.form);

    const componentDir = join(SRC, spec.groupDir, spec.type);
    newFiles.push(
      { path: join(componentDir, `${spec.type}.tsx`), content: tsxSource(spec.epSymbol, spec.form, hasDefaultSlot) },
      { path: join(componentDir, 'Schema.ts'), content: schemaSource(spec.cnName, exposed, spec.form) },
      { path: join(componentDir, 'index.ts'), content: indexSource(spec.type) },
    );
    for (const prop of exposed) {
      if (!prop.translated) {
        if (!report.untranslated.has(spec.type)) report.untranslated.set(spec.type, []);
        report.untranslated.get(spec.type).push(prop.name);
      }
    }
    if (NEEDS_MANUAL[spec.kebab]) warnings.push(`${spec.type}（${spec.cnName}）—— ${NEEDS_MANUAL[spec.kebab]}`);

    for (const edit of planWiring(typescript, snaps, spec)) {
      if (!editsByFile.has(edit.file)) editsByFile.set(edit.file, []);
      editsByFile.get(edit.file).push({ ...edit, sequence: sequence++ });
    }
    spec.exposedCount = exposed.length;
  }

  if (args.dryRun) {
    console.log(`\n【--dry-run】将生成 ${specs.length} 个组件，新建 ${newFiles.length} 个文件`);
    for (const spec of specs) {
      console.log(`  · ${spec.type.padEnd(16)} ${spec.cnName.padEnd(8)} ${spec.groupDir}  (${spec.exposedCount} 属性)`);
    }
    console.log(`\n将接线：\n  ${[...editsByFile.keys()].join('\n  ')}`);
    printReport(report);
    return;
  }

  // ── 落盘：新文件直接写
  for (const file of newFiles) {
    await fs.mkdir(dirname(file.path), { recursive: true });
    await fs.writeFile(file.path, file.content);
  }

  // ── 落盘：接线文件按偏移量倒序应用（同位置时按 sequence 正序，保证分组内顺序与声明一致）
  for (const [file, edits] of editsByFile) {
    const absolutePath = join(ROOT, file);
    const sourceText = await readText(absolutePath);
    const nextText = applyGroupedEdits(sourceText, edits);
    const parsedCheck = typescript.createSourceFile(
      absolutePath,
      nextText,
      typescript.ScriptTarget.Latest,
      true,
      absolutePath.endsWith('.tsx') ? typescript.ScriptKind.TSX : typescript.ScriptKind.TS,
    );
    if (parsedCheck.parseDiagnostics && parsedCheck.parseDiagnostics.length) {
      console.error(`\n✗ ${file} 应用接线后语法错误，已跳过：${parsedCheck.parseDiagnostics[0].messageText}`);
      continue;
    }
    await fs.writeFile(absolutePath, nextText);
  }

  console.log(`\n已生成 ${specs.length} 个组件 / ${newFiles.length} 个文件：`);
  for (const spec of specs) {
    console.log(`  · ${spec.type.padEnd(16)} ${spec.cnName.padEnd(8)} ${spec.groupDir}  (${spec.exposedCount} 属性)`);
  }
  console.log(`\n已接线：\n  ${[...editsByFile.keys()].join('\n  ')}`);
  if (warnings.length) {
    console.log(`\n⚠ 需要手工补插槽 / 数据的组件（${warnings.length} 个）：`);
    for (const warning of warnings) console.log(`  · ${warning}`);
  }
  printReport(report, true);
  console.log(`\n下一步（必做）：`);
  console.log(`  pnpm typecheck`);
  console.log(`  npx prettier --check "packages/components/src/**/*.ts*" "apps/editor/src/config/*.ts"`);
}

function printReport(report, full) {
  if (report.skippedExisting?.length) {
    const head = report.skippedExisting.slice(0, full ? 99 : 8);
    console.log(`\n已存在、跳过（${report.skippedExisting.length} 个）：`);
    for (const item of head) console.log(`  · ${item}`);
    if (report.skippedExisting.length > head.length)
      console.log(`  … 另有 ${report.skippedExisting.length - head.length} 个`);
  }
  if (report.skippedChild?.length) {
    console.log(`\n子组件、不单独生成（${report.skippedChild.length} 个）：`);
    console.log(`  ${report.skippedChild.join(' ')}`);
    console.log(`  （这些只能活在父组件内部，需要它们的数据走父组件属性配置）`);
  }
  if (report.unknown?.length) {
    console.log(`\n未归类、被跳过（${report.unknown.length} 个）—— 要生成请补本脚本的 EP_CATALOG：`);
    console.log(`  ${report.unknown.join(' ')}`);
  }
  if (report.untranslated?.size) {
    const allEntries = [...report.untranslated.entries()];
    console.log(`\n英文标签待补中文（${allEntries.length} 个组件）—— 补进本脚本的 LABELS：`);
    for (const [type, names] of allEntries.slice(0, 10)) console.log(`  · ${type}: ${names.join(', ')}`);
    if (allEntries.length > 10) console.log(`  … 另有 ${allEntries.length - 10} 个组件`);
  }
}

// ───────────────────────── CLI ─────────────────────────

const HELP = `
Element Plus 组件生成器

  单个：node .claude/skills/component-generator/scripts/gen-component.mjs --ep <ElXxx> --type <Type> --group <Group> --name <中文名> [--icon lucide:x]
  批量：node .claude/skills/component-generator/scripts/gen-component.mjs --all

  --all      按内置分类表批量生成全部可独立使用的 element-plus 组件
  --ep       element-plus 组件名，如 ElCascader、ElRate
  --type     组件库里的类型名（注册表 key / 目录名 / 变量名），如 Cascader
  --group    编辑器分组：${Object.keys(GROUPS).join(' / ')}（默认 Form）
  --name     左侧组件库显示的中文名
  --icon     lucide 图标名，如 lucide:list-tree（默认 lucide:square）
  --dry-run  只打印将要做什么，不落盘
  --force    覆盖已存在的组件目录 / 重建已实现的组件
`;

function parseArgs(argv) {
  const parsed = { all: false, group: 'Form', dryRun: false, force: false };
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index];
    if (arg === '--all') parsed.all = true;
    else if (arg === '--ep') parsed.ep = argv[++index];
    else if (arg === '--type') parsed.type = argv[++index];
    else if (arg === '--group') parsed.group = argv[++index];
    else if (arg === '--name') parsed.name = argv[++index];
    else if (arg === '--icon') parsed.icon = argv[++index];
    else if (arg === '--dry-run') parsed.dryRun = true;
    else if (arg === '--force') parsed.force = true;
    else if (arg === '--help' || arg === '-h') parsed.help = true;
  }
  return parsed;
}

main().catch((error) => {
  console.error(error);
  process.exit(2);
});
