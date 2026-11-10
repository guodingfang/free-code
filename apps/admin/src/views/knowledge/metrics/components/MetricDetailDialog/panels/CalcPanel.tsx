import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import CopyIcon from '~icons/lucide/copy';
import type { MetricDetail } from '@/api';
import { Button } from '@free-code/ui';
import { DetailInfoGrid } from '@/components/DetailInfo';
import { CALC_MODE_DESCRIPTION, CALC_MODE_LABEL, GRANULARITY_LABEL } from '../../../../constants';
import { copyIconButtonClass, detailPreClass, mutedClass, sectionTitleClass } from '../../../../styles';

export default defineComponent({
  name: 'MetricCalcPanel',
  props: {
    detail: { type: Object as PropType<MetricDetail>, required: true },
  },
  emits: ['copy', 'showDataSources'],
  setup(props, { emit }) {
    return () => {
      const detail = props.detail;
      const isRemote = detail.calcMode === 'remote';
      const formulaLabel = detail.calcMode === 'metric_service' ? '指标服务引用' : '公式 / 取值引用';
      return (
        <div class="flex flex-col gap-5">
          <div class="rounded-base border border-border-light bg-background-subtle/40 px-3.5 py-3">
            <div class="text-[13px] font-medium text-foreground-emphasis">
              {CALC_MODE_LABEL[detail.calcMode] || detail.calcMode}
            </div>
            <div class="mt-0.5 text-[12px] leading-5 text-foreground-secondary">
              {CALC_MODE_DESCRIPTION[detail.calcMode] || ''}
            </div>
          </div>

          <DetailInfoGrid
            items={[
              { label: '统计粒度', value: detail.granularity ? GRANULARITY_LABEL[detail.granularity] : '—' },
              { label: '单位', value: detail.unit || '—' },
            ]}
          />

          <section class="flex flex-col gap-2">
            <div class="flex items-center gap-2">
              <span class={sectionTitleClass}>{formulaLabel}</span>
              {detail.formulaRef ? (
                <Button
                  link
                  class={copyIconButtonClass}
                  title="复制公式"
                  onClick={() => emit('copy', detail.formulaRef, '公式')}
                >
                  <CopyIcon />
                </Button>
              ) : null}
            </div>
            {isRemote ? (
              <div class="flex flex-col items-start gap-2 rounded-base border border-dashed border-border-light bg-background-subtle/40 px-3.5 py-3">
                <span class="text-[12px] leading-5 text-foreground-secondary">
                  远程取数不保存公式，取数由数据源绑定决定。
                </span>
                <Button link type="primary" onClick={() => emit('showDataSources')}>
                  查看数据源绑定
                </Button>
              </div>
            ) : detail.formulaRef ? (
              <pre class={detailPreClass}>{detail.formulaRef}</pre>
            ) : (
              <span class={mutedClass}>未填写</span>
            )}
          </section>
        </div>
      );
    };
  },
});
