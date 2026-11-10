import { ElMessageBox } from 'element-plus';

/**
 * 删除确认：ElMessageBox 取消会 reject，统一转成 false；弹窗走 EP 变量，深色自动适配。
 */
export const confirmDelete = (message: string): Promise<boolean> =>
  ElMessageBox.confirm(message, '删除确认', {
    type: 'warning',
    confirmButtonText: '删除',
    cancelButtonText: '取消',
    confirmButtonClass: 'el-button--danger',
  })
    .then(() => true)
    .catch(() => false);
