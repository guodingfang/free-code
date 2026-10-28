import { computed, defineComponent, ref, watch } from 'vue';
import { ElButton, ElIcon, ElInput, ElTag } from 'element-plus';
import { MagicStick } from '@element-plus/icons-vue';
import { STYLE_SET_MODE_LABELS } from '@free-code/types';
import type { StyleSetMode } from '@free-code/types';
import { Dialog, getBaseTokens, TOKEN_CATALOG } from '@free-code/ui';
import { useStyleSetAi, type StyleSetAiTurn } from '../ai/useStyleSetAi';
import type { StyleSetAiDraft } from '../ai/styleSetAi';

const EXAMPLES = [
  '绿色能源风格，浅色为主，主色深绿，圆角小，整体克制',
  '偏科技的深色主题，青蓝色主色，圆角小，阴影弱一点',
  '电商促销感：暖色主色，圆角大，阴影明显',
];

/** 预览色块优先展示的语义 token（不存在时自动跳过） */
const SWATCH_KEYS = [
  '--primary-color',
  '--primary-color-hover',
  '--background-color',
  '--background-color-subtle',
  '--foreground-color',
  '--foreground-color-secondary',
  '--success-color',
  '--warning-color',
  '--danger-color',
  '--border-color',
];

function tokenLabel(key: string): string {
  return TOKEN_CATALOG[key as keyof typeof TOKEN_CATALOG]?.label || key;
}

function isColorToken(key: string): boolean {
  return TOKEN_CATALOG[key as keyof typeof TOKEN_CATALOG]?.type === 'color';
}

