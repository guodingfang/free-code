import { defineComponent } from 'vue';
import { css } from '@emotion/css';
import { AiChat } from '@free-code/ai';

/**
 * AI 对话组件演示页
 * 默认使用内置 mock 流式回复；传入 request 属性即可对接真实接口。
 */
export default defineComponent({
  name: 'AiDemo',
  setup() {
    return () => (
      <div
        class={css({
          height: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'var(--el-bg-color-page, #f5f7fa)',
        })}
      >
        <div
          class={css({
            width: '520px',
            height: '720px',
            maxWidth: 'calc(100vw - 32px)',
            maxHeight: 'calc(100vh - 32px)',
            display: 'flex',
            flexDirection: 'column',
            background: 'var(--el-bg-color, #fff)',
            borderRadius: '12px',
            boxShadow: '0 8px 30px rgba(0,0,0,0.08)',
            overflow: 'hidden',
          })}
        >
          <div
            class={css({
              padding: '14px 20px',
              borderBottom: '1px solid var(--el-border-color-lighter, #ebeef5)',
              fontWeight: 600,
              color: 'var(--el-text-color-primary, #303133)',
            })}
          >
            AI 对话组件演示
          </div>
          <div class={css({ flex: 1, minHeight: 0, display: 'flex' })}>
            <AiChat />
          </div>
        </div>
      </div>
    );
  },
});
