/**
 * 运行时容器清单：拿不到 childTypes，只能按类型 + 插槽 + 现有子节点判断能否放入。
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
