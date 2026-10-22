import { computed, defineComponent, onBeforeUnmount, onMounted, PropType, ref, Transition } from 'vue';
import { PanelLeftOpen, PanelRightOpen } from '@free-code/icons';
import { cn } from '@/utils/cn';
import './index.scss';

/**
 * 全屏编辑下的「悬浮坞」。
 *
 * 全屏时编辑器只剩画布，左右面板收成贴着左右边缘的悬浮球：点球打开抽屉，
 * 打开后球收起（省空间），收起走面板自己的「收起面板」按钮或 Esc。
 * 抽屉不盖遮罩，画布保持可交互 —— 边看结构/属性边点画布是主流程。
 *
 * 视觉口径：主色渐变球 + 呼吸光晕 + 悬停展开文案，面板是玻璃质感的悬浮卡，
 * 边缘用主色细描边和顶部高光线点出层级，不引入新的颜色变量。
 */
const ballClass =
  'group pointer-events-auto absolute top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/25 font-[inherit] text-white bg-[linear-gradient(145deg,color-mix(in_srgb,var(--primary-color)_94%,white),color-mix(in_srgb,var(--primary-color)_72%,black))] shadow-[0_8px_22px_-6px_color-mix(in_srgb,var(--primary-color)_70%,transparent),0_0_0_1px_color-mix(in_srgb,var(--primary-color)_30%,transparent)] transition-[transform,box-shadow] duration-200 hover:scale-[1.06] hover:shadow-[0_10px_26px_-6px_color-mix(in_srgb,var(--primary-color)_80%,transparent),0_0_0_1px_color-mix(in_srgb,var(--primary-color)_40%,transparent)] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--el-color-primary-light-5)]';

const chipClass =
  'pointer-events-none absolute top-1/2 z-10 -translate-y-1/2 whitespace-nowrap rounded-lg border border-[color-mix(in_srgb,var(--primary-color)_25%,transparent)] bg-[color-mix(in_srgb,var(--background-color)_90%,transparent)] px-2.5 py-1.5 text-[11px] leading-4 font-medium text-[color-mix(in_srgb,var(--primary-color)_75%,var(--foreground-color))] opacity-0 shadow-[0_8px_20px_-10px_rgba(0,0,0,0.45)] backdrop-blur-md transition-[opacity,transform] duration-200 group-hover:opacity-100';

const panelClass =
  'pointer-events-auto absolute bottom-3 top-3 z-20 flex flex-col overflow-hidden rounded-[14px] border border-[color-mix(in_srgb,var(--primary-color)_18%,var(--border-color-light))] bg-[color-mix(in_srgb,var(--background-color)_92%,transparent)] shadow-[0_24px_60px_-24px_rgba(0,0,0,0.5)] backdrop-blur-2xl';

const badgeClass =
  'pointer-events-none absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-[var(--background-color-white)] shadow-[0_0_0_2px_color-mix(in_srgb,var(--primary-color)_60%,transparent)]';

/**
 * 同一时刻只开一个坞：两个抽屉一起开视觉上会打架，
 * 而且「左看结构、右调属性」本来就是先后动作，互斥更干净。
 */
const activeSide = ref<'left' | 'right' | null>(null);

export default defineComponent({
  name: 'FullscreenDock',
  props: {
    side: { type: String as PropType<'left' | 'right'>, required: true },
    /** 悬浮球的可读名称，同时是悬停文案 */
    label: { type: String, default: '面板' },
    /** 抽屉宽度 */
    width: { type: Number, default: 340 },
    /** 球角标：右侧用来提示「当前选中组件有可配置内容」 */
    badge: { type: Boolean, default: false },
  },
  setup(props, { slots }) {
    const open = computed(() => activeSide.value === props.side);
    const isLeft = computed(() => props.side === 'left');
    const close = () => {
      if (open.value) activeSide.value = null;
    };

    // 只在打开时拦 Esc：关着的时候不抢画布/弹窗的按键
    const handleKeydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && open.value) close();
    };
    onMounted(() => window.addEventListener('keydown', handleKeydown));
    onBeforeUnmount(() => {
      window.removeEventListener('keydown', handleKeydown);
      // 退出全屏时把坞的状态一起清掉，下次进全屏从收起态开始
      if (open.value) activeSide.value = null;
    });

    return () => (
      <div class="pointer-events-none absolute inset-0 z-[1100]">
        {/* 打开后球收起：抽屉贴着屏幕边缘，不再占一条悬浮球的空间 */}
        {open.value ? null : (
          <button
            type="button"
            class={cn(ballClass, 'dock-ball', isLeft.value ? 'left-3' : 'right-3')}
            aria-label={props.label}
            aria-expanded="false"
            onClick={() => (activeSide.value = props.side)}
          >
            {/* 呼吸光晕：两圈错峰，给出「这里可以点」的持续暗示 */}
            <span class="dock-halo pointer-events-none absolute inset-0 rounded-full border border-[color-mix(in_srgb,var(--primary-color)_55%,transparent)]" />
            <span class="dock-halo dock-halo--delayed pointer-events-none absolute inset-0 rounded-full border border-[color-mix(in_srgb,var(--primary-color)_40%,transparent)]" />
            <span class="relative flex items-center justify-center">
              {isLeft.value ? (
                <PanelLeftOpen size={17} strokeWidth={2.2} />
              ) : (
                <PanelRightOpen size={17} strokeWidth={2.2} />
              )}
            </span>
            {props.badge ? <span class={badgeClass} /> : null}
            <span
              class={cn(
                chipClass,
                isLeft.value
                  ? 'left-full ml-3 -translate-x-1 group-hover:translate-x-0'
                  : 'right-full mr-3 translate-x-1 group-hover:translate-x-0',
              )}
            >
              {props.label}
            </span>
          </button>
        )}

        <Transition name={isLeft.value ? 'dock-left' : 'dock-right'}>
          {open.value ? (
            <section
              class={panelClass}
              style={{ width: `${props.width}px`, ...(isLeft.value ? { left: '12px' } : { right: '12px' }) }}
              aria-label={props.label}
            >
              {/* 顶部高光：一条从透明到主色再回到透明的渐变线，替代额外投影做科技感 */}
              <span class="pointer-events-none absolute inset-x-6 top-0 h-px bg-[linear-gradient(90deg,transparent,color-mix(in_srgb,var(--primary-color)_70%,transparent),transparent)]" />
              <div class="relative min-h-0 flex-1 overflow-hidden">{slots.default?.({ close })}</div>
            </section>
          ) : null}
        </Transition>
      </div>
    );
  },
});
