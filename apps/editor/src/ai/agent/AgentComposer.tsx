import { computed, defineComponent, nextTick, onMounted, PropType, ref, watch } from 'vue';
import { ElTooltip } from 'element-plus';
import { ArrowUp, Square } from '@free-code/icons';
import { cn } from '@/utils/cn';
import { metaClass } from './styles';
import AgentImageStrip from './AgentImageStrip';
import type { AgentAttachedImage } from './useAgentImages';

const wrapClass = 'shrink-0 bg-background px-6 pb-4 pt-1';

/** 与消息列同宽：输入框比正文宽会显得松散 */
const innerClass = 'mx-auto w-full max-w-[760px]';

const composerClass =
  'rounded-2xl border border-border-light bg-background shadow-token-sm transition-[border-color,box-shadow] duration-150 focus-within:border-primary/45 focus-within:shadow-token-md';

const textareaClass =
  'block w-full resize-none border-0 bg-transparent px-3.5 pt-2.5 pb-0.5 font-[inherit] text-[13px] leading-[1.7] text-foreground outline-none placeholder:text-foreground-disabled disabled:cursor-not-allowed';

const footerClass = 'flex items-center gap-2 px-2 pb-2 pt-1';

const pillGroupClass = 'inline-flex items-center gap-0.5 rounded-lg bg-background-subtle p-0.5';

const pillBase =
  'h-6 px-2 border-0 rounded-[7px] bg-transparent font-[inherit] text-[11.5px] leading-4 cursor-pointer transition-colors duration-150 disabled:opacity-45 disabled:cursor-not-allowed';

const pillActiveClass = 'bg-background font-medium text-primary shadow-token-sm';
const pillIdleClass = 'text-foreground-secondary hover:text-foreground';

const sendClass =
  'inline-flex items-center justify-center w-8 h-8 shrink-0 border-0 rounded-[10px] bg-primary text-primary-foreground cursor-pointer transition-[background-color,box-shadow,transform] duration-150 shadow-token-sm hover:bg-primary-hover hover:shadow-token-md active:translate-y-px disabled:opacity-40 disabled:cursor-not-allowed disabled:shadow-none disabled:translate-y-0';

const stopClass =
  'inline-flex items-center justify-center gap-1.5 h-8 px-2.5 shrink-0 border border-border-light rounded-[10px] bg-background font-[inherit] text-[11.5px] text-foreground-secondary cursor-pointer transition-colors duration-150 hover:border-danger/40 hover:text-danger disabled:opacity-45 disabled:cursor-not-allowed';

const MAX_TEXTAREA_HEIGHT = 168;

/**
 * 对话式输入区（贴底）：Enter 发送 / Shift+Enter 换行。
 * 上下文选择只作用于**新会话的第一轮**：会话一旦绑定页面，后端就会沿用会话的 pageId。
 */
