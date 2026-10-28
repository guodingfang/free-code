import { defineComponent, onMounted } from 'vue';
import { RouterLink } from 'vue-router';
import { dismissAppLoading } from '@free-code/utils';
import { AiChat } from '@free-code/ai';

/**
 * AI 对话组件演示页
 * 默认使用内置 mock 流式回复；传入 request 属性即可对接真实接口。
 */
export default defineComponent({
  name: 'AiDemo',
  setup() {
    // 演示页没有数据要等，挂载即可收掉首屏加载层
    onMounted(dismissAppLoading);
    return () => (
      <div class="h-screen flex items-center justify-center bg-background-emphasis">
        <div class="w-130 h-180 max-w-[calc(100vw_-_32px)] max-h-[calc(100vh_-_32px)] flex flex-col bg-background rounded-xl shadow-token-lg overflow-hidden">
          <div class="py-3.5 px-5 border-b border-border-light flex items-center justify-between gap-3">
            <span class="font-semibold text-foreground-emphasis">AI 对话组件演示</span>
            <RouterLink to="/ai/preview" class="text-xs text-primary hover:underline">
              结构预览
            </RouterLink>
          </div>
          <div class="flex-1 min-h-0 flex">
            <AiChat />
          </div>
        </div>
      </div>
    );
  },
});
