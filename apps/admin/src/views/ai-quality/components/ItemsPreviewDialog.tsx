import { computed, defineComponent, PropType, ref, watch } from 'vue';
import { ElInput } from 'element-plus';
import Check from '~icons/lucide/check';
import X from '~icons/lucide/x';
import CircleCheck from '~icons/lucide/circle-check';
import CircleSlash from '~icons/lucide/circle-slash';
import TriangleAlert from '~icons/lucide/triangle-alert';
import { Button, Dialog } from '@free-code/ui';
import { previewItemsApi, type Item, type ItemLayer, type ItemPreview } from '@/api';
import { ITEM_LAYER_LABEL, ITEM_SOURCE_LABEL, itemIntentLabel } from '../items';
import { metricLabelClass } from '../styles';
import { cn } from '@/utils/cn';

const PREVIEW_LAYERS: ItemLayer[] = ['act', 'plan', 'reason'];

const DEFAULT_MESSAGE = '做一个持仓明细页面';

/** reason 层的场景是 ReAct 决策（`agent`），其余走 page_generate_from_plan */
function sceneOf(layer: ItemLayer): string {
  return layer === 'reason' ? 'agent' : 'page_generate_from_plan';
}

/** 闸门名 → 文案；认不出的闸门原样显示名字，不编造 */
const GATE_LABEL: Record<string, string> = {
  exists: '项是否存在',
  active: '是否生效',
  layer: '投递层',
  scene: '场景白名单',
  keyword: '关键词闸门',
  component: '组件闸门',
  selected: '是否排进条数上限',
};

/**
 * 预览注入：这一层、这个场景下模型会读到哪些自成长项。
 *
 * 三个必须显示的东西（缺一个，用户就无法自证注入真的会发生）：
 * 1. `block` —— 模型真正会读到的原文（含段标题）；
 * 2. `target.gates` —— 带 `itemId` 时逐闸门回答「这一条为什么没进」；
 * 3. `conflicts` —— 互相矛盾的条目，提示但不阻止。
 *
 * 页头「预览注入」不传 `focusItem`，按层探索；行内入口传，弹框只回答那一条。
 */
