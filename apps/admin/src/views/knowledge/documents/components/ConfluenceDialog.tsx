import { computed, defineComponent, onUnmounted, reactive, ref, watch } from 'vue';
import type { PropType } from 'vue';
import { ElAlert, ElInput, ElInputNumber, ElMessage, ElOption, ElSelect, ElSwitch, ElTag } from 'element-plus';
import LoaderCircle from '~icons/lucide/loader-circle';
import type { ModuleItem } from '@free-code/types';
import { ApiError } from '@free-code/utils';
import { Button, Dialog } from '@free-code/ui';
import {
  importConfluencePageApi,
  isConfluenceConflictError,
  isConfluenceUnavailableError,
  syncConfluenceSpaceApi,
  type ConfluenceSyncResult,
  type KnowledgeDocType,
  type KnowledgeSensitivity,
} from '@/api';
import { cn } from '@/utils/cn';
import { DOC_TYPE_LABEL, DOC_TYPE_OPTIONS, SENSITIVITY_LABEL, SENSITIVITY_OPTIONS } from '../../constants';
import {
  fieldHintClass,
  formGridClass,
  mutedClass,
  sectionTitleClass,
  segmentGroupClass,
  segmentItemActiveClass,
  segmentItemClass,
  segmentItemIdleClass,
} from '../../styles';
import Field from '../../components/Field';
import {
  CONFLUENCE_UNAVAILABLE_HINT,
  confluenceAllowedHosts,
  markConfluenceUnavailable,
} from '../../confluenceAvailability';
import { announceImportResult } from '../importResult';
import { describeKnowledgeError } from '../requestError';

type ConfluenceMode = 'page' | 'space';

const SPACE_KEY_PATTERN = /^[A-Za-z0-9_~.-]{1,64}$/;

