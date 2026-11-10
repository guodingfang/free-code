import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElTag } from 'element-plus';
import type { MetricDetail } from '@/api';
import { DetailCopyValue, DetailInfoGrid, DetailStatGrid } from '@/components/DetailInfo';
import { CALC_MODE_LABEL, GRANULARITY_LABEL } from '../../../../constants';
import { mutedClass, sectionHintClass, sectionTitleClass, tagListClass } from '../../../../styles';

export default defineComponent({
  name: 'MetricOverviewPanel',
  props: {
    detail: { type: Object as PropType<MetricDetail>, required: true },
    moduleName: { type: Function as PropType<(id: string | null | undefined) => string>, required: true },
    dataSourceCount: { type: Number, default: 0 },
    documentCount: { type: Number, default: 0 },
    fieldMappingCount: { type: Number, default: 0 },
    staleCount: { type: Number, default: 0 },
  },
  emits: ['copy'],
  setup(props, { emit }) {
    return () => (
      <div class="flex flex-col gap-5">
        <DetailStatGrid
          items={[
            { label: '数据源绑定', value: props.dataSourceCount },
            { label: '关联文档', value: props.documentCount },
            { label: '维度', value: props.detail.dimensions?.length ?? 0 },
            { label: '字段映射', value: props.fieldMappingCount },
          ]}
        />

        {props.staleCount ? (
          <div class="rounded-base border border-warning/30 bg-warning/10 px-3 py-2 text-[12px] leading-5 text-warning">
            {props.staleCount} 条关联已失效：目标被删除或不可达，可在对应分区解除后重新建立。
          </div>
        ) : null}

        <section class="flex flex-col gap-2">
          <span class={sectionTitleClass}>指标定义</span>
          <div class="rounded-base border border-border-light bg-background-subtle/40 px-3.5 py-3 text-[13px] leading-6 whitespace-pre-wrap wrap-break-word text-foreground">
            {props.detail.definition || '未填写定义'}
          </div>
        </section>

        <div class="border-t border-border-light" />

        <section class="flex flex-col gap-3">
          <span class={sectionTitleClass}>基础信息</span>
          <DetailInfoGrid
            items={[
              {
                label: '编码',
                value: (
                  <DetailCopyValue value={props.detail.code} onCopy={(value: string) => emit('copy', value, '编码')} />
                ),
              },
              { label: '计算方式', value: CALC_MODE_LABEL[props.detail.calcMode] || props.detail.calcMode },
              { label: '单位', value: props.detail.unit || '—' },
              {
                label: '统计粒度',
                value: props.detail.granularity ? GRANULARITY_LABEL[props.detail.granularity] : '—',
              },
              { label: '归属模块', value: props.moduleName(props.detail.moduleId) },
              { label: '负责人', value: props.detail.ownerName || '—' },
              { label: '创建时间', value: props.detail.createdAt },
              { label: '更新时间', value: props.detail.updatedAt },
            ]}
          />
          <div class="flex flex-col gap-1.5">
            <span class={sectionHintClass}>维度</span>
            {props.detail.dimensions?.length ? (
              <div class={tagListClass}>
                {props.detail.dimensions.map((dimension) => (
                  <ElTag key={dimension} size="small" type="info">
                    {dimension}
                  </ElTag>
                ))}
              </div>
            ) : (
              <span class={mutedClass}>未设置维度</span>
            )}
          </div>
        </section>
      </div>
    );
  },
});
