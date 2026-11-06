import { computed, defineComponent, nextTick, onBeforeUnmount, ref, watch, type PropType } from 'vue';
import { ElInput, ElPopover } from 'element-plus';
import { Button, IconButton } from '@free-code/ui';
import { Check, Sparkles, Square, X } from '@free-code/icons';
import type { AiSceneRule } from '../scenes';
import type { AiDraftParser } from '../drafts/types';
import type { AiGenerateTurn } from './types';
import { useAiGenerate } from './useAiGenerate';
import { aiTokens } from '../styles/tokens';
import {
  actionButtonClass,
  actionsClass,
  bodyClass,
  caretClass,
  dangerTextClass,
  descClass,
  exampleClass,
  examplesClass,
  footerClass,
  headerClass,
  headerIconClass,
  headerTextClass,
  hintClass,
  inputClass,
  monoClass,
  noticeClass,
  panelClass,
  placeholderClass,
  placeholderIconClass,
  resultClass,
  secondaryTextClass,
  spinnerClass,
  stackClass,
  statusRowClass,
  titleClass,
  warningTextClass,
} from './styles';

export interface AiInlineAssistantProps {
  modelValue: boolean;
  /** 触发按钮：面板贴着它展开 */
  anchor?: HTMLElement | null;
  title: string;
  description?: string;
  hint?: string;
  /** 外部前置条件不满足时的原因（如「没有问题需要诊断」），优先于场景探测 */
  blockedReason?: string;
  examples?: string[];
  promptPlaceholder?: string;
  applyLabel?: string;
  /** 输入为空时改用这条需求发送（诊断这类一句话即可的场景） */
  defaultPrompt?: string;
  requirePrompt?: boolean;
  width?: number;
  emptyText?: string;
  sceneRule: AiSceneRule;
  buildContext: () => Record<string, unknown>;
  parse: AiDraftParser;
  formatPreview?: (value: unknown) => string;
}

const DEFAULT_WIDTH = 440;

/** 面板（teleport 到 body）的标记类：外部点击判定靠它认出「点在面板里」 */
const POPPER_CLASS = 'ai-inline-assistant-popper';

const POPPER_STYLE = {
  padding: 0,
  overflow: 'hidden',
  borderRadius: 12,
  boxShadow: aiTokens.shadowLg,
  maxWidth: 'calc(100vw - 24px)',
} as const;

/**
 * 轻量助手：贴着当前内容的「描述 → 流式生成 → 预览 → 应用」。
 *
 * 与 AI 助手（多轮对话）区分：不承接会话历史，只处理当前面板/当前字段的这一次生成。
 * 结果渲染可用 `result` 插槽替换（诊断、样式预览这类结构化展示）。
 */
