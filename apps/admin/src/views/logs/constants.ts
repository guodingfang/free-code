import type { ListFilterOptionGroup } from '@/components/list';

/**
 * 审计 targetType 由各服务自行写入，未登记的值原样展示；
 * 键取自实际库里的值（ticket / test 是审计与票据链路写进来的）。
 */
export const TARGET_LABEL: Record<string, string> = {
  page: '页面',
  module: '模块',
  component: '组件',
  template: '模板',
  styleSet: '样式集',
  dict: '字典',
  dataSource: '数据源',
  variable: '变量',
  user: '用户',
  role: '角色',
  menu: '菜单',
  system: '系统设置',
  document: '文档',
  metric: '知识指标',
  ticket: '登录票据',
  test: '审计测试',
  editor: '编辑器',
  renderer: '渲染器',
  admin: '管理端',
};

/** 动作码文案优先本地（后端 actionLabel 可能为空），未命中的码回落 actionLabel */
export const ACTION_LABEL: Record<string, string> = {
  PAGE_CREATE: '新建页面',
  PAGE_UPDATE: '编辑页面',
  PAGE_DELETE: '删除页面',
  PAGE_PUBLISH: '发布页面',
  PAGE_OFFLINE: '下线页面',
  PAGE_ROLLBACK: '回滚版本',
  PAGE_DEPLOY: '部署环境',
  PAGE_ACL_GRANT: '授予页面权限',
  PAGE_ACL_REVOKE: '收回页面权限',
  DOCUMENT_IMPORT: '导入文档',
  DOCUMENT_UPDATE: '编辑文档',
  DOCUMENT_DELETE: '删除文档',
  DOCUMENT_ACL_GRANT: '授予文档权限',
  DOCUMENT_ACL_REVOKE: '收回文档权限',
  CREATE_USER: '创建用户',
  UPDATE_USER: '更新用户',
  DELETE_USER: '删除用户',
  CREATE_MENU: '创建菜单',
  UPDATE_MENU: '更新菜单',
  DELETE_MENU: '删除菜单',
  ISSUE_TICKET: '签发登录票据',
  AUDIT_MASK_TEST: '脱敏测试',
};

/**
 * 动作筛选按领域分组（后端 `action` 为精确匹配，值必须是动作码本身）。
 * 选项取自实际审计流水，未出现过的码不预置，避免筛出来永远是空列表。
 */
export const ACTION_GROUPS: ListFilterOptionGroup[] = [
  {
    label: '页面',
    options: [
      { value: 'PAGE_CREATE', label: '新建页面' },
      { value: 'PAGE_UPDATE', label: '编辑页面' },
      { value: 'PAGE_DELETE', label: '删除页面' },
      { value: 'PAGE_PUBLISH', label: '发布页面' },
      { value: 'PAGE_OFFLINE', label: '下线页面' },
      { value: 'PAGE_ROLLBACK', label: '回滚版本' },
      { value: 'PAGE_DEPLOY', label: '部署环境' },
      { value: 'PAGE_ACL_GRANT', label: '授予页面权限' },
      { value: 'PAGE_ACL_REVOKE', label: '收回页面权限' },
    ],
  },
  {
    label: '文档',
    options: [
      { value: 'DOCUMENT_IMPORT', label: '导入文档' },
      { value: 'DOCUMENT_UPDATE', label: '编辑文档' },
      { value: 'DOCUMENT_DELETE', label: '删除文档' },
      { value: 'DOCUMENT_ACL_GRANT', label: '授予文档权限' },
      { value: 'DOCUMENT_ACL_REVOKE', label: '收回文档权限' },
    ],
  },
  {
    label: '用户',
    options: [
      { value: 'CREATE_USER', label: '创建用户' },
      { value: 'UPDATE_USER', label: '更新用户' },
      { value: 'DELETE_USER', label: '删除用户' },
    ],
  },
  {
    label: '菜单',
    options: [
      { value: 'CREATE_MENU', label: '创建菜单' },
      { value: 'UPDATE_MENU', label: '更新菜单' },
      { value: 'DELETE_MENU', label: '删除菜单' },
    ],
  },
  {
    label: '票据与审计',
    options: [
      { value: 'ISSUE_TICKET', label: '签发登录票据' },
      { value: 'AUDIT_MASK_TEST', label: '脱敏测试' },
    ],
  },
];

/** 动作码按「动词」上色，后端新增码也能落到合理色板 */
export function actionTagType(action: string): 'primary' | 'success' | 'warning' | 'danger' | 'info' {
  if (/(DELETE|REVOKE|OFFLINE|DISABLE)/.test(action)) return 'danger';
  if (/(CREATE|IMPORT|PUBLISH|ROLLBACK|ISSUE)/.test(action)) return 'success';
  if (/(UPDATE|GRANT|ACL|DEPLOY|MASK)/.test(action)) return 'warning';
  return 'info';
}
