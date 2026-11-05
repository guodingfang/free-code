import { computed, defineComponent, ref, watch } from 'vue';
import type { PropType } from 'vue';
import { ElEmpty, ElMessage, ElTag } from 'element-plus';
import CopyIcon from '~icons/lucide/copy';
import type { ModuleItem } from '@free-code/types';
import { Button, Dialog, copyText } from '@free-code/ui';
import { getPageIndexDetailApi, type PageIndexItem } from '@/api';
import { codeChipClass } from '@/style/detail-layout';
import {
  copyIconButtonClass,
  detailInfoGridClass,
  detailInfoItemClass,
  detailInfoLabelClass,
  detailInfoValueClass,
  detailStatClass,
  detailStatGridClass,
  detailStatLabelClass,
  detailStatValueClass,
  monoTruncateClass,
  mutedClass,
  sectionHintClass,
  sectionTitleClass,
  tagListClass,
} from '../../styles';

const INDEX_FIELDS: Array<{ key: keyof PageIndexItem; label: string; hint: string }> = [
  { key: 'elementTypes', label: '元素类型', hint: '页面用到的组件类型' },
  { key: 'apiCodes', label: '接口 code', hint: '页面接口的 code' },
  { key: 'dictTypes', label: '字典类型', hint: '引用的数据字典' },
  { key: 'variableCodes', label: '变量 code', hint: '页面变量' },
  { key: 'dataSourceCodes', label: '数据源 code', hint: '绑定的数据源' },
];