export default defineComponent({
  name: 'AiQualityItemsPreviewDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    initialLayer: { type: String as PropType<ItemLayer>, default: 'act' },
    /** 从行内进入时带上这一条：请求会带 itemId，拿到 min target.gates */
    focusItem: { type: Object as PropType<Item | null>, default: null },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const layer = ref<ItemLayer>(props.initialLayer);
    const message = ref(DEFAULT_MESSAGE);
    const loading = ref(false);
    const error = ref('');
    const preview = ref<ItemPreview | null>(null);

    const load = async () => {
      loading.value = true;
      error.value = '';
      try {
        const result = await previewItemsApi({
          layer: layer.value,
          scene: sceneOf(layer.value),
          message: message.value.trim() || DEFAULT_MESSAGE,
          ...(props.focusItem ? { itemId: props.focusItem.id } : {}),
        });
        preview.value = result;
        // 成功但拿不到信封（null）：不能显示成「这一层没有可注入的项」，那是另一种结论
        if (!result) error.value = '接口没有返回预览结果，请重试或换一层再看。';
      } catch {
        // 请求层已提示；这里把失败单独标出来，并给可重试的入口
        error.value = '预览失败（可能是登录态过期或后端不可用）。重试不会写库、不会计数。';
      } finally {
        loading.value = false;
      }
    };

    watch(
      () => props.modelValue,
      (visible) => {
        if (!visible) return;
        // 每次打开都按入口行重置层，并重新取一次
        layer.value = props.initialLayer;
        preview.value = null;
        void load();
      },
    );

    /** 切层必须重新请求：带 itemId 时，gates 是按当前层算的 */
    const switchLayer = (next: ItemLayer) => {
      if (layer.value === next) return;
      layer.value = next;
      void load();
    };

    const gates = computed(() => preview.value?.target?.gates ?? []);
    /** 第一个没过的闸门才是答案：后面的失败都是它导致的 */
    const firstFailedGate = computed(() => gates.value.find((gate) => !gate.passed) ?? null);
    const blockLines = computed(() => (preview.value?.block ?? '').split('\n').length);

    return () => (
      <Dialog
        modelValue={props.modelValue}
        title={props.focusItem ? '这一条会不会被注入' : '预览注入内容'}
        width="760px"
        contentHeight="70vh"
        appendToBody
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
      >
        {{
          default: () => (
            <div class="flex flex-col gap-3 px-5">
              {props.focusItem ? (
                <div class="flex flex-col gap-1 rounded-base border border-border-light bg-background-subtle/50 px-3 py-2">
                  <span class="text-[10.5px] leading-4 text-foreground-disabled">
                    正在检查这一条：{itemIntentLabel(props.focusItem.kind)}
                    {props.focusItem.kind ? ` · ${props.focusItem.kind}` : ''}
                  </span>
                  <span class="text-[12px] leading-5 text-foreground-emphasis">{props.focusItem.text}</span>
                </div>
              ) : null}

              <div class="flex flex-wrap items-center gap-2">
                <div class="inline-flex items-center gap-0.5 rounded-lg bg-background-subtle p-0.5">
                  {PREVIEW_LAYERS.map((item) => (
                    <button
                      key={item}
                      type="button"
                      data-active={layer.value === item}
                      class={cn(
                        'cursor-pointer rounded-[7px] border-0 bg-transparent px-2.5 py-1 font-[inherit] text-[11.5px]',
                        'text-foreground-secondary transition-colors hover:text-foreground',
                        'data-[active=true]:bg-background-white data-[active=true]:font-medium data-[active=true]:text-primary',
                      )}
                      onClick={() => switchLayer(item)}
                    >
                      {ITEM_LAYER_LABEL[item]}
                    </button>
                  ))}
                </div>
                <span class="text-[10.5px] text-foreground-disabled">场景 {sceneOf(layer.value)}</span>
                <span class="flex-1" />
                {preview.value ? (
                  <span class="text-[10.5px] tabular-nums text-foreground-disabled">
                    {preview.value.count} 条 · {preview.value.chars} 字 · 上限 {preview.value.maxLessons} 条
                  </span>
                ) : null}
              </div>

              <div class="flex items-end gap-2">
                <div class="flex min-w-0 flex-1 flex-col gap-1">
                  <span class={metricLabelClass}>用一句需求模拟这一次生成</span>
                  <ElInput
                    modelValue={message.value}
                    placeholder={DEFAULT_MESSAGE}
                    onUpdate:modelValue={(value: string) => (message.value = value)}
                    onKeydown={(event: KeyboardEvent) => {
                      if (event.key === 'Enter') void load();
                    }}
                  />
                </div>
                <Button type="primary" loading={loading.value} onClick={() => void load()}>
                  预览
                </Button>
              </div>

              {/* 失败与「0 条」是两种结论：失败后不能掉进「这一层没有可注入的项」 */}
              {error.value ? (
                <div class="flex flex-wrap items-center gap-2 rounded-base border border-danger/30 bg-danger/[0.05] px-3 py-2">
                  <span class="min-w-0 flex-1 text-[11.5px] leading-4 text-danger">{error.value}</span>
                  <Button class="h-7! px-2.5! text-[11.5px]!" disabled={loading.value} onClick={() => void load()}>
                    重试
                  </Button>
                </div>
              ) : null}

              {preview.value?.target && !error.value ? (
                <div class="flex flex-col gap-1 rounded-base border border-border-light px-3 py-2">
                  <span
                    class={cn(
                      'flex items-center gap-1.5 text-[11.5px] font-medium leading-4',
                      preview.value.target.injected ? 'text-success' : 'text-warning',
                    )}
                  >
                    {preview.value.target.injected ? (
                      <CircleCheck class="size-3.5" />
                    ) : (
                      <CircleSlash class="size-3.5" />
                    )}
                    {preview.value.target.injected ? '这条本次会注入' : '这条本次不会注入'}
                  </span>
                  {gates.value.map((gate) => (
                    <span
                      key={gate.name}
                      class={cn(
                        'flex items-start gap-1.5 text-[11px] leading-4',
                        gate.passed ? 'text-foreground-secondary' : 'text-warning',
                      )}
                    >
                      {gate.passed ? <Check class="mt-0.5 size-3 shrink-0" /> : <X class="mt-0.5 size-3 shrink-0" />}
                      <span class="min-w-0 flex-1">
                        {GATE_LABEL[gate.name] ?? gate.name}
                        <span class="ml-1 text-foreground-disabled">— {gate.detail}</span>
                      </span>
                    </span>
                  ))}
                  {!preview.value.target.injected && firstFailedGate.value ? (
                    <span class="mt-0.5 rounded bg-warning/10 px-2 py-1 text-[10.5px] leading-4 text-warning">
                      最先卡在「{GATE_LABEL[firstFailedGate.value.name] ?? firstFailedGate.value.name}」：
                      {firstFailedGate.value.detail}
                    </span>
                  ) : null}
                </div>
              ) : null}

              {preview.value?.block ? (
                <details class="rounded-base border border-border-light bg-background-subtle/40 px-3 py-2">
                  <summary class="cursor-pointer text-[11.5px] leading-4 text-foreground-secondary">
                    模型会读到的原文（{preview.value.chars} 字 · {blockLines.value} 行）
                  </summary>
                  <pre class="m-0 mt-2 max-h-[240px] overflow-y-auto whitespace-pre-wrap font-mono text-[11px] leading-4 text-foreground-emphasis editor-thin-scroll">
                    {preview.value.block}
                  </pre>
                </details>
              ) : null}

              {preview.value?.conflicts.length ? (
                <div class="flex flex-col gap-1 rounded-base border border-warning/30 bg-warning/[0.08] px-3 py-2">
                  <span class="flex items-center gap-1.5 text-[11.5px] font-medium leading-4 text-warning">
                    <TriangleAlert class="size-3.5" />这 {preview.value.conflicts.length}{' '}
                    组可能互相矛盾，请人工确认（不会自动阻止）
                  </span>
                  {preview.value.conflicts.map((conflict) => (
                    <span
                      key={`${conflict.aId}-${conflict.bId}`}
                      class="text-[11px] leading-4 text-foreground-secondary"
                    >
                      {conflict.reason || '同一层里两条约束相互冲突'}
                      <span class="ml-1 font-mono text-foreground-disabled">
                        {conflict.aId.slice(0, 8)} / {conflict.bId.slice(0, 8)}
                      </span>
                    </span>
                  ))}
                </div>
              ) : null}

              {loading.value ? (
                <p class="m-0 text-[12px] text-foreground-secondary">读取中…</p>
              ) : preview.value && preview.value.lessons.length ? (
                <div class="flex flex-col gap-2">
                  {preview.value.lessons.map((item, index) => (
                    <div
                      key={item.id}
                      class={cn(
                        'rounded-base border p-2.5',
                        item.id === props.focusItem?.id
                          ? 'border-primary/50 bg-primary/[0.06]'
                          : 'border-border-light bg-background-subtle/40',
                      )}
                    >
                      <div class="mb-1 flex flex-wrap items-center gap-1.5">
                        <span class="text-[10.5px] tabular-nums text-foreground-disabled">#{index + 1}</span>
                        <span
                          class={cn(
                            'rounded px-1.5 py-px text-[10px] font-medium leading-4',
                            item.kind && item.kind === 'REQUIREMENT'
                              ? 'bg-primary/10 text-primary'
                              : 'bg-warning/10 text-warning',
                          )}
                        >
                          {itemIntentLabel(item.kind)}
                        </span>
                        {item.kind ? (
                          <span class="font-mono text-[10px] leading-4 text-foreground-disabled">{item.kind}</span>
                        ) : null}
                        {item.source ? (
                          <span class="text-[10.5px] text-foreground-disabled">{ITEM_SOURCE_LABEL[item.source]}</span>
                        ) : null}
                        <span class="text-[10.5px] text-foreground-disabled">累计注入 {item.injectionCount} 次</span>
                        {item.id === props.focusItem?.id ? (
                          <span class="rounded-full bg-primary/15 px-1.5 text-[10px] leading-4 text-primary">
                            这一条
                          </span>
                        ) : null}
                      </div>
                      <p class="m-0 whitespace-pre-wrap text-[12px] leading-5 text-foreground-emphasis">{item.text}</p>
                    </div>
                  ))}
                </div>
              ) : error.value ? null : (
                <p class="m-0 text-[12px] leading-5 text-foreground-secondary">
                  这一层确实没有可注入的项：{ITEM_LAYER_LABEL[layer.value]}层的条目要么都不适用当前场景（
                  {sceneOf(layer.value)}），要么注入已全局关闭。
                </p>
              )}

              <p class="m-0 text-[11px] leading-4 text-foreground-disabled">
                预览走真实装配流程（含段内配额与总预算），但不写库、不计数。上面「原文」就是模型下一轮会读到的内容。
              </p>
            </div>
          ),
        }}
      </Dialog>
    );
  },
});