export default defineComponent({
  name: 'AiInlineAssistant',
  props: {
    modelValue: { type: Boolean, default: false },
    anchor: { type: Object as PropType<HTMLElement | null>, default: null },
    title: { type: String, required: true },
    description: { type: String, default: '' },
    hint: { type: String, default: '' },
    blockedReason: { type: String, default: '' },
    examples: { type: Array as PropType<string[]>, default: () => [] },
    promptPlaceholder: { type: String, default: '描述需求，或直接粘贴接口文档 / 样例数据' },
    applyLabel: { type: String, default: '应用结果' },
    defaultPrompt: { type: String, default: '' },
    requirePrompt: { type: Boolean, default: true },
    width: { type: Number, default: DEFAULT_WIDTH },
    emptyText: { type: String, default: '生成结果会显示在这里，确认后再应用。' },
    sceneRule: { type: Object as PropType<AiSceneRule>, required: true },
    buildContext: { type: Function as PropType<() => Record<string, unknown>>, required: true },
    parse: { type: Function as PropType<AiDraftParser>, required: true },
    formatPreview: { type: Function as PropType<(value: unknown) => string>, default: undefined },
  },
  emits: ['update:modelValue', 'apply'],
  setup(props, { emit, slots }) {
    const prompt = ref('');
    const inputRef = ref<{ focus: () => void } | null>(null);

    const ai = useAiGenerate({
      sceneRule: () => props.sceneRule,
      buildContext: () => props.buildContext(),
      parse: (done) => props.parse(done),
    });

    /** 前置条件不满足（外部 blocked / 场景探测不适配）时，顶部提示条里说明原因 */
    const blockedMessage = computed(() => props.blockedReason || ai.disabledReason.value);

    const footerHint = computed(() => (ai.loading.value ? '正在生成，可随时停止' : props.hint));

    const hasResult = computed(() => !!ai.turn.value);

    const canSend = computed(
      () =>
        !props.blockedReason &&
        !ai.disabledReason.value &&
        !ai.loading.value &&
        (!props.requirePrompt || prompt.value.trim().length > 0 || !!props.defaultPrompt),
    );

    const canRestart = computed(() => !!ai.turn.value && !ai.loading.value);

    const previewText = (value: unknown) => {
      if (props.formatPreview) return props.formatPreview(value);
      try {
        return JSON.stringify(value, null, 2);
      } catch {
        return String(value);
      }
    };

    const handleSend = () => {
      if (!canSend.value) return;
      void ai.generate(prompt.value.trim() || props.defaultPrompt);
    };

    const handleApply = () => {
      const turn = ai.turn.value;
      if (!turn || !ai.canApply.value) return;
      emit('apply', turn.value);
      emit('update:modelValue', false);
    };

    const handleRestart = () => {
      ai.reset();
      prompt.value = '';
      inputRef.value?.focus();
    };

    const close = () => {
      ai.stop();
      emit('update:modelValue', false);
    };

    /**
     * 鼠标移出不关，点面板外的其他内容才收起（与编辑器的主题设置气泡一致）。
     *
     * 这里不走 Element Plus 的 ClickOutside / `update:visible`：气泡是虚拟触发 + persistent，
     * EP 的关闭链路会在关闭动画结束、以及 hideAfter 延迟计时器到点后各补发一次
     * `update:visible(false)`。用户重新打开后，这条迟到的关闭信号会把刚打开的面板又收掉（闪退）。
     * 所以 `visible` 只由 modelValue 驱动（EP 按受控模式处理，内部触发器与 ClickOutside 全部失效），
     * 关闭判定自己做。
     */
    let stopOutside: (() => void) | null = null;

    const stopListeningOutside = () => {
      stopOutside?.();
      stopOutside = null;
    };

    const isInsidePanel = (path: EventTarget[]) =>
      path.some((node) => node instanceof HTMLElement && node.classList.contains(POPPER_CLASS));

    const listenOutside = () => {
      stopListeningOutside();
      if (typeof document === 'undefined') return;

      const handlePointerDown = (event: PointerEvent) => {
        const path = event.composedPath();
        // 点在面板里：不关
        if (isInsidePanel(path)) return;
        // 点在触发按钮上：不在这里关——同一次点击随后还会把面板打开，关了就是闪一下
        if (props.anchor && path.includes(props.anchor)) return;
        close();
      };

      // 再点一次触发按钮 = 收起。放在 click 冒泡阶段：调用方的 onClick 先把 modelValue 置回 true，
      // 这里再收起，两个赋值都在渲染前完成，最终是关闭且不会闪。
      const handleClick = (event: MouseEvent) => {
        if (props.anchor && event.composedPath().includes(props.anchor)) close();
      };

      document.addEventListener('pointerdown', handlePointerDown, true);
      // 打开面板的那次 click 可能还在派发中（Vue 的 flush 是微任务），
      // 放到下一个宏任务再挂 click，避免被它自己命中
      const timer = window.setTimeout(() => document.addEventListener('click', handleClick), 0);

      stopOutside = () => {
        window.clearTimeout(timer);
        document.removeEventListener('pointerdown', handlePointerDown, true);
        document.removeEventListener('click', handleClick);
      };
    };

    onBeforeUnmount(() => {
      stopListeningOutside();
      // 父级卸载时流可能还在跑：不中断会继续消耗生成配额，结果也只会写进已销毁的 ref
      ai.stop();
    });

    /** 键盘：Esc 收起；Ctrl / ⌘ + Enter 直接生成（输入法组合中不拦截） */
    const handleKeydown = (event: Event | KeyboardEvent) => {
      if (!(event instanceof KeyboardEvent) || event.isComposing) return;
      if (event.key === 'Escape') {
        event.stopPropagation();
        close();
        return;
      }
      if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        handleSend();
      }
    };

    watch(
      () => props.modelValue,
      (visible) => {
        if (!visible) {
          stopListeningOutside();
          ai.stop();
          return;
        }
        ai.reset();
        prompt.value = '';
        void ai.loadConfig();
        // 打开期间才监听外部点击：打开动作本身（pointerdown → click）不会命中这条监听
        listenOutside();
        // 打开即聚焦输入框，少一次点击
        void nextTick(() => inputRef.value?.focus());
      },
      { immediate: true },
    );

    const renderTurn = (turn: AiGenerateTurn) => {
      if (turn.status === 'streaming') {
        return (
          <div class={stackClass}>
            <div class={statusRowClass}>
              <span class={spinnerClass} />
              <span>{turn.reasoningChars > 0 ? `模型思考中（已 ${turn.reasoningChars} 字）…` : '正在生成…'}</span>
            </div>
            <pre class={monoClass}>
              {turn.content || '等待模型响应…'}
              <span class={caretClass} />
            </pre>
          </div>
        );
      }

      if (turn.status === 'aborted') {
        return (
          <div class={stackClass}>
            <span class={secondaryTextClass}>已停止生成。</span>
            {turn.content ? <pre class={`${monoClass} ${secondaryTextClass}`}>{turn.content}</pre> : null}
          </div>
        );
      }

      if (turn.status === 'error') {
        return (
          <div class={stackClass}>
            <div class={dangerTextClass}>{turn.error || '生成失败'}</div>
            {turn.content ? <pre class={`${monoClass} ${secondaryTextClass}`}>{turn.content}</pre> : null}
          </div>
        );
      }

      const custom = slots.result?.({ turn });
      if (custom) {
        return (
          <div class={stackClass}>
            {turn.truncated ? <div class={warningTextClass}>AI 输出被截断，结果仅供预览，不能应用。</div> : null}
            {turn.warnings.length ? (
              <div class={warningTextClass}>已忽略/需确认：{turn.warnings.join('；')}</div>
            ) : null}
            {custom}
          </div>
        );
      }

      return (
        <div class={stackClass}>
          {turn.truncated ? <div class={warningTextClass}>AI 输出被截断，结果仅供预览，不能应用。</div> : null}
          {turn.warnings.length ? <div class={warningTextClass}>已忽略/需确认：{turn.warnings.join('；')}</div> : null}
          <pre class={monoClass}>{previewText(turn.value)}</pre>
        </div>
      );
    };

    const renderPanel = () => (
      <div class={panelClass}>
        <div class={headerClass}>
          <span class={headerIconClass}>
            <Sparkles size={14} />
          </span>
          <div class={headerTextClass}>
            <span class={titleClass}>{props.title}</span>
            {props.description ? <span class={descClass}>{props.description}</span> : null}
          </div>
          <IconButton tip="收起" label="收起 AI 助手" size={24} onClick={close}>
            <X size={14} />
          </IconButton>
        </div>

        <div class={bodyClass}>
          {blockedMessage.value ? <div class={noticeClass}>{blockedMessage.value}</div> : null}

          <ElInput
            ref={inputRef}
            v-model={prompt.value}
            class={inputClass}
            type="textarea"
            // 随内容撑高，最多 10 行；超出后在输入框内部滚动，不把整个弹框顶出视口
            autosize={{ minRows: 3, maxRows: 10 }}
            resize="none"
            maxlength={20000}
            show-word-limit
            disabled={!!blockedMessage.value || ai.loading.value}
            placeholder={props.promptPlaceholder}
            onKeydown={handleKeydown}
          />

          {props.examples.length ? (
            <div class={examplesClass}>
              {props.examples.map((example) => (
                <Button
                  key={example}
                  size="small"
                  round
                  class={exampleClass}
                  disabled={!!blockedMessage.value || ai.loading.value}
                  title={example}
                  onClick={() => {
                    prompt.value = example;
                    inputRef.value?.focus();
                  }}
                >
                  {example.length > 28 ? `${example.slice(0, 28)}…` : example}
                </Button>
              ))}
            </div>
          ) : null}

          <div class={resultClass}>
            {ai.turn.value ? (
              renderTurn(ai.turn.value)
            ) : (
              <div class={placeholderClass}>
                <span class={placeholderIconClass}>
                  <Sparkles size={14} />
                </span>
                <span>{props.emptyText}</span>
              </div>
            )}
          </div>
        </div>

        <div class={footerClass}>
          <span class={hintClass} title={footerHint.value}>
            {footerHint.value}
          </span>
          <div class={actionsClass}>
            {canRestart.value ? (
              <Button size="small" text onClick={handleRestart}>
                重新开始
              </Button>
            ) : null}
            {ai.loading.value ? (
              <Button size="small" class={actionButtonClass} onClick={ai.stop}>
                <Square size={11} />
                停止
              </Button>
            ) : (
              <Button
                size="small"
                type="primary"
                plain={hasResult.value}
                disabled={!canSend.value}
                class={actionButtonClass}
                onClick={handleSend}
              >
                <Sparkles size={13} />
                {hasResult.value ? '继续调整' : '生成'}
              </Button>
            )}
            {props.applyLabel ? (
              <Button
                size="small"
                type="primary"
                disabled={!ai.canApply.value}
                class={actionButtonClass}
                onClick={handleApply}
              >
                <Check size={13} />
                {props.applyLabel}
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    );

    return () => (
      <ElPopover
        visible={props.modelValue && !!props.anchor}
        width={props.width}
        placement="bottom-end"
        trigger="click"
        showArrow={false}
        offset={6}
        persistent
        teleported
        popperClass={POPPER_CLASS}
        popperStyle={POPPER_STYLE}
        {...({ virtualTriggering: true, virtualRef: props.anchor } as any)}
        v-slots={{ default: renderPanel }}
      />
    );
  },
});
