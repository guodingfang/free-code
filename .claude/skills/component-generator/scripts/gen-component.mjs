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
  'el-card': 'Card',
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
  arrowControl: '箭头选择时间',
  autoUpload: '自动上传',
  autosize: '高度自适应',
  automaticDropdown: '自动弹出下拉',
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
  data: '数据源',
  debounce: '防抖延迟(ms)',
  defaultExpandAll: '默认展开全部',
  defaultFirstOption: '默认高亮第一项',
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
  hit: '描边高亮',
  inactiveColor: '关闭时颜色',
  inactiveText: '关闭时文字',
  inactiveValue: '关闭时的值',
  inlinePrompt: '文字显示在内部',
  isRange: '范围选择',
  itemHeight: '选项高度',
  label: '标签',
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
  noDataText: '无数据文案',
  noMatchText: '无匹配文案',
  nodeKey: '节点唯一键',
  offset: '偏移量',
  options: '选项数据',
  parser: '解析输入',
  placeholder: '占位符',
  placement: '弹出位置',
  position: '位置',
  precision: '精度(小数位)',
  predefine: '预定义颜色',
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
  src: '图片地址',
  startPlaceholder: '起始占位符',
  step: '步长',
  stepStrictly: '只能输入步长倍数',
  stretch: '均分宽度',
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

const readText = (p) => fs.readFile(p, 'utf8');
const exists = (p) => existsSync(p);
/** kebab-case → camelCase（EP 的 web-types 用 kebab，Vue props 用 camel） */
const camel = (s) => s.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
/** 相对仓库根的展示路径 */
const rel = (abs) => relative(ROOT, abs).replace(/\\/g, '/');

function die(msg) {
  console.error(`\n✗ ${msg}\n`);
  process.exit(2);
}

// ───────────────────────── 读取 element-plus 的 web-types ─────────────────────────

async function loadWebTypes() {
  const req = createRequire(join(PKG_COMPONENTS, 'package.json'));
  let pkgJson;
  try {
    pkgJson = req.resolve('element-plus/package.json');
  } catch {
    die('找不到 element-plus，请先在仓库根执行 pnpm install');
  }
  const wt = join(dirname(pkgJson), 'web-types.json');
  if (!exists(wt)) {
    die(`element-plus 未提供 web-types.json —— 该版本无法自动生成，请手工编写组件`);
  }
  const json = JSON.parse(await readText(wt));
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
  const types = (prop.type || []).map((t) => (typeof t === 'string' ? t : t?.name)).filter(Boolean);
  if (!types.length) return null;
  if (types.length === 1 && types[0] === 'boolean') return { control: 'Switch', options: null };
  // 单一字符串字面量联合：'top' | 'bottom' → Select
  if (types.length === 1 && types[0].includes("'")) {
    const options = [...types[0].matchAll(/'([^']*)'/g)].map((m) => m[1]);
    if (options.length >= 2) return { control: 'Select', options };
    return { control: 'Input', options: null };
  }
  if (types.length === 1 && types[0] === 'string') return { control: 'Input', options: null };
  if (types.length === 1 && types[0] === 'number') return { control: 'InputNumber', options: null };
  if (types.every((t) => t === 'string' || t === 'number')) return { control: 'Input', options: null };
  return null;
}

/** web-types 的 default 是字符串，按控件类型还原成 TS 字面量文本 */
function defaultText(prop, kind) {
  const d = prop.default;
  const missing = d === undefined || d === null || d === '' || d === 'undefined';
  if (kind.control === 'Switch') return missing ? 'false' : String(d === 'true');
  if (kind.control === 'InputNumber') {
    if (missing) return 'undefined';
    const n = Number(d);
    return Number.isFinite(n) ? String(n) : 'undefined';
  }
  if (kind.control === 'Select') {
    if (!missing && kind.options.includes(d)) return `'${d}'`;
    // 没有默认值（或默认值不在选项里）时用空串 —— 对应用例里「不改就用组件自身默认」的那个选项
    // （对齐既有的 FormItems/Input/Schema.ts：size 的选项里带一条 { label: '默认', value: '' }）
    return "''";
  }
  // Input：EP 的 default 有时是组件名之类的标识符（CircleClose），不是字符串字面量，这种留空
  if (missing) return "''";
  return /^[A-Za-z_$][\w$]*$/.test(d) && d !== d.toLowerCase() ? "''" : `'${d.replace(/'/g, "\\'")}'`;
}