export default defineComponent({
  name: 'AiStyleSetDialog',
  props: {
    modelValue: { type: Boolean, default: false },
  },
  emits: ['update:modelValue', 'apply'],
  setup(props, { emit }) {
    const ai = useStyleSetAi();
    const prompt = ref('');

    watch(
      () => props.modelValue,
      (visible) => {
        if (visible) void ai.loadConfig();
      },
    );

    const canSend = computed(() => !ai.disabledReason.value && !ai.loading.value && prompt.value.trim().length > 0);

    const handleClose = () => {
      ai.stop();
      emit('update:modelValue', false);
    };

    const handleGenerate = () => {
      if (!canSend.value) return;
      void ai.generate(prompt.value);
    };

    const handleApply = () => {
      const draft = ai.turn.value?.draft;
      if (!draft || !ai.canApply.value) return;
      emit('apply', draft);
      emit('update:modelValue', false);
    };

    const handleRestart = () => {
      ai.reset();
      prompt.value = '';
    };

    const renderPreview = (turn: StyleSetAiTurn) => {
      const draft = turn.draft;
      if (!draft) return null;
      const entries = Object.entries(draft.tokens);
      const swatches = SWATCH_KEYS.filter((key) => draft.tokens[key]).map((key) => ({
        key,
        label: tokenLabel(key),
        value: draft.tokens[key],
      }));
      const fallbackSwatches = entries
        .filter(([key]) => isColorToken(key))
        .slice(0, 10)
        .map(([key, value]) => ({ key, label: tokenLabel(key), value }));
      const palette = swatches.length ? swatches : fallbackSwatches;
      // 预览卡必须自带该模式的整套基础值：草稿通常只覆盖部分 token，
      // 缺的 token 会继承 admin 当前主题（深色下会变成浅色预览上的灰字）
      const previewTokens = { ...getBaseTokens(draft.mode), ...draft.tokens };

      return (
        <div class="flex flex-col gap-3">
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <div class="text-sm font-medium text-foreground-emphasis">{draft.name || '未命名样式集'}</div>
              <div class="mt-1 text-xs leading-5 text-foreground-secondary">{draft.description || 'AI 未提供描述'}</div>
            </div>
            <div class="flex shrink-0 items-center gap-2">
              <ElTag size="small" type="info">
                {STYLE_SET_MODE_LABELS[draft.mode as StyleSetMode]}
              </ElTag>
              <span class="text-xs text-foreground-secondary">覆盖 {entries.length} 项</span>
            </div>
          </div>

          {/* 直接把这套 token 作为局部 CSS 变量挂在预览卡上，看到的就是真实效果 */}
          <div
            class="rounded-lg border border-border-light p-3"
            style={{
              ...previewTokens,
              background: 'var(--background-color)',
              color: 'var(--foreground-color)',
              borderRadius: 'var(--border-radius)',
            }}
          >
            <div
              class="text-sm font-semibold"
              style={{ color: 'var(--foreground-color-emphasis)', fontFamily: 'var(--font-family-base)' }}
            >
              样式预览
            </div>
            <div class="mt-1 text-xs" style={{ color: 'var(--foreground-color-secondary)' }}>
              这是一段正文示例文字，用来看清主色、背景与文字的搭配。
            </div>
            <div class="mt-2.5 flex items-center gap-2">
              <button
                type="button"
                class="border-0 px-3 text-xs"
                style={{
                  height: 'var(--control-height-base)',
                  background: 'var(--primary-color)',
                  color: 'var(--primary-color-foreground)',
                  borderRadius: 'var(--border-radius)',
                  boxShadow: 'var(--shadow-sm)',
                }}
              >
                主要按钮
              </button>
              <span
                class="inline-flex items-center border px-2 text-xs"
                style={{
                  height: 'var(--control-height-base)',
                  borderColor: 'var(--border-color)',
                  borderRadius: 'var(--border-radius)',
                  color: 'var(--foreground-color)',
                }}
              >
                次要操作
              </span>
              <span
                class="inline-flex items-center px-2 text-xs"
                style={{
                  height: 'var(--control-height-sm)',
                  background: 'var(--success-color)',
                  color: 'var(--success-color-foreground)',
                  borderRadius: 'var(--border-radius-sm)',
                }}
              >
                成功
              </span>
            </div>
          </div>

          {palette.length ? (
            <div class="flex flex-wrap gap-2">
              {palette.map((item) => (
                <div
                  key={item.key}
                  title={`${item.key} ${item.value}`}
                  class="flex items-center gap-1.5 rounded-md border border-border-light px-2 py-1 text-xs text-foreground-secondary"
                >
                  <span class="h-3.5 w-3.5 rounded-sm border border-border-light" style={{ background: item.value }} />
                  <span>{item.label}</span>
                </div>
              ))}
            </div>
          ) : null}

          <div class="max-h-[220px] overflow-auto rounded-md border border-border-light">
            <table class="w-full border-collapse text-xs">
              <thead class="sticky top-0 bg-background-subtle text-foreground-secondary">
                <tr>
                  <th class="px-2 py-1.5 text-left font-normal">Token</th>
                  <th class="px-2 py-1.5 text-left font-normal">值</th>
                </tr>
              </thead>
              <tbody>
                {entries.map(([key, value]) => (
                  <tr key={key} class="border-t border-border-light">
                    <td class="px-2 py-1.5 text-foreground" title={key}>
                      {tokenLabel(key)}
                    </td>
                    <td class="px-2 py-1.5 font-mono text-foreground-secondary">
                      <span class="inline-flex items-center gap-1.5">
                        {isColorToken(key) ? (
                          <span
                            class="h-3 w-3 shrink-0 rounded-sm border border-border-light"
                            style={{ background: value }}
                          />
                        ) : null}
                        {value}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {draft.ignoredKeys.length ? (
            <div class="text-xs leading-5 text-warning">已忽略词表外的键：{draft.ignoredKeys.join('、')}</div>
          ) : null}
          {draft.explanation ? (
            <div class="text-xs leading-5 text-foreground-secondary">设计说明：{draft.explanation}</div>
          ) : null}
          {turn.truncated ? (
            <div class="text-xs leading-5 text-warning">AI 输出被截断，结果仅供预览，不能应用。</div>
          ) : null}
        </div>
      );
    };

    const renderResult = () => {
      const turn = ai.turn.value;
      if (!turn) {
        return (
          <div class="flex h-full flex-col items-center justify-center gap-2 text-xs text-foreground-secondary">
            <ElIcon class="text-2xl text-foreground-disabled">
              <MagicStick />
            </ElIcon>
            <span>描述你想要的视觉风格，AI 会生成一套可预览的设计 Token</span>
          </div>
        );
      }

      if (turn.status === 'streaming') {
        return (
          <div class="flex flex-col gap-2">
            <div class="text-xs text-foreground-secondary">
              {turn.reasoningChars > 0 ? `模型思考中（已 ${turn.reasoningChars} 字）…` : '正在生成…'}
            </div>
            <pre class="m-0 max-h-[300px] overflow-auto whitespace-pre-wrap break-all rounded-md bg-background-subtle p-2.5 font-mono text-xs leading-5 text-foreground-secondary">
              {turn.content || '等待模型响应…'}
            </pre>
          </div>
        );
      }

      if (turn.status === 'aborted') {
        return (
          <div class="flex flex-col gap-2 text-xs text-foreground-secondary">
            <span>已停止生成。</span>
            {turn.content ? (
              <pre class="m-0 max-h-[240px] overflow-auto whitespace-pre-wrap break-all rounded-md bg-background-subtle p-2.5 font-mono text-xs leading-5">
                {turn.content}
              </pre>
            ) : null}
          </div>
        );
      }

      if (turn.status === 'error') {
        return (
          <div class="flex flex-col gap-2">
            <div class="text-xs leading-5 text-danger">{turn.error || '生成失败'}</div>
            {turn.content ? (
              <pre class="m-0 max-h-[240px] overflow-auto whitespace-pre-wrap break-all rounded-md bg-background-subtle p-2.5 font-mono text-xs leading-5 text-foreground-secondary">
                {turn.content}
              </pre>
            ) : null}
          </div>
        );
      }

      return renderPreview(turn);
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        title="AI 生成样式集"
        width="min(860px, 94vw)"
        contentPadding="12px 0 8px 0"
        onUpdate:modelValue={(value: boolean) => {
          if (!value) ai.stop();
          emit('update:modelValue', value);
        }}
      >
        {{
          default: () => (
            <div class="flex flex-col gap-3">
              <div class="flex gap-2 rounded-lg border border-border-light bg-background-subtle px-3 py-2 text-xs leading-5 text-foreground-secondary">
                <ElIcon class="mt-0.5 shrink-0 text-primary">
                  <MagicStick />
                </ElIcon>
                <span>
                  描述你想要的视觉风格，AI 会生成一套设计 Token。点击「应用到表单」后会带着这些值打开新建表单，
                  确认无误再保存；不会直接写入后端。
                </span>
              </div>

              <ElInput
                v-model={prompt.value}
                type="textarea"
                rows={3}
                maxlength={2000}
                show-word-limit
                disabled={!!ai.disabledReason.value || ai.loading.value}
                placeholder="例如：绿色能源风格，浅色为主，主色深绿，圆角小，整体克制"
              />

              <div class="flex flex-wrap gap-2">
                {EXAMPLES.map((example) => (
                  <button
                    key={example}
                    type="button"
                    disabled={!!ai.disabledReason.value || ai.loading.value}
                    class="rounded-full border border-border-light bg-background px-2.5 py-1 text-xs text-foreground-secondary transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
                    onClick={() => {
                      prompt.value = example;
                    }}
                  >
                    {example}
                  </button>
                ))}
              </div>

              <div class="flex items-center justify-between gap-3">
                <span class="min-w-0 text-xs leading-5 text-foreground-secondary">
                  {ai.disabledReason.value || (ai.loading.value ? '正在生成…' : '')}
                </span>
                <div class="flex shrink-0 items-center gap-2">
                  {ai.turn.value ? (
                    <ElButton size="small" onClick={handleRestart} disabled={ai.loading.value}>
                      重新开始
                    </ElButton>
                  ) : null}
                  {ai.loading.value ? (
                    <ElButton onClick={ai.stop}>停止生成</ElButton>
                  ) : (
                    <ElButton type="primary" disabled={!canSend.value} onClick={handleGenerate}>
                      {ai.turn.value?.draft ? '继续调整' : '生成'}
                    </ElButton>
                  )}
                </div>
              </div>

              {/* 固定高度而不是 flex-1：弹框正文由 Dialog 的滚动区包着，flex-1 在 auto 高度里拿不到约束 */}
              <div class="h-[300px] overflow-auto rounded-lg border border-border-light bg-background p-3">
                {renderResult()}
              </div>
            </div>
          ),
          footer: () => (
            <div class="flex items-center justify-end gap-2">
              <ElButton onClick={handleClose}>取消</ElButton>
              <ElButton type="primary" disabled={!ai.canApply.value} onClick={handleApply}>
                应用到表单
              </ElButton>
            </div>
          ),
        }}
      </Dialog>
    );
  },
});
