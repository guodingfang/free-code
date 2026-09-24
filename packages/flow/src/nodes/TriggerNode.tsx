import { defineComponent } from 'vue';
import { Handle, Position } from '@vue-flow/core';
import { RenderIcon } from '@free-code/icons';
import { nodeCard, nodeHead, nodeIconChip, nodeMeta, nodeName, nodeTag, nodeHandleStyle } from './card';

// 事件触发节点语义色：紫（与旧渐变「紫」一脉相承，页面两端用色统一）
const TRIGGER_ACCENT = '#7c3aed';

export default defineComponent({
  name: 'TriggerNode',
  props: { data: { type: Object, required: true } },
  setup(props) {
    return () => {
      const accent: string = props.data.accent || TRIGGER_ACCENT;
      const icon: string = props.data.icon || 'lucide:zap';
      const nickName: string = props.data.config?.nickName || '';
      return (
        <div class={nodeCard} style={{ borderLeftColor: accent, minWidth: '128px' }}>
          <Handle type="source" position={Position.Right} style={nodeHandleStyle(accent)} />
          <div class={nodeHead}>
            <span class={nodeIconChip} style={{ background: accent }}>
              <RenderIcon icon={icon} size={12} />
            </span>
            <span class={nodeName}>{props.data.label}</span>
          </div>
          {nickName ? (
            <div class={nodeMeta}>
              <span class={nodeTag}>{nickName}</span>
            </div>
          ) : null}
        </div>
      );
    };
  },
});