const formatElapsed = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/** Confluence 单页导入与空间同步：空间同步是同步接口，可能跑几分钟，期间锁住弹窗 */
export default defineComponent({
  name: 'ConfluenceDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    modules: { type: Array as PropType<ModuleItem[]>, default: () => [] },
    tagOptions: { type: Array as PropType<string[]>, default: () => [] },
  },
  emits: ['update:modelValue', 'saved'],
  setup(props, { emit }) {
    const mode = ref<ConfluenceMode>('page');
    const submitting = ref(false);
    const syncing = ref(false);
    const syncConflict = ref(false);
    const errorText = ref('');
    const result = ref<ConfluenceSyncResult | null>(null);
    const elapsed = ref(0);
    /** 当前请求携带的 start，用于同步中提示是「从头」还是「续扫」 */
    const activeStart = ref(0);

    const form = reactive({
      pageId: '',
      pageUrl: '',
      spaceKey: '',
      label: '',
      limit: 50,
      moduleId: '',
      docType: 'requirement' as KnowledgeDocType,
      tags: [] as string[],
      sensitivity: 'internal' as KnowledgeSensitivity,
      failFast: false,
      archiveMissing: false,
    });

    const busy = computed(() => submitting.value || syncing.value);

    watch(
      () => props.modelValue,
      (visible) => {
        if (!visible) return;
        mode.value = 'page';
        submitting.value = false;
        syncing.value = false;
        syncConflict.value = false;
        errorText.value = '';
        result.value = null;
        elapsed.value = 0;
        activeStart.value = 0;
        form.pageId = '';
        form.pageUrl = '';
        form.spaceKey = '';
        form.label = '';
        form.limit = 50;
        form.moduleId = '';
        form.docType = 'requirement';
        form.tags = [];
        form.sensitivity = 'internal';
        form.failFast = false;
        form.archiveMissing = false;
      },
    );

    // 1103 只和当前空间有关：改了 spaceKey 就允许重试，不必重开弹窗
    watch(
      () => form.spaceKey,
      () => {
        syncConflict.value = false;
      },
    );

    let elapsedTimer: number | undefined;
    const startTimer = () => {
      stopTimer();
      elapsed.value = 0;
      elapsedTimer = window.setInterval(() => {
        elapsed.value += 1;
      }, 1000);
    };
    const stopTimer = () => {
      if (elapsedTimer !== undefined) {
        window.clearInterval(elapsedTimer);
        elapsedTimer = undefined;
      }
    };
    onUnmounted(stopTimer);

    const normalizeTags = () => [...new Set(form.tags.map((tag) => tag.trim()).filter(Boolean))];

    /** 只做前置提示，不拦截提交：最终判定仍以服务端 1001 为准 */
    const pageUrlHostWarning = computed(() => {
      const raw = form.pageUrl.trim();
      if (!raw || !confluenceAllowedHosts.value.length) return '';
      try {
        const host = new URL(raw).hostname.toLowerCase();
        const allowed = confluenceAllowedHosts.value.some((item) => item.toLowerCase() === host);
        return allowed
          ? ''
          : `域名 ${host} 不在允许列表（${confluenceAllowedHosts.value.join('、')}），后端会拒绝导入。`;
      } catch {
        return '';
      }
    });

    const metadataPayload = () => ({
      ...(form.moduleId ? { moduleId: form.moduleId } : {}),
      docType: form.docType,
      sensitivity: form.sensitivity,
      ...(normalizeTags().length ? { tags: normalizeTags() } : {}),
    });

    /** 后端已拆码：1201 功能不可用（禁用入口），1202 上游失败（可重试），1200 其它业务失败 */
    const confluenceErrorMessage = (error: unknown) => {
      if (isConfluenceUnavailableError(error)) {
        markConfluenceUnavailable(error instanceof ApiError ? error.message : undefined);
        return error instanceof ApiError ? error.message : CONFLUENCE_UNAVAILABLE_HINT;
      }
      return describeKnowledgeError(error);
    };

    const submitPage = async () => {
      const pageId = form.pageId.trim();
      const pageUrl = form.pageUrl.trim();
      if (!pageId && !pageUrl) {
        ElMessage.warning('请填写页面 ID 或页面链接');
        return;
      }
      if (pageId && !/^\d{1,32}$/.test(pageId)) {
        ElMessage.warning('页面 ID 必须是 1–32 位数字');
        return;
      }
      errorText.value = '';
      submitting.value = true;
      try {
        const imported = await importConfluencePageApi({
          ...(pageId ? { pageId } : { pageUrl }),
          ...metadataPayload(),
        });
        announceImportResult(imported);
        emit('saved');
        emit('update:modelValue', false);
      } catch (error) {
        errorText.value = confluenceErrorMessage(error);
      } finally {
        submitting.value = false;
      }
    };

    const submitSync = async (start = 0) => {
      const spaceKey = form.spaceKey.trim();
      if (!SPACE_KEY_PATTERN.test(spaceKey)) {
        ElMessage.warning('空间 Key 必填，只能包含字母、数字和 _ ~ . -，最长 64 位');
        return;
      }
      if (!Number.isFinite(form.limit) || form.limit < 1 || form.limit > 200) {
        ElMessage.warning('本次上限必须在 1–200 之间');
        return;
      }
      errorText.value = '';
      result.value = null;
      activeStart.value = start;
      syncing.value = true;
      startTimer();
      try {
        result.value = await syncConfluenceSpaceApi({
          spaceKey,
          ...(form.label.trim() ? { label: form.label.trim() } : {}),
          limit: form.limit,
          ...(start > 0 ? { start } : {}),
          ...metadataPayload(),
          failFast: form.failFast,
          archiveMissing: form.archiveMissing,
        });
        emit('saved');
      } catch (error) {
        if (isConfluenceConflictError(error)) {
          syncConflict.value = true;
          errorText.value = `${describeKnowledgeError(error)}；请等待当前任务结束后再试。`;
        } else if (isConfluenceUnavailableError(error)) {
          markConfluenceUnavailable(error instanceof ApiError ? error.message : undefined);
          errorText.value = error instanceof ApiError ? error.message : CONFLUENCE_UNAVAILABLE_HINT;
        } else if (error instanceof ApiError) {
          // 1200（failFast 中断）与 1202 的 message 已带「已处理 N 页」或脱敏原因，直接展示
          errorText.value = error.message;
        } else {
          errorText.value = `${describeKnowledgeError(error)}；如为网络中断或超时，同步可能仍在后台执行，请刷新列表或在「任务记录」查看 confluence_sync。`;
        }
      } finally {
        syncing.value = false;
        stopTimer();
      }
    };

    const close = () => {
      if (!busy.value) emit('update:modelValue', false);
    };

    const renderModeSwitch = () => (
      <div class={segmentGroupClass}>
        {(
          [
            { key: 'page', label: '单页导入' },
            { key: 'space', label: '空间同步' },
          ] as const
        ).map((item) => (
          <button
            type="button"
            key={item.key}
            class={cn(segmentItemClass, mode.value === item.key ? segmentItemActiveClass : segmentItemIdleClass)}
            disabled={busy.value}
            onClick={() => {
              mode.value = item.key;
              errorText.value = '';
            }}
          >
            {item.label}
          </button>
        ))}
      </div>
    );

    const renderMetadata = () => (
      <>
        <Field label="归属模块" hint="写入本次导入的文档">
          <ElSelect v-model={form.moduleId} clearable filterable placeholder="全局" style={{ width: '100%' }}>
            {props.modules.map((module) => (
              <ElOption key={module.id} label={module.name} value={module.id} />
            ))}
          </ElSelect>
        </Field>
        <Field label="文档类型">
          <ElSelect v-model={form.docType} style={{ width: '100%' }}>
            {DOC_TYPE_OPTIONS.map((option) => (
              <ElOption key={option.value} label={option.label} value={option.value} />
            ))}
          </ElSelect>
        </Field>
        <Field label="密级">
          <ElSelect v-model={form.sensitivity} style={{ width: '100%' }}>
            {SENSITIVITY_OPTIONS.map((option) => (
              <ElOption key={option.value} label={option.label} value={option.value} />
            ))}
          </ElSelect>
        </Field>
        <Field label="标签" hint="选择或输入后回车创建">
          <ElSelect
            v-model={form.tags}
            multiple
            filterable
            allow-create
            default-first-option
            placeholder="选择或输入标签"
            style={{ width: '100%' }}
          >
            {props.tagOptions.map((tag) => (
              <ElOption key={tag} label={tag} value={tag} />
            ))}
          </ElSelect>
        </Field>
      </>
    );

    const renderPageForm = () => (
      <div class={formGridClass}>
        <Field label="页面 ID" required hint="纯数字，1–32 位；与页面链接二选一">
          <ElInput v-model={form.pageId} placeholder="如 123456" />
        </Field>
        <Field label="页面链接" hint="只支持后端白名单内的本空间链接">
          <ElInput v-model={form.pageUrl} placeholder="https://…/pages/123456/Title" />
          {pageUrlHostWarning.value ? (
            <span class="text-[12px] leading-[18px] text-danger">{pageUrlHostWarning.value}</span>
          ) : null}
        </Field>
        {renderMetadata()}
      </div>
    );

    const renderSpaceForm = () => (
      <div class={formGridClass}>
        <Field label="空间 Key" required hint="只能包含字母、数字和 _ ~ . -">
          <ElInput v-model={form.spaceKey} maxlength={64} placeholder="如 ENG" />
        </Field>
        <Field label="页面标签" hint="只同步带该 label 的页面；留空同步整个空间">
          <ElInput v-model={form.label} maxlength={255} placeholder="可选" />
        </Field>
        <Field label="本次上限" hint="从游标位置起最多扫描的页数（1–200）；超限后端直接报错，不会静默截断">
          <ElInputNumber v-model={form.limit} min={1} max={200} step={10} style={{ width: '100%' }} />
        </Field>
        <Field label="失败即中断" hint="开启后遇到单页失败立即停止；中断前已处理页面已落库">
          <ElSwitch v-model={form.failFast} />
        </Field>
        <Field label="归档缺失页面" hint="仅完整同步（无标签、未截断、无失败）时才归档本次未出现的页面">
          <ElSwitch v-model={form.archiveMissing} />
        </Field>
        {renderMetadata()}
        <div class={['col-span-full', mutedClass]}>
          同步是同步接口，单次从游标位置最多扫描 {form.limit} 页、每页独立拉取，可能需要几分钟；
          空间较大时按结果里的游标继续同步，直到不再截断。
        </div>
      </div>
    );

    const renderStat = (label: string, value: number) => (
      <div class="flex flex-col gap-0.5 rounded-base bg-background-subtle/60 px-3 py-2.5">
        <span class="text-[11px] leading-4 text-foreground-secondary">{label}</span>
        <span class="text-[16px] font-semibold leading-6 tabular-nums text-foreground-emphasis">{value}</span>
      </div>
    );

    const renderSyncResult = (syncResult: ConfluenceSyncResult) => (
      <div class="flex flex-col gap-4">
        <div class="flex flex-wrap items-center gap-2">
          <ElTag size="small" type={syncResult.failed > 0 ? 'warning' : 'success'}>
            {syncResult.failed > 0 ? '部分成功' : '同步完成'}
          </ElTag>
          <span class="text-[13px] font-medium text-foreground-emphasis">空间 {syncResult.spaceKey}</span>
          <span class={mutedClass}>耗时 {(syncResult.costMs / 1000).toFixed(1)}s</span>
        </div>

        <div class="grid grid-cols-3 gap-2 md:grid-cols-5">
          {renderStat('扫描', syncResult.scanned)}
          {renderStat('新建', syncResult.created)}
          {renderStat('更新', syncResult.updated)}
          {renderStat('未变', syncResult.unchanged)}
          {renderStat('失败', syncResult.failed)}
        </div>

        {syncResult.archived > 0 ? (
          <div class="rounded-base border border-border-light bg-background-subtle/40 px-3 py-2 text-[12px] leading-5 text-foreground">
            本次归档 {syncResult.archived} 篇：完整同步中未出现的文档已置为归档，版本与切块保留。
          </div>
        ) : null}

        {syncResult.truncated ? (
          <ElAlert
            type="info"
            showIcon={false}
            title="还有页面未同步"
            description={
              syncResult.nextStart != null
                ? `本次已处理到游标 ${syncResult.nextStart}，按「继续同步」会从该位置往下扫描；续扫不会归档本次未出现的页面。`
                : '本次已达处理上限，可再次同步继续处理剩余页面。'
            }
          />
        ) : null}

        {syncResult.failed > 0 ? (
          <div class="flex flex-col gap-1.5">
            <span class={sectionTitleClass}>失败明细</span>
            <div class="max-h-40 overflow-auto rounded-base border border-border-light bg-background-subtle/40 p-2.5 font-mono text-[11px] leading-5 text-foreground">
              {syncResult.errors.map((line, index) => (
                <div key={index}>{line}</div>
              ))}
            </div>
            {syncResult.errorsTruncated ? <span class={fieldHintClass}>仅展示前 50 条</span> : null}
          </div>
        ) : null}

        <div class={mutedClass}>任务 {syncResult.jobId} 已记录，可在「任务记录」按 confluence_sync 查看。</div>
      </div>
    );

    const renderSyncing = () => (
      <div class="flex flex-col items-center gap-3 py-16">
        <LoaderCircle class="size-7 animate-spin text-primary" />
        <span class="text-[14px] font-medium text-foreground-emphasis">
          正在同步空间 {form.spaceKey.trim()}
          {activeStart.value > 0 ? `（从游标 ${activeStart.value} 继续）` : ''}
        </span>
        <span class={mutedClass}>
          已用时 {formatElapsed(elapsed.value)}，本次最多扫描 {form.limit} 页
        </span>
        <span class={fieldHintClass}>同步是同步接口，可能需要几分钟；请保持弹窗打开</span>
      </div>
    );

    const errorBox = () => (
      <div class="rounded-base border border-danger/30 bg-danger/10 px-3 py-2 text-[12px] leading-5 text-danger">
        {errorText.value}
      </div>
    );

    const footerHint = computed(() => {
      if (syncing.value) return `同步中，已用时 ${formatElapsed(elapsed.value)}`;
      if (syncConflict.value) return '该空间已有同步任务正在执行，请稍后重试';
      if (mode.value === 'page') {
        return `当前设置：${DOC_TYPE_LABEL[form.docType]} · ${SENSITIVITY_LABEL[form.sensitivity]}`;
      }
      return '同步结果会展示部分成功、失败明细与续扫游标';
    });

    return () => (
      <Dialog
        modelValue={props.modelValue}
        title="Confluence 导入"
        width="800px"
        contentHeight="72vh"
        appendToBody
        showClose={!busy.value}
        closeOnPressEscape={!busy.value}
        onUpdate:modelValue={(value: boolean) => {
          if (!busy.value) emit('update:modelValue', value);
        }}
      >
        {{
          default: () => (
            <div class="flex flex-col gap-4">
              {syncing.value ? null : renderModeSwitch()}
              {syncing.value ? renderSyncing() : null}
              {!syncing.value && mode.value === 'space' && result.value ? renderSyncResult(result.value) : null}
              {!syncing.value && !(mode.value === 'space' && result.value) ? (
                <>
                  {mode.value === 'page' ? renderPageForm() : renderSpaceForm()}
                  {errorText.value ? errorBox() : null}
                </>
              ) : null}
            </div>
          ),
          footer: () => {
            const syncResult = result.value;
            const nextStart = syncResult?.truncated ? syncResult.nextStart : null;
            const showSyncResultActions = !syncing.value && mode.value === 'space' && Boolean(syncResult);
            return (
              <div class="flex items-center justify-between gap-2">
                <span class={mutedClass}>{footerHint.value}</span>
                <div class="flex items-center gap-2">
                  {showSyncResultActions ? (
                    <>
                      <Button onClick={close}>完成</Button>
                      {nextStart != null ? (
                        <>
                          <Button onClick={() => submitSync(0)}>从头同步</Button>
                          <Button type="primary" onClick={() => submitSync(nextStart)}>
                            继续同步
                          </Button>
                        </>
                      ) : (
                        <Button type="primary" onClick={() => submitSync(0)}>
                          再次同步
                        </Button>
                      )}
                    </>
                  ) : (
                    <>
                      <Button disabled={busy.value} onClick={close}>
                        取消
                      </Button>
                      <Button
                        type="primary"
                        loading={busy.value}
                        disabled={mode.value === 'space' && syncConflict.value}
                        onClick={mode.value === 'page' ? submitPage : () => submitSync(0)}
                      >
                        {mode.value === 'page' ? '导入页面' : '开始同步'}
                      </Button>
                    </>
                  )}
                </div>
              </div>
            );
          },
        }}
      </Dialog>
    );
  },
});
