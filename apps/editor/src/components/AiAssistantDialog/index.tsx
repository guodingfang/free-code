import { defineAsyncComponent, defineComponent, ref } from 'vue';
import { css } from '@emotion/css';
import { Dialog } from '@free-code/ui';
import { Sparkles } from '@free-code/icons';

/**
 * AI 对话包体量不小（vue-element-plus-x），按需加载：
 * 弹框首次打开时才 import，不拖慢编辑器首屏。
 */
const AiChat = defineAsyncComponent(() => import('@free-code/ai').then((module) => module.AiChat));

const dialogClass = css({
  '.el-dialog__header': {
    paddingBottom: '16px',
    marginRight: 0,
    borderBottom: '1px solid var(--border-color-light)',
  },
  // 通用 Dialog 默认给滚动条留 10px 内边距；聊天区自管滚动，这里去掉避免右侧留白
  '.el-dialog__body .el-scrollbar': {
    paddingRight: '0 !important',
  },
});

const headerWrapClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '10px',
  paddingRight: '28px',
  minWidth: 0,
});

const headerIconClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '32px',
  height: '32px',
  flexShrink: 0,
  borderRadius: '10px',
  color: '#fff',
  background: 'linear-gradient(135deg, var(--primary-color), var(--el-color-primary-light-3))',
  boxShadow: '0 2px 8px var(--el-color-primary-light-8)',
});

const headerTextClass = css({ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 });

const headerTitleLineClass = css({ display: 'flex', alignItems: 'center', gap: '6px' });

const headerTitleClass = css({
  fontSize: '15px',
  fontWeight: 600,
  lineHeight: '20px',
  color: 'var(--foreground-color-emphasis)',
});

const betaTagClass = css({
  height: '16px',
  padding: '0 5px',
  borderRadius: '8px',
  fontSize: '10px',
  lineHeight: '16px',
  color: 'var(--primary-color)',
  background: 'var(--el-color-primary-light-9)',
});

const headerDescClass = css({
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  fontSize: '12px',
  lineHeight: '16px',
  color: 'var(--foreground-color-secondary)',
});

const chatShellClass = css({
  position: 'relative',
  display: 'flex',
  flexDirection: 'column',
  height: '72vh',
});

/** 空会话引导：会话开始后由 AiChat 的 submit 事件撤掉 */
const emptyClass = css({
  position: 'absolute',
  top: 0,
  right: 0,
  bottom: '84px',
  left: 0,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '8px',
  padding: '0 48px',
  textAlign: 'center',
  pointerEvents: 'none',
});

const emptyIconClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '44px',
  height: '44px',
  marginBottom: '4px',
  borderRadius: '50%',
  color: 'var(--primary-color)',
  background: 'var(--el-color-primary-light-9)',
});

const emptyTitleClass = css({
  fontSize: '14px',
  fontWeight: 600,
  color: 'var(--foreground-color-emphasis)',
});

const emptyDescClass = css({
  maxWidth: '360px',
  fontSize: '12px',
  lineHeight: '20px',
  color: 'var(--foreground-color-secondary)',
});

const exampleListClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '4px',
  margin: '6px 0 0',
  padding: 0,
  listStyle: 'none',
  fontSize: '12px',
  lineHeight: '20px',
  color: 'var(--foreground-color-secondary)',
});

const exampleItemClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  '&::before': {
    content: '""',
    width: '3px',
    height: '3px',
    flexShrink: 0,
    borderRadius: '50%',
    background: 'var(--el-color-primary-light-5)',
  },
});

/** AI 助手弹框：自定义头部 + 空会话引导，聊天区自管滚动 */
export default defineComponent({
  name: 'AiAssistantDialog',
  props: {
    modelValue: {
      type: Boolean,
      default: false,
    },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const hasConversation = ref(false);

    return () => (
      <Dialog
        modelValue={props.modelValue}
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
        title="AI 助手"
        width="560px"
        align-center
        autoHeight
        contentPadding="0"
        contentHeight="72vh"
        class={dialogClass}
        v-slots={{
          header: () => (
            <div class={headerWrapClass}>
              <span class={headerIconClass}>
                <Sparkles size={17} />
              </span>
              <div class={headerTextClass}>
                <div class={headerTitleLineClass}>
                  <span class={headerTitleClass}>AI 助手</span>
                  <span class={betaTagClass}>Beta</span>
                </div>
                <span class={headerDescClass}>描述你想搭建或调整的内容，AI 会给出实现方案</span>
              </div>
            </div>
          ),
        }}
      >
        <div class={chatShellClass}>
          <AiChat onSubmit={() => (hasConversation.value = true)} />
          {hasConversation.value ? null : (
            <div class={emptyClass}>
              <span class={emptyIconClass}>
                <Sparkles size={22} />
              </span>
              <span class={emptyTitleClass}>你好，我是 AI 页面助手</span>
              <span class={emptyDescClass}>告诉我你想做什么，我可以帮你规划页面结构、生成组件配置或排查数据流。</span>
              <ul class={exampleListClass}>
                <li class={exampleItemClass}>搭建一个带查询条件的列表页</li>
                <li class={exampleItemClass}>给当前表格接入接口并配置分页</li>
                <li class={exampleItemClass}>调整页面整体配色与间距</li>
              </ul>
            </div>
          )}
        </div>
      </Dialog>
    );
  },
});
