import { computed, defineComponent, ref, watch } from 'vue';
import type { PropType } from 'vue';
import { ElEmpty, ElTag, ElTooltip } from 'element-plus';
import CircleAlert from '~icons/lucide/circle-alert';
import CircleCheck from '~icons/lucide/circle-check';
import Info from '~icons/lucide/info';
import RefreshCw from '~icons/lucide/refresh-cw';
import TriangleAlert from '~icons/lucide/triangle-alert';
import { Button, Dialog } from '@free-code/ui';
import { DetailStatGrid } from '@/components/DetailInfo';
import { getDriftDetailApi, type AiEvalApi } from '@/api';
import { cn } from '@/utils/cn';
import ConceptHint from './ConceptHint';
import { CONCEPT_HELP } from '../concepts';
import { formatScore } from '../utils';
import {
  changeDetailClass,
  changeGroupClass,
  changeGroupHeaderClass,
  changeGroupTitleClass,
  changeItemClass,
  changeKindClass,
  changeListClass,
  emptyGroupClass,
} from '../styles';

type ChangeGroupKey = 'breaking' | 'warnings' | 'info';

const CHANGE_GROUPS: Array<{
  key: ChangeGroupKey;
  label: string;
  tone: 'danger' | 'warning' | 'info';
  icon: any;
  emptyText: string;
  help: string;
}> = [
  {
    key: 'breaking',
    label: '破坏性变更',
    tone: 'danger',
    icon: TriangleAlert,
    emptyText: '没有破坏性变更',
    help: CONCEPT_HELP.changeBreaking,
  },
  {
    key: 'warnings',
    label: '警告',
    tone: 'warning',
    icon: CircleAlert,
    emptyText: '没有警告',
    help: CONCEPT_HELP.changeWarning,
  },
  {
    key: 'info',
    label: '提示',
    tone: 'info',
    icon: Info,
    emptyText: '没有提示',
    help: CONCEPT_HELP.changeInfo,
  },
];

const SEVERITY_TAG: Record<string, 'danger' | 'warning' | 'info'> = {
  error: 'danger',
  warning: 'warning',
  info: 'info',
};

const SEVERITY_LABEL: Record<string, string> = {
  error: '错误',
  warning: '警告',
  info: '提示',
};

const toneTextClass: Record<string, string> = {
  danger: 'text-danger',
  warning: 'text-warning',
  info: 'text-info',
};

/**
 * 用例漂移详情：breaking / warnings / info 三组变更，按需请求 detail 接口。
 */
export default defineComponent({
  name: 'AiQualityCaseDetailDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    runId: { type: String, default: '' },
    caseId: { type: String, default: '' },
    summary: { type: Object as PropType<AiEvalApi.DriftCaseSummary | null>, default: null },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const loading = ref(false);
    const detail = ref<AiEvalApi.DriftCaseDetail | null>(null);

    const load = async () => {
      if (!props.runId || !props.caseId) return;
      loading.value = true;
      try {
        detail.value = await getDriftDetailApi(props.runId, props.caseId);
      } catch {
        detail.value = null;
      } finally {
        loading.value = false;
      }
    };

    watch(
      () => [props.modelValue, props.runId, props.caseId] as const,
      ([visible]) => {
        if (!visible) return;
        detail.value = null;
        if (props.runId && props.caseId) void load();
      },
    );

    const stable = computed(() => detail.value?.stable ?? props.summary?.stable ?? false);
    const passed = computed(() => props.summary?.passed ?? false);
    const changesOf = (key: ChangeGroupKey): AiEvalApi.DriftChange[] => detail.value?.[key] ?? [];

    return () => (
      <Dialog
        modelValue={props.modelValue}
        title={`用例 ${props.caseId || '详情'}`}
        width="760px"
        contentHeight="70vh"
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
      >
        {{
          header: () => (
            <div class="flex min-w-0 flex-col gap-1.5 pr-10">
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-[17px] font-semibold leading-6 text-foreground-emphasis">
                  用例 {props.caseId || '—'}
                </span>
                <ElTooltip content={CONCEPT_HELP.caseStable} placement="top">
                  <ElTag size="small" type={stable.value ? 'success' : 'warning'}>
                    {stable.value ? '稳定' : '漂移'}
                  </ElTag>
                </ElTooltip>
                <ElTooltip content={CONCEPT_HELP.casePassed} placement="top">
                  <ElTag size="small" type={passed.value ? 'success' : 'danger'}>
                    {passed.value ? '通过' : '未通过'}
                  </ElTag>
                </ElTooltip>
              </div>
              <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-foreground-secondary">
                <span>基线 {props.runId || '—'}</span>
                {props.summary ? (
                  <span class="inline-flex items-center gap-1">
                    漂移分 {formatScore(props.summary.driftScore)}
                    <ConceptHint content={CONCEPT_HELP.driftScore} />
                  </span>
                ) : null}
              </div>
            </div>
          ),
          default: () => (
            <div v-loading={loading.value} class="flex min-h-70 flex-col gap-5">
              {detail.value ? (
                <>
                  <DetailStatGrid
                    items={[
                      { label: '漂移分', value: formatScore(detail.value.driftScore) },
                      { label: '破坏性变更', value: detail.value.breaking.length },
                      { label: '警告', value: detail.value.warnings.length },
                      { label: '提示', value: detail.value.info.length },
                    ]}
                  />

                  {CHANGE_GROUPS.map((group) => {
                    const changes = changesOf(group.key);
                    const GroupIcon = group.icon;
                    return (
                      <section key={group.key} class={changeGroupClass}>
                        <div class={changeGroupHeaderClass}>
                          <GroupIcon class={cn('size-4', toneTextClass[group.tone])} />
                          <span class={changeGroupTitleClass}>{group.label}</span>
                          <ConceptHint content={group.help} />
                          <span class="rounded-full bg-background-subtle px-1.5 text-[11px] leading-4.5 tabular-nums text-foreground-secondary">
                            {changes.length}
                          </span>
                        </div>
                        {changes.length ? (
                          <div class={changeListClass}>
                            {changes.map((change, index) => (
                              <div key={`${change.kind}-${index}`} class={changeItemClass}>
                                <span class={changeKindClass}>{change.kind || '—'}</span>
                                <span class={changeDetailClass}>{change.detail || '—'}</span>
                                <ElTag size="small" type={SEVERITY_TAG[change.severity] || 'info'}>
                                  {SEVERITY_LABEL[change.severity] || change.severity || '—'}
                                </ElTag>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div class={cn(emptyGroupClass, 'flex items-center gap-2')}>
                            <CircleCheck class="size-3.5 text-success" />
                            {group.emptyText}
                          </div>
                        )}
                      </section>
                    );
                  })}
                </>
              ) : !loading.value ? (
                <div class="flex flex-1 items-center justify-center">
                  <ElEmpty description="用例详情不存在或已被清理" />
                </div>
              ) : null}
            </div>
          ),
          footer: () => (
            <div class="flex items-center justify-end">
              <Button loading={loading.value} onClick={load}>
                <RefreshCw />
                刷新
              </Button>
            </div>
          ),
        }}
      </Dialog>
    );
  },
});
