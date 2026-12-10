import { defineComponent, reactive, type PropType, type SlotsType } from 'vue';
import { ChevronDown } from '@free-code/icons';

/**
 * 右栏分区（属性 / 样式两个面板共用）：标题行可点折叠，默认展开。
 *
 * 折叠状态放模块级：切元素、切面板再回来都保持用户的选择。
 * 状态键是 `${ownerKey}::${title}` —— ownerKey 带上面板名与组件类型，
 * 两个面板里同名的「布局」不会互相牵连。
 */
const collapsedSections = reactive<Record<string, boolean>>({});

export const sectionStateKey = (ownerKey: string, title: string) => `${ownerKey}::${title}`;

export const isSectionCollapsed = (ownerKey: string, title: string) =>
  collapsedSections[sectionStateKey(ownerKey, title)] === true;

export const toggleSection = (ownerKey: string, title: string) => {
  const key = sectionStateKey(ownerKey, title);
  collapsedSections[key] = !collapsedSections[key];
};

/** 分区标题行：整行可点，收起时只留这一行 */
export const SectionHeader = (props: {
  title: string;
  collapsed: boolean;
  onToggle: () => void;
  /** 展开时吸顶（长面板滚动时标题不跑掉）；收起时它本身就是唯一一行，不需要 */
  sticky?: boolean;
}) => (
  <button
    type="button"
    class={[
      'group flex h-8.5 w-full shrink-0 items-center gap-2 border-0 border-t border-border-light px-4 text-left font-[inherit] transition-colors first:border-t-0',
      'hover:bg-background-subtle focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-border-focus',
      // 收起时给一层极浅底：标题成了唯一可见行，需要一点「有东西被收起来了」的暗示
      props.collapsed ? 'bg-background-subtle/60' : 'bg-background',
      props.sticky !== false && !props.collapsed ? 'sticky top-0 z-1' : '',
    ].join(' ')}
    aria-expanded={!props.collapsed}
    title={props.collapsed ? `展开「${props.title}」` : `收起「${props.title}」`}
    onClick={props.onToggle}
  >
    <span class="h-3 w-0.75 shrink-0 rounded-full bg-primary" />
    <span class="min-w-0 flex-1 truncate text-[12px] font-semibold tracking-[.02em] text-foreground-secondary">
      {props.title}
    </span>
    <ChevronDown
      class={[
        'size-3.5 shrink-0 text-foreground-disabled transition-transform duration-150',
        props.collapsed ? '-rotate-90' : '',
        'group-hover:text-foreground-secondary',
      ].join(' ')}
    />
  </button>
);

export default defineComponent({
  name: 'CollapsibleSection',
  props: {
    title: { type: String, required: true },
    /** 折叠状态的归属：调用方拼上「面板 + 组件类型」，避免不同对象互相牵连 */
    ownerKey: { type: String, default: '' },
    /** 内容与标题行的间距；带表单控件的分区给 true */
    padded: { type: Boolean, default: true },
  },
  slots: Object as SlotsType<{ default: () => any }>,
  setup(props, { slots }) {
    return () => {
      const collapsed = isSectionCollapsed(props.ownerKey, props.title);
      return (
        <>
          <SectionHeader
            title={props.title}
            collapsed={collapsed}
            onToggle={() => toggleSection(props.ownerKey, props.title)}
          />
          {/* 收起时卸载内容：面板本来就要滚，省掉无谓渲染；数据都在 formData 上，不受影响 */}
          {collapsed ? null : <div class={props.padded ? 'pt-1.5' : ''}>{slots.default?.()}</div>}
        </>
      );
    };
  },
}) as unknown as {
  new (): {
    $props: {
      title: string;
      ownerKey?: string;
      padded?: boolean;
      children?: () => any;
    };
  };
};