export default defineComponent({
  name: 'AgentComposer',
  props: {
    goal: { type: String, default: '' },
    taskMode: { type: String as PropType<'create' | 'update'>, default: 'create' },
    /** 当前会话自己正在跑：输入框禁用，按钮变「停止」 */
    running: { type: Boolean, default: false },
    /** 别的会话在跑的数量：只是提示（全局额度仍有空位时本会话可以照常发） */
    otherRunningCount: { type: Number, default: 0 },
    canCancel: { type: Boolean, default: false },
    /** 编辑器是否打开了具体页面：没有页面时「基于当前页」不可选 */
    canUpdate: { type: Boolean, default: false },
    currentPageId: { type: String, default: '' },
    /** 已有会话：模式与上下文已由会话固定，不能再切 */
    locked: { type: Boolean, default: false },
    /** 参考图（仅本轮的上下文，发送后清空） */
    images: { type: Array as PropType<AgentAttachedImage[]>, default: () => [] },
    imagesUploading: { type: Boolean, default: false },
  },
  emits: ['update:goal', 'update:taskMode', 'send', 'cancel', 'addImages', 'removeImage', 'previewImage'],
  setup(props, { emit }) {
    const textareaRef = ref<HTMLTextAreaElement | null>(null);

    const autosize = () => {
      const element = textareaRef.value;
      if (!element) return;
      element.style.height = 'auto';
      element.style.height = `${Math.min(element.scrollHeight, MAX_TEXTAREA_HEIGHT)}px`;
    };

    const focus = () => textareaRef.value?.focus();

    watch(
      () => props.goal,
      () => void nextTick(autosize),
    );
    watch(
      () => props.running,
      (running) => {
        if (!running) focus();
      },
    );
    onMounted(() => {
      autosize();
      focus();
    });

    const handleKeydown = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
      event.preventDefault();
      if (props.running) return;
      emit('send');
    };

    const lockedTitle = '会话已绑定页面上下文；要换上下文请新建会话';
    // 带图时可以只发一句很短的目标，但空目标仍然不允许：后端 goal 必填
    const sendDisabled = computed(() => !props.goal.trim() || props.imagesUploading);

    return () => (
      <div class={wrapClass}>
        <div class={innerClass}>
          <div class={composerClass}>
            {props.images.length || !props.running ? (
              <div class="px-2.5 pt-2.5">
                <AgentImageStrip
                  images={props.images}
                  uploading={props.imagesUploading}
                  disabled={props.running}
                  onAdd={(files: File[]) => emit('addImages', files)}
                  onRemove={(imageId: string) => emit('removeImage', imageId)}
                  onPreview={(image: AgentAttachedImage) => emit('previewImage', image)}
                />
              </div>
            ) : null}
            <textarea
              ref={textareaRef}
              class={textareaClass}
              rows={1}
              value={props.goal}
              disabled={props.running}
              placeholder="描述要生成或修改的内容，例如「把标题改大一点」"
              onInput={(event: Event) => emit('update:goal', (event.target as HTMLTextAreaElement).value)}
              onKeydown={handleKeydown}
            />

            <div class={footerClass}>
              <div class={pillGroupClass} role="group" aria-label="页面上下文">
                <button
                  type="button"
                  class={cn(pillBase, props.taskMode === 'create' ? pillActiveClass : pillIdleClass)}
                  disabled={props.running || props.locked}
                  title={props.locked ? lockedTitle : '不带页面上下文；生成、修改、查询都交给 Agent 判意图'}
                  onClick={() => emit('update:taskMode', 'create')}
                >
                  独立生成
                </button>
                <button
                  type="button"
                  class={cn(pillBase, props.taskMode === 'update' ? pillActiveClass : pillIdleClass)}
                  disabled={props.running || props.locked || !props.canUpdate}
                  title={
                    props.locked
                      ? lockedTitle
                      : props.canUpdate
                        ? '把当前画布作为基线：改 / 加 / 调整走局部修改，重新生成走整页生成'
                        : '当前没有打开具体页面（pageId），无法以页面为基线'
                  }
                  onClick={() => emit('update:taskMode', 'update')}
                >
                  基于当前页
                </button>
              </div>

              <span class={cn(metaClass, 'min-w-0 flex-1 truncate')}>
                {props.running
                  ? '本会话正在执行，可继续新建会话并行'
                  : props.otherRunningCount > 0
                    ? `另有 ${props.otherRunningCount} 个会话在执行`
                    : props.taskMode === 'update' && props.currentPageId
                      ? `基线：当前画布 · ${props.currentPageId}`
                      : 'Enter 发送 · Shift+Enter 换行'}
              </span>

              {props.running ? (
                <ElTooltip content="停止这一轮" placement="top" show-after={200}>
                  <button type="button" class={stopClass} disabled={!props.canCancel} onClick={() => emit('cancel')}>
                    <Square size={11} />
                    停止
                  </button>
                </ElTooltip>
              ) : (
                <ElTooltip content="发送（Enter）" placement="top" show-after={200}>
                  <button
                    type="button"
                    class={sendClass}
                    disabled={sendDisabled.value}
                    onClick={() => emit('send')}
                    aria-label="发送"
                  >
                    <ArrowUp size={16} />
                  </button>
                </ElTooltip>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  },
});
