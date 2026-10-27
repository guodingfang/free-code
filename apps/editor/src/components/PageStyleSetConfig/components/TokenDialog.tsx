import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElTabPane, ElTabs } from 'element-plus';
import { Dialog, JsonViewer } from '@free-code/ui';
import type { PageStyleSetsApi } from '../composables/usePageStyleSets';
import { hintClass, tokenDialogClass } from '../styles';

/** 「查看生效 Token」弹窗：核心 token / CSS 变量两页 JSON 预览 */
export default defineComponent({
  name: 'PageStyleSetTokenDialog',
  props: {
    api: { type: Object as PropType<PageStyleSetsApi>, required: true },
  },
  setup(props) {
    return () => {
      const api = props.api;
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
              按当前明暗模式与页面样式集链解析，规则与画布 ThemeProvider 一致；元素级样式集不在此列。
            </div>
            <ElTabs
              modelValue={api.tokenTab.value}
              onUpdate:modelValue={(value: string | number) =>
                (api.tokenTab.value = value === 'vars' ? 'vars' : 'tokens')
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
            </ElTabs>
          </div>
        </Dialog>
      );
    };
  },
});
