import { defineComponent, h } from 'vue';
import type { Component, PropType, VNode } from 'vue';
import { Button } from '@free-code/ui';
import { hasAuth } from '@/router/utils';
import { cellActionClass } from './styles';

export type RowActionType = 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'default';

export interface RowAction {
  /** 行内稳定 key；缺省用 label */
  key?: string;
  label: string;
  icon?: Component;
  type?: RowActionType;
  loading?: boolean;
  disabled?: boolean;
  /** 原生 title 悬停提示，禁用时用来解释原因 */
  title?: string;
  /** false 时按钮不渲染，便于按行状态裁剪操作 */
  visible?: boolean;
  /** 权限码，等价于 v-auth；无权限时按钮整颗不渲染 */
  auth?: string;
  onClick: (event: MouseEvent) => void;
}

/**
 * 行内操作组：统一按钮顺序、图标与间距。
 * 默认拦截冒泡：整行绑了点击打开详情时，点「删除」不应顺带再开一次详情。
 */
export default defineComponent({
  name: 'AdminRowActions',
  props: {
    actions: { type: Array as PropType<RowAction[]>, required: true },
    stopPropagation: { type: Boolean, default: true },
  },
  setup(props) {
    const renderAction = (action: RowAction): VNode =>
      h(
        Button,
        {
          key: action.key ?? action.label,
          size: 'small',
          link: true,
          type: action.type === 'default' ? '' : (action.type ?? 'primary'),
          loading: action.loading,
          disabled: action.disabled,
          title: action.title,
          onClick: (event: MouseEvent) => {
            if (props.stopPropagation) event.stopPropagation();
            action.onClick(event);
          },
        },
        { default: () => [action.icon ? h(action.icon) : null, action.label] },
      );

    return () => (
      <span class={cellActionClass} data-row-action="">
        {props.actions
          .filter((action) => action.visible !== false && (!action.auth || hasAuth(action.auth)))
          .map(renderAction)}
      </span>
    );
  },
});
