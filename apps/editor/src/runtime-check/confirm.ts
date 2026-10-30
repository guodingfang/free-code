import { ElMessageBox } from 'element-plus';
import type { RuntimeSelfCheckPreflight, RuntimeSelfCheckRunOptions } from '@free-code/page-inspector';

/**
 * 自检前的确认：把环境、会发多少真实请求、会演练多少事件摆到用户面前。
 * 自检按当前环境配置发起真实请求，准生产环境尤其需要这一步。
 */
export async function confirmRuntimeSelfCheck(
  preflight: RuntimeSelfCheckPreflight,
  options: RuntimeSelfCheckRunOptions,
): Promise<boolean> {
  const parts = [`环境 ${preflight.env || '默认'}`, `自动加载数据源 ${preflight.autoLoadCount} 个`];
  if (preflight.boundCount) parts.push(`组件绑定数据源 ${preflight.boundCount} 个`);
  if (preflight.realRequestCount) parts.push(`合计 ${preflight.realRequestCount} 个会发起真实请求`);
  if (preflight.mockCount) parts.push(`${preflight.mockCount} 个使用 Mock 数据`);
  if (preflight.mountedCount) parts.push(`${preflight.mountedCount} 个为挂载型`);

  if (options.includeEvents && preflight.eventCount) {
    parts.push(`事件 ${preflight.eventCount} 个会按声明顺序执行动作`);
    if (preflight.writeActionCount) {
      parts.push(
        options.includeWriteRequests
          ? `其中 ${preflight.writeActionCount} 个动作会发写请求（会真实改动数据）`
          : `${preflight.writeActionCount} 个写请求动作会被跳过`,
      );
    }
  } else if (!options.includeEvents && preflight.eventCount) {
    parts.push(`${preflight.eventCount} 个事件本次不演练`);
  }

  const message = `${parts.join('；')}。自检会重新挂载画布并重放这些数据源；结束后恢复变量与接口数据。`;

  try {
    await ElMessageBox.confirm(message, '开始运行时自检', {
      // 有真实请求或写请求时按警告呈现
      type:
        preflight.realRequestCount > 0 || (options.includeWriteRequests && preflight.writeActionCount > 0)
          ? 'warning'
          : 'info',
      confirmButtonText: '开始自检',
      cancelButtonText: '取消',
    });
    return true;
  } catch {
    return false;
  }
}