export default defineComponent({
  name: 'PageIndexDetailDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    pageId: { type: String, default: '' },
    modules: { type: Array as PropType<ModuleItem[]>, default: () => [] },
    rebuilding: { type: Boolean, default: false },
    /** 外部重建完成后 +1，让仍打开的详情重新取数 */
    refreshKey: { type: Number, default: 0 },
  },
  emits: ['update:modelValue', 'rebuild'],
  setup(props, { emit }) {
    const loading = ref(false);
    const detail = ref<PageIndexItem | null>(null);

    const title = computed(() => detail.value?.pageName || '页面索引详情');
    const moduleName = (id?: string | null) =>
      id ? props.modules.find((module) => module.id === id)?.name || id : '全局';
    const referenceCount = computed(() =>
      INDEX_FIELDS.reduce((sum, field) => sum + ((detail.value?.[field.key] as string[] | undefined)?.length ?? 0), 0),
    );

    const load = async () => {
      if (!props.pageId) return;
      loading.value = true;
      try {
        detail.value = await getPageIndexDetailApi(props.pageId);
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      } finally {
        loading.value = false;
      }
    };

    watch(
      () => [props.modelValue, props.pageId, props.refreshKey] as const,
      ([visible]) => {
        if (!visible || !props.pageId) return;
        detail.value = null;
        load();
      },
    );

    const copyValue = async (value: string, label: string) => {
      const copied = await copyText(value);
      if (copied) ElMessage.success(`${label}已复制`);
      else ElMessage.warning('复制失败，请手动选择');
    };

    const renderCopyable = (value?: string | null, label = '内容') => (
      <span class="inline-flex min-w-0 max-w-full items-center gap-1">
        <span class={monoTruncateClass} title={value || ''}>
          {value || '—'}
        </span>
        {value ? (
          <button type="button" class={copyIconButtonClass} title="复制" onClick={() => copyValue(value, label)}>
            <CopyIcon />
          </button>
        ) : null}
      </span>
    );

    const renderInfo = (label: string, value: any) => (
      <div class={detailInfoItemClass}>
        <span class={detailInfoLabelClass}>{label}</span>
        <div class={detailInfoValueClass}>{value}</div>
      </div>
    );

    const renderStat = (label: string, value: any) => (
      <div class={detailStatClass}>
        <span class={detailStatLabelClass}>{label}</span>
        <span class={detailStatValueClass} title={typeof value === 'string' ? value : undefined}>
          {value}
        </span>
      </div>
    );

    return () => (
      <Dialog
        modelValue={props.modelValue}
        title={title.value}
        width="880px"
        contentHeight="70vh"
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
      >
        {{
          header: () => (
            <div class="flex min-w-0 flex-col gap-1.5 pr-10">
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-[17px] font-semibold leading-6 text-foreground-emphasis">{title.value}</span>
                {detail.value ? (
                  <>
                    <ElTag size="small" type="info">
                      {moduleName(detail.value.moduleId)}
                    </ElTag>
                    {detail.value.publishedVersion == null ? (
                      <ElTag size="small" type="warning">
                        未发布
                      </ElTag>
                    ) : (
                      <ElTag size="small" type="success">
                        已发布 v{detail.value.publishedVersion}
                      </ElTag>
                    )}
                  </>
                ) : null}
              </div>
              {detail.value ? (
                <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-foreground-secondary">
                  <span class={codeChipClass}>{detail.value.pageId}</span>
                  <span>组件 {detail.value.componentCount ?? 0} 个</span>
                  <span>引用资源 {referenceCount.value} 项</span>
                  <span>最后索引 {detail.value.lastIndexedAt || '—'}</span>
                </div>
              ) : null}
            </div>
          ),
          default: () => (
            <div v-loading={loading.value} class="flex min-h-[300px] flex-col gap-5">
              {detail.value ? (
                <>
                  <div class={detailStatGridClass}>
                    {renderStat('组件数', detail.value.componentCount ?? 0)}
                    {renderStat(
                      '发布版本',
                      detail.value.publishedVersion == null ? '未发布' : `v${detail.value.publishedVersion}`,
                    )}
                    {renderStat('引用资源', referenceCount.value)}
                    {renderStat('最后索引', detail.value.lastIndexedAt || '—')}
                  </div>

                  <section class="flex flex-col gap-2">
                    <div class="flex items-center gap-2">
                      <span class={sectionTitleClass}>索引摘要</span>
                      <span class={sectionHintClass}>由页面 Schema 生成，供检索与 AI 上下文使用</span>
                    </div>
                    <p class="m-0 whitespace-pre-wrap wrap-break-word rounded-base bg-background-subtle/40 px-3.5 py-3 text-[13px] leading-6 text-foreground">
                      {detail.value.summary || '—'}
                    </p>
                  </section>

                  <section class="flex flex-col gap-2.5">
                    <div class="flex items-center gap-2">
                      <span class={sectionTitleClass}>引用资源</span>
                      <span class={sectionHintClass}>发布时从页面 Schema 抽取，草稿保存不会更新</span>
                    </div>
                    {INDEX_FIELDS.map((field) => {
                      const values = (detail.value?.[field.key] as string[] | undefined) ?? [];
                      return (
                        <div key={field.key} class="flex items-start gap-3">
                          <span class="w-20 shrink-0 pt-0.5 text-[12px] leading-5 text-foreground-secondary">
                            {field.label}
                          </span>
                          {values.length ? (
                            <div class={tagListClass}>
                              {values.map((value) => (
                                <ElTag key={value} size="small" type="info">
                                  {value}
                                </ElTag>
                              ))}
                            </div>
                          ) : (
                            <span class={mutedClass}>{field.hint}：无</span>
                          )}
                        </div>
                      );
                    })}
                  </section>

                  <section class="flex flex-col gap-2">
                    <span class={sectionTitleClass}>索引信息</span>
                    <div class={detailInfoGridClass}>
                      {renderInfo('页面 ID', renderCopyable(detail.value.pageId, '页面 ID'))}
                      {renderInfo('模块', moduleName(detail.value.moduleId))}
                      {renderInfo(
                        '发布版本',
                        detail.value.publishedVersion == null ? '—' : `v${detail.value.publishedVersion}`,
                      )}
                      {renderInfo('schema 哈希', renderCopyable(detail.value.schemaHash, 'schema 哈希'))}
                      {renderInfo('最后索引', detail.value.lastIndexedAt || '—')}
                      {renderInfo('索引 ID', renderCopyable(detail.value.id, '索引 ID'))}
                    </div>
                  </section>
                </>
              ) : !loading.value ? (
                <div class="flex flex-1 items-center justify-center">
                  <ElEmpty description="页面索引不存在" />
                </div>
              ) : null}
            </div>
          ),
          footer: () => (
            <div class="flex items-center justify-end gap-2">
              <Button plain loading={props.rebuilding} disabled={!detail.value} onClick={() => emit('rebuild', true)}>
                强制重建
              </Button>
              <Button
                type="primary"
                plain
                loading={props.rebuilding}
                disabled={!detail.value}
                onClick={() => emit('rebuild', false)}
              >
                重建索引
              </Button>
            </div>
          ),
        }}
      </Dialog>
    );
  },
});
