import { defineAsyncComponent, defineComponent, ref } from 'vue';
import { Dialog } from '@free-code/ui';
import { Sparkles } from '@free-code/icons';

/**
 * AI 对话包体量不小（vue-element-plus-x），按需加载：
 * 弹框首次打开时才 import，不拖慢编辑器首屏。
 */
const AiChat = defineAsyncComponent(() => import('@free-code/ai').then((module) => module.AiChat));

/** Element Plus 弹框内部节点覆盖，样式在 style/element-plus-skin.css */
const dialogClass = 'editor-ai-dialog';

const headerWrapClass = 'flex items-center gap-2.5 pr-7 min-w-0';

const headerIconClass =
  'flex items-center justify-center w-8 h-8 shrink-0 rounded-[10px] text-white bg-[linear-gradient(135deg,var(--primary-color),var(--el-color-primary-light-3))] shadow-[0_2px_8px_var(--el-color-primary-light-8)]';

const headerTextClass = 'flex flex-col gap-0.5 min-w-0';

const headerTitleLineClass = 'flex items-center gap-1.5';

const headerTitleClass = 'text-[15px] font-semibold leading-5 text-foreground-emphasis';

const betaTagClass = 'h-4 px-[5px] rounded-lg text-[10px] leading-4 text-primary bg-[var(--el-color-primary-light-9)]';

const headerDescClass =
  'overflow-hidden text-ellipsis whitespace-nowrap text-[12px] leading-4 text-foreground-secondary';

const chatShellClass = 'relative flex flex-col h-[72vh]';

/** 空会话引导：会话开始后由 AiChat 的 submit 事件撤掉 */
const emptyClass =
  'absolute inset-x-0 top-0 bottom-21 flex flex-col items-center justify-center gap-2 px-12 text-center pointer-events-none';

const emptyIconClass =
  'flex items-center justify-center w-11 h-11 mb-1 rounded-full text-primary bg-[var(--el-color-primary-light-9)]';

const emptyTitleClass = 'text-[14px] font-semibold text-foreground-emphasis';

const emptyDescClass = 'max-w-90 text-[12px] leading-5 text-foreground-secondary';

const exampleListClass = 'flex flex-col gap-1 mt-1.5 p-0 list-none text-[12px] leading-5 text-foreground-secondary';

const exampleItemClass =
  "flex items-center gap-1.5 before:content-[''] before:w-[3px] before:h-[3px] before:shrink-0 before:rounded-full before:bg-[var(--el-color-primary-light-5)]";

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
        scrollable={false}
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
