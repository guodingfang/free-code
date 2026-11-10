import { defineComponent } from 'vue';
import { ElTag } from 'element-plus';
import DetailDialog from '@/components/DetailDialog';
import { codeChipClass } from '@/style/detail-layout';
import { COMPONENT_SOURCE_LABEL, COMPONENT_SOURCE_TAG, SCHEMA_SOURCE_LABEL } from '../../constants';
import { useComponentDetail } from './composables/useComponentDetail';
import type { ComponentSectionKey } from './constants';
import JsonPanel from './panels/JsonPanel';
import OverviewPanel from './panels/OverviewPanel';
import PropsPanel from './panels/PropsPanel';

export default defineComponent({
  name: 'ComponentDetailDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    componentType: { type: String, default: '' },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const state = useComponentDetail({
      visible: () => props.modelValue,
      componentType: () => props.componentType,
    });

    const renderBody = () => {
      const item = state.detail.value;
      if (!item) return null;
      switch (state.activeSection.value) {
        case 'overview':
          return <OverviewPanel detail={item} onCopy={state.copyType} />;
        case 'props':
          return (
            <PropsPanel
              rows={state.filteredPropRows.value}
              total={state.propRows.value.length}
              keyword={state.propKeyword.value}
              bindingOnly={state.bindingOnly.value}
              onUpdate:keyword={(value: string) => {
                state.propKeyword.value = value;
              }}
              onUpdate:bindingOnly={(value: boolean) => {
                state.bindingOnly.value = value;
              }}
            />
          );
        case 'events':
          return <JsonPanel value={item.eventsSchema} emptyText="暂无事件契约" />;
        case 'slots':
          return <JsonPanel value={item.slotsSchema} emptyText="暂无插槽契约" />;
        case 'binding':
          return <JsonPanel value={item.bindingSchema} emptyText="暂无数据绑定契约" />;
        case 'style':
          return <JsonPanel value={item.styleDefaults} emptyText="暂无默认样式" />;
        case 'examples':
          return <JsonPanel value={item.examples} emptyText="暂无示例" />;
        default:
          return null;
      }
    };

    return () => (
      <DetailDialog
        modelValue={props.modelValue}
        title={state.title.value}
        sections={state.sections.value}
        activeKey={state.activeSection.value}
        loading={state.loading.value}
        ready={Boolean(state.detail.value)}
        emptyText="组件契约不存在"
        height="min(560px, calc(85dvh - 220px))"
        onSelect={(key) => {
          state.activeSection.value = key as ComponentSectionKey;
        }}
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
      >
        {{
          header: () => (
            <div class="flex min-w-0 flex-col gap-1.5 pr-10">
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-[17px] font-semibold leading-6 text-foreground-emphasis">{state.title.value}</span>
                {state.detail.value ? (
                  <>
                    <ElTag size="small" type={COMPONENT_SOURCE_TAG[state.detail.value.source] || 'info'}>
                      {COMPONENT_SOURCE_LABEL[state.detail.value.source] || state.detail.value.source}
                    </ElTag>
                    {state.detail.value.schemaSource ? (
                      <ElTag size="small" type={state.detail.value.schemaSource === 'derived' ? 'warning' : 'success'}>
                        {SCHEMA_SOURCE_LABEL[state.detail.value.schemaSource] || state.detail.value.schemaSource}
                      </ElTag>
                    ) : null}
                  </>
                ) : null}
              </div>
              {state.detail.value ? (
                <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-foreground-secondary">
                  <span class={codeChipClass}>{state.detail.value.type}</span>
                  {state.detail.value.groupName ? <span>分组：{state.detail.value.groupName}</span> : null}
                  <span>契约 {state.detail.value.schemaVersion || '—'}</span>
                  {typeof state.detail.value.confidence === 'number' ? (
                    <span>置信度 {state.detail.value.confidence.toFixed(2)}</span>
                  ) : null}
                </div>
              ) : null}
            </div>
          ),
          default: () => renderBody(),
        }}
      </DetailDialog>
    );
  },
});
