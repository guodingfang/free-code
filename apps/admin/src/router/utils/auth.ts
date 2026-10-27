import { toRaw } from 'vue';
import { store } from '@/store';
import { useUserStore } from '@free-code/store';

/** 获取当前用户按钮级权限码（@free-code/store 的 permissions） */
function getAuths(): Array<string> {
  return toRaw(useUserStore(store).permissions);
}

/** 是否有按钮级权限（委托 @free-code/store.hasPermission，支持 `*` 与点分前缀） */
function hasAuth(value: string | Array<string>): boolean {
  if (!value) return false;
  const userStore = useUserStore(store);
  return Array.isArray(value) ? value.every((v) => userStore.hasPermission(v)) : userStore.hasPermission(value);
}

export { hasAuth, getAuths };
