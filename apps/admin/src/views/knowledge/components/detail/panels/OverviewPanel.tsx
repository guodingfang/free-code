import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElTag } from 'element-plus';
import type { ComponentCapabilityDetail } from '@/api';
import { DetailCopyValue, DetailInfoGrid, DetailStatGrid } from '@/components/DetailInfo';
import { COMPONENT_SOURCE_LABEL, COMPONENT_SOURCE_TAG, SCHEMA_SOURCE_LABEL } from '../../../constants';
import { mutedClass, sectionHintClass, sectionTitleClass, tagListClass } from '../../../styles';

export default defineComponent({
  name: 'ComponentOverviewPanel',
  props: {
    detail: { type: Object as PropType<ComponentCapabilityDetail>, required: true },
  },
  emits: ['copy'],
  setup(props, { emit }) {
    const renderLongText = (text?: string | null) => (
      <p class="m-0 whitespace-pre-wrap wrap-break-word rounded-base bg-background-subtle/40 px-3.5 py-3 text-[13px] leading-6 text-foreground">
        {text || '—'}
      </p>
    );

    return () => {
      const item = props.detail;
      return (
        <div class="flex flex-col gap-5">
          <DetailStatGrid
            items={[
              { label: '契约版本', value: item.schemaVersion || '—' },
              { label: '置信度', value: typeof item.confidence === 'number' ? item.confidence.toFixed(2) : '—' },
              { label: '子组件', value: item.childTypes?.length ?? 0 },
              { label: '同步时间', value: item.syncedAt || '—' },
            ]}
          />

          <section class="flex flex-col gap-2">
            <span class={sectionTitleClass}>语义描述</span>
            {renderLongText(item.semanticDesc)}
          </section>

          <section class="flex flex-col gap-2">
            <span class={sectionTitleClass}>适用场景</span>
            {renderLongText(item.useWhen)}
          </section>

          <section class="flex flex-col gap-2">
            <span class={sectionTitleClass}>组件信息</span>
            <DetailInfoGrid
              items={[
                {
                  label: '类型',
                  value: <DetailCopyValue value={item.type} onCopy={() => emit('copy')} />,
                },
                { label: '分组', value: item.groupName || '—' },
                {
                  label: '来源',
                  value: (
                    <ElTag size="small" type={COMPONENT_SOURCE_TAG[item.source] || 'info'}>
                      {COMPONENT_SOURCE_LABEL[item.source] || item.source || '—'}
                    </ElTag>
                  ),
                },
                { label: '契约来源', value: SCHEMA_SOURCE_LABEL[item.schemaSource || ''] || item.schemaSource || '—' },
                { label: '契约版本', value: item.schemaVersion || '—' },
                { label: '同步时间', value: item.syncedAt || '—' },
              ]}
            />
          </section>

          <section class="flex flex-col gap-2">
            <div class="flex items-center gap-2">
              <span class={sectionTitleClass}>子组件</span>
              <span class={sectionHintClass}>可作为子节点放入的组件类型</span>
            </div>
            {item.childTypes?.length ? (
              <div class={tagListClass}>
                {item.childTypes.map((child) => (
                  <ElTag key={child} size="small" type="info">
                    {child}
                  </ElTag>
                ))}
              </div>
            ) : (
              <span class={mutedClass}>无子组件限制</span>
            )}
          </section>
        </div>
      );
    };
  },
});
