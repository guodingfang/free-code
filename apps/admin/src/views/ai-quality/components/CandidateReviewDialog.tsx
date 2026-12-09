import { computed, defineComponent, PropType, ref, watch } from 'vue';
import { ElCheckbox, ElInput, ElMessage, ElMessageBox, ElOption, ElSelect } from 'element-plus';
import Check from '~icons/lucide/check';
import TriangleAlert from '~icons/lucide/triangle-alert';
import { Button, Dialog } from '@free-code/ui';
import { acceptCandidateApi, rejectCandidateApi, type Candidate } from '@/api';
import {
  blankAcceptDraft,
  hasComparableDraft,
  buildAcceptPayload,
  expectEntries,
  keptAssertionCount,
  magnitudeText,
  retiredKeysOf,
  typeDiffOf,
  validateAccept,
  type AcceptDraft,
} from '../candidate';
import { metricLabelClass } from '../styles';
import { cn } from '@/utils/cn';

const fieldClass = 'flex flex-col gap-1';
const hintClass = 'text-[11px] leading-4 text-foreground-disabled';

/**
 * 候选审核：**四样东西缺一不可**（需求原文 / diff 摘要 + 组件对比 / 断言 + 每条 why / 需确认与未派生）。
 *
 * 少一样人只能盲收 —— 而盲收进题库的题会长期污染「可比性」，比不收更糟。
 * 断言可以逐条删（不认可），也可以就地改值与 why；删掉的会进 `removeKeys`。
 */
