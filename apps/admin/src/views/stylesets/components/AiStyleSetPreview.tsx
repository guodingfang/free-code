import { defineComponent, type PropType } from 'vue';
import { ElTag } from 'element-plus';
import { STYLE_SET_MODE_LABELS } from '@free-code/types';
import type { StyleSetMode } from '@free-code/types';
import { getBaseTokens, TOKEN_CATALOG } from '@free-code/ui';
import type { StyleSetDraft } from '@free-code/ai/drafts';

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

/** 样式集草稿预览：把草稿 token 直接挂成局部 CSS 变量，看到的就是真实效果 */
export default defineComponent({
  name: 'AiStyleSetPreview',
  props: {
    draft: { type: Object as PropType<StyleSetDraft>, required: true },
  },
  setup(props) {
    return () => {
      const draft = props.draft;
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
      // 缺的 token 会继承当前主题（深色下会变成浅色预览上的灰字）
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

          <div class="max-h-[200px] overflow-auto rounded-md border border-border-light">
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
        </div>
      );
    };
  },
});
