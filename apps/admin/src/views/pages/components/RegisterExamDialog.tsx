import { defineComponent, PropType, ref, watch } from 'vue';
import { ElInput, ElMessage } from 'element-plus';
import TriangleAlert from '~icons/lucide/triangle-alert';
import Check from '~icons/lucide/check';
import { Button, Dialog } from '@free-code/ui';
import { registerManualSampleApi, type ManualSampleResult } from '@/api';

/** 断言值的可读文本：嵌套数组是「等价组」（出现任一即可），对象是父子规则 */
function expectValueText(value: unknown): string {
  if (value == null) return '';
  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (Array.isArray(item)) {
          const group = item
            .map((one) => String(one))
            .filter(Boolean)
            .join(' / ');
          return group ? `(${group})` : '';
        }
        return typeof item === 'object' ? expectValueText(item) : String(item);
      })
      .filter(Boolean)
      .join('、');
  }
  if (typeof value === 'object') {
    const source = value as Record<string, unknown>;
    if ('parentType' in source && 'childType' in source) {
      return `${String(source.parentType)} → ${String(source.childType)}`;
    }
    return Object.entries(source)
      .map(([key, item]) => `${key}: ${expectValueText(item)}`)
      .join('，');
  }
  return String(value);
}

/**
 * 手搭页面登记为考题。
 *
 * 登记后后端**立刻派生候选**并回传题面 + 断言 + gaps —— 所以这里必须当场把它们摊开，
 * 否则用户的感觉就是「点完什么都没出现」。派生结果只是候选，还要去审核才会进题库。
 */
