import { ElMessageBox } from 'element-plus';
import { useUserStore } from '@free-code/store';
import { createPlatformRequestClient } from '@free-code/utils';
import { store } from '@/store';
import { message } from '@/utils/message';

/**
 * admin 请求客户端；与 editor / renderer 共用工厂，只有错误提示走本端 `message()`。
 */

/**
 * 1003 = 权限缓存未命中（后端只读 Redis `sys:perm:{userId}`，不回查库），重登即可恢复；
 * 1004 = 角色确实没有该功能权限（后端区分后下发），重登没有意义，只能找管理员加权限。
 */
const PERM_SYNC_CODE = 1003;
const PERM_DENIED_CODE = 1004;
const PERM_SYNC_TEXT = '登录状态已过期或权限未同步，请重新登录后重试';
const PERM_DENIED_TEXT = '当前账号没有该功能权限，请联系管理员分配后再试';

let reloginPrompting = false;

/** 并发请求会同时命中 1003：只弹一次，避免叠一屏确认框 */
function promptRelogin() {
  if (reloginPrompting) return;
  reloginPrompting = true;
  ElMessageBox.confirm(PERM_SYNC_TEXT, '权限未同步', {
    type: 'warning',
    confirmButtonText: '重新登录',
    cancelButtonText: '稍后',
  })
    .then(() => {
      useUserStore(store).logout();
      const redirect = encodeURIComponent(`${window.location.pathname}${window.location.search}`);
      window.location.assign(`/login?redirect=${redirect}`);
    })
    .catch(() => undefined)
    .finally(() => {
      reloginPrompting = false;
    });
}

export const requestClient = createPlatformRequestClient({
  responseReturn: 'data',
  notifyError: (text, error) => {
    const body = (error as { response?: { data?: { code?: unknown; data?: { blocked?: unknown } } } } | undefined)
      ?.response?.data;
    const code = body?.code;
    /**
     * 登记考题时「这个页面已经是一道题」是业务拒绝，不是操作失败：
     * 由登记弹框给可操作提示（带 caseId），这里不再叠一条红字。
     */
    if ((code === 1200 || code === String(1200)) && body?.data?.blocked === 'already_in_library') return;
    if (code === PERM_SYNC_CODE || code === String(PERM_SYNC_CODE)) {
      promptRelogin();
      return;
    }
    if (code === PERM_DENIED_CODE || code === String(PERM_DENIED_CODE)) {
      message(PERM_DENIED_TEXT, { type: 'error' });
      return;
    }
    message(text, { type: 'error' });
  },
});
