import { computed, defineComponent } from 'vue';
import type { PropType } from 'vue';
import { useRouter } from 'vue-router';
import { ElTag } from 'element-plus';
import BookMarked from '~icons/lucide/book-marked';
import FileText from '~icons/lucide/file-text';
import Gauge from '~icons/lucide/gauge';
import type { DocumentItem, MetricItem } from '@/api';
import EmptyState from '@/components/EmptyState';
import { formatRelativeTime } from '@/utils/time';
import { cn } from '@/utils/cn';
import { CALC_MODE_LABEL, DOC_TYPE_LABEL, DOC_TYPE_TAG, STATUS_LABEL, STATUS_TAG } from '@/views/knowledge/constants';
import PanelCard from './PanelCard';
import { formatNumber } from '../utils';
import {
  listClass,
  listIconClass,
  listMetaClass,
  listRowClass,
  listSectionClass,
  listSectionTitleClass,
  listTimeClass,
  listTitleClass,
  miniStatClass,
  miniStatGridClass,
  miniStatInteractiveClass,
  miniStatLabelClass,
  miniStatUnitClass,
  miniStatValueClass,
  miniStatValueRowClass,
  panelStackClass,
} from '../styles';

interface KnowledgeCounts {
  documents: number;
  metrics: number;
  pageIndex: number;
}

const KNOWLEDGE_TILES: Array<{ key: keyof KnowledgeCounts; label: string; unit: string; to: string }> = [
  { key: 'documents', label: '文档', unit: '篇', to: '/admin/knowledge/documents' },
  { key: 'metrics', label: '指标', unit: '个', to: '/admin/knowledge/metrics' },
  { key: 'pageIndex', label: '页面索引', unit: '个', to: '/admin/knowledge/page-index' },
];

/**
 * 知识库概览：文档 / 指标 / 页面索引三个口径，下面是按更新时间倒序的文档速览。
 * 三个口径各是独立接口，页面上只取 total（pageSize=1），成本可忽略。
 */
export default defineComponent({
  name: 'DashboardKnowledgePanel',
  props: {
    counts: { type: Object as PropType<KnowledgeCounts>, required: true },
    documents: { type: Array as PropType<DocumentItem[]>, default: () => [] },
    metrics: { type: Array as PropType<MetricItem[]>, default: () => [] },
    loading: { type: Boolean, default: false },
  },
  setup(props) {
    const router = useRouter();
    const total = computed(
      () =>
        (Number(props.counts.documents) || 0) +
        (Number(props.counts.metrics) || 0) +
        (Number(props.counts.pageIndex) || 0),
    );

    return () => (
      <PanelCard
        title="知识库"
        desc="文档、指标与页面索引的沉淀情况"
        icon={BookMarked}
        actionText="文档管理"
        onAction={() => router.push('/admin/knowledge/documents')}
      >
        {props.loading ? null : total.value === 0 && props.documents.length === 0 && props.metrics.length === 0 ? (
          <EmptyState description="暂无知识沉淀" hint="在文档管理中导入需求、设计或指标口径" />
        ) : (
          <div class={panelStackClass}>
            <div class={miniStatGridClass}>
              {KNOWLEDGE_TILES.map((tile) => (
                <button
                  key={tile.key}
                  type="button"
                  class={cn(miniStatClass, miniStatInteractiveClass)}
                  onClick={() => router.push(tile.to)}
                >
                  <span class={miniStatLabelClass}>{tile.label}</span>
                  <span class={miniStatValueRowClass}>
                    <span class={miniStatValueClass}>{formatNumber(Number(props.counts[tile.key]) || 0)}</span>
                    <span class={miniStatUnitClass}>{tile.unit}</span>
                  </span>
                </button>
              ))}
            </div>

            <div class={listSectionClass}>
              <span class={listSectionTitleClass}>文档速览</span>
              {props.documents.length ? (
                <div class={cn(listClass, 'gap-0.5')}>
                  {props.documents.map((document) => (
                    <div key={document.id} class={listRowClass}>
                      <span class={listIconClass}>
                        <FileText class="size-3.5" />
                      </span>
                      <span class={listTitleClass} title={document.title}>
                        {document.title}
                      </span>
                      <ElTag class="shrink-0" size="small" type={DOC_TYPE_TAG[document.docType] || 'info'}>
                        {DOC_TYPE_LABEL[document.docType] || document.docType}
                      </ElTag>
                      <ElTag class="shrink-0" size="small" type={STATUS_TAG[document.status] || 'info'}>
                        {STATUS_LABEL[document.status] || document.status}
                      </ElTag>
                      <span class={cn(listTimeClass, 'w-18')} title={document.updatedAt}>
                        {formatRelativeTime(document.updatedAt)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState description="暂无文档" />
              )}
            </div>

            <div class={listSectionClass}>
              <span class={listSectionTitleClass}>指标速览</span>
              {props.metrics.length ? (
                <div class={cn(listClass, 'gap-0.5')}>
                  {props.metrics.map((metric) => (
                    <div key={metric.id} class={listRowClass}>
                      <span class={listIconClass}>
                        <Gauge class="size-3.5" />
                      </span>
                      <span class={listTitleClass} title={metric.name}>
                        {metric.name}
                      </span>
                      <span class={cn(listMetaClass, 'hidden max-w-16 truncate md:inline')}>{metric.unit || '—'}</span>
                      <ElTag class="shrink-0" size="small" type="info">
                        {CALC_MODE_LABEL[metric.calcMode] || metric.calcMode}
                      </ElTag>
                      <span class={cn(listTimeClass, 'w-18')} title={metric.updatedAt}>
                        {formatRelativeTime(metric.updatedAt)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState description="暂无指标" />
              )}
            </div>
          </div>
        )}
      </PanelCard>
    );
  },
});
