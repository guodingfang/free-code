import { ElNotification } from 'element-plus';
import { getMetricSuggestionListApi } from '@/api';

/**
 * 上传成功后顺带查一次本文档的待建指标数：失败按 0 处理，不影响上传结果提示。
 * 有候选时弹一条可点击通知，跳转动作由调用方提供（这里不关心路由）。
 */
export async function announceDocumentMetricSuggestions(documentId: string, open: () => void): Promise<void> {
  try {
    const { total } = await getMetricSuggestionListApi({
      documentId,
      status: 'pending',
      page: 1,
      pageSize: 1,
    });
    if (total <= 0) return;
    ElNotification({
      title: '识别到待建指标',
      message: `已从本文档识别 ${total} 个待建指标，去查看`,
      type: 'success',
      duration: 10_000,
      onClick: open,
    });
  } catch {
    /* 提示属于附加信息，查询失败不打断上传结果 */
  }
}
