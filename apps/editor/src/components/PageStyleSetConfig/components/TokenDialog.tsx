import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElTabPane, ElTabs } from 'element-plus';
import { Dialog, JsonViewer } from '@free-code/ui';
import type { PageStyleSetsApi } from '../composables/usePageStyleSets';
import { hintClass, tokenDialogClass } from '../styles';

/** 没有样式集覆盖的 Token 沿用基础主题，来源一栏直接标出来 */
const DEFAULT_TOKEN_OWNER = '默认主题';

/** 「查看生效 Token」弹窗：核心 token / CSS 变量 / Token 来源 */
export default defineComponent({
  name: 'PageStyleSetTokenDialog',
  props: {
    api: { type: Object as PropType<PageStyleSetsApi>, required: true },
  },
  setup(props) {
    return () => {
      const api = props.api;
      const tokenRows = Object.keys(api.resolvedTokens.value)
        .sort()
        .map((key) => ({
          key,
          value: String((api.resolvedTokens.value as Record<string, unknown>)[key] ?? ''),
          owner: api.tokenOwnerNames.value[key] || DEFAULT_TOKEN_OWNER,
        }));
      return (
        <Dialog
          modelValue={api.tokenDialogVisible.value}
          onUpdate:modelValue={(value: boolean) => (api.tokenDialogVisible.value = value)}
          title="页面样式 Token（页面级）"
          width="760px"
          alignCenter
          destroyOnClose
          contentPadding="4px 10px 8px 0"
        >
          <div class={tokenDialogClass}>
            <div class={hintClass}>
              按当前明暗模式解析，规则与画布 ThemeProvider 一致：选中的那条样式集整体替换其余，未定义的 Token
              沿用默认主题；元素级样式集不在此列。「Token 来源」列出每个 Token 最终由谁提供。
            </div>
            <ElTabs
              modelValue={api.tokenTab.value}
              onUpdate:modelValue={(value: string | number) =>
                (api.tokenTab.value = value === 'vars' || value === 'source' ? value : 'tokens')
              }
            >
              <ElTabPane label={`核心 Token（${Object.keys(api.resolvedTokens.value).length}）`} name="tokens">
                <div class="h-[52vh]">
                  <JsonViewer value={api.resolvedTokens.value} height="100%" sort expandDepth={2} expandable={false} />
                </div>
              </ElTabPane>
              <ElTabPane label={`CSS 变量（${Object.keys(api.resolvedVars.value).length}）`} name="vars">
                <div class="h-[52vh]">
                  <JsonViewer value={api.resolvedVars.value} height="100%" sort expandDepth={2} expandable={false} />
                </div>
              </ElTabPane>
              <ElTabPane label="Token 来源" name="source">
                <div class="h-[52vh] overflow-auto pr-1 text-[12px] leading-5">
                  {tokenRows.map((row) => (
                    <div
                      key={row.key}
                      class="flex items-center gap-2 border-b border-border-light py-1 last:border-b-0"
                    >
                      <span class="w-[44%] shrink-0 truncate font-mono">{row.key}</span>
                      <span class="w-[24%] shrink-0 truncate font-mono text-foreground-secondary">{row.value}</span>
                      <span
                        class={
                          row.owner === DEFAULT_TOKEN_OWNER
                            ? 'flex-1 truncate text-foreground-secondary'
                            : 'flex-1 truncate'
                        }
                      >
                        {row.owner}
                      </span>
                    </div>
                  ))}
                </div>
              </ElTabPane>
            </ElTabs>
          </div>
        </Dialog>
      );
    };
  },
});
