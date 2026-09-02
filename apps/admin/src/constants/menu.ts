/**
 * 菜单权限树（角色绑定权限的 ElTree 数据源）。
 * 侧边栏菜单不再手写 —— 由 router/modules 的路由 meta 生成（见 router/menu.ts），
 * 删除手写 MENU，避免「路由 / 菜单」双源维护。
 */
export const MENU_TREE = [
  { id: 'dashboard', label: '数据看板' },
  {
    id: 'pages',
    label: '页面管理',
    children: [{ id: 'pages.trash', label: '回收站' }],
  },
  { id: 'templates', label: '模板管理' },
  { id: 'modules', label: '模块管理' },
  { id: 'dicts', label: '字典管理' },
  { id: 'stylesets', label: '样式集管理' },
  { id: 'datasources', label: '数据源管理' },
  { id: 'variables', label: '变量管理' },
  { id: 'components', label: '组件管理' },
  { id: 'users', label: '用户管理' },
  { id: 'roles', label: '角色管理' },
  { id: 'logs', label: '操作日志' },
  { id: 'settings', label: '系统设置' },
];