/** 中文标签：先查 LABELS，查不到回落英文说明 */
function labelFor(camelName, prop) {
  if (LABELS[camelName]) return { label: LABELS[camelName], translated: true };
  const desc = (prop.description || '').split(/[.,;]/)[0].trim();
  return { label: desc || camelName, translated: false };
}

/** 挑选要暴露到面板的属性。hasDefaultSlot 时额外加一条「内容」—— 见 tsxSource 的默认插槽 */
function pickProps(entry, isForm) {
  const exposed = [];
  const skipped = [];
  for (const p of entry.props || []) {
    const camelName = camel(p.name.startsWith('[') ? p.name.slice(1, -1) : p.name);
    if (ALWAYS_SKIP.has(camelName)) {
      skipped.push({ name: camelName, why: '按约定排除（绑定值 / 内部实现）' });
      continue;
    }
    const kind = classify(p);
    if (!kind) {
      const t = (p.type || []).map((x) => (typeof x === 'string' ? x : x?.name)).join(' | ');
      skipped.push({ name: camelName, why: `面板配不了的类型：${t}` });
      continue;
    }
    const { label, translated } = labelFor(camelName, p);
    exposed.push({
      name: camelName,
      label,
      translated,
      ...kind,
      defaultText: defaultText(p, kind),
      desc: p.description || '',
    });
  }
  // 有默认插槽的组件（el-tag / el-alert / el-empty…）光有属性渲染出来是空的，
  // 补一条「内容」，由 tsxSource 填进默认插槽。表单类不走这里 —— 它们的默认插槽就是控件本身。
  const hasDefaultSlot = !isForm && (entry.slots || []).some((s) => s.name === 'default');
  if (hasDefaultSlot) {
    exposed.push({
      name: 'content',
      label: '内容',
      translated: true,
      control: 'TextArea',
      options: null,
      defaultText: "''",
      desc: '组件默认插槽里的文本内容',
    });
  }
  return { exposed, skipped, hasDefaultSlot };
}

// ───────────────────────── 文本插入原语 ─────────────────────────

const EOL_OF = (t) => (t.includes('\r\n') ? '\r\n' : '\n');

function indentAt(srcText, pos) {
  const ls = srcText.lastIndexOf('\n', pos - 1) + 1;
  const m = /^[ \t]*/.exec(srcText.slice(ls, pos));
  return m ? m[0] : '';
}

/** 在数组字面量末尾追加一个元素（itemText 自带结尾逗号） */
function appendToArray(srcText, arrNode, itemText) {
  const eol = EOL_OF(srcText);
  const els = arrNode.elements;
  if (!els.length) {
    const open = arrNode.getStart() + 1;
    const ind = indentAt(srcText, arrNode.getStart());
    return { start: open, end: open, text: `${eol}${ind}  ${itemText}${eol}${ind}` };
  }
  const last = els[els.length - 1];
  let after = last.getEnd();
  while (after < srcText.length && /\s/.test(srcText[after])) after++;
  const ind = indentAt(srcText, last.getStart());
  if (srcText[after] === ',') return { start: after + 1, end: after + 1, text: `${eol}${ind}${itemText}` };
  return { start: last.getEnd(), end: last.getEnd(), text: `,${eol}${ind}${itemText}` };
}

/** 在对象字面量中，anchor 属性之后插入一行（anchor 为 null 取最后一个属性） */
function insertAfterProp(srcText, objNode, anchor, propText) {
  const eol = EOL_OF(srcText);
  const props = objNode.properties;
  const last = anchor || (props.length ? props[props.length - 1] : null);
  if (!last) {
    const open = objNode.getStart() + 1;
    const ind = indentAt(srcText, objNode.getStart());
    return { start: open, end: open, text: `${eol}${ind}  ${propText}${eol}${ind}` };
  }
  let after = last.getEnd();
  while (after < srcText.length && /\s/.test(srcText[after])) after++;
  const ind = indentAt(srcText, last.getStart());
  if (srcText[after] === ',') return { start: after + 1, end: after + 1, text: `${eol}${ind}${propText}` };
  return { start: last.getEnd(), end: last.getEnd(), text: `,${eol}${ind}${propText}` };
}

