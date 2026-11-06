import { ElMessage, ElMessageBox } from 'element-plus';

export interface ConfirmActionOptions {
  title?: string;
  confirmText?: string;
  type?: 'info' | 'warning' | 'error';
}

/** 普通二次确认（同步、状态变更等）：取消返回 false，不抛异常 */
export const confirmAction = (message: string, options: ConfirmActionOptions = {}): Promise<boolean> =>
  ElMessageBox.confirm(message, options.title ?? '操作确认', {
    type: options.type ?? 'warning',
    confirmButtonText: options.confirmText ?? '确定',
    cancelButtonText: '取消',
  })
    .then(() => true)
    .catch(() => false);

export interface ConfirmDangerOptions extends ConfirmActionOptions {
  /** 彻底删除这类不可恢复的操作传 error，其余保持 warning */
  type?: 'warning' | 'error';
}

/** 危险操作确认（删除 / 停用 / 重建等）：确认按钮走 danger 样式 */
export const confirmDanger = (message: string, options: ConfirmDangerOptions = {}): Promise<boolean> =>
  ElMessageBox.confirm(message, options.title ?? '删除确认', {
    type: options.type ?? 'warning',
    confirmButtonText: options.confirmText ?? '删除',
    cancelButtonText: '取消',
    confirmButtonClass: 'el-button--danger',
  })
    .then(() => true)
    .catch(() => false);

/** 删除确认的语义化别名 */
export const confirmDelete = (message: string): Promise<boolean> => confirmDanger(message);

export interface ConfirmRemoveOptions extends ConfirmDangerOptions {
  message: string;
  /** 真正执行删除的接口调用 */
  remove: () => Promise<unknown>;
  /** 成功提示，默认「已删除」 */
  successMessage?: string;
  /** 成功后的续作（刷新列表 / 通知父组件） */
  onSuccess?: () => void | Promise<void>;
}

/**
 * 列表页最常见的删除链路：确认 → 调接口 → 提示 → 刷新。
 * 取消或失败（拦截器已提示）都安静返回 false，调用方无需再包 try/catch。
 */
export const confirmAndRemove = async (options: ConfirmRemoveOptions): Promise<boolean> => {
  const confirmed = await confirmDanger(options.message, options);
  if (!confirmed) return false;
  try {
    await options.remove();
  } catch {
    /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    return false;
  }
  ElMessage.success(options.successMessage ?? '已删除');
  await options.onSuccess?.();
  return true;
};
