import { defineComponent, h } from 'vue';
import type { Component, PropType } from 'vue';
import {
  listDescClass,
  listHeaderActionsClass,
  listHeaderIconClass,
  listHeaderMainClass,
  listPanelClass,
  listPanelHeaderClass,
  listTitleClass,
  listToolbarClass,
} from './styles';

/**
 * 列表页外壳：一张卡里依次放页头（图标 / 标题 / 统计 / 主操作）、工具条、表格与分页。
 * 页签式页面（如组件管理）可以不传标题，只保留面板本身。
 */
export default defineComponent({
  name: 'AdminListPanel',
  props: {
    title: { type: String, default: '' },
    description: { type: String, default: '' },
    icon: { type: [Object, Function] as PropType<Component>, default: undefined },
  },
  setup(props, { slots }) {
    const hasHeader = () => Boolean(props.title || props.icon || slots.badge || slots.actions);

    return () => (
      <section class={listPanelClass}>
        {hasHeader() ? (
          <header class={listPanelHeaderClass}>
            <div class={listHeaderMainClass}>
              {props.icon ? <span class={listHeaderIconClass}>{h(props.icon, { class: 'size-5' })}</span> : null}
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  {props.title ? <h2 class={listTitleClass}>{props.title}</h2> : null}
                  {slots.badge?.()}
                </div>
                {props.description ? <p class={listDescClass}>{props.description}</p> : null}
              </div>
            </div>
            {slots.actions ? <div class={listHeaderActionsClass}>{slots.actions()}</div> : null}
          </header>
        ) : null}

        {slots.toolbar ? <div class={listToolbarClass}>{slots.toolbar()}</div> : null}
        {slots.default?.()}
      </section>
    );
  },
});
