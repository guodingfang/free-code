import { toRaw } from 'vue';
import { store } from '@/store';
import { useUserStore } from '@free-code/store';

function getAuths(): Array<string> {
  return toRaw(useUserStore(store).actionPermissions);
}

/** 按钮级权限：走 actionPermissions（menu type=button），菜单 permissions 不能兼做按钮判断 */
function hasAuth(value: string | Array<string>): boolean {
  if (!value) return false;
  const userStore = useUserStore(store);
  return Array.isArray(value)
    ? value.every((code) => userStore.hasActionPermission(code))
    : userStore.hasActionPermission(value);
}

export { hasAuth, getAuths };
