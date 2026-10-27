import { defineComponent } from 'vue';
import { PanelEmpty } from '@free-code/ui';
import type { FlowNode } from '../../types';
import PanelShell from '../PanelShell';
import { hint } from '../panelStyles';
import NodeField from './components/NodeField';
import { useNodeConfig } from './composables/useNodeConfig';

/** 可编辑的节点类型；其余类型显示「没有可编辑属性」 */
const EDITABLE_NODE_TYPES = ['trigger', 'action', 'dataSource', 'transform', 'component'];

export default defineComponent({
  name: 'NodePropertyPanel',
  props: {
    node: { type: Object as () => FlowNode | null, default: null },
  },
  emits: ['update'],
  setup(props, { emit }) {
    const nodeConfig = useNodeConfig({
      node: () => props.node,
      onUpdate: (config) => emit('update', config),
    });

    return () => {
      if (!props.node) {
        return (
          <PanelShell title="节点属性" icon="lucide:mouse-pointer-click">
            <PanelEmpty
              icon="lucide:mouse-pointer-click"
              title="未选中节点"
              hint="在画布上点击任意节点，查看并编辑它的属性"
            />
          </PanelShell>
        );
      }

      const data = props.node.data;
      if (!data) {
        return (
          <PanelShell title="节点属性" icon="lucide:mouse-pointer-click">
            <PanelEmpty icon="lucide:circle-slash" title="节点数据为空" hint="该节点没有可编辑的数据，重新生成后再试" />
          </PanelShell>
        );
      }

      return (
        <PanelShell
          title={nodeConfig.shell.value.title}
          icon={nodeConfig.shell.value.icon}
          accent={nodeConfig.shell.value.accent}
          typeLabel={nodeConfig.shell.value.typeLabel}
        >
          <NodeField
            nodeType={String(data.nodeType ?? '')}
            label={data.label}
            config={nodeConfig.localConfig.value}
            onUpdateField={nodeConfig.updateField}
          />

          {/* 未知节点类型：给一句说明，避免右侧出现一片空白 */}
          {!EDITABLE_NODE_TYPES.includes(String(data.nodeType)) ? <div class={hint}>该节点没有可编辑属性。</div> : null}
        </PanelShell>
      );
    };
  },
});