export default defineComponent({
  name: 'RegisterExamDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    pageId: { type: String, default: '' },
    pageName: { type: String, default: '' },
  },
  emits: ['update:modelValue', 'registered'],
  setup(props, { emit }) {
    const prompt = ref('');
    const saving = ref(false);
    const result = ref<ManualSampleResult | null>(null);
    /** 已被题库占用：这是业务拒绝，不是失败，文案要可操作 */
    const blocked = ref<{ message: string; caseId: string } | null>(null);

    watch(
      () => props.modelValue,
      (visible) => {
        if (!visible) return;
        prompt.value = props.pageName ? `做一个「${props.pageName}」页面` : '';
        result.value = null;
        blocked.value = null;
      },
    );

    const submit = async () => {
      const text = prompt.value.trim();
      if (!text) {
        ElMessage.warning('需求原文不能为空：没有它这道题没法比对');
        return;
      }
      if (!props.pageId || saving.value) return;
      saving.value = true;
      try {
        const created = await registerManualSampleApi({ pageId: props.pageId, prompt: text });
        result.value = created;
        if (created?.candidateId) {
          // 位置要写准：候选不是独立模块，是「评测 → 题库」顶部的横幅/按钮
          const tail = created.pendingCandidates == null ? '' : `，当前共 ${created.pendingCandidates} 条待审`;
          ElMessage.success(`已登记并派生候选${tail}；在「评测 → 题库」顶部审核后才进题库`);
          emit('registered');
        } else if (created) {
          // 派生失败也要说清楚：样本已落库，但没题可审
          ElMessage.warning('已登记样本，但这次没有派生出候选');
          emit('registered');
        }
      } catch (thrown: any) {
        /**
         * 一个页面最多一道题：已进题库的页面会被后端挡下（1200 + blocked）。
         * 这不是填错了什么，所以不用红字，改为给出「去哪改 / 怎么换」。
         */
        const payload = thrown?.payload as { blocked?: string; blockedReason?: string; caseId?: string } | undefined;
        if (thrown?.code === 1200 && payload?.blocked === 'already_in_library') {
          blocked.value = {
            message: payload.blockedReason || '这个页面已经是一道题了',
            caseId: payload.caseId || '',
          };
          emit('registered');
        }
        // 其它错误由请求层统一提示；弹窗保持打开便于重试
      } finally {
        saving.value = false;
      }
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        title="登记为考题"
        width="640px"
        contentHeight="70vh"
        appendToBody
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
      >
        {{
          default: () => (
            <div class="flex flex-col gap-3">
              <div class="flex flex-col gap-1">
                <span class="text-[11px] leading-4 text-foreground-secondary">页面</span>
                <span class="rounded-base bg-background-subtle/60 px-2.5 py-1.5 text-[12px] leading-4 text-foreground">
                  {props.pageName || '—'}
                  <span class="ml-2 font-mono text-[10.5px] text-foreground-disabled">{props.pageId}</span>
                </span>
              </div>

              <div class="flex flex-col gap-1">
                <span class="text-[11px] leading-4 text-foreground-secondary">这个页面是为哪个需求做的？</span>
                <ElInput
                  modelValue={prompt.value}
                  type="textarea"
                  rows={3}
                  placeholder="一句话需求原文，如：做一个营收查询页，只放筛选条件和明细表"
                  onUpdate:modelValue={(value: string) => (prompt.value = value)}
                />
                <span class="text-[11px] leading-4 text-foreground-disabled">
                  手搭页面没有 AI 初稿，所以只能派生正向断言（「必须有 X」），派不出「禁止出现 Y」—— 后者需要「AI 生成 →
                  人改」的成对样本。
                </span>
              </div>

              {blocked.value ? (
                <div class="flex flex-col gap-1.5 rounded-base border border-warning/30 bg-warning/[0.08] px-3 py-2.5">
                  <span class="flex items-center gap-1.5 text-[11.5px] font-medium leading-4 text-warning">
                    <TriangleAlert class="size-3.5" />
                    这个页面已经是题库里的一道题了
                  </span>
                  <span class="text-[11px] leading-4 text-foreground-secondary">{blocked.value.message}</span>
                  {blocked.value.caseId ? (
                    <span class="text-[10.5px] leading-4 text-foreground-disabled">
                      题目 id <span class="font-mono">{blocked.value.caseId}</span>
                    </span>
                  ) : null}
                  <span class="text-[11px] leading-4 text-foreground-disabled">
                    换句话说：一个页面只能对应一道题。要改它 → 「评测 → 题库」里点开该题；要换掉它 →
                    先从题库删除那道题，再回来重新登记。
                  </span>
                </div>
              ) : null}

              {result.value ? (
                <div class="flex flex-col gap-2 rounded-base border border-border-light bg-background-subtle/40 px-3 py-2.5">
                  <span class="flex items-center gap-1.5 text-[11.5px] font-medium leading-4 text-foreground-emphasis">
                    <Check class="size-3.5 text-success" />
                    {result.value.candidateId ? '已派生候选，等审核' : '已登记样本，未派生候选'}
                  </span>
                  {result.value.note ? (
                    <span class="text-[11px] leading-4 text-foreground-secondary">{result.value.note}</span>
                  ) : null}
                  {result.value.pendingCandidates != null ? (
                    <span class="text-[11px] leading-4 text-foreground-secondary">
                      待审候选共 {result.value.pendingCandidates} 条 —— 入口在「评测 → 题库」顶部，不是独立页签。
                    </span>
                  ) : null}
                  <div class="flex flex-col gap-1">
                    <span class="text-[10.5px] leading-4 text-foreground-disabled">
                      派生断言（{Object.keys(result.value.expect).length} 条）
                    </span>
                    {Object.entries(result.value.expect).map(([key, value]) => (
                      <span key={key} class="flex items-start gap-1.5 text-[11px] leading-4">
                        <span class="shrink-0 rounded bg-background-active px-1.5 font-mono text-[10px] text-foreground-secondary">
                          {key}
                        </span>
                        <span class="min-w-0 flex-1 text-foreground-emphasis">{expectValueText(value)}</span>
                      </span>
                    ))}
                  </div>
                  {result.value.gaps.length ? (
                    <div class="flex flex-col gap-0.5">
                      <span class="text-[10.5px] leading-4 text-warning">未派生（{result.value.gaps.length} 项）</span>
                      {result.value.gaps.map((gap, index) => (
                        <span key={index} class="text-[11px] leading-4 text-foreground-secondary">
                          · {gap}
                        </span>
                      ))}
                    </div>
                  ) : null}
                  {result.value.candidateId ? (
                    <span class="text-[10.5px] leading-4 text-foreground-disabled">
                      candidateId {result.value.candidateId}
                    </span>
                  ) : null}
                </div>
              ) : null}
            </div>
          ),
          footer: () => (
            <div class="flex items-center justify-end gap-2">
              <Button disabled={saving.value} onClick={() => emit('update:modelValue', false)}>
                {result.value || blocked.value ? '完成' : '取消'}
              </Button>
              <Button type="primary" loading={saving.value} onClick={() => void submit()}>
                登记并派生候选
              </Button>
            </div>
          ),
        }}
      </Dialog>
    );
  },
});
