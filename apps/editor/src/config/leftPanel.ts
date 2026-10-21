/**
 * 左侧面板 Tab 标识（Tabs 的 name）。
 * LeftPanel 的 tabList 与 Header 的统计快捷入口共用，避免魔法字符串散落两处。
 */
export const LEFT_PANEL_TABS = {
  elements: '1',
  outline: '2',
  pageJson: '3',
  interfaces: '4',
  settings: '13',
  variables: '15',
  dicts: '16',
} as const;
