import type { Pinia } from 'pinia';
import { ElMessageBox } from 'element-plus';
import { onAuthExpired } from '@free-code/utils';
import { useUserStore } from '@free-code/store';
import { adminLoginUrl } from './admin';

let prompted = false;

/**
 * 编辑器没有登录页：登录彻底失效时只弹一次确认，确认后去管理端登录页。
 * 取消后不重复打扰（画布仍可操作，方便复制未保存内容），后续过期请求由错误提示层静默。
 */
export function registerEditorAuthExpiryHandler(pinia: Pinia): void {
  onAuthExpired(() => {
    if (prompted) return;
    prompted = true;

    useUserStore(pinia).clearSession();
    void ElMessageBox.confirm('登录已失效，继续停留可能导致未保存的画布修改丢失。是否前往登录页？', '登录已失效', {
      confirmButtonText: '前往登录',
      cancelButtonText: '留在当前页',
      type: 'warning',
    })
      .then(() => {
        window.location.href = adminLoginUrl;
      })
      .catch(() => undefined);
  });
}
