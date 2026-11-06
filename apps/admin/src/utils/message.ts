import type { VNode } from 'vue';
import { isFunction } from '@pureadmin/utils';
import { type MessageHandler, ElMessage } from 'element-plus';

type messageStyle = 'el' | 'antd';
type messageTypes = 'info' | 'success' | 'warning' | 'error';

interface MessageParams {
  type?: messageTypes;
  plain?: boolean;
  icon?: any;
  dangerouslyUseHTMLString?: boolean;
  customClass?: messageStyle;
  duration?: number;
  showClose?: boolean;
  offset?: number;
  appendTo?: string | HTMLElement;
  grouping?: boolean;
  repeatNum?: number;
  onClose?: ((...args: any[]) => any) | null;
}

const message = (message: string | VNode | (() => VNode), params?: MessageParams): MessageHandler => {
  if (!params) {
    return ElMessage({
      message,
      customClass: 'pure-message',
    });
  } else {
    const {
      icon,
      type = 'info',
      plain = false,
      dangerouslyUseHTMLString = false,
      customClass = 'antd',
      duration = 2000,
      showClose = false,
      offset = 16,
      appendTo = document.body,
      grouping = false,
      repeatNum = 1,
      onClose,
    } = params;

    return ElMessage({
      message,
      icon,
      type,
      plain,
      dangerouslyUseHTMLString,
      duration,
      showClose,
      offset,
      appendTo,
      grouping,
      repeatNum,
      // 全局搜 pure-message 即可知道该类的样式位置
      customClass: customClass === 'antd' ? 'pure-message' : '',
      onClose: () => (isFunction(onClose) ? onClose() : null),
    });
  }
};

const closeAllMessage = (): void => ElMessage.closeAll();

export { message, closeAllMessage };
