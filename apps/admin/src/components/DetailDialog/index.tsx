import { defineComponent, h, ref } from 'vue';
import type { PropType } from 'vue';
import { Button, Dialog } from '@free-code/ui';
import EmptyState from '@/components/EmptyState';
import { cn } from '@/utils/cn';
import {
  sectionDescClass,
  sectionHeaderClass,
  sectionNavButtonContentClass,
  sectionNavClass,
  sectionNavCountActiveClass,
  sectionNavCountClass,
  sectionNavCountIdleClass,
  sectionNavIconClass,
  sectionNavItemActiveClass,
  sectionNavItemClass,
  sectionNavItemIdleClass,
} from '@/style/detail-layout';

export interface DetailDialogSection {
  key: string;
  label: string;
  icon: any;
  description: string;
  count?: number;
}

/**
 * 带左侧分区导航的详情弹框外壳（文档 / 指标 / 组件详情共用）：
 * header / actions / navFooter / default / footer 都由调用方给，滚动与加载态在这里统一。
 */
export default defineComponent({
  name: 'DetailDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    title: { type: String, default: '' },
    width: { type: String, default: '1040px' },
    sections: { type: Array as PropType<DetailDialogSection[]>, required: true },
    activeKey: { type: String, required: true },
    loading: { type: Boolean, default: false },
    /** 详情是否已取到；未取到且不在加载中时显示空状态 */
    ready: { type: Boolean, default: false },
    emptyText: { type: String, default: '数据不存在或已删除' },
    /** 空状态第二行；无权限与不存在要给出不同的下一步，调用方按场景传 */
    emptyHint: { type: String, default: '' },
    height: { type: String, default: 'min(580px, calc(85dvh - 220px))' },
    /** 内容由表格撑满分区，不整体滚动；默认由内容自己撑高并滚动 */
    tableBody: { type: Boolean, default: false },
    onSelect: { type: Function as PropType<(key: string) => void>, required: true },
  },
  emits: ['update:modelValue'],
  setup(props, { slots, emit, expose }) {
    const contentRef = ref<HTMLElement>();

    expose({
      scrollToTop: () => contentRef.value?.scrollTo({ top: 0 }),
    });

    return () => {
      const activeSection = props.sections.find((section) => section.key === props.activeKey);
      return (
        <Dialog
          modelValue={props.modelValue}
          title={props.title}
          width={props.width}
          contentPadding="0"
          scrollable={false}
          onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
        >
          {{
            header: () => slots.header?.(),
            default: () => (
              <div class="flex min-h-0 overflow-hidden" style={{ height: props.height }}>
                <nav
                  class={cn(
                    'flex w-44 shrink-0 flex-col overflow-auto border-r border-border-light bg-background-subtle/40 p-3',
                    sectionNavClass,
                  )}
                >
                  <div class="flex flex-col gap-0.5">
                    {props.sections.map((section) => (
                      <Button
                        link
                        key={section.key}
                        class={cn(
                          sectionNavItemClass,
                          sectionNavButtonContentClass,
                          props.activeKey === section.key ? sectionNavItemActiveClass : sectionNavItemIdleClass,
                        )}
                        onClick={() => props.onSelect(section.key)}
                      >
                        <span class={sectionNavIconClass}>{h(section.icon)}</span>
                        <span>{section.label}</span>
                        {section.count !== undefined ? (
                          <span
                            class={cn(
                              sectionNavCountClass,
                              props.activeKey === section.key ? sectionNavCountActiveClass : sectionNavCountIdleClass,
                            )}
                          >
                            {section.count}
                          </span>
                        ) : null}
                      </Button>
                    ))}
                  </div>
                  {slots.navFooter ? (
                    <div class="mt-auto border-t border-border-light pt-2">{slots.navFooter()}</div>
                  ) : null}
                </nav>

                <div class="flex min-w-0 flex-1 flex-col">
                  <div class={sectionHeaderClass}>
                    <div class="min-w-0">
                      <div class="text-[14px] font-semibold leading-5 text-foreground-emphasis">
                        {activeSection?.label}
                      </div>
                      <div class={sectionDescClass}>{activeSection?.description}</div>
                    </div>
                    {slots.actions ? <div class="flex shrink-0 items-center gap-2">{slots.actions()}</div> : null}
                  </div>

                  <div
                    ref={contentRef}
                    v-loading={props.loading}
                    class={
                      props.tableBody
                        ? 'flex min-h-0 flex-1 flex-col px-6 py-5'
                        : 'min-h-0 flex-1 overflow-auto px-6 py-5'
                    }
                  >
                    {props.ready ? (
                      slots.default?.()
                    ) : !props.loading ? (
                      <div class="flex h-full items-center justify-center">
                        <EmptyState description={props.emptyText} hint={props.emptyHint} />
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            ),
            footer: slots.footer
              ? () => <div class="flex items-center justify-between gap-2">{slots.footer?.()}</div>
              : undefined,
          }}
        </Dialog>
      );
    };
  },
});
