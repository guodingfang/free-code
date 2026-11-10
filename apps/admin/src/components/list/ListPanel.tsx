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
 * 列表页外壳：页头 + 工具条 + 表格 + 分页；页签式页面可不传标题。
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
