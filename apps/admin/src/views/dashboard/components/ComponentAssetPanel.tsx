import { computed, defineComponent } from 'vue';
import type { PropType } from 'vue';
import { useRouter } from 'vue-router';
import { ElTag } from 'element-plus';
import type { ComponentCategory, ComponentVO } from '@free-code/types';
import Blocks from '~icons/lucide/blocks';
import { RenderIcon } from '@free-code/icons';
import EmptyState from '@/components/EmptyState';
import { formatRelativeTime } from '@/utils/time';
import { cn } from '@/utils/cn';
import { COMPONENT_CATEGORY_LABEL, COMPONENT_CATEGORY_TAG } from '@/constants/component';
import PanelCard from './PanelCard';
import { formatNumber, percentageOf } from '../utils';
import {
  assetTotalClass,
  assetTotalLabelClass,
  assetTotalValueClass,
  categoryBarClass,
  categoryBarSegmentClass,
  listClass,
  listIconClass,
  listMetaClass,
  listRowClass,
  listSectionClass,
  listSectionTitleClass,
  listTimeClass,
  listTitleClass,
  miniStatClass,
  miniStatDotClass,
  miniStatGridClass,
  miniStatLabelClass,
  miniStatPercentClass,
  miniStatValueClass,
  miniStatValueRowClass,
  panelStackClass,
} from '../styles';

/** 类别顺序与组件管理的页签一致 */
const CATEGORY_ORDER: ComponentCategory[] = ['system', 'composite', 'business'];

/** 比例条与图例圆点：与组件列表的类别 Tag 同一套语义色 */
const CATEGORY_DOT: Record<ComponentCategory, string> = {
  system: 'bg-success',
  composite: 'bg-primary',
  business: 'bg-warning',
};

/** 后端还没补 `icon` 的存量组件按类别兜底，别在列表里显示成空白 */
const CATEGORY_FALLBACK_ICON: Record<ComponentCategory, string> = {
  system: 'lucide:box',
  composite: 'lucide:component',
  business: 'lucide:box',
};

/**
 * 组件资产：先给三类组件的数量和占比，再按接口默认的 `updatedAt` 倒序展示最近维护。
 * 列表接口不认 `status` 过滤（见 docs/AI后端需求与场景开通清单.md §1.1），这里不展示启停口径，避免数字失真。
 */
export default defineComponent({
  name: 'DashboardComponentAssetPanel',
  props: {
    counts: { type: Object as PropType<Record<ComponentCategory, number>>, required: true },
    components: { type: Array as PropType<ComponentVO[]>, default: () => [] },
    loading: { type: Boolean, default: false },
  },
  setup(props) {
    const router = useRouter();
    const total = computed(() =>
      CATEGORY_ORDER.reduce((sum, category) => sum + (Number(props.counts[category]) || 0), 0),
    );

    return () => (
      <PanelCard
        title="组件资产"
        desc="系统 / 组合 / 业务组件的构成与最近维护"
        icon={Blocks}
        actionText="组件管理"
        onAction={() => router.push('/admin/components')}
      >
        {props.loading ? null : total.value === 0 ? (
          <EmptyState description="暂无组件" hint="在组件管理里同步系统组件或新建组合组件" />
        ) : (
          <div class={panelStackClass}>
            <div>
              <div class={assetTotalClass}>
                <span class={assetTotalValueClass}>{formatNumber(total.value)}</span>
                <span class={assetTotalLabelClass}>个组件</span>
              </div>
              <div class={categoryBarClass} role="img" aria-label="组件类别分布">
                {CATEGORY_ORDER.map((category) => {
                  const count = Number(props.counts[category]) || 0;
                  return count > 0 ? (
                    <span
                      key={category}
                      class={cn(categoryBarSegmentClass, CATEGORY_DOT[category])}
                      style={{ width: `${(count / total.value) * 100}%` }}
                    />
                  ) : null;
                })}
              </div>
              <div class={cn(miniStatGridClass, 'mt-3')}>
                {CATEGORY_ORDER.map((category) => {
                  const count = Number(props.counts[category]) || 0;
                  return (
                    <div key={category} class={miniStatClass}>
                      <span class={miniStatLabelClass}>
                        <span class={cn(miniStatDotClass, CATEGORY_DOT[category])} />
                        {COMPONENT_CATEGORY_LABEL[category]}
                      </span>
                      <span class={miniStatValueRowClass}>
                        <span class={miniStatValueClass}>{formatNumber(count)}</span>
                        <span class={miniStatPercentClass}>{percentageOf(count, total.value)}%</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div class={listSectionClass}>
              <span class={listSectionTitleClass}>最近维护</span>
              {props.components.length ? (
                <div class={cn(listClass, 'gap-0.5')}>
                  {props.components.map((component) => (
                    <div key={component.id} class={listRowClass}>
                      <span class={listIconClass}>
                        <RenderIcon icon={component.icon || CATEGORY_FALLBACK_ICON[component.type]} size={13} />
                      </span>
                      <span class={listTitleClass} title={component.name}>
                        {component.name}
                      </span>
                      <ElTag class="shrink-0" size="small" type={COMPONENT_CATEGORY_TAG[component.type]}>
                        {COMPONENT_CATEGORY_LABEL[component.type]}
                      </ElTag>
                      <span class={cn(listMetaClass, 'hidden max-w-24 truncate md:inline')}>
                        {component.groupName || '未分组'}
                      </span>
                      <span class={cn(listTimeClass, 'w-18')} title={component.updatedAt}>
                        {formatRelativeTime(component.updatedAt)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState description="暂无维护记录" />
              )}
            </div>
          </div>
        )}
      </PanelCard>
    );
  },
});
