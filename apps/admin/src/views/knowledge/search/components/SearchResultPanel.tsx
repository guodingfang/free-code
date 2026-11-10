import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElAlert, ElTag } from 'element-plus';
import { Search } from '@element-plus/icons-vue';
import LucideSearch from '~icons/lucide/search';
import type { SearchHit, SearchResult } from '@/api';
import { Button } from '@free-code/ui';
import EmptyState from '@/components/EmptyState';
import { mutedClass } from '@/components/list';
import {
  CHUNK_TYPE_LABEL,
  CHUNK_TYPE_TAG,
  SENSITIVITY_LABEL,
  SENSITIVITY_TAG,
  SEARCH_MODE_LABEL,
} from '../../constants';
import { rankBadgeClass, resultCardClass, sectionHintClass, sectionTitleClass } from '../../styles';
import { splitHighlights } from '../../utils';
import { HYBRID_CANDIDATE_LIMIT, searchTotalLabel } from '../constants';

/** 检索结果区：空态、降级提示、命中卡片与引用依据；命中详情由父级打开 */
export default defineComponent({
  name: 'KnowledgeSearchResult',
  props: {
    searched: { type: Boolean, default: false },
    result: { type: Object as PropType<SearchResult | null>, default: null },
    canSearch: { type: Boolean, default: false },
    query: { type: String, default: '' },
    page: { type: Number, default: 1 },
    activeFilters: { type: Array as PropType<string[]>, default: () => [] },
  },
  emits: ['openHit', 'openDocument'],
  setup(props, { emit }) {
    const renderSnippet = (hit: SearchHit) => (
      <p class="m-0 whitespace-pre-wrap wrap-break-word text-[13px] leading-6 text-foreground">
        {splitHighlights(hit.snippet, hit.highlights).map((segment, index) =>
          segment.hit ? (
            <mark key={index} class="rounded-xs bg-warning/25 px-0.5 text-foreground-emphasis">
              {segment.text}
            </mark>
          ) : (
            <span key={index}>{segment.text}</span>
          ),
        )}
      </p>
    );

    const renderHit = (hit: SearchHit, index: number) => (
      <div key={hit.chunkId} class={resultCardClass}>
        <div class="mb-1.5 flex flex-wrap items-center gap-2">
          <span class={rankBadgeClass}>{index + 1}</span>
          <Button
            link
            type="primary"
            class="h-auto! border-0! bg-transparent! p-0! text-[13px]! font-semibold! text-primary! hover:text-primary! hover:underline"
            onClick={() => emit('openHit', hit.documentId)}
          >
            {hit.documentTitle}
          </Button>
          <ElTag size="small" type={CHUNK_TYPE_TAG[hit.chunkType] || 'info'}>
            {CHUNK_TYPE_LABEL[hit.chunkType] || hit.chunkType}
          </ElTag>
          <ElTag size="small" type={SENSITIVITY_TAG[hit.sensitivity] || 'info'}>
            {SENSITIVITY_LABEL[hit.sensitivity] || hit.sensitivity}
          </ElTag>
          <span class={mutedClass}>
            {hit.documentCode} · v{hit.version} · #{hit.chunkNo}
          </span>
          <span class="flex-1" />
          <span class={mutedClass}>score {hit.score?.toFixed?.(4) ?? hit.score}</span>
        </div>
        {hit.headingPath ? <div class="mb-1 text-[11px] text-foreground-secondary">{hit.headingPath}</div> : null}
        {renderSnippet(hit)}
        <div class="mt-2 flex flex-wrap items-center gap-2">
          {hit.metricCodes?.map((code) => (
            <ElTag key={code} size="small" type="warning">
              {code}
            </ElTag>
          ))}
          <span class="flex-1" />
          <Button size="small" link type="primary" onClick={() => emit('openHit', hit.documentId)}>
            <Search />
            查看文档
          </Button>
        </div>
      </div>
    );

    return () => {
      if (!props.searched) {
        return (
          <div class="flex h-full flex-col items-center justify-center gap-3 text-center">
            <div class="flex size-12 items-center justify-center rounded-xl bg-linear-to-br from-primary/20 to-primary/5 text-primary ring-1 ring-primary/15">
              <LucideSearch class="text-[22px]" />
            </div>
            <div class="text-[14px] font-medium text-foreground-emphasis">检索需求文档、指标与验收口径</div>
            <div class="max-w-md text-[12px] leading-5 text-foreground-secondary">
              输入自然语言问题或关键词；命中结果会显示来源文档、切块类型与高亮片段，可再用模块 / 密级 /
              切块类型收窄范围。
            </div>
          </div>
        );
      }

      const result = props.result;
      if (!result) {
        return (
          <div class="flex h-full items-center justify-center">
            <EmptyState
              description={props.canSearch ? '没有命中结果' : '请输入检索内容'}
              hint={props.canSearch ? '试试更短的关键词，或放宽密级 / 切块类型筛选' : ''}
            />
          </div>
        );
      }

      const totalLabel = searchTotalLabel(result.mode);
      const semanticUsed = result.mode === 'hybrid' && result.vectorUsed === true;
      const hitKeywordsOnly = result.mode === 'hybrid' && result.vectorUsed !== true;

      return (
        <>
          {result.fallback ? (
            <ElAlert
              class="mb-3"
              type={hitKeywordsOnly ? 'info' : 'warning'}
              show-icon
              closable={false}
              title={hitKeywordsOnly ? '语义检索不可用，已退回关键词' : '本次结果存在降级'}
              description={
                hitKeywordsOnly
                  ? 'embedding 服务未就绪时只按关键词召回，排序与相关性可能偏低；可联系管理员检查向量化配置。'
                  : '后端返回 fallback=true，结果来自关键词兜底或为空，排序与相关性可能不准。'
              }
            />
          ) : null}

          <div class="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <span class="text-[12px] text-foreground-secondary">
              查询「
              <span class="font-medium text-foreground-emphasis">{result.query || props.query}</span>」
            </span>
            <span class="text-[12px] text-foreground-secondary">
              {totalLabel} <span class="font-medium text-foreground-emphasis">{result.total}</span> 条
            </span>
            <ElTag size="small" type="info">
              模式：{SEARCH_MODE_LABEL[result.mode] || result.mode || '—'}
            </ElTag>
            {result.mode === 'hybrid' ? (
              <ElTag size="small" type={semanticUsed ? 'success' : 'info'}>
                {semanticUsed ? '语义召回' : '关键词兜底'}
              </ElTag>
            ) : null}
            <span class={mutedClass}>第 {props.page} 页</span>
            {props.activeFilters.map((label) => (
              <ElTag key={label} size="small" type="info">
                {label}
              </ElTag>
            ))}
          </div>

          {result.mode === 'hybrid' && result.total >= HYBRID_CANDIDATE_LIMIT ? (
            <div class="mb-3 text-[12px] leading-5 text-foreground-secondary">
              混合检索最多返回 {HYBRID_CANDIDATE_LIMIT} 条融合候选，已展示最相关结果；需要全量命中请切换关键词模式。
            </div>
          ) : null}

          {result.list.length ? (
            <div class="flex flex-col gap-3">{result.list.map((hit, index) => renderHit(hit, index))}</div>
          ) : (
            <EmptyState description="没有命中任何切块" hint="试试更短的关键词，或放宽密级 / 切块类型筛选" />
          )}

          {result.citations?.length ? (
            <div class="mt-4">
              <div class="mb-2 flex items-center gap-2">
                <span class={sectionTitleClass}>引用依据 ({result.citations.length})</span>
                <span class={sectionHintClass}>后端给出的核对片段，可能和命中结果重复</span>
              </div>
              <div class="flex flex-col gap-2">
                {result.citations.map((citation, index) => (
                  <div key={`${citation.chunkId}-${index}`} class="rounded-base border border-border-light px-3 py-2">
                    <div class="mb-1 flex flex-wrap items-center gap-2">
                      <span class="text-[12px] font-medium text-foreground-emphasis">{citation.documentTitle}</span>
                      <span class={mutedClass}>
                        v{citation.version} · {citation.chunkId}
                      </span>
                      <span class="flex-1" />
                      <Button
                        size="small"
                        link
                        type="primary"
                        onClick={() => emit('openDocument', citation.documentId)}
                      >
                        打开文档
                      </Button>
                    </div>
                    {citation.headingPath ? (
                      <div class="mb-1 text-[11px] text-foreground-secondary">{citation.headingPath}</div>
                    ) : null}
                    <p class="m-0 whitespace-pre-wrap wrap-break-word text-[12px] leading-5 text-foreground">
                      {citation.snippet}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </>
      );
    };
  },
});
