import { defineComponent } from 'vue';
import { AiChat } from '@free-code/ai';

/**
 * AI 对话组件演示页
 * 默认使用内置 mock 流式回复；传入 request 属性即可对接真实接口。
 */
export default defineComponent({
  name: 'AiDemo',
  setup() {
    return () => (
      <div class="h-screen flex items-center justify-center bg-[var(--el-bg-color-page,#f5f7fa)]">
        <div class="w-130 h-180 max-w-[calc(100vw_-_32px)] max-h-[calc(100vh_-_32px)] flex flex-col bg-[var(--el-bg-color,#fff)] rounded-xl shadow-[0_8px_30px_rgba(0,0,0,0.08)] overflow-hidden">
          <div class="py-3.5 px-5 border-b border-[var(--el-border-color-lighter,#ebeef5)] font-semibold text-[var(--el-text-color-primary,#303133)]">
            AI 对话组件演示
          </div>
          <div class="flex-1 min-h-0 flex">
            <AiChat />
          </div>
        </div>
      </div>
    );
  },
});