/**
 * 批量应用编辑：按偏移量倒序（保证前面的偏移量不失效）。
 * 同一偏移量上多个插入时，先应用到文本里的会排在后面 —— 所以要倒序应用，
 * 声明靠前的组件（seq 小）才落在文件里更靠前的位置。
 */
function applyGroupedEdits(srcText, edits) {
  const sorted = [...edits].sort((a, b) => b.start - a.start || b.seq - a.seq);
  let out = srcText;
  for (const e of sorted) out = out.slice(0, e.start) + e.text + out.slice(e.end);
  return out;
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
  const L = [];
  if (isForm) {
    L.push(`import { formItemNameAttr } from '../formItemName';`, '');
  }
  L.push('export default {');
  L.push('  // 组件属性配置JSON');
  L.push('  attrs: [');
  if (isForm) {
    L.push(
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
      '    formItemNameAttr(),'
    );
  }
  L.push('    {', "      type: 'Title',", "      label: '基础配置',", "      key: 'basic',", '    },');
  for (const p of exposed) {
    const path = isForm ? `['formWrap', '${p.name}']` : `'${p.name}'`;
    L.push('    {', `      type: '${p.control}',`, `      label: '${p.label.replace(/'/g, "\\'")}',`, `      name: ${path},`);
    if (p.control === 'Select' && p.options) {
      L.push('      props: {', '        options: [');
      // 默认值是空串时补一条「默认」选项，否则面板上会显示成空白
      if (p.defaultText === "''") L.push("          { label: '默认', value: '' },");
      for (const o of p.options) L.push(`          { label: '${o || '默认'}', value: '${o}' },`);
      L.push('        ],', '      },');
    } else if ((p.control === 'Input' || p.control === 'TextArea') && p.desc) {
      L.push(`      props: { placeholder: '${p.desc.replace(/'/g, "\\'").slice(0, 40)}' },`);
    }
    L.push('    },');
  }
  L.push('  ],', '  config: {', '    props: {');
  if (isForm) {
    L.push('      formItem: {', `        label: '${cnName}',`, '      },', '      formWrap: {');
  }
  const ind = isForm ? '        ' : '      ';
  for (const p of exposed) L.push(`${ind}${p.name}: ${p.defaultText},`);
  if (isForm) L.push('      },');
  L.push('    },', '    style: {');
  L.push(isForm ? "      width: '250px'," : "      backgroundColor: 'var(--background-color)',");
  L.push('    },', '  },', '};');
  return L.join('\n') + '\n';
}

function indexSource(type) {
  return `export { default as ${type} } from './${type}';\nexport { default as ${type}Config } from './Schema';\n`;
}

// ───────────────────────── 接线：读一次快照，批量算编辑 ─────────────────────────

/**
 * 四个接线文件读一次并解析一次。批量生成时所有组件的编辑都基于同一份快照计算偏移量，
 * 最后按偏移量倒序一次性应用 —— 否则后一个组件会拿着旧文本覆盖前一个的改动。
 */
