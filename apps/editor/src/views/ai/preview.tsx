import { defineComponent, onMounted } from 'vue';
import { RouterLink } from 'vue-router';
import { ElMessage } from 'element-plus';
// 这个路由不经过编辑器外壳，单独引入主题单例，让 `html` 上注入语义 token（Markdown / 代码块都取这些变量）
import '@free-code/ui/src/Themes/themeState';
import { dismissAppLoading } from '@free-code/utils';
import { AiMessageItem } from '@free-code/ai';
import { invalidMessage, previewUserMessage, successMessage } from './previewMock';

/**
 * 「AI 结果结构预览」：用 mock 数据展示助手消息里「查看结构」的样子。
 *
 * 只做静态展示，不连接后端，也不写画布；用来核对：
 * 1. 助手正文的 Markdown 渲染（列表 / 加粗 / 行内代码）；
 * 2. 结果卡片 + 展开后的页面结构 JSON（shiki 高亮、复制、行号）；
 * 3. 「返回结构 / 应用结构」两个 tab 在两个结构不一致时的切换。
 */
export default defineComponent({
  name: 'AiPreview',
  setup() {
    onMounted(dismissAppLoading);

    return () => (
      <div class="min-h-screen w-full overflow-auto bg-background-emphasis">
        <div class="mx-auto flex w-full max-w-200 flex-col gap-6 px-6 py-8">
          <header class="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 class="text-lg font-semibold text-foreground-emphasis">AI 结果结构预览</h1>
              <p class="mt-1 max-w-150 text-xs leading-5 text-foreground-secondary">
                Mock 数据，不连接后端。用于确认「查看结构」在助手消息里的代码展示效果：Markdown 正文、JSON
                高亮代码块、返回结构 / 应用结构切换。
              </p>
            </div>
            <RouterLink to="/ai" class="shrink-0 text-xs text-primary hover:underline">
              返回对话演示
            </RouterLink>
          </header>

          <section class="rounded-xl border border-border-light bg-background p-4 shadow-token-sm">
            <div class="mb-4 flex items-center gap-2 text-xs font-medium text-foreground-secondary">
              <span class="inline-block h-1.5 w-1.5 rounded-full bg-success" />
              场景一 · 生成成功（可应用，结构默认展开）
            </div>
            <div class="flex flex-col gap-7">
              <AiMessageItem message={previewUserMessage} />
              <AiMessageItem
                message={successMessage}
                defaultStructureOpen
                onApply={() => ElMessage.info('预览页不执行应用')}
              />
            </div>
          </section>

          <section class="rounded-xl border border-border-light bg-background p-4 shadow-token-sm">
            <div class="mb-4 flex items-center gap-2 text-xs font-medium text-foreground-secondary">
              <span class="inline-block h-1.5 w-1.5 rounded-full bg-danger" />
              场景二 · 校验失败（不能应用，但仍可查看返回结构）
            </div>
            <AiMessageItem message={invalidMessage} />
          </section>
        </div>
      </div>
    );
  },
});
