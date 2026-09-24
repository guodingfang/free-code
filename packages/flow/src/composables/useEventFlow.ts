import type { EventType } from '@free-code/types';
import type { FlowNode, FlowEdge } from '../types';
import { getActionTypeIcon } from '../types';
import { eventToFlow } from '../utils/flowConverter';
import { useFlowEditor } from './useFlowEditor';

/** 事件动作链编辑模式 */
export function useUseEventFlow() {
  const editor = useFlowEditor();

  function initFromEvent(event: EventType) {
    const { nodes, edges } = eventToFlow(event);
    editor.setFlow(nodes, edges);
  }

  function addActionNode(actionType: string, label: string) {
    const lastAction = [...editor.nodes.value]
      .reverse()
      .find((node) => node.data?.nodeType === 'action' || node.data?.nodeType === 'trigger');
    if (!lastAction) return;

    const GAP_X = 220;
    const newNode: FlowNode = {
      id: `action_${Date.now()}`,
      type: 'actionNode',
      position: { x: lastAction.position.x + GAP_X, y: lastAction.position.y },
      data: {
        label,
        nodeType: 'action',
        actionType,
        icon: getActionTypeIcon(actionType),
        config: { type: actionType, params: {} },
      },
    };
    editor.addNode(newNode);
    editor.addEdge({
      id: `e-${lastAction.id}-${newNode.id}`,
      source: lastAction.id,
      target: newNode.id,
      type: 'default',
    });
  }

  return { ...editor, initFromEvent, addActionNode };
}