export default defineComponent({
  name: 'AiQualityCandidateReviewDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    candidate: { type: Object as PropType<Candidate | null>, default: null },
    /** 可选的目标题库版本；空 = 当前生效版 */
    versions: {
      type: Array as PropType<Array<{ version: string; active: boolean; caseCount: number }>>,
      default: () => [],
    },
    /** 当前生效版本（accept 不带 setVersion 时的落点） */
    activeVersion: { type: String, default: '' },
  },
  emits: ['update:modelValue', 'accepted', 'rejected', 'needCaseSet'],
  setup(props, { emit }) {
    const draft = ref<AcceptDraft | null>(null);
    const saving = ref(false);
    const rejecting = ref(false);
    const error = ref('');

    const reset = () => {
      draft.value = props.candidate ? blankAcceptDraft(props.candidate, props.activeVersion) : null;
      error.value = '';
    };

    watch(
      () => [props.modelValue, props.candidate?.id] as const,
      ([visible]) => {
        if (visible) reset();
      },
    );

    const candidate = computed(() => props.candidate);
    const entries = computed(() =>
      candidate.value && draft.value
        ? expectEntries(candidate.value.expect, candidate.value.needsConfirm, candidate.value.expectNotes)
        : [],
    );
    const diff = computed(() =>
      candidate.value ? typeDiffOf(candidate.value.aiTypes, candidate.value.finalTypes) : { added: [], removed: [] },
    );
    const retired = computed(() => (candidate.value ? retiredKeysOf(candidate.value.expect) : []));
    const kept = computed(() => (draft.value ? keptAssertionCount(draft.value) : 0));

    const isRemoved = (key: string) => draft.value?.removedKeys.includes(key) ?? false;

    /** 勾掉 = 不认可这条断言；不动 `expect`，只在提交时按 removeKeys 剔掉 */
    const toggleKey = (key: string, keep: boolean) => {
      if (!draft.value) return;
      const next = new Set(draft.value.removedKeys);
      if (keep) next.delete(key);
      else next.add(key);
      draft.value.removedKeys = [...next];
    };

    const editNote = (key: string, value: string) => {
      if (!draft.value) return;
      draft.value.expectNotes = { ...draft.value.expectNotes, [key]: value };
    };

    const submit = async () => {
      const target = candidate.value;
      if (!target || !draft.value || saving.value) return;
      const message = validateAccept(draft.value.name, draft.value.category);
      error.value = message ?? '';
      if (message) return;
      saving.value = true;
      try {
        await acceptCandidateApi(target.id, buildAcceptPayload(draft.value));
        ElMessage.success(`已收进题库：${kept.value} 条断言`);
        emit('accepted');
        emit('update:modelValue', false);
      } catch (thrown: any) {
        const code = thrown?.code;
        // 1200 有两种：没生效题库版本 / 候选已处理过。文案必须分开，否则人会一直重试错的那件事
        if (code === 1200) {
          const text = String(thrown?.message ?? '');
          if (text.includes('版本') || text.includes('caseSet') || text.includes('题库')) {
            emit('needCaseSet');
            emit('update:modelValue', false);
          } else {
            error.value = '这条已经被处理过了，刷新列表即可。';
            emit('rejected');
          }
        } else if (code === 5000) {
          // 写题库失败时候选保持未处理：给人一个「重试」而不是「失败了」
          error.value = '写进题库失败（评测服务不可达），候选仍保持未处理，可以稍后重试。';
        } else {
          error.value = String(thrown?.message ?? '收进题库失败');
        }
      } finally {
        saving.value = false;
      }
    };

    const reject = async () => {
      const target = candidate.value;
      if (!target || rejecting.value) return;
      const answer = await ElMessageBox.prompt('拒绝原因会记下来，同一条被拒后不会再冒出来。', '拒绝这条候选', {
        type: 'warning',
        confirmButtonText: '拒绝',
        cancelButtonText: '取消',
        inputPlaceholder: '如：这个需求太特殊，不适合当考题',
      }).catch(() => null);
      if (!answer) return;
      const reason = answer.value ?? '';
      rejecting.value = true;
      try {
        await rejectCandidateApi(target.id, reason.trim());
        ElMessage.success('已拒绝');
        emit('rejected');
        emit('update:modelValue', false);
      } finally {
        rejecting.value = false;
      }
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        title="审核候选考题"
        width="860px"
        contentHeight="72vh"
        appendToBody
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
      >
        {{
          default: () => (
            <div class="flex flex-col gap-3 px-5">
              {!candidate.value || !draft.value ? (
                <p class="m-0 text-[12px] text-foreground-secondary">没有选中候选。</p>
              ) : (
                <>
                  {/* ① 需求原文 */}
                  <section class="flex flex-col gap-1">
                    <span class={metricLabelClass}>需求原文（题面）</span>
                    <p class="m-0 rounded-base border border-border-light bg-background-subtle/40 px-3 py-2 text-[12px] leading-5 text-foreground-emphasis">
                      {candidate.value.prompt || '（缺需求原文：这条无法成为考题，建议拒绝）'}
                    </p>
                  </section>

                  {/* ② diff 摘要 + 组件对比 */}
                  <section class="flex flex-col gap-1.5">
                    <span class={metricLabelClass}>人做了什么</span>
                    <p class="m-0 text-[12px] leading-5 text-foreground-emphasis">
                      {candidate.value.diffSummary || '没有改动摘要'}
                    </p>
                    <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div class="flex flex-col gap-1 rounded-base border border-border-light px-2.5 py-2">
                        <span class="text-[10.5px] leading-4 text-foreground-disabled">
                          AI 初稿（{candidate.value.aiTypes.length}）
                        </span>
                        <span class="flex flex-wrap gap-1">
                          {candidate.value.aiTypes.length ? (
                            candidate.value.aiTypes.map((type) => (
                              <span
                                key={type}
                                class={cn(
                                  'rounded px-1.5 py-px font-mono text-[10.5px] leading-4',
                                  diff.value.removed.includes(type)
                                    ? 'bg-warning/10 text-warning line-through'
                                    : 'bg-background-subtle text-foreground-secondary',
                                )}
                              >
                                {type}
                              </span>
                            ))
                          ) : (
                            <span class="text-[10.5px] text-foreground-disabled">（没有初稿）</span>
                          )}
                        </span>
                      </div>
                      <div class="flex flex-col gap-1 rounded-base border border-border-light px-2.5 py-2">
                        <span class="text-[10.5px] leading-4 text-foreground-disabled">
                          最终版（{candidate.value.finalTypes.length}）
                        </span>
                        <span class="flex flex-wrap gap-1">
                          {candidate.value.finalTypes.length ? (
                            candidate.value.finalTypes.map((type) => (
                              <span
                                key={type}
                                class={cn(
                                  'rounded px-1.5 py-px font-mono text-[10.5px] leading-4',
                                  // 没有初稿就没有「人加了」，不能全标绿
                                  hasComparableDraft(candidate.value!.aiTypes)
                                    ? diff.value.added.includes(type)
                                      ? 'bg-success/10 text-success'
                                      : 'bg-background-subtle text-foreground-secondary'
                                    : 'bg-background-subtle text-foreground-secondary',
                                )}
                              >
                                {type}
                              </span>
                            ))
                          ) : (
                            <span class="text-[10.5px] text-foreground-disabled">（没有组件）</span>
                          )}
                        </span>
                      </div>
                    </div>
                    <span class={hintClass}>
                      {hasComparableDraft(candidate.value.aiTypes)
                        ? `改动规模 ${magnitudeText(candidate.value.magnitude)}${diff.value.removed.length ? ` · 人删了 ${diff.value.removed.join('、')}` : ''}${diff.value.added.length ? ` · 人加了 ${diff.value.added.join('、')}` : ''}`
                        : '手搭页面，没有 AI 初稿可比：只能派生正向断言，派不出「禁止出现」'}
                    </span>
                  </section>

                  {/* ③ 派生断言 + 每条 why */}
                  <section class="flex flex-col gap-1.5">
                    <div class="flex flex-wrap items-center gap-2">
                      <span class={metricLabelClass}>派生断言（{entries.value.length} 条）</span>
                      {candidate.value.needsConfirm.length ? (
                        <span class="inline-flex items-center gap-1 rounded-full bg-warning/10 px-2 py-[1px] text-[10.5px] leading-4 text-warning">
                          <TriangleAlert class="size-3" />
                          需确认 {candidate.value.needsConfirm.length}
                        </span>
                      ) : null}
                      <span class="flex-1" />
                      <span class={hintClass}>不勾的不会进题库</span>
                    </div>
                    <div class="flex flex-col gap-1.5">
                      {entries.value.length ? (
                        entries.value.map((entry) => (
                          <div
                            key={entry.key}
                            class={cn(
                              'flex flex-col gap-1 rounded-base border px-2.5 py-2',
                              isRemoved(entry.key)
                                ? 'border-border-light bg-background-subtle/40 opacity-60'
                                : entry.needsConfirm
                                  ? 'border-warning/30 bg-warning/[0.04]'
                                  : 'border-border-light bg-background-white',
                            )}
                          >
                            <div class="flex flex-wrap items-center gap-2">
                              <ElCheckbox
                                modelValue={!isRemoved(entry.key)}
                                onChange={(value: string | number | boolean) => toggleKey(entry.key, Boolean(value))}
                              />
                              <span class="font-mono text-[10.5px] leading-4 text-foreground-disabled">
                                {entry.key}
                              </span>
                              <span class="text-[11px] leading-4 text-foreground-secondary">{entry.label}</span>
                              {entry.needsConfirm ? (
                                <span class="rounded bg-warning/10 px-1.5 text-[10px] leading-4 text-warning">
                                  需确认
                                </span>
                              ) : null}
                              <span class="flex-1" />
                              <span class="font-mono text-[11.5px] leading-4 text-foreground-emphasis">
                                {entry.value}
                              </span>
                            </div>
                            <div class="flex items-center gap-1.5 pl-6">
                              <Check class="size-3 shrink-0 text-foreground-disabled" />
                              <ElInput
                                modelValue={draft.value.expectNotes[entry.key] ?? entry.note}
                                size="small"
                                placeholder="为什么这么要求（会一起写进题库）"
                                onUpdate:modelValue={(value: string) => editNote(entry.key, value)}
                              />
                            </div>
                          </div>
                        ))
                      ) : (
                        <p class="m-0 text-[11.5px] leading-4 text-foreground-disabled">
                          这条候选没有派生断言，收进去等于一道空题。
                        </p>
                      )}
                    </div>
                    {retired.value.length ? (
                      <p class="m-0 rounded-base bg-warning/[0.08] px-2.5 py-1.5 text-[11px] leading-4 text-warning">
                        含已退役键 {retired.value.join('、')}：写了不报错，但不产生任何检查项，已自动跳过。
                      </p>
                    ) : null}
                  </section>

                  {/* ④ 未派生（gaps） */}
                  {candidate.value.gaps.length ? (
                    <section class="flex flex-col gap-1 rounded-base border border-border-light bg-background-subtle/40 px-3 py-2">
                      <span class="text-[11.5px] font-medium leading-4 text-foreground-emphasis">
                        未派生（{candidate.value.gaps.length} 项，说明为什么这部分没变成断言）
                      </span>
                      {candidate.value.gaps.map((gap, index) => (
                        <span key={index} class="text-[11px] leading-4 text-foreground-secondary">
                          · {gap}
                        </span>
                      ))}
                    </section>
                  ) : null}

                  {/* 题名 / 分类 */}
                  <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div class={fieldClass}>
                      <span class={metricLabelClass}>题名</span>
                      <ElInput
                        modelValue={draft.value.name}
                        placeholder="题库里靠它区分"
                        onUpdate:modelValue={(value: string) => (draft.value!.name = value)}
                      />
                    </div>
                    <div class={fieldClass}>
                      <span class={metricLabelClass}>分类</span>
                      <ElInput
                        modelValue={draft.value.category}
                        placeholder="如：明细查询"
                        onUpdate:modelValue={(value: string) => (draft.value!.category = value)}
                      />
                    </div>
                    <div class={fieldClass}>
                      <span class={metricLabelClass}>将进入的版本</span>
                      <ElSelect
                        modelValue={draft.value.setVersion}
                        clearable
                        placeholder={props.activeVersion ? `当前生效版 ${props.activeVersion}` : '当前生效版'}
                        onChange={(value: string | undefined) => {
                          if (draft.value) draft.value.setVersion = value || '';
                        }}
                      >
                        {props.versions.map((item) => (
                          <ElOption key={item.version} label={item.version} value={item.version}>
                            <span class="flex items-center gap-2">
                              <span class="text-[12px]">{item.version}</span>
                              <span class="text-[10.5px] text-foreground-disabled">
                                {item.active ? '生效中' : '未生效'} · {item.caseCount} 道题
                              </span>
                            </span>
                          </ElOption>
                        ))}
                      </ElSelect>
                      <span class={hintClass}>
                        攒下一版选「未生效」的版本即可 —— 不要把空版本设成生效，评测会立刻没有可跑用例。
                      </span>
                    </div>
                  </div>

                  {error.value ? <p class="m-0 text-[11.5px] leading-4 text-danger">{error.value}</p> : null}
                </>
              )}
            </div>
          ),
          footer: () => (
            <div class="flex flex-wrap items-center gap-2">
              <span class={hintClass}>收进题库 = 冻结进当前生效版本，之后所有评测都以它为准</span>
              <span class="flex-1" />
              <Button disabled={saving.value || rejecting.value} onClick={() => emit('update:modelValue', false)}>
                取消
              </Button>
              <Button disabled={saving.value || rejecting.value} onClick={() => void reject()}>
                拒绝
              </Button>
              <Button type="primary" loading={saving.value} onClick={() => void submit()}>
                调整后收进题库（{kept.value} 条断言）
              </Button>
            </div>
          ),
        }}
      </Dialog>
    );
  },
});
