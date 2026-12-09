import { defineComponent, h } from 'vue';
import type { Component, PropType, VNode } from 'vue';
import { ElDropdown, ElDropdownItem, ElDropdownMenu } from 'element-plus';
import ChevronDown from '~icons/lucide/chevron-down';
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
  /** 'more' 收进行尾「更多」菜单；缺省 inline，存量列表页不受影响 */
  group?: 'inline' | 'more';
  /** 「更多」里与上一项之间加分隔线，删除这类要隔开 */
  divided?: boolean;
  onClick: (event?: MouseEvent) => void;
}

/**
 * 行内操作组，默认拦截冒泡，避免点删除顺带打开详情。
 * 低频 / 危险操作设 `group: 'more'` 收进「更多」，行内只留主操作。
 */
export default defineComponent({
  name: 'AdminRowActions',
  props: {
    actions: { type: Array as PropType<RowAction[]>, required: true },
    stopPropagation: { type: Boolean, default: true },
  },
  setup(props) {
    const stop = (event: MouseEvent) => {
      if (props.stopPropagation) event.stopPropagation();
    };

    const commandOf = (action: RowAction): string => action.key ?? action.label;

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
            stop(event);
            action.onClick(event);
          },
        },
        { default: () => [action.icon ? h(action.icon) : null, action.label] },
      );

    // ElDropdown 把 click 声明成 emit，冒泡守卫靠外层 data-row-action 与 ListTable 的忽略选择器
    const renderMore = (actions: RowAction[]): VNode =>
      h(
        ElDropdown,
        {
          trigger: 'click',
          onCommand: (command: string) => {
            actions.find((action) => commandOf(action) === command)?.onClick();
          },
        },
        {
          default: () =>
            h(
              Button,
              { size: 'small', link: true, type: 'primary', title: '更多操作' },
              { default: () => ['更多', h(ChevronDown, { class: 'action-more-icon' })] },
            ),
          dropdown: () =>
            h(ElDropdownMenu, null, () =>
              actions.map((action) =>
                h(
                  ElDropdownItem,
                  {
                    key: commandOf(action),
                    command: commandOf(action),
                    divided: action.divided,
                    disabled: action.disabled,
                    class: action.type === 'danger' ? 'is-danger' : undefined,
                  },
                  { default: () => action.label },
                ),
              ),
            ),
        },
      );

    return () => {
      const visible = props.actions.filter(
        (action) => action.visible !== false && (!action.auth || hasAuth(action.auth)),
      );
      const inline = visible.filter((action) => action.group !== 'more');
      const more = visible.filter((action) => action.group === 'more');
      return (
        <span class={cellActionClass} data-row-action="">
          {inline.map(renderAction)}
          {more.length ? renderMore(more) : null}
        </span>
      );
    };
  },
});
