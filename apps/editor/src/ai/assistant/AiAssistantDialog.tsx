import { defineComponent, h, markRaw, onMounted, PropType, shallowRef, type Component } from 'vue';
import { Dialog } from '@free-code/ui';
import { Sparkles } from '@free-code/icons';
import { loadChunkWithRetry } from './panelLoader';

/**
 * 面板按需加载：**不用 `defineAsyncComponent` 的 errorComponent** ——
 * Vue 3 只给它 `error` 一个 prop（`retry / fail / attempts` 只传给 onError 回调），
 * 所以错误组件里声明的 retry 永远是空实现，按钮点了没反应。
 * 这里自己管加载状态，重试才是真的重新 import。
 */
const loadAgentPanel = () => import('@/ai/agent/AgentPanel');

const bodyWrapClass = 'flex h-full w-full flex-col items-center justify-center gap-3 px-6 text-center';

const hintTextClass = 'text-[13px] leading-5 text-foreground-secondary';

const detailTextClass = 'max-w-[420px] text-[11.5px] leading-4 text-foreground-disabled break-words';

const retryButtonClass =
  'h-8 px-3 border-0 rounded-lg cursor-pointer text-[12px] text-primary bg-[var(--el-color-primary-light-9)] hover:bg-[var(--el-color-primary-light-8)]';

const AgentLoading = defineComponent({
  name: 'AgentLoading',
  setup() {
    return () => (
      <div class={bodyWrapClass}>
        <span class={hintTextClass}>AI 助手加载中…</span>
      </div>
    );
  },
});

const AgentLoadError = defineComponent({
  name: 'AgentLoadError',
  props: {
    /** 真实的错误原因：只显示「请检查网络」会把「chunk 404 / 语法错误」也归成网络问题 */
    reason: { type: String, default: '' },
    onRetry: { type: Function as PropType<() => void>, required: true },
  },
  setup(props) {
    return () => (
      <div class={bodyWrapClass}>
        <span class={hintTextClass}>AI 助手资源加载失败</span>
        {props.reason ? <span class={detailTextClass}>{props.reason}</span> : null}
        {/* 编辑器没引 Tailwind preflight，原生 button 的 UA 边框还在，要显式清掉 border-0 */}
        <button type="button" class={retryButtonClass} onClick={() => props.onRetry()}>
          重新加载
        </button>
      </div>
    );
  },
});

/**
 * 加载器：首次挂载就 import，失败自动重试一次（dev 下依赖重新预构建会短暂 504），
 * 再失败才显示错误块 —— 此时「重新加载」会从头再 import 一次。
 */
export const AgentPanelLoader = defineComponent({
  name: 'AgentPanelLoader',
  props: {
    /** 仅测试可注入：默认就是真实的按需 import */
    load: { type: Function as PropType<() => Promise<{ default: Component }>>, default: loadAgentPanel },
  },
  setup(props) {
    const panel = shallowRef<Component | null>(null);
    const status = shallowRef<'loading' | 'failed'>('loading');
    const reason = shallowRef('');

    const attempt = async () => {
      status.value = 'loading';
      reason.value = '';
      const result = await loadChunkWithRetry(() => props.load());
      if (result.ok) {
        panel.value = markRaw(result.value.default);
        return;
      }
      reason.value = result.reason;
      status.value = 'failed';
    };

    onMounted(() => void attempt());

    return () => {
      // JSX 的 `<component is>` 不会被当成动态组件（插件不做特判，会渲染成字面量元素），必须用 h()
      if (panel.value) return h(panel.value);
      if (status.value === 'failed') return <AgentLoadError reason={reason.value} onRetry={() => void attempt()} />;
      return <AgentLoading />;
    };
  },
});

/** Element Plus 弹框内部节点覆盖，样式在 style/element-plus-skin.css */
const dialogClass = 'editor-ai-dialog';

const headerWrapClass = 'flex items-center gap-3 pr-7 min-w-0';

const headerIconClass =
  'flex items-center justify-center w-[34px] h-[34px] shrink-0 rounded-[10px] text-white bg-[linear-gradient(135deg,var(--primary-color),var(--el-color-primary-light-3))] shadow-[0_2px_8px_var(--el-color-primary-light-8)]';

const headerTextClass = 'flex flex-col gap-0.5 min-w-0';

const headerTitleLineClass = 'flex items-center gap-1.5';

const headerTitleClass = 'text-[15px] font-semibold leading-5 text-foreground-emphasis';

const betaTagClass =
  'h-4 shrink-0 px-[5px] rounded-lg text-[10px] leading-4 text-primary bg-[var(--el-color-primary-light-9)]';

const headerDescClass = 'text-[12px] leading-4 text-foreground-secondary max-sm:hidden';

// 正文自管滚动（scrollable=false）时 Dialog 不消费 contentHeight，高度必须由这里给出，
// 否则面板里的 height:100% 在 auto 高度链上解析不到，聊天区会塌成 0
const panelShellClass = 'h-[clamp(560px,84vh,900px)] min-h-0';

/**
 * AI 助手弹框：只有 Agent 一种形态（对话式）。
 * 生成 / 修改页面都走 Agent，落库与发布仍由编辑器顶栏负责。
 */
export default defineComponent({
  name: 'AiAssistantDialog',
  props: {
    modelValue: {
      type: Boolean,
      default: false,
    },
  },
  emits: ['update:modelValue'],
  setup(_props, { emit }) {
    return () => (
      <Dialog
        modelValue={_props.modelValue}
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
        title="AI 助手"
        width="min(1040px, 94vw)"
        align-center
        contentPadding="0"
        contentHeight="84vh"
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
                <span class={headerDescClass}>
                  描述目标即可生成或修改页面；同一会话可持续追问，结果先应用到画布再保存
                </span>
              </div>
            </div>
          ),
        }}
      >
        <div class={panelShellClass}>
          <AgentPanelLoader />
        </div>
      </Dialog>
    );
  },
});
