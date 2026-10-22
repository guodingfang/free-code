import { defineComponent, type Component, type PropType } from 'vue';
import { RenderIcon } from '@free-code/icons';
import { FLOW_COLORS, soft } from '../utils/flowColors';
import { panel, panelHeader, headerIcon, headerTitle, typeTag, panelBody } from './panelStyles';

/**
 * 右侧面板外壳：固定头部（图标 + 标题 + 类型标记）+ 可滚动内容区。
 * 三个面板共用同一套头/身结构，避免各自维护一份 300px 侧栏样式。
 */
export default defineComponent({
  name: 'FlowPanelShell',
  props: {
    title: { type: String, default: '' },
    icon: { type: [String, Object, Function] as PropType<string | Component>, default: 'lucide:panel-right' },
    /** 头部强调色：有则图标块用该色的 14% 底 */
    accent: { type: String, default: '' },
    typeLabel: { type: String, default: '' },
  },
  setup(props, { slots }) {
    return () => (
      <div class={panel}>
        <div class={panelHeader}>
          <span
            class={headerIcon}
            style={
              props.accent
                ? { background: soft(props.accent), color: props.accent }
                : { background: 'var(--background-color-subtle)', color: FLOW_COLORS.muted }
            }
          >
            <RenderIcon icon={props.icon} size={15} />
          </span>
          <span class={headerTitle}>{props.title}</span>
          {props.typeLabel ? <span class={typeTag}>{props.typeLabel}</span> : null}
        </div>
        <div class={panelBody}>{slots.default?.()}</div>
      </div>
    );
  },
});
