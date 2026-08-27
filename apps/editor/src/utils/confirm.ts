import { ElMessageBox } from 'element-plus';

/**
 * 删除二次确认：resolve(true) 表示用户确认删除，resolve(false) 表示取消。
 * ElMessageBox.confirm 取消时会 reject，统一转成 false 便于 await 判断。
 * 弹窗样式走 EP 主题变量，深色模式（html.dark）下自动适配。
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
