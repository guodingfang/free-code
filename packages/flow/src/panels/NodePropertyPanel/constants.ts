/** 节点类型 → 面板头标记 */
export const NODE_TYPE_LABELS: Record<string, string> = {
  trigger: '触发',
  action: '动作',
  dataSource: '数据源',
  transform: '转换',
  component: '组件',
  branch: '分支',
};

export const NODE_TYPE_ICONS: Record<string, string> = {
  trigger: 'lucide:zap',
  action: 'lucide:play',
  dataSource: 'lucide:database',
  transform: 'lucide:shuffle',
  component: 'lucide:blocks',
  branch: 'lucide:git-branch',
};
