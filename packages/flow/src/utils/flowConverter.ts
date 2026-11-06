import type { EventType, Action } from '@free-code/types';
import type { FlowNode, FlowEdge } from '../types';
import { getActionTypeIcon } from '../types';

let _idCounter = 0;
const generateId = (prefix: string) => `${prefix}_${++_idCounter}`;

/** EventType → flow nodes/edges (事件动作链) */
export function eventToFlow(event: EventType): { nodes: FlowNode[]; edges: FlowEdge[] } {
  _idCounter = 0;
  const nodes: FlowNode[] = [];
  const edges: FlowEdge[] = [];
  const GAP_X = 220;
  const START_X = 50;
  const START_Y = 100;

  const triggerId = generateId('trigger');
  nodes.push({
    id: triggerId,
    type: 'triggerNode',
    position: { x: START_X, y: START_Y },
    data: {
      label: event.eventName,
      nodeType: 'trigger',
      icon: 'lucide:zap',
      config: { nickName: event.nickName, eventName: event.eventName },
    },
  });

  let previousId = triggerId;

  event.actions.forEach((action: Action, index: number) => {
    const actionId = generateId('action');
    const label = action.params?.title || action.params?.content || action.params?.apiId || `动作 ${index + 1}`;
    nodes.push({
      id: actionId,
      type: 'actionNode',
      position: { x: START_X + GAP_X * (index + 1), y: START_Y },
      data: {
        label,
        nodeType: 'action',
        actionType: action.type,
        icon: getActionTypeIcon(action.type),
        config: { ...action },
      },
    });

    edges.push({
      id: `e-${previousId}-${actionId}`,
      source: previousId,
      target: actionId,
      type: 'default',
    });

    previousId = actionId;
  });

  return { nodes, edges };
}

/** flow nodes/edges → EventType (反向转换) */
export function flowToEvent(nodes: FlowNode[], edges: FlowEdge[], originalEvent: EventType): EventType {
  const trigger = nodes.find((node) => node.data?.nodeType === 'trigger');
  if (!trigger) return originalEvent;

  const actions: Action[] = [];
  let currentId = trigger.id;

  while (true) {
    const outEdge = edges.find((edge) => edge.source === currentId);
    if (!outEdge) break;
    const nextNode = nodes.find((node) => node.id === outEdge.target);
    if (!nextNode || nextNode.data?.nodeType !== 'action') break;
    if (nextNode.data?.config) {
      // config 存的就是整份 action：只挑 type/params 会把 continueOnError 这类字段悄悄丢掉
      actions.push({ ...nextNode.data.config } as Action);
    }
    currentId = nextNode.id;
  }

  return {
    ...originalEvent,
    nickName: trigger.data?.config?.nickName || originalEvent.nickName,
    actions,
  };
}
