/**
 * 运行时排序用到的静态清单。
 *
 * 容器集合比编辑器 PageTree 多兜了几个：运行时拿不到组件库的 childTypes，
 * 只能按类型 + 声明插槽 + 现有子节点判断「能不能往里放」。
 */
export const RUNTIME_SORT_CONTAINER_TYPES: ReadonlySet<string> = new Set([
  'PageContainer',
  'TabPanelPage',
  'Flex',
  'Grid',
  'Div',
  'Form',
  'SearchForm',
  'Tabs',
  'Tab',
  'CardPro',
  'Card',
  'Row',
  'Col',
  'Space',
  'Composite',
]);

export const RUNTIME_SORT_SLOT_LABELS: Record<string, string> = {
  header: '头部',
  footer: '底部',
  default: '默认内容',
};

export const RUNTIME_SORT_STORAGE_PREFIX = 'free-code:runtime-sort:v1';

export const RUNTIME_SORT_HISTORY_LIMIT = 20;

export const RUNTIME_SORT_SAVE_DELAY = 250;
