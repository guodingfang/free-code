import { ElMessageBox } from 'element-plus';

/**
 * 删除二次确认：resolve(true) 表示用户确认删除，resolve(false) 表示取消。
 * ElMessageBox.confirm 取消时会 reject，统一转成 false 便于 await 判断。
 * 列表页的删除提示文案各不相同，直接写 ElMessageBox.confirm 即可；
 * 本工具用于「同一段删除逻辑只关心是否确认」的场合（如表单里的行删除）。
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
