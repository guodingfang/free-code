import { ElMessageBox } from 'element-plus';

/** ElMessageBox.confirm 取消时会 reject，统一转成 false 便于 await 判断；用于「只关心是否确认」的删除场合。 */
export const confirmDelete = (message: string): Promise<boolean> =>
  ElMessageBox.confirm(message, '删除确认', {
    type: 'warning',
    confirmButtonText: '删除',
    cancelButtonText: '取消',
    confirmButtonClass: 'el-button--danger',
  })
    .then(() => true)
    .catch(() => false);
