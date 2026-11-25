import { ElMessage } from 'element-plus';
import { enqueueTaskApi, type EnqueueTaskPayload, type KnowledgeTaskItem } from '@/api';
import { TASK_STATUS_LABEL } from './constants';

export interface SubmitTaskResult {
  task: KnowledgeTaskItem;
  /** true = 命中后端幂等，同参数任务已存在，本次没有新建 */
  duplicate: boolean;
}

/**
 * 业务页提交队列任务：不传 idempotencyKey 时后端复用同 taskType + bizId + payload 的任务，
 * 并下发 `deduplicated: true`；此时 status 仍是 queued，不能靠 status 判断。
 */
export async function submitKnowledgeTask(
  input: EnqueueTaskPayload,
  options: { successText?: string } = {},
): Promise<SubmitTaskResult> {
  const task = await enqueueTaskApi(input);
  const duplicate = task.deduplicated === true;
  if (duplicate) {
    ElMessage.warning(`该任务已存在（#${task.id}，状态 ${TASK_STATUS_LABEL[task.status] || task.status}），未重复提交`);
  } else {
    ElMessage.success(`${options.successText || '已提交'}，任务 #${task.id}`);
  }
  return { task, duplicate };
}
