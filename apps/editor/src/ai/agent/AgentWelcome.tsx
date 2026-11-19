import { defineComponent } from 'vue';
import { ArrowRight, Sparkles } from '@free-code/icons';

const wrapClass = 'flex h-full min-h-[320px] flex-col items-center justify-center px-6 py-8';

const orbClass =
  'flex items-center justify-center w-12 h-12 rounded-2xl text-white bg-[linear-gradient(135deg,var(--primary-color),var(--el-color-primary-light-3))] shadow-[0_8px_20px_-6px_var(--el-color-primary-light-5)]';

const titleClass = 'mt-4 text-[16px] font-semibold leading-6 text-foreground-emphasis';

const descClass = 'mt-2 max-w-[520px] text-center text-[12.5px] leading-[1.75] text-foreground-secondary';

const listClass = 'mt-6 grid w-full max-w-[520px] grid-cols-1 gap-2';

const cardClass =
  'group flex items-center gap-3 w-full rounded-xl border border-border-light bg-background px-3.5 py-2.5 text-left font-[inherit] cursor-pointer transition-[border-color,box-shadow,transform] duration-150 shadow-token-sm hover:-translate-y-px hover:border-primary/35 hover:shadow-token-md';

const cardTextClass = 'min-w-0 flex-1 text-[12.5px] leading-[1.6] text-foreground';

const arrowClass = 'shrink-0 text-foreground-disabled transition-colors duration-150 group-hover:text-primary';

const EXAMPLES = [
  '生成一个营收总览页面，包含指标卡、趋势图和明细表',
  '基于当前页把标题改大一点，间距收紧',
  '给这个页面加一个查询区：关键字 + 状态筛选',
];

/** 空会话引导：点示例只回填输入框，不直接发送（用户还能补上下文） */
export default defineComponent({
  name: 'AgentWelcome',
  emits: ['pick'],
  setup(_props, { emit }) {
    return () => (
      <div class={wrapClass}>
        <span class={orbClass}>
          <Sparkles size={20} />
        </span>
        <p class={titleClass}>让 Agent 直接生成或修改页面</p>
        <p class={descClass}>
          Agent 会读取页面与组件能力，产出可渲染的 PageSchema 草稿；点「应用到画布」看到真实组件后再保存。
          同一会话里可以继续追问，后端会带上一轮结果作为基线。
        </p>
        <div class={listClass}>
          {EXAMPLES.map((example) => (
            <button key={example} type="button" class={cardClass} onClick={() => emit('pick', example)}>
              <span class={cardTextClass}>{example}</span>
              <ArrowRight size={14} class={arrowClass} />
            </button>
          ))}
        </div>
      </div>
    );
  },
});