async function loadSnapshots(ts) {
  const parse = async (p, kind) => {
    const text = await readText(p);
    return { path: p, text, sf: ts.createSourceFile(p, text, ts.ScriptTarget.Latest, true, kind) };
  };
  const registry = await parse(join(SRC, 'FreeRender/registry.ts'), ts.ScriptKind.TS);
  const editor = await parse(join(ROOT, 'apps/editor/src/config/components.ts'), ts.ScriptKind.TS);
  const icons = await parse(join(ROOT, 'packages/icons/src/componentIconMap.ts'), ts.ScriptKind.TS);

  const findObj = (snap, varName) => {
    let hit = null;
    const walk = (n) => {
      if (
        ts.isVariableDeclaration(n) &&
        n.name.getText(snap.sf) === varName &&
        n.initializer &&
        ts.isObjectLiteralExpression(n.initializer)
      ) {
        hit = n.initializer;
      }
      ts.forEachChild(n, walk);
    };
    walk(snap.sf);
    return hit;
  };
  const findArrayProp = (snap, objNode, propName) => {
    for (const pr of objNode.properties) {
      if (
        ts.isPropertyAssignment(pr) &&
        pr.name.getText(snap.sf) === propName &&
        ts.isArrayLiteralExpression(pr.initializer)
      ) {
        return pr.initializer;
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
  const typeRe = /import\('\.\.\/([^/']+)\//;
  const typesByDir = new Map();
  for (const pr of componentRegistry.properties) {
    if (!ts.isPropertyAssignment(pr)) continue;
    const m = typeRe.exec(pr.initializer.getText());
    if (!m) continue;
    if (!typesByDir.has(m[1])) typesByDir.set(m[1], new Set());
    typesByDir.get(m[1]).add(pr.name.getText());
  }

  return { ts, registry, editor, icons, componentRegistry, configRegistry, typesByDir, findObj, findArrayProp };
}

/** 找「同组最后一个条目」作锚点，让新条目落在自己的分组里而不是文件末尾 */
function groupAnchor(ts, objNode, names) {
  let anchor = null;
  for (const pr of objNode.properties) {
    if (ts.isPropertyAssignment(pr) && names.has(pr.name.getText())) anchor = pr;
  }
  return anchor;
}

/** componentIconMap.ts 用 `// 表单组件` 这类注释分带，按分带定位插入点 */
function iconBandAnchor(ts, objNode, srcText, band) {
  let current = null;
  let anchor = null;
  let prevEnd = objNode.getStart();
  for (const pr of objNode.properties) {
    const m = /\/\/\s*(\S+)/.exec(srcText.slice(prevEnd, pr.getStart()));
    if (m) current = m[1];
    if (current === band && ts.isPropertyAssignment(pr)) anchor = pr;
    prevEnd = pr.getEnd();
  }
  return anchor;
}

/** 算出某个组件要落的所有编辑（keyed by 文件路径），不落盘 */
function planWiring(ts, snaps, spec) {
  const { type, group, groupDir, icon, cnName } = spec;
  const out = [];
  const push = (abs, edit) => out.push({ file: rel(abs), abs, ...edit });

  // 1) 组 index.ts —— 追加一行导出（整文件末尾）
  {
    const p = join(SRC, groupDir, 'index.ts');
    const text = snaps.groupIndex.get(groupDir);
    const tail = text.split(/\r?\n/).filter((l) => l.trim()).slice(-1)[0];
    const at = text.lastIndexOf(tail) + tail.length;
    push(p, { start: at, end: at, text: `${EOL_OF(text)}export { ${type}, ${type}Config } from './${type}';` });
  }

  // 2) componentRegistry 条目
  push(snaps.registry.path, {
    ...insertAfterProp(
      snaps.registry.text,
      snaps.componentRegistry,
      groupAnchor(ts, snaps.componentRegistry, snaps.typesByDir.get(groupDir) || new Set()),
      `${type}: () => import('../${groupDir}/${type}').then((m) => m.${type}),`
    ),
  });

  // 3) configRegistry 条目（用同组 type 名认组）
  push(snaps.registry.path, {
    ...insertAfterProp(
      snaps.registry.text,
      snaps.configRegistry,
      groupAnchor(ts, snaps.configRegistry, snaps.typesByDir.get(groupDir) || new Set()),
      `${type}: ${type}Config,`
    ),
  });

  // 4) configRegistry 的 import —— 同类 import 语法上必须靠 import 区，按同组最后一条定位
  {
    const text = snaps.registry.text;
    const imps = [...text.matchAll(/^import (\w+Config) from '\.\.\/([^/]+)\/([^']+)';$/gm)];
    const same = imps.filter((m) => m[2] === groupDir);
    const last = (same.length ? same : imps).slice(-1)[0];
    if (!last) die('registry.ts 里找不到 import XConfig 形式的语句');
    const at = last.index + last[0].length;
    push(snaps.registry.path, {
      start: at,
      end: at,
      text: `${EOL_OF(text)}import ${type}Config from '../${groupDir}/${type}/Schema';`,
    });
  }

  // 5) 编辑器组件库分组条目
  {
    const snap = snaps.editor;
    let groupNode = null;
    const isStrProp = (n, name, value) =>
      n.properties.some(
        (pr) =>
          ts.isPropertyAssignment(pr) &&
          pr.name.getText(snap.sf) === name &&
          ts.isStringLiteral(pr.initializer) &&
          pr.initializer.text === value
      );
    const walk = (n) => {
      // 分组对象长这样：{ type: 'Form', title: '表单组件', data: [...] }
      // 必须同时要求 title 与 data —— 光看 type 会误命中同名的 data 条目
      // （Layouts 组里就有一条 { name: 'Form容器', type: 'Form' }）。
      if (
        ts.isObjectLiteralExpression(n) &&
        isStrProp(n, 'type', group) &&
        n.properties.some((pr) => ts.isPropertyAssignment(pr) && pr.name.getText(snap.sf) === 'title') &&
        snaps.findArrayProp(snap, n, 'data')
      ) {
        groupNode = n;
      }
      ts.forEachChild(n, walk);
    };
    walk(snap.sf);
    if (!groupNode) die(`apps/editor/src/config/components.ts 里找不到分组 '${group}'`);
    const dataArr = snaps.findArrayProp(snap, groupNode, 'data');
    if (!dataArr) die(`分组 '${group}' 里找不到 data 数组`);
    push(snap.path, {
      ...appendToArray(snap.text, dataArr, `{ icon: getIcon('${type}'), name: '${cnName}', type: '${type}' },`),
    });
  }

  // 6) 图标（按注释分带归位）
  {
    const snap = snaps.icons;
    const obj = snaps.findObj(snap, 'componentIconMap');
    if (!obj) die('componentIconMap.ts 里找不到 componentIconMap 对象');
    push(snap.path, {
      ...insertAfterProp(snap.text, obj, iconBandAnchor(ts, obj, snap.text, GROUPS[group].band), `${type}: '${icon}',`),
    });
  }

  return out;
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
  const ts = (await import('typescript')).default;

  const webTypes = await loadWebTypes();
  const byKebab = new Map(webTypes.map((e) => [e.name, e]));
  // EP 的真实导出名：web-types 的 source.symbol（ElAutocomplete / ElInputOtp…）。
  // 不能拿「El + 组件库 type」凑 —— AutoComplete 对应的导出是 ElAutocomplete，不是 ElAutoComplete。
  const epSymbolOf = (kebab) => byKebab.get(kebab)?.source?.symbol || `El${camel(kebab.replace(/^el-/, ''))}`;
  // 反查表：导出名（忽略大小写）→ kebab。用于 --ep 容忍 ElAutoComplete / ElAutocomplete 两种写法
  const bySymbol = new Map(webTypes.map((e) => [(e.source?.symbol || '').toLowerCase(), e.name]));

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
      const dir = join(SRC, GROUPS[group].dir, type);
      // 目录在但没接线 = 上次生成残留（比如手工删过注册表），这种情况要重建，不能跳过
      if (!args.force && exists(dir) && (await isWired(type))) {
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
    for (const kebab of webTypes.map((e) => e.name)) {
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
      const near = [...byKebab.keys()].filter((n) => n.includes(stem)).slice(0, 6);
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
  const snaps = await loadSnapshots(ts);
  snaps.groupIndex = new Map();

  for (const s of specs) {
    if (snaps.groupIndex.has(s.groupDir)) continue;
    const p = join(SRC, s.groupDir, 'index.ts');
    if (!exists(p)) die(`找不到 ${rel(p)}`);
    snaps.groupIndex.set(s.groupDir, await readText(p));

  }

  // ── 逐组件算出文件内容与接线编辑
  const editsByFile = new Map();
  const newFiles = [];
  let seq = 0;
  const warnings = [];

  for (const spec of specs) {
    const entry = byKebab.get(spec.kebab);
    const { exposed, hasDefaultSlot } = pickProps(entry, spec.form);

    const dir = join(SRC, spec.groupDir, spec.type);
    newFiles.push(
      { path: join(dir, `${spec.type}.tsx`), content: tsxSource(spec.epSymbol, spec.form, hasDefaultSlot) },
      { path: join(dir, 'Schema.ts'), content: schemaSource(spec.cnName, exposed, spec.form) },
      { path: join(dir, 'index.ts'), content: indexSource(spec.type) }
    );
    for (const p of exposed) {
      if (!p.translated) {
        if (!report.untranslated.has(spec.type)) report.untranslated.set(spec.type, []);
        report.untranslated.get(spec.type).push(p.name);
      }
    }
    if (NEEDS_MANUAL[spec.kebab]) warnings.push(`${spec.type}（${spec.cnName}）—— ${NEEDS_MANUAL[spec.kebab]}`);

    for (const e of planWiring(ts, snaps, spec)) {
      if (!editsByFile.has(e.file)) editsByFile.set(e.file, []);
      editsByFile.get(e.file).push({ ...e, seq: seq++ });
    }
    spec.exposedCount = exposed.length;
  }

  if (args.dryRun) {
    console.log(`\n【--dry-run】将生成 ${specs.length} 个组件，新建 ${newFiles.length} 个文件`);
    for (const s of specs) console.log(`  · ${s.type.padEnd(16)} ${s.cnName.padEnd(8)} ${s.groupDir}  (${s.exposedCount} 属性)`);
    console.log(`\n将接线：\n  ${[...editsByFile.keys()].join('\n  ')}`);
    printReport(report);
    return;
  }

  // ── 落盘：新文件直接写
  for (const f of newFiles) {
    await fs.mkdir(dirname(f.path), { recursive: true });
    await fs.writeFile(f.path, f.content);
  }

  // ── 落盘：接线文件按偏移量倒序应用（同位置时按 seq 正序，保证分组内顺序与声明一致）
  for (const [file, edits] of editsByFile) {
    const abs = join(ROOT, file);
    const src = await readText(abs);
    const next = applyGroupedEdits(src, edits);
    const chk = ts.createSourceFile(abs, next, ts.ScriptTarget.Latest, true, abs.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    if (chk.parseDiagnostics && chk.parseDiagnostics.length) {
      console.error(`\n✗ ${file} 应用接线后语法错误，已跳过：${chk.parseDiagnostics[0].messageText}`);
      continue;
    }
    await fs.writeFile(abs, next);
  }

  console.log(`\n已生成 ${specs.length} 个组件 / ${newFiles.length} 个文件：`);
  for (const s of specs) console.log(`  · ${s.type.padEnd(16)} ${s.cnName.padEnd(8)} ${s.groupDir}  (${s.exposedCount} 属性)`);
  console.log(`\n已接线：\n  ${[...editsByFile.keys()].join('\n  ')}`);
  if (warnings.length) {
    console.log(`\n⚠ 需要手工补插槽 / 数据的组件（${warnings.length} 个）：`);
    for (const w of warnings) console.log(`  · ${w}`);
  }
  printReport(report, true);
  console.log(`\n下一步（必做）：`);
  console.log(`  pnpm typecheck --filter='!./apps/mock-server'`);
  console.log(`  npx prettier --check "packages/components/src/**/*.ts*" "apps/editor/src/config/*.ts"`);
}

function printReport(report, full) {
  if (report.skippedExisting?.length) {
    const head = report.skippedExisting.slice(0, full ? 99 : 8);
    console.log(`\n已存在、跳过（${report.skippedExisting.length} 个）：`);
    for (const s of head) console.log(`  · ${s}`);
    if (report.skippedExisting.length > head.length) console.log(`  … 另有 ${report.skippedExisting.length - head.length} 个`);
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
    const all = [...report.untranslated.entries()];
    console.log(`\n英文标签待补中文（${all.length} 个组件）—— 补进本脚本的 LABELS：`);
    for (const [type, names] of all.slice(0, 10)) console.log(`  · ${type}: ${names.join(', ')}`);
    if (all.length > 10) console.log(`  … 另有 ${all.length - 10} 个组件`);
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
  const a = { all: false, group: 'Form', dryRun: false, force: false };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (k === '--all') a.all = true;
    else if (k === '--ep') a.ep = argv[++i];
    else if (k === '--type') a.type = argv[++i];
    else if (k === '--group') a.group = argv[++i];
    else if (k === '--name') a.name = argv[++i];
    else if (k === '--icon') a.icon = argv[++i];
    else if (k === '--dry-run') a.dryRun = true;
    else if (k === '--force') a.force = true;
    else if (k === '--help' || k === '-h') a.help = true;
  }
  return a;
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});
