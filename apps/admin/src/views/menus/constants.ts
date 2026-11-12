import type { MenuType } from '@free-code/types';

/** 菜单节点三态：目录只做分组，菜单对应侧边栏入口，按钮是页面内的操作权限点 */
export const MENU_TYPE_LABEL: Record<MenuType, string> = {
  catalog: '目录',
  menu: '菜单',
  button: '按钮',
};

export const MENU_TYPE_TAG: Record<MenuType, 'warning' | 'primary' | 'info'> = {
  catalog: 'warning',
  menu: 'primary',
  button: 'info',
};
