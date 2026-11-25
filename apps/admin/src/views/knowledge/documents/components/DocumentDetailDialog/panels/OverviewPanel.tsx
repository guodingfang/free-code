import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElTag } from 'element-plus';
import type { DocumentDetail } from '@/api';
import { codeChipClass } from '@/style/detail-layout';
import { cn } from '@/utils/cn';
import {
  DOC_TYPE_LABEL,
  DOC_TYPE_TAG,
  INGEST_STATUS_LABEL,
  INGEST_STATUS_TAG,
  SENSITIVITY_LABEL,
  SENSITIVITY_TAG,
  SOURCE_TYPE_LABEL,
  SOURCE_TYPE_TAG,
  STATUS_LABEL,
  STATUS_TAG,
} from '../../../../constants';
import { sectionTitleClass, tagListClass } from '../../../../styles';

/** 只读信息项：标签与值同一行，列内左对齐成一条线，比「标签在上」矮一半也好扫读 */
const renderInfoItem = (label: string, value: any, options: { mono?: boolean } = {}) => (
  <div class="flex min-w-0 items-baseline gap-2">
    <span class="w-14 shrink-0 text-[12px] leading-5 text-foreground-secondary">{label}</span>
    <div
      class={cn(
        'min-w-0 flex-1 text-[13px] leading-5 text-foreground-emphasis',
        options.mono ? 'truncate font-mono text-[12px]' : '',
      )}
      title={options.mono && typeof value === 'string' ? value : undefined}
    >
      {value}
    </div>
  </div>
);

const renderStatTile = (label: string, value: any) => (
  <div class="flex flex-col gap-0.5 rounded-base bg-background-subtle/60 px-3.5 py-3">
    <span class="text-[11px] leading-4 text-foreground-secondary">{label}</span>
    <span class="text-[18px] font-semibold leading-6 text-foreground-emphasis tabular-nums">{value}</span>
  </div>
);

export default defineComponent({
  name: 'DocumentOverviewPanel',
  props: {
    detail: { type: Object as PropType<DocumentDetail>, required: true },
    moduleName: { type: Function as PropType<(id: string | null | undefined) => string>, required: true },
    sourceDetail: { type: String, default: '' },
    isOcr: { type: Boolean, default: false },
    pageCount: { type: Number, default: undefined },
  },
  setup(props) {
    return () => {
      const current = props.detail.currentVersion;
      return (
        <div class="flex flex-col gap-5">
          <section class="flex flex-col gap-3">
            <span class={sectionTitleClass}>文档信息</span>
            <div class="grid grid-cols-3 gap-x-8 gap-y-3">
              {renderInfoItem('编码', props.detail.code, { mono: true })}
              {renderInfoItem(
                '类型',
                <ElTag size="small" type={DOC_TYPE_TAG[props.detail.docType] || 'info'}>
                  {DOC_TYPE_LABEL[props.detail.docType] || props.detail.docType}
                </ElTag>,
              )}
              {renderInfoItem(
                '状态',
                <ElTag size="small" type={STATUS_TAG[props.detail.status] || 'info'}>
                  {STATUS_LABEL[props.detail.status] || props.detail.status}
                </ElTag>,
              )}
              {renderInfoItem(
                '密级',
                <ElTag size="small" type={SENSITIVITY_TAG[props.detail.sensitivity] || 'info'}>
                  {SENSITIVITY_LABEL[props.detail.sensitivity] || props.detail.sensitivity}
                </ElTag>,
              )}
              {renderInfoItem('归属模块', props.moduleName(props.detail.moduleId))}
              {renderInfoItem(
                '来源',
                <span class="inline-flex min-w-0 items-center gap-1.5">
                  <ElTag size="small" type={SOURCE_TYPE_TAG[props.detail.sourceType] || 'info'}>
                    {SOURCE_TYPE_LABEL[props.detail.sourceType] || props.detail.sourceType || '—'}
                  </ElTag>
                  {props.sourceDetail ? (
                    <span class="min-w-0 truncate" title={props.sourceDetail}>
                      {props.sourceDetail}
                    </span>
                  ) : null}
                </span>,
              )}
              {props.detail.sourceVersion
                ? renderInfoItem('来源版本', props.detail.sourceVersion, { mono: true })
                : null}
              {props.isOcr ? renderInfoItem('解析方式', 'OCR 文字识别（无布局信息）') : null}
              {props.pageCount != null ? renderInfoItem('页数', `${props.pageCount} 页`) : null}
              {renderInfoItem('负责人', props.detail.ownerName || '—')}
              {renderInfoItem('创建时间', props.detail.createdAt)}
              {renderInfoItem('更新时间', props.detail.updatedAt)}
              {renderInfoItem(
                '标签',
                props.detail.tags?.length ? (
                  <div class={tagListClass}>
                    {props.detail.tags.map((tag) => (
                      <ElTag key={tag} size="small" type="info">
                        {tag}
                      </ElTag>
                    ))}
                  </div>
                ) : (
                  '—'
                ),
              )}
            </div>
          </section>

          <div class="border-t border-border-light" />

          <section class="flex flex-col gap-3">
            <div class="flex items-center gap-2">
              <span class={sectionTitleClass}>当前版本</span>
              <span class={codeChipClass}>v{current?.version}</span>
            </div>
            <div class="grid grid-cols-4 gap-2.5">
              {renderStatTile('字符数', current?.charCount?.toLocaleString() ?? '—')}
              {renderStatTile('切块数', current?.chunkCount ?? '—')}
              {renderStatTile('标题数', current?.headingCount ?? '—')}
              {renderStatTile(
                '切块状态',
                <ElTag size="small" type={INGEST_STATUS_TAG[current?.ingestStatus || ''] || 'info'}>
                  {INGEST_STATUS_LABEL[current?.ingestStatus || ''] || current?.ingestStatus}
                </ElTag>,
              )}
            </div>
            {current?.errorMessage ? (
              <div class="rounded-base border border-danger/30 bg-danger/10 px-3 py-2 text-[12px] leading-5 text-danger">
                切块失败：{current.errorMessage}
              </div>
            ) : null}
          </section>
        </div>
      );
    };
  },
});
