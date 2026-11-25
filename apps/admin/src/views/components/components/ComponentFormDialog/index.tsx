import { computed, defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElTag } from 'element-plus';
import Boxes from '~icons/lucide/boxes';
import type { ComponentCategory, ComponentVO } from '@free-code/types';
import { Button, Card, Dialog } from '@free-code/ui';
import DetailSectionNav from '@/components/DetailSectionNav';
import { cn } from '@/utils/cn';
import {
  codeChipClass,
  footerClass,
  panelClass,
  sectionDescClass,
  sectionHeaderClass,
  sectionTitleClass,
  surfaceCardClass,
} from '@/style/detail-layout';
import { CATEGORY_LABEL, CATEGORY_TAG, STATUS_LABEL, STATUS_TAG } from '../../constants';
import { useComponentForm } from './composables/useComponentForm';
import type { SectionKey } from './constants';
import BasicPanel from './panels/BasicPanel';
import ChildTypesPanel from './panels/ChildTypesPanel';
import DescriptorPanel from './panels/DescriptorPanel';

/** 组件编辑弹窗：左侧分区导航 + 右侧面板（对齐模块详情 / 页面详情）；Schema 只读 */
export default defineComponent({
  name: 'ComponentFormDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    category: { type: String as PropType<ComponentCategory>, required: true },
    component: { type: Object as () => ComponentVO | null, default: null },
  },
  emits: ['update:modelValue', 'saved'],
  setup(props, { emit }) {
    const state = useComponentForm({
      visible: () => props.modelValue,
      category: () => props.category,
      component: () => props.component,
      onSaved: () => emit('saved'),
      onClose: () => emit('update:modelValue', false),
    });

    const activeSectionDef = computed(
      () =>
        state.sections.value.find((section) => section.key === state.activeSection.value) || state.sections.value[0],
    );

    return () => {
      const component = props.component;
      return (
        <Dialog
          modelValue={props.modelValue}
          onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
          width="1000px"
          autoHeight
          align-center
          scrollable={false}
          contentPadding="0"
          closeOnClickModal={false}
          v-slots={{
            header: ({ titleId }: { titleId: string }) => (
              <div class="flex min-w-0 items-center gap-3.5 pr-9">
                <div class="flex size-11 shrink-0 items-center justify-center rounded-lg border border-primary/30 bg-linear-to-br from-primary/25 to-primary/10 text-[20px] text-primary">
                  <Boxes />
                </div>
                <div class="flex min-w-0 flex-1 flex-col gap-1">
                  <div class="flex min-w-0 flex-wrap items-center gap-2">
                    <span id={titleId} class="truncate text-[17px] font-semibold leading-6 text-foreground-emphasis">
                      {state.form.name.trim() || '未命名组件'}
                    </span>
                    <ElTag size="small" type={CATEGORY_TAG[props.category]}>
                      {CATEGORY_LABEL[props.category]}
                    </ElTag>
                    <ElTag size="small" type={STATUS_TAG[state.form.status]}>
                      {STATUS_LABEL[state.form.status]}
                    </ElTag>
                  </div>
                  <div class="flex flex-wrap items-center gap-3">
                    <span class={codeChipClass}>{state.form.code || '—'}</span>
                    <span class="text-xs text-foreground-secondary">作者 {component?.author || '—'}</span>
                    <span class="text-xs text-foreground-secondary">更新于 {component?.updatedAt || '—'}</span>
                  </div>
                </div>
              </div>
            ),
            default: () => (
              <div class="flex min-h-0 gap-3" style={{ height: '60vh' }}>
                <DetailSectionNav
                  sections={state.sections.value}
                  activeTab={state.activeSection.value}
                  onSelect={(key: string) => {
                    state.activeSection.value = key as SectionKey;
                  }}
                />
                <Card padding="0" class={cn(surfaceCardClass, 'flex-1 min-w-0')}>
                  <div class={panelClass}>
                    <div class={sectionHeaderClass}>
                      <div>
                        <div class={sectionTitleClass}>{activeSectionDef.value.label}</div>
                        <div class={sectionDescClass}>{activeSectionDef.value.description}</div>
                      </div>
                    </div>
                    {state.activeSection.value === 'childTypes' ? (
                      <ChildTypesPanel model={state.form} savedChildTypes={props.component?.childTypes || []} />
                    ) : state.activeSection.value === 'descriptor' ? (
                      <DescriptorPanel
                        schema={state.schemaData.value}
                        loading={state.detailLoading.value}
                        isSystemLike={state.isSystemLike.value}
                        componentId={props.component?.id || ''}
                      />
                    ) : (
                      <BasicPanel form={state.form} />
                    )}
                    <div class={footerClass}>
                      <Button onClick={() => emit('update:modelValue', false)}>取消</Button>
                      <Button type="primary" loading={state.submitting.value} onClick={state.submit}>
                        保存
                      </Button>
                    </div>
                  </div>
                </Card>
              </div>
            ),
          }}
        />
      );
    };
  },
});
