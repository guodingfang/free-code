import type { AppContext } from 'vue';
import { ElMessage } from 'element-plus';
import type { MessageParams } from 'element-plus';

export const MessageWarning = (options: MessageParams, appContext?: AppContext) => {
  return ElMessage.warning(options, appContext);
};
