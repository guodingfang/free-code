/**
 * 菜单权限树（角色绑定权限的 ElTree 数据源）。
 * 结构与 router/modules/admin.ts 路由分组对齐。
 */
export const MENU_TREE = [
  { id: 'dashboard', label: '数据看板' },
  {
    id: 'pages',
    label: '页面管理',
    children: [{ id: 'pages.trash', label: '回收站' }],
  },
  { id: 'modules', label: '模块管理' },
  { id: 'templates', label: '模板管理' },
  {
    id: 'assets',
    label: '资产管理',
    children: [
      { id: 'dicts', label: '字典管理' },
      { id: 'styleSets', label: '样式集管理' },
      { id: 'dataSources', label: '数据源管理' },
      { id: 'variables', label: '变量管理' },
      { id: 'components', label: '组件管理' },
    ],
  },
  {
    id: 'system',
    label: '系统管理',
    children: [
      { id: 'users', label: '用户管理' },
      { id: 'roles', label: '角色管理' },
      { id: 'menus', label: '菜单管理' },
      { id: 'logs', label: '操作日志' },
      { id: 'settings', label: '系统设置' },
    ],
  },
];
