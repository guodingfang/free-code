import { ElMessage } from 'element-plus';
import type { DocumentImportResult } from '@/api';

/** 上传 / Confluence 单页导入共用：`unchanged` 是成功但没产生新版本，提示语不能写成「上传成功」 */
export function announceImportResult(result: DocumentImportResult): void {
  if (result.unchanged) {
    ElMessage.info(`内容未变化，已保留版本 v${result.version}`);
  } else if (result.ingestStatus === 'failed') {
    ElMessage.warning(`已入库 v${result.version}，但切块失败：${result.errorMessage || '未知原因'}`);
  } else {
    ElMessage.success(`已入库 v${result.version}，切块 ${result.chunkCount} 个`);
  }
}
