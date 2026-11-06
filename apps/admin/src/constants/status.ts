/** 启用 / 停用两态的公共文案与配色：模块、数据源、变量、样式集共用一套 */
export const ENABLED_STATUS_LABEL: Record<string, string> = { enabled: '启用', disabled: '停用' };

export const ENABLED_STATUS_TAG: Record<string, 'success' | 'info'> = { enabled: 'success', disabled: 'info' };

export const ENABLED_STATUS_OPTIONS = [
  { label: '启用', value: 'enabled' },
  { label: '停用', value: 'disabled' },
];
